// The strong house: how the old one looks once it has been built anew. Only pictures. Where the walls stand, what stops
// somebody and what can be shot through is laid out in world.js, and it is the same in both looks.
import * as T from "three";
import { FACES, Kit, ball, box, cone, cyl, dispose, torus, floorPiece, houseWall, human } from "./models.js";
import { living } from "./folk3d.js";
import { apart, rand } from "./dice.js";

const P = Math.PI, H = 1.95, STEP = 0.278, ROWS = 7;
const PINE = [0xffe0b0, 0xffd49c, 0xffe8c4], CUT = 0xf3d3a0, CREAM = 0xf0e6d0, OAK = 0x6b4a30, IRON = 0x39424a, PAINT = 0x2c7f78, ROCK = [0xe2dde0, 0xc9c5cb, 0xf2ecea, 0xb9b5bd], BRICK = 0xffc0a2;
// Open at both ends and with few sides: seven of them in every wall.
const pole = new T.CylinderGeometry(0.5, 0.5, 1, 9, 1, true);
// Small round things, and the end of a log: a phone does not see more corners than these.
const bead = new T.SphereGeometry(0.5, 7, 5), disc = new T.CircleGeometry(0.5, 10);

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
  // Whatever was drawn last, brighter than its picture.
  bright(kind, light) { const { array } = this.kit.parts[kind].at(-1).attributes.color; for (let i = 0; i < array.length; i++) array[i] *= light; return this; }
  // Warm light: a soft spot, lying on the ground or standing upright.
  shine(hex, [x, y, z], w, h, flat) { const [px, pz] = this.spot(x, z); this.glow.push({ hex, x: px, y, z: pz, w, h, flat, turn: this.turn }); return this; }
}

// ---------- the pieces: two metres of wall along x, the outside is where z has the sign of out ----------
const rowAt = (i) => 0.14 + i * STEP;
function log(q, i, from, to) {
  q.wood(pole, PINE[(i * 2) % 3], [(from + to) / 2, rowAt(i), 0], [0.3, to - from, 0.3], [0, 0, P / 2]);
}
// Where a log ends one sees the rings.
const cut = (q, i, x) => q.add("plain", disc, CUT, [x + 0.004, rowAt(i), 0], [0.3, 0.3, 1], [0, P / 2, 0]).add("plain", disc, 0xc89a62, [x + 0.01, rowAt(i), 0], [0.13, 0.13, 1], [0, P / 2, 0]);
const top = (q, brick, x = 0, w = 2) => (brick ? q.add("plain", box, 0xe6dac4, [x, H + 0.035, 0], [w, 0.09, 0.38]) : q.wood(box, 0xffe6bc, [x, H + 0.03, 0], [w, 0.08, 0.36], undefined, 2.3));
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
  q.shine(0xff9a30, [0, 1.25, 0], 1.9, 1.35).shine(0xffb648, [0, 1.25, out * 0.02], 1.7, 1.2).shine(0xff9234, [0, 0.12, out * 1.1], 2.8, 2.1, true);
  if (box2) flowers(q, out);
}
function flowers(q, out) {
  const z = out * 0.31;
  q.wood(box, 0xd8a878, [0, 0.68, z], [1.24, 0.2, 0.2], undefined, 1.7).add("plain", box, 0x3a2c20, [0, 0.785, z], [1.18, 0.01, 0.15]);
  for (let i = 0; i < 13; i++) { const x = -0.55 + i * 0.092, h = 0.85 + (i % 3) * 0.045; q.add("plain", cone, [0x5f8f45, 0x4c7a3a][i % 2], [x, 0.84, z + (rand() - 0.5) * 0.08], [0.13, 0.16, 0.13]).add("plain", bead, [0xd8342c, 0xf6e6d8, 0xf0b02c, 0xe0568a][i % 4], [x + (rand() - 0.5) * 0.04, h + 0.03, z + (rand() - 0.5) * 0.12], [0.11, 0.09, 0.11]); }
}
// Firewood under the wall, every round end towards him.
function firewood(q, out, from, to) {
  const n = Math.floor((to - from) / 0.17);
  for (let r = 0; r < 4; r++) for (let i = 0; i < n - (r % 2) - (r > 2 ? 2 : 0); i++) {
    const x = from + 0.085 + (i + (r % 2) / 2) * 0.17, y = 0.42 + r * 0.147, z = out * (0.27 + rand() * 0.02);
    q.add("bark", pole, [0xffc79a, 0xd8a078][(i + r) % 2], [x, y, z - out * 0.08], [0.165, 0.22, 0.165], [P / 2, 0, 0]).add("plain", disc, [CUT, 0xe8c48e, 0xf8dfb4][(i * 2 + r) % 3], [x, y, z + out * 0.031], [0.15, 0.15, 1], [0, out > 0 ? 0 : P, 0]);
  }
  for (const x of [from - 0.02, to + 0.02]) q.wood(box, 0xd8a878, [x, 0.62, out * 0.25], [0.06, 0.62, 0.2], undefined, 1.6);
  q.wood(box, 0xd8a878, [(from + to) / 2, 0.33, out * 0.25], [to - from + 0.1, 0.05, 0.22], undefined, 1.6);
}
function lantern(q, x, out) {
  q.add("shiny", box, IRON, [x, 1.72, out * 0.23], [0.035, 0.035, 0.18]).add("shiny", box, IRON, [x, 1.62, out * 0.17], [0.05, 0.26, 0.03]);
  const z = out * 0.3;
  q.add("shiny", cone, IRON, [x, 1.68, z], [0.23, 0.11, 0.23]).add("shiny", box, IRON, [x, 1.36, z], [0.19, 0.03, 0.19]).add("glow", box, 0xffd98a, [x, 1.5, z], [0.12, 0.23, 0.12]);
  for (const i of [-1, 1]) for (const j of [-1, 1]) q.add("shiny", box, IRON, [x + i * 0.075, 1.5, z + j * 0.075], [0.022, 0.26, 0.022]);
  q.shine(0xffa040, [x, 1.5, z + out * 0.09], 1.3, 1.3).shine(0xffc060, [x, 1.5, z + out * 0.1], 0.6, 0.6).shine(0xff9234, [x - 0.3, 0.12, z + out * 0.7], 3.4, 2.8, true);
}
// Oak with iron bands. It stands open, where the old one stood.
function leaf(q) {
  const d = q.at(-0.56, 0.16, -1.92);
  for (let i = 0; i < 5; i++) d.wood(box, [OAK, 0x7a5638, 0x64452c][i % 3], [0.12 + i * 0.232, 0.97, 0], [0.224, 1.82, 0.09], undefined, 1.5);
  for (const y of [0.38, 1, 1.6]) { d.add("shiny", box, IRON, [0.56, y, 0], [1.14, 0.1, 0.13]); for (let i = 0; i < 4; i++) for (const s of [-1, 1]) d.add("shiny", bead, 0x8d9aa2, [0.14 + i * 0.28, y, s * 0.066], [0.055, 0.055, 0.03]); }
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
    else for (let i = 0; i < ROWS; i++) { const x = -0.04 - i * 0.115 - (i % 2) * 0.05; log(q, i, -1, x); cut(q, i, x); }
    q.wood(box, 0xffe2b4, [0.48, 0.05, 0], [1.02, 0.08, 0.28]);
    top(q, brick, brick ? -0.8 : -0.91, brick ? 0.4 : 0.2);
  }
}
// The ends of the logs cross at the corners of the room, one from here, one from there.
function corner(q, sx, sz) {
  for (let i = 0; i < ROWS; i++) {
    const a = i % 2, end = a ? q.at(0, 0, sz > 0 ? -P / 2 : P / 2) : q.at(0, 0, sx > 0 ? 0 : P);
    log(end, i, -0.14, 0.3);
    cut(end, i, 0.3);
  }
  q.wood(box, 0xffe6bc, [sx * 0.06, H + 0.055, sz * 0.06], [0.5, 0.1, 0.5], undefined, 2.3);
}
// Corner stones of the workshop, long and short in turn.
function quoin(q, sx, sz) {
  for (let i = 0; i < 6; i++) { const a = i % 2; q.add("rock", box, ROCK[(i * 2) % 4], [-sx * (a ? 0.1 : 0) + sx * 0.02, 0.17 + i * 0.32, -sz * (a ? 0 : 0.1) + sz * 0.02], [a ? 0.52 : 0.34, 0.3, a ? 0.34 : 0.52]); }
  q.add("plain", box, 0xe6dac4, [0, H + 0.05, 0], [0.46, 0.12, 0.46]);
}

// ---------- the floors ----------
// Laid in strips, so that they can be laid one after the other as well. part: which one of so many.
function boards(q, w, d, part, of) {
  const n = Math.round(d / 0.31), edge = 0.2;
  for (let i = Math.round((n * part) / of); i < Math.round((n * (part + 1)) / of); i++) for (let x = -w / 2 + edge - (i % 3) * 0.9; x < w / 2 - edge; x += 2.7) {
    const a = Math.max(-w / 2 + edge, x), b = Math.min(w / 2 - edge, x + 2.7), z = -d / 2 + edge + ((i + 0.5) * (d - 2 * edge)) / n;
    if (b - a > 0.05) q.wood(box, [0xffdcae, 0xf4cc98, 0xffe6c2, 0xeec48c][Math.floor(rand() * 4)], [(a + b) / 2, 0.03, z], [b - a - 0.012, 0.08, (d - 2 * edge) / n - 0.012], undefined, 1.75);
  }
  if (part === of - 1) for (const s of [-1, 1]) q.wood(box, 0xb98052, [0, 0.032, (s * (d - edge)) / 2], [w, 0.08, edge - 0.02], undefined, 1.3).wood(box, 0xb98052, [(s * (w - edge)) / 2, 0.032, 0], [edge - 0.02, 0.08, d - 2 * edge], undefined, 1.3);
}
function slabs(q, w, d, part, of) {
  for (let i = (w * part) / of; i < (w * (part + 1)) / of; i++) for (let j = 0; j < d; j++) q.add("tile", box, (i + j) % 2 ? 0xe6fff6 : 0xb4c8c0, [i - w / 2 + 0.5, 0.02, j - d / 2 + 0.5], [0.99, 0.1, 0.99], [0, 0, 0], 0.5).bright("tile", 1.45);
  // An edge of stone where the yard begins.
  if (part === of - 1) for (let x = -w / 2, i = 0; x < w / 2 - 0.05; i++) { const l = Math.min(w / 2 - x, 0.5 + rand() * 0.3); q.add("rock", box, ROCK[i % 4], [x + l / 2, 0.035, d / 2 + 0.07], [l - 0.02, 0.1, 0.24]); x += l; }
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
const up = new T.Vector3(0, 1, 0);
function rod(q, kind, hex, a, b, r) {
  const d = new T.Vector3(...b).sub(new T.Vector3(...a)), l = d.length(), e = new T.Euler().setFromQuaternion(new T.Quaternion().setFromUnitVectors(up, d.normalize()), "YXZ");
  return q.add(kind, cyl, hex, a.map((v, i) => (v + b[i]) / 2), [r, l, r], [e.x, e.y, e.z]);
}
function pump(q, alone) {
  const cast = 0x3a9a9c, dark = 0x23666c, red = 0xd8472e, pipe = 0x8d9aa2;
  // A round of stone with the old shaft under it.
  for (let i = 0; i < 9; i++) { const a = (i * P * 2) / 9; q.add("rock", box, ROCK[i % 4], [Math.cos(a) * 0.72, 0.1, Math.sin(a) * 0.72], [0.52, 0.2 + (i % 2) * 0.03, 0.34], [0, P / 2 - a, 0]); }
  q.add("rock", cyl, 0xf0eaea, [0, 0.12, 0], [1.3, 0.2, 1.3]).add("shiny", cyl, 0x1d3a44, [0.4, 0.224, 0.34], [0.72, 0.012, 0.6]);
  for (const [y, w, h, hex] of [[0.28, 0.5, 0.1, dark], [0.86, 0.28, 1.1, cast], [0.5, 0.37, 0.08, dark], [1.4, 0.38, 0.1, dark], [1.02, 0.34, 0.05, 0xd8b45a]]) q.add("shiny", cyl, hex, [-0.14, y, -0.12], [w, h, w]);
  q.add("shiny", cone, cast, [-0.14, 1.55, -0.12], [0.36, 0.22, 0.36]);
  rod(q, "shiny", 0xd6dee0, [-0.14, 1.5, -0.12], [-0.14, 1.86, -0.12], 0.05);
  // The long handle towards the yard, the spout and the bucket under it.
  rod(q, "shiny", red, [0.1, 1.86, -0.3], [-0.78, 1.42, 0.38], 0.085).add("shiny", ball, red, [-0.8, 1.41, 0.4], [0.17, 0.17, 0.17]).add("shiny", box, dark, [-0.14, 1.72, -0.12], [0.1, 0.2, 0.1]);
  rod(q, "shiny", cast, [-0.1, 1.2, -0.08], [0.4, 1.12, 0.34], 0.15);
  rod(q, "shiny", cast, [0.4, 1.16, 0.34], [0.42, 0.94, 0.36], 0.15);
  q.wood(cyl, 0xffd8a0, [0.42, 0.42, 0.36], [0.46, 0.4, 0.46], undefined, 1.8).add("shiny", cyl, 0xa8b4ba, [0.42, 0.3, 0.36], [0.485, 0.05, 0.485]).add("shiny", cyl, 0xa8b4ba, [0.42, 0.54, 0.36], [0.485, 0.05, 0.485]).add("shiny", cyl, 0x8fdcf0, [0.42, 0.622, 0.36], [0.42, 0.012, 0.42]);
  // The pipe that brings the water into the house. Nobody stumbles over it.
  if (alone) return;
  rod(q, "shiny", pipe, [0.5, 0.1, 0], [3.46, 0.1, 0], 0.13);
  rod(q, "shiny", pipe, [3.46, 0.1, 0], [3.46, 0.56, 0], 0.13);
  rod(q, "shiny", pipe, [3.46, 0.56, 0], [3.8, 0.56, 0], 0.13);
  for (const x of [1.35, 2.4]) q.add("shiny", cyl, 0x6d7a82, [x, 0.1, 0], [0.2, 0.09, 0.2], [0, 0, P / 2]);
  for (const y of [0.1, 0.56]) q.add("shiny", ball, 0x6d7a82, [3.46, y, 0], [0.2, 0.2, 0.2]);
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
  ...[0, 1, 2, 3].map((i) => ({ x: 7, z: -11 + i * 2, floor: "7:-8", draw: (q) => boards(q.at(7, -8), 8, 8, i, 4) })),
  ...[0, 1, 2].map((i) => ({ x: 12 + i * 2, z: -5, floor: "14:-5", draw: (q) => slabs(q.at(14, -5), 6, 6, i, 3) })),
  ...PLAN.filter((w) => w.type !== "broken").map((w) => ({ ...w, draw: (q) => wall(q.at(w.x, w.z, w.along ? 0 : P / 2), w.type, w.brick, outOf(w), EXTRA[w.x + ":" + w.z]) })),
  ...[[3, -12, -1, -1], [11, -12, 1, -1], [3, -4, -1, 1], [11, -4, 1, 1]].map(([x, z, sx, sz]) => ({ x, z, draw: (q) => corner(q.at(x, z), sx, sz) })),
  ...[[17, -8, 1, -1], [17, -2, 1, 1]].map(([x, z, sx, sz]) => ({ x, z, draw: (q) => quoin(q.at(x, z), sx, sz) })),
];
// Every part has dice of its own: it looks the same whether it is drawn alone or with all the others. And those of the
// yard are not touched: no tree stands elsewhere because the house is another one.
function drawn(list, ground = true) {
  const q = new Site();
  for (const p of list) apart(4100 + Math.round((p.x + 40) * 97 + (p.z + 40) * 31) + (p.floor ? 7 : 0), () => p.draw(q));
  const g = q.kit.mesh();
  // On blue paper there is no ground the light could fall on.
  const glow = q.glow.filter((v) => ground || !v.flat);
  if (glow.length) g.add(lit(glow));
  return g;
}
// A wall that closes one of the two breaches, and the breach itself, around the middle as models.js draws them too.
export const piece = (type, brick) => drawn([{ x: brick ? 17 : 8, z: -4, draw: (q) => wall(q, type, brick, 1) }]);
export function whole(s, brick) { return s.home?.grade ? piece("wood", brick) : houseWall("wood", brick); }

// The pump of the strong house, where the well was.
export const pumped = () => drawn([{ x: 0, z: 0, draw: pump }]);

const scrub = (g) => { g.removeFromParent(); g.traverse((m) => m.isMesh && !m.userData.shared && m.geometry.dispose()); };
// The house in the world. shell: the pieces of the old one, holes: the two broken walls.
export function dwell(root, shell, holes, objects) {
  let own = null, laid = [];
  const well = () => objects.find((o) => o.t === "well");
  function swap(o, g) {
    g.position.copy(o.g.position);
    g.rotation.copy(o.g.rotation);
    root.add(g);
    scrub(o.g);
    o.g = g;
    o.fresh = true;
    return g;
  }
  const renew = (o) => swap(o, piece(o.whole ? "wood" : "broken", o.brick)), dig = () => swap(well(), drawn([{ x: 0, z: 0, draw: pump }]));
  return {
    get own() { return own; },
    // Everything at once: a game that is opened again, and the end of the building.
    wear() {
      if (own) return;
      for (const q of shell) if (q.type !== "broken" && !q.gone) scrub(q.g);
      for (const g of laid) scrub(g);
      laid = [];
      root.add((own = drawn(parts())));
      for (const o of holes) if (!o.fresh) renew(o);
      if (well() && !well().fresh) dig();
    },
    // The same one after the other, from the well across the whole house. Each takes the old piece away and puts the new one
    // there; the last word has wear().
    steps() {
      const all = parts(), drop = (at) => { const q = shell.find((v) => v.type !== "broken" && !v.gone && v.x + ":" + v.z === at); if (q) { q.gone = true; scrub(q.g); } };
      // An old floor goes together with the last strip of the new one.
      const lay = (p) => () => { p.done = true; if (!p.floor || all.every((v) => v.floor !== p.floor || v.done)) drop(p.floor || p.x + ":" + p.z); const g = drawn([p]); root.add(g); laid.push(g); return g; };
      return [...all.map((p) => ({ ...p, put: lay(p) })), ...holes.map((o) => ({ x: o.x, z: o.z, put: () => renew(o) })), ...(well() ? [{ x: well().x, z: well().z, put: dig }] : [])];
    },
  };
}
// The house by itself, for the pictures in the window.
export function model(grade, mended = []) {
  const g = new T.Group(), shut = (w) => mended.includes(w.x + ":" + w.z);
  if (grade) {
    g.add(drawn(parts(), false));
    for (const w of PLAN) if (w.type === "broken") { const m = piece(shut(w) ? "wood" : "broken", w.brick); m.position.set(w.x, 0, w.z); m.rotation.y = w.along ? 0 : P / 2; g.add(m); }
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

// Pictures for the board with the plans: the house as it is now and as it could be, the pump, and the face of somebody.
// shoot: takes a picture of a thing, cam: the camera it takes it with.
export function createViews(shoot, cam) {
  const seen = {};
  function take(id, g, w, h, frame) {
    const c = document.createElement("canvas"), { far } = cam;
    // A house is further away than the things this camera is made for.
    cam.far = 80;
    shoot(g, c, w, h, frame);
    cam.far = far;
    dispose(g);
    return (seen[id] = c.toDataURL());
  }
  // From where he sees it in the game as well. far: how far away, so that all of it is in the picture.
  const from = (x, y, z, far) => () => { cam.position.set(x + 0.349 * far, y + 0.8 * far, z + 0.488 * far); cam.lookAt(x, y, z); };
  return {
    house(grade, mended) { const id = "house" + grade + mended; return seen[id] || take(id, model(grade, mended), 640, 640, from(10, 0.15, -6.5, 37.4)); },
    manor() { return seen.manor || take("manor", model(1), 200, 200, from(10, 0.15, -6.5, 38)); },
    pump() { return seen.pump || take("pump", drawn([{ x: 0, z: 0, draw: (q) => pump(q, true) }]), 200, 200, () => { cam.position.set(3.2, 4.3, 5.6); cam.lookAt(0, 0.78, 0); }); },
    face(k) {
      if (seen["face" + k]) return seen["face" + k];
      // The real ones have no such big heads: nearer to them, whoever is small is looked at from lower down.
      const real = living(FACES[k]), y = real?.g.scale.y;
      return take("face" + k, (real || human(FACES[k])).g, 200, 200, () => { if (real) { cam.position.set(0.52, 1.7 * y, 1.5); cam.lookAt(0, 1.6 * y, 0); } else { cam.position.set(0.5, 1.72, 2.1); cam.lookAt(0, 1.52, 0); } });
    },
  };
}
