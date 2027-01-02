// The big places are drawn in batches: one material for everything solid, one for cut out leaves
// and signs, one for stains and one for glass. A batch is split into squares, so the camera skips
// what it cannot see.
import * as T from "three";
import tiles from "./tiles.json";
import decor from "./decor.json";
import { rand } from "./dice.js";
import { SHEET, STENCILS, letter } from "./stencils.js";
import { around, plainer, slim, spare, swell } from "./spare.js";

const SQUARE = 16;
// Size of one repeat in the world, roughness, and whether the grain follows the long side.
const LAYER = {
  plain: [3, 0.85], bark: [1.4, 1, 1], rock: [2.4, 0.95], wood: [1.7, 0.9, 1], canvas: [1.8, 1], metal: [2.6, 0.55], brick: [2, 0.95], plaster: [3.6, 0.95],
  siding: [2.2, 0.85], plank: [1.7, 0.9], floor: [2.4, 0.6], grain: [1.5, 0.8, 1], shingle: [2.4, 0.95], claytile: [2.6, 0.85], sheet: [2.2, 0.5], concrete: [3.6, 0.95],
  tile: [1.6, 0.35], checker: [3.2, 0.42], terrazzo: [2, 0.4], stripes: [1.8, 0.9], damask: [1.5, 0.9], fabric: [1.4, 1], rug: [1, 1], paving: [2.4, 0.9],
  asphalt: [5, 0.95], dirt: [4, 1], straw: [1.6, 1], gravel: [2.4, 1], herring: [2.2, 0.55], drape: [1.1, 1], plaid: [1, 1], leafage: [1.3, 0.95],
};
export const tileOf = (name) => ({ layer: tiles.names.indexOf(name), size: LAYER[name][0] });
// Walls sink to this height. Whatever starts above it vanishes with them.
export const LOW = 0.95;
const FLAG = { "~": "turn", "*": "shine", "!": "glow" };
const kinds = new Map();
// "~plank" turns the picture by 90 degrees, "*plain" shines like paint, "!plain" gives light.
function kind(name) {
  let k = kinds.get(name);
  if (!k) {
    k = { turn: false, shine: false, glow: false };
    let n = name;
    while (FLAG[n[0]]) { k[FLAG[n[0]]] = true; n = n.slice(1); }
    const layer = tiles.names.indexOf(n);
    if (layer < 0) throw new Error("No surface " + name);
    Object.assign(k, { size: LAYER[n][0], auto: !!LAYER[n][2], code: layer + (k.shine ? 32 : 0) + (k.glow ? 64 : 0) });
    kinds.set(name, k);
  }
  return k;
}
const tones = new Map(), tint = new T.Color();
function tone(hex) {
  let t = tones.get(hex);
  if (!t) { tint.setHex(hex); tones.set(hex, (t = [tint.r, tint.g, tint.b])); }
  return t;
}
// Stencilled words have a picture of their own: it lies two pictures further to the right.
const rect = (name) => {
  const w = STENCILS[name];
  if (w) return [2 + w[0] / SHEET[0], 1 - (w[1] + w[3]) / SHEET[1], 2 + (w[0] + w[2]) / SHEET[0], 1 - w[1] / SHEET[1]];
  const r = decor.rects[name];
  if (!r) throw new Error("No picture " + name);
  return [r[0] / decor.w, 1 - (r[1] + r[3]) / decor.h, (r[0] + r[2]) / decor.w, 1 - r[1] / decor.h];
};
export const shape = (name) => { const r = STENCILS[name] || decor.rects[name]; return r[2] / r[3]; };

// What is smaller than a hand, or lies on the ground, throws no shadow: in metres.
const HAND = 0.13, FLAT = 0.07, slight = { before: (r, o, c, s, g) => void (g.drawRange.count = g.userData.cast), after: (r, o, c, s, g) => void (g.drawRange.count = Infinity) };
class Buffer {
  v = 0;
  i = 0;
  // From which corner to which one something is drawn that throws no shadow, one after the other.
  shy = [];
  constructor(n = 1536) { this.room = n; this.pos = new Float32Array(n * 3); this.nor = new Int8Array(n * 4); this.uv = new Float32Array(n * 2); this.tint = new Uint8Array(n * 4); this.part = new Uint8Array(n * 4); this.idx = new Uint32Array(n * 2); }
  need(v, i) {
    if (this.v + v > this.room) {
      this.room = Math.max(this.room * 2, this.v + v);
      for (const [k, size] of [["pos", 3], ["nor", 4], ["uv", 2], ["tint", 4], ["part", 4]]) { const a = new this[k].constructor(this.room * size); a.set(this[k]); this[k] = a; }
    }
    if (this.i + i > this.idx.length) { const a = new Uint32Array(Math.max(this.idx.length * 2, this.i + i)); a.set(this.idx); this.idx = a; }
  }
  geometry() {
    const g = new T.BufferGeometry(), n = this.v;
    g.setAttribute("position", new T.BufferAttribute(this.pos.slice(0, n * 3), 3));
    g.setAttribute("normal", new T.BufferAttribute(this.nor.slice(0, n * 4), 4, true));
    g.setAttribute("uv", new T.BufferAttribute(this.uv.slice(0, n * 2), 2));
    g.setAttribute("tint", new T.BufferAttribute(this.tint.slice(0, n * 4), 4, true));
    g.setAttribute("part", new T.BufferAttribute(this.part.slice(0, n * 4), 4));
    let idx = this.idx.slice(0, this.i);
    // All that throws a shadow comes first: for the shadow only that much of it is drawn. where: to which places a piece has gone.
    if (this.shy.length) {
      const gaps = [], from = this.idx, all = this.i;
      for (let k = 0; k < this.shy.length; k += 2) { const a = this.shy[k], b = this.shy[k + 1]; if (gaps.length && gaps.at(-1)[1] === a) gaps.at(-1)[1] = b; else gaps.push([a, b]); }
      const runs = [], rest = []; let end = 0, at = 0;
      for (const [a, b] of gaps) { if (a > end) runs.push([end, a]); rest.push([a, b]); end = b; }
      if (end < all) runs.push([end, all]);
      g.userData.cast = runs.reduce((v, [a, b]) => v + b - a, 0);
      idx = new Uint32Array(all);
      const list = [...runs, ...rest].map(([a, b]) => { const to = at; idx.set(from.subarray(a, b), to); at += b - a; return [a, b, to]; });
      g.userData.where = (a, b) => list.filter(([p, q]) => p < b && q > a).map(([p, q, to]) => [to + Math.max(a, p) - p, to + Math.min(b, q) - p]);
    }
    g.setIndex(new T.BufferAttribute(n < 65536 ? new Uint16Array(idx) : idx, 1));
    g.computeBoundingSphere();
    return g;
  }
}

const FACES = [
  [[1, 0, 0], [0, 0, -1], [0, 1, 0], 2, 1], [[-1, 0, 0], [0, 0, 1], [0, 1, 0], 2, 1],
  [[0, 1, 0], [1, 0, 0], [0, 0, -1], 0, 2], [[0, -1, 0], [1, 0, 0], [0, 0, 1], 0, 2],
  [[0, 0, 1], [1, 0, 0], [0, 1, 0], 0, 1], [[0, 0, -1], [-1, 0, 0], [0, 1, 0], 0, 1],
];
const spin = (rx, ry, rz) => {
  // The same order as everywhere else in the game: Y, then X, then Z.
  const a = Math.cos(rx), b = Math.sin(rx), c = Math.cos(ry), d = Math.sin(ry), e = Math.cos(rz), f = Math.sin(rz);
  return [c * e + d * f * b, d * e * b - c * f, a * d, a * f, a * e, -b, c * f * b - d * e, d * f + c * e * b, a * c];
};
const ID = [1, 0, 0, 0, 1, 0, 0, 0, 1];

export class Batch {
  squares = new Map();
  built = 0;
  frames = [];
  R = ID; X = 0; Y = 0; Z = 0; K = 1;
  square = SQUARE; part = 0; hung = 0; dark = 1; vary = 0; name = ""; tall = false; over = 0;
  // shy: small things in it throw no shadow. For a drawing whose corners nobody counts afterwards.
  shy = false;
  // `room` hides a thing until its room is open, `veil` marks the dark that lies over closed rooms,
  // `base` is the height of the storey that is being built.
  // `square`: how many metres one square of the drawing is wide.
  // `split`: a storey so big that the camera should skip what it cannot see: its group is cut into squares as well.
  room = 0; veil = 0; base = 0; sinks = 0; split = false;

  // Where the next pieces go: position, turn, height, scale.
  at(x, z, turn = 0, y = 0, k = 1) {
    this.R = turn ? spin(0, turn, 0) : ID;
    this.X = x; this.Y = y + this.base; this.Z = z; this.K = k;
    return this;
  }
  // A frame inside the current one, for things that lean or hang.
  frame(x, y, z, rx, ry, rz, draw, k = 1) {
    const old = [this.R, this.X, this.Y, this.Z, this.K], A = this.R, B = spin(rx, ry, rz), K = this.K;
    this.X += (A[0] * x + A[1] * y + A[2] * z) * K; this.Y += (A[3] * x + A[4] * y + A[5] * z) * K; this.Z += (A[6] * x + A[7] * y + A[8] * z) * K;
    this.R = [0, 1, 2].flatMap((r) => [0, 1, 2].map((c) => A[r * 3] * B[c] + A[r * 3 + 1] * B[c + 3] + A[r * 3 + 2] * B[c + 6]));
    this.K = K * k;
    draw(this);
    [this.R, this.X, this.Y, this.Z, this.K] = old;
    return this;
  }
  // Everything drawn inside belongs to a wall that can sink (`part`) or to a roof that can vanish (`name`).
  on(o, draw) {
    const old = [this.part, this.hung, this.name, this.tall, this.dark, this.vary, this.room, this.veil, this.sinks];
    Object.assign(this, o);
    draw(this);
    [this.part, this.hung, this.name, this.tall, this.dark, this.vary, this.room, this.veil, this.sinks] = old;
    return this;
  }
  // Drawn and thrown away: the dice fall as if it stood there, and so nothing else moves.
  unseen(draw) { const kept = this.squares; this.squares = new Map(); draw(this); this.squares = kept; return this; }
  buffer(type, low = 0) {
    this.over = this.veil ? 2 : this.hung || (this.part && !this.sinks && this.Y - this.base + low * this.K > LOW - 0.12) ? 1 : 0;
    if (type === "solid" && this.tall && (!this.name || this.name === "view" || this.name.startsWith("lvl:"))) type = "tall";
    const key = this.name && !(this.split && this.name.startsWith("lvl:")) ? this.name : (this.name && this.name + "@") + Math.floor(this.X / this.square) + "," + Math.floor(this.Z / this.square);
    let s = this.squares.get(key);
    if (!s) this.squares.set(key, (s = { name: this.name }));
    return (s[type] ??= new Buffer());
  }
  paint(hex, k = 1) {
    const t = tone(hex), v = this.dark * k * (this.vary ? 1 + (rand() - 0.5) * this.vary : 1);
    return [t[0] * v, t[1] * v, t[2] * v];
  }
  // One vertex in the current frame.
  vert(q, x, y, z, nx, ny, nz, u, v, c, code, k = 1, size = 0) {
    const n = q.v++, R = this.R, K = this.K, p = n * 3, w = n * 4;
    q.pos[p] = this.X + (R[0] * x + R[1] * y + R[2] * z) * K;
    q.pos[p + 1] = this.Y + (R[3] * x + R[4] * y + R[5] * z) * K;
    q.pos[p + 2] = this.Z + (R[6] * x + R[7] * y + R[8] * z) * K;
    q.nor[w] = (R[0] * nx + R[1] * ny + R[2] * nz) * 127;
    q.nor[w + 1] = (R[3] * nx + R[4] * ny + R[5] * nz) * 127;
    q.nor[w + 2] = (R[6] * nx + R[7] * ny + R[8] * nz) * 127;
    q.uv[n * 2] = u;
    q.uv[n * 2 + 1] = v;
    // Colours are stored as square roots: dark tones keep their steps.
    for (let i = 0; i < 3; i++) q.tint[w + i] = Math.min(255, Math.sqrt(Math.max(0, c[i] * k)) * 255 + 0.5);
    q.tint[w + 3] = code;
    q.part[w] = this.part;
    q.part[w + 1] = this.over;
    q.part[w + 2] = this.part ? Math.min(255, size * 32) : 0;
    q.part[w + 3] = this.room;
    return n;
  }
  // from: where in the index the piece begins that has just been drawn, size: how large it is, top: how high it reaches.
  cast(q, from, size, top) { if (this.shy && q.i > from && (size * this.K < HAND || this.Y - this.base + top * this.K < FLAT)) q.shy.push(from, q.i); }
  fan(q, a, n) { for (let i = 2; i < n; i++) { q.idx[q.i++] = a; q.idx[q.i++] = a + i - 1; q.idx[q.i++] = a + i; } }

  // Box standing on y, turned around its middle.
  box(m, hex, x, y, z, w, h, d, rx = 0, ry = 0, rz = 0) {
    const k = kind(m), q = this.buffer("solid", y), c = this.paint(hex), turned = rx || ry || rz, M = turned ? spin(rx, ry, rz) : ID, half = [w / 2, h / 2, d / 2], mid = [x, y + h / 2, z], low = this.Y - this.base + y * this.K < 0.35;
    q.need(24, 36);
    // Seen from far away a sheet has two sides and no rim, and of the end of a thin bar nothing is to be seen.
    const few = spare(), from = q.i, thin = few ? half.map((v) => v * this.K < 0.007) : null, sheet = few && thin.filter(Boolean).length === 1 ? thin.indexOf(true) : -1;
    for (let f = 0; f < 6; f++) {
      if (f === 3 && low && (few ? !rx && !rz : !turned)) continue;
      const [n, U, V, ua, va] = FACES[f], hu = half[ua], hv = half[va], hn = half[f >> 1];
      if (few && (sheet < 0 ? hu * this.K < 0.016 && hv * this.K < 0.016 : f >> 1 !== sheet)) continue;
      const a = q.v, flip = k.turn || (k.auto && hu > hv * 1.05);
      for (let i = 0; i < 4; i++) {
        const su = i === 1 || i === 2 ? hu : -hu, sv = i > 1 ? hv : -hv, px = n[0] * hn + U[0] * su + V[0] * sv, py = n[1] * hn + U[1] * su + V[1] * sv, pz = n[2] * hn + U[2] * su + V[2] * sv;
        const tu = (mid[ua] + [px, py, pz][ua]) / k.size, tv = (mid[va] + [px, py, pz][va]) / k.size, shade = f === 3 ? 0.6 : f !== 2 && i < 2 && low ? 0.8 : 1;
        this.vert(q, x + M[0] * px + M[1] * py + M[2] * pz, mid[1] + M[3] * px + M[4] * py + M[5] * pz, z + M[6] * px + M[7] * py + M[8] * pz,
          M[0] * n[0] + M[1] * n[1] + M[2] * n[2], M[3] * n[0] + M[4] * n[1] + M[5] * n[2], M[6] * n[0] + M[7] * n[1] + M[8] * n[2], flip ? tv : tu, flip ? tu : tv, c, k.code, shade, k.size);
      }
      this.fan(q, a, 4);
    }
    this.cast(q, from, Math.max(w, h, d), y + h);
    return this;
  }
  // Box between two points, for beams, rails and braces.
  bar(m, hex, x1, y1, z1, x2, y2, z2, w, h = w) {
    const dx = x2 - x1, dy = y2 - y1, dz = z2 - z1, l = Math.hypot(dx, dy, dz);
    return this.box(m, hex, (x1 + x2) / 2, (y1 + y2) / 2 - h / 2, (z1 + z2) / 2, w, h, l, -Math.asin(dy / l), Math.atan2(dx, dz), 0);
  }
  // Box with rounded edges: cushions, mattresses, car parts.
  soft(m, hex, x, y, z, w, h, d, r = 0.06, rx = 0, ry = 0, rz = 0) {
    // An edge as narrow as a finger looks like a sharp one from there, and what it stands on is straight.
    const few = spare(), flat = few && !rx && !rz && this.Y - this.base + y * this.K < 0.35;
    if (few && Math.min(r, w * 0.45, h * 0.45, d * 0.45) * this.K < 0.028) return this.box(m, hex, x, y, z, w, h, d, rx, ry, rz);
    const k = kind(m), q = this.buffer("solid", y), c = this.paint(hex), M = rx || ry || rz ? spin(rx, ry, rz) : ID, H = [w / 2, h / 2, d / 2], my = y + h / 2, a = q.v;
    r = Math.min(r, H[0] * 0.9, H[1] * 0.9, H[2] * 0.9);
    q.need(24, 132);
    const from = q.i;
    // Three vertices in every corner, one for each face that meets there.
    for (let i = 0; i < 8; i++) for (let f = 0; f < 3; f++) {
      const s = [i & 1 ? 1 : -1, i & 2 ? 1 : -1, i & 4 ? 1 : -1], p = s.map((v, j) => v * (H[j] - (j === f || (flat && j === 1 && v < 0) ? 0 : r))), n = [0, 0, 0];
      n[f] = s[f];
      const u = f === 0 ? p[2] : p[0], v = f === 1 ? p[2] : p[1], flip = k.turn || (k.auto && (f === 0 ? H[2] > H[1] : f === 1 ? H[0] > H[2] : H[0] > H[1]));
      const tu = (u + (f === 0 ? z : x)) / k.size, tv = (v + (f === 1 ? z : my)) / k.size;
      this.vert(q, x + M[0] * p[0] + M[1] * p[1] + M[2] * p[2], my + M[3] * p[0] + M[4] * p[1] + M[5] * p[2], z + M[6] * p[0] + M[7] * p[1] + M[8] * p[2],
        M[0] * n[0] + M[1] * n[1] + M[2] * n[2], M[3] * n[0] + M[4] * n[1] + M[5] * n[2], M[6] * n[0] + M[7] * n[1] + M[8] * n[2], flip ? tv : tu, flip ? tu : tv, c, k.code, s[1] < 0 ? 0.78 : 1, k.size);
    }
    const id = (i, f) => a + i * 3 + f, tri = (A, B, C, out) => { q.idx[q.i++] = A; q.idx[q.i++] = out ? B : C; q.idx[q.i++] = out ? C : B; };
    for (let f = 0; f < 3; f++) {
      const u = 1 << ((f + 1) % 3), v = 1 << ((f + 2) % 3), n = 1 << f;
      for (const s of [0, n]) { if (flat && f === 1 && !s) continue; tri(id(s, f), id(s | u, f), id(s | u | v, f), !!s); tri(id(s, f), id(s | u | v, f), id(s | v, f), !!s); }
      // The edge that runs along axis f joins the two other faces.
      const g = (f + 1) % 3, h2 = (f + 2) % 3;
      for (const su of [0, u]) for (const sv of [0, v]) {
        const e = su | sv, out = !!su === !!sv;
        if (flat && f !== 1 && !(e & 2)) continue;
        tri(id(e, g), id(e | n, g), id(e | n, h2), !out); tri(id(e, g), id(e | n, h2), id(e, h2), !out);
      }
    }
    for (let i = 0; i < 8; i++) if (!flat || i & 2) tri(id(i, 0), id(i, 1), id(i, 2), (((i & 1) + ((i >> 1) & 1) + (i >> 2)) & 1) === 1);
    this.cast(q, from, Math.max(w, h, d), y + h);
    return this;
  }
  // Round bodies: pairs of radius and height, turned around the upright axis.
  lathe(m, hex, pts, x, y, z, n = 12, rx = 0, ry = 0, rz = 0, sx = 1, sz = 1) {
    const k = kind(m), q = this.buffer("solid", y), c = this.paint(hex), M = rx || ry || rz ? spin(rx, ry, rz) : ID, low = this.Y - this.base + y * this.K < 0.35, few = spare(), from = q.i;
    if (few) {
      const own = Math.min(n, around(Math.max(...pts.map((p) => p[0])) * this.K * Math.max(sx, sz))), f = swell(own, n);
      pts = plainer(pts, 0.008 / this.K).map(([r, h]) => [r * f, h]);
      n = own;
      // What it stands on nobody sees.
      if (low && M === ID && pts.length > 2 && pts[0][0] < 1e-4 && Math.abs(pts[1][1] - pts[0][1]) < pts[1][0] * 0.1) pts = pts.slice(1);
    }
    q.need((n + 1) * 2 * pts.length, n * 6 * pts.length);
    const wide = Math.max(...pts.map((p) => p[0])), turns = Math.max(1, Math.round((wide * 6.283) / k.size));
    let run = 0;
    for (let i = 0; i < pts.length - 1; i++) {
      const [r1, y1] = pts[i], [r2, y2] = pts[i + 1], dr = r2 - r1, dy = y2 - y1, l = Math.hypot(dr, dy) || 1, a = q.v;
      // Neighbours with a small angle between them share a soft edge.
      const soft = (j, own) => { const p = pts[j], s = pts[j + 1]; if (!p || !s) return own; const ex = s[0] - p[0], ey = s[1] - p[1], e = Math.hypot(ex, ey) || 1, nx = ey / e, ny = -ex / e; return own[0] * nx + own[1] * ny > 0.72 ? [own[0] + nx, own[1] + ny] : own; };
      const own = [dy / l, -dr / l], A = soft(i - 1, own), B = soft(i + 1, own), al = Math.hypot(...A), bl = Math.hypot(...B), flat = Math.abs(dy) < Math.abs(dr) * 0.2;
      // A lid needs no middle.
      if (few && flat && A === own && B === own && Math.min(r1, r2) < 1e-4 && Math.abs(dy) * this.K < 0.01) {
        const up = r2 < r1, r = up ? r1 : r2, h = up ? y1 : y2;
        for (let j = 0; j < n; j++) { const t = ((up ? j : n - j) / n) * 6.28319, px = Math.sin(t) * r * sx, pz = Math.cos(t) * r * sz, ny = own[1], U = (x + px) / k.size, V = (z + pz) / k.size; this.vert(q, x + M[0] * px + M[1] * h + M[2] * pz, y + M[3] * px + M[4] * h + M[5] * pz, z + M[6] * px + M[7] * h + M[8] * pz, M[1] * ny, M[4] * ny, M[7] * ny, k.turn ? V : U, k.turn ? U : V, c, k.code, low && h < 0.02 ? 0.8 : 1); }
        this.fan(q, a, n);
        run += l;
        continue;
      }
      for (let j = 0; j <= n; j++) {
        const t = (j / n) * 6.28319, s = Math.sin(t), o = Math.cos(t);
        for (const [r, h, N, L, v] of [[r1, y1, A, al, run], [r2, y2, B, bl, run + l]]) {
          const px = s * r * sx, py = h, pz = o * r * sz, nx = (s * N[0]) / L, ny = N[1] / L, nz = (o * N[0]) / L, U = flat ? (x + px) / k.size : (j / n) * turns, V = flat ? (z + pz) / k.size : (y + v) / k.size;
          this.vert(q, x + M[0] * px + M[1] * py + M[2] * pz, y + M[3] * px + M[4] * py + M[5] * pz, z + M[6] * px + M[7] * py + M[8] * pz,
            M[0] * nx + M[1] * ny + M[2] * nz, M[3] * nx + M[4] * ny + M[5] * nz, M[6] * nx + M[7] * ny + M[8] * nz, k.turn ? V : U, k.turn ? U : V, c, k.code, low && h < 0.02 ? 0.8 : 1);
        }
        if (j < n) { const p = a + j * 2; if (r1 > 1e-4) { q.idx[q.i++] = p; q.idx[q.i++] = p + 2; q.idx[q.i++] = p + 1; } if (r2 > 1e-4) { q.idx[q.i++] = p + 1; q.idx[q.i++] = p + 2; q.idx[q.i++] = p + 3; } }
      }
      run += l;
    }
    if (this.shy) { const hs = pts.map((p) => p[1]), high = Math.max(...hs); this.cast(q, from, Math.max(wide * 2 * Math.max(sx, sz), high - Math.min(...hs)), M === ID ? y + high : 9); }
    return this;
  }
  // Cylinder standing on y; turned ones turn around their middle.
  cyl(m, hex, x, y, z, r, h, n = 10, top = r, rx = 0, ry = 0, rz = 0) {
    if (!(rx || ry || rz)) return this.lathe(m, hex, [[r, 0], [top, h], [0, h]], x, y, z, n);
    return this.lathe(m, hex, [[0, -h / 2], [r, -h / 2], [top, h / 2], [0, h / 2]], x, y + h / 2, z, n, rx, ry, rz);
  }
  // Round bar between two points.
  rod(m, hex, x1, y1, z1, x2, y2, z2, r, n = 6, r2 = r) {
    const dx = x2 - x1, dy = y2 - y1, dz = z2 - z1, l = Math.hypot(dx, dy, dz);
    return this.lathe(m, hex, [[0, 0], [r, 0], [r2, l], [0, l]], x1, y1, z1, n, Math.acos(Math.max(-1, Math.min(1, dy / l))), Math.atan2(dx, dz), 0);
  }
  ball(m, hex, x, y, z, w, h = w, d = w, n = 10, rows = 6) {
    const pts = [];
    if (spare()) { const own = Math.min(rows, Math.max(2, Math.round(Math.max(4, around(Math.max(h, Math.max(w, d) * 0.7) * this.K)) / 2))); h *= swell(own * 2, rows * 2); rows = own; }
    for (let i = 0; i <= rows; i++) { const a = (i / rows) * Math.PI; pts.push([Math.sin(a) * w, -Math.cos(a) * h]); }
    return this.lathe(m, hex, pts, x, y, z, n, 0, 0, 0, 1, d / w);
  }
  ring(m, hex, x, y, z, R, r, rx = 0, ry = 0, rz = 0, n = 16, k = 7) {
    const pts = [];
    if (spare()) { const own = Math.min(k, Math.max(3, around(r * this.K))); r *= swell(own, k); k = own; }
    for (let i = 0; i <= k; i++) { const a = (i / k) * 6.28319 - Math.PI / 2; pts.push([R + Math.cos(a) * r, Math.sin(a) * r]); }
    return this.lathe(m, hex, pts, x, y, z, n, rx, ry, rz);
  }
  // Flat polygon; `ua` and `va` say which axes carry the picture, `up` = -1 turns it over.
  face(m, hex, pts, ua = 0, va = 1, k = 1, up = 1) {
    const t = kind(m), q = this.buffer("solid", Math.min(...pts.map((v) => v[1]))), c = this.paint(hex, k), n = pts.length, a = q.v, [p, r, s] = pts;
    const e = [r[0] - p[0], r[1] - p[1], r[2] - p[2]], f = [s[0] - p[0], s[1] - p[1], s[2] - p[2]], N = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]], l = Math.hypot(...N) || 1;
    q.need(n, (n - 2) * 3);
    // On a slope the picture keeps its size along the slope.
    const steep = (ax) => (ax === 1 ? 1 : 1 / Math.max(0.3, Math.sqrt(Math.max(0, 1 - (N[ax] / l) ** 2))));
    for (const v of pts) { const u = (v[ua] * steep(ua)) / t.size, w = (v[va] * steep(va) * up) / t.size; this.vert(q, v[0], v[1], v[2], N[0] / l, N[1] / l, N[2] / l, t.turn ? w : u, t.turn ? u : w, c, t.code, 1, va === 1 ? t.size : 0); }
    this.fan(q, a, n);
    return this;
  }
  // Skin over a row of rings with the same number of points: cars, boats, hulls.
  loft(m, hex, rings, { closed = true, caps = true, crease = 0.6 } = {}) {
    const k = kind(m), q = this.buffer("solid"), c = this.paint(hex), n = rings[0].length, cols = closed ? n : n - 1, normals = [];
    const cross = (a, b, d) => { const e = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], f = [d[0] - a[0], d[1] - a[1], d[2] - a[2]], N = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]], l = Math.hypot(...N) || 1; return N.map((v) => v / l); };
    for (let i = 0; i < rings.length - 1; i++) { normals.push([]); for (let j = 0; j < cols; j++) normals[i].push(cross(rings[i][j], rings[i + 1][(j + 1) % n], rings[i + 1][j]).map((v, x) => v + cross(rings[i][j], rings[i][(j + 1) % n], rings[i + 1][(j + 1) % n])[x])); }
    const at = (i, j, own) => { const s = [...own]; for (const [a, b] of [[i, j], [i - 1, j], [i, j - 1], [i - 1, j - 1]]) { const N = normals[a]?.[closed ? (b + n) % n : b]; if (N && N !== own) { const d = (N[0] * own[0] + N[1] * own[1] + N[2] * own[2]) / (Math.hypot(...N) * Math.hypot(...own) || 1); if (d > crease) for (let x = 0; x < 3; x++) s[x] += N[x]; } } const l = Math.hypot(...s) || 1; return s.map((v) => v / l); };
    q.need((rings.length - 1) * cols * 4 + n * 2, (rings.length - 1) * cols * 6 + n * 6);
    for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < cols; j++) {
      const own = normals[i][j], J = (j + 1) % n, a = q.v;
      for (const [r, s, p] of [[i, j, rings[i][j]], [i, j + 1, rings[i][J]], [i + 1, j + 1, rings[i + 1][J]], [i + 1, j, rings[i + 1][j]]]) { const N = at(r, s, own), side = Math.abs(N[1]) < 0.6; this.vert(q, ...p, ...N, p[2] / k.size, (side ? p[1] : p[0]) / k.size, c, k.code, 1); }
      this.fan(q, a, 4);
    }
    if (caps) for (const [r, back] of [[rings[0], false], [rings.at(-1), true]]) {
      const pts = back ? r : [...r].reverse(), N = cross(pts[0], pts[1], pts[2]), a = q.v;
      for (const p of pts) this.vert(q, ...p, ...N, p[0] / k.size, p[1] / k.size, c, k.code, 1);
      this.fan(q, a, n);
    }
    return this;
  }
  // Any geometry of three.js, for the odd shape.
  geo(m, hex, g, x = 0, y = 0, z = 0, s = [1, 1, 1], rx = 0, ry = 0, rz = 0, uv = 1) {
    if (spare()) g = slim(g, s.map((v) => v * this.K));
    const k = kind(m), q = this.buffer("solid"), c = this.paint(hex), M = rx || ry || rz ? spin(rx, ry, rz) : ID, P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, a = q.v, I = g.index;
    q.need(P.count, I ? I.count : P.count);
    for (let i = 0; i < P.count; i++) {
      const px = P.getX(i) * s[0], py = P.getY(i) * s[1], pz = P.getZ(i) * s[2];
      let nx = N.getX(i) / s[0], ny = N.getY(i) / s[1], nz = N.getZ(i) / s[2];
      const l = Math.hypot(nx, ny, nz) || 1;
      nx /= l; ny /= l; nz /= l;
      this.vert(q, x + M[0] * px + M[1] * py + M[2] * pz, y + M[3] * px + M[4] * py + M[5] * pz, z + M[6] * px + M[7] * py + M[8] * pz, M[0] * nx + M[1] * ny + M[2] * nz, M[3] * nx + M[4] * ny + M[5] * nz, M[6] * nx + M[7] * ny + M[8] * nz, U ? U.getX(i) * uv : 0, U ? U.getY(i) * uv : 0, c, k.code);
    }
    for (let i = 0; i < (I ? I.count : P.count); i++) q.idx[q.i++] = a + (I ? I.getX(i) : i);
    return this;
  }

  // Cut out picture, standing on y and looking along +z. `sway`: how much its top gives way when it is touched.
  card(name, hex, x, y, z, w, h, turn = 0, { sway = 0, lean = 0, up = 0, flip = false, glow = 0, roll = 0, part } = {}) {
    const q = this.buffer("cut", y), c = this.paint(hex), r = part ? this.piece(rect(name), part) : rect(name), M = spin(lean, turn, roll), a = q.v;
    q.need(4, 6);
    const n = [M[2] * (1 - up), M[5] * (1 - up) + up, M[8] * (1 - up)], l = Math.hypot(...n) || 1;
    for (let i = 0; i < 4; i++) {
      const px = i === 1 || i === 2 ? w / 2 : -w / 2, py = i > 1 ? h : 0, move = py ? sway : 0;
      this.vert(q, x + M[0] * px + M[1] * py, y + M[3] * px + M[4] * py, z + M[6] * px + M[7] * py, n[0] / l, n[1] / l, n[2] / l, (px > 0) !== flip ? r[2] : r[0], py ? r[3] : r[1], c, glow ? 128 + glow * 127 : 1 + move * 120, py || !sway ? 1 : 0.6);
    }
    this.fan(q, a, 4);
    return this;
  }
  piece(r, [a, b, c, d]) { const w = r[2] - r[0], h = r[3] - r[1]; return [r[0] + w * a, r[1] + h * b, r[0] + w * c, r[1] + h * d]; }
  // Plant made of crossing cards.
  plant(name, hex, x, z, w, h, turn = rand() * 3, n = 2, sway = 0.5, y = 0) {
    for (let i = 0; i < n; i++) this.card(name, hex, x, y, z, w, h, turn + (i * Math.PI) / n, { sway, up: 0.75, flip: rand() < 0.5 });
    return this;
  }
  // Leaves scattered around a point, each card with its own tilt.
  tuft(name, hex, x, y, z, w, h = w, n = 3, sway = 0.2) {
    for (let i = 0; i < n; i++) {
      const q = this.buffer("cut"), c = this.paint(hex), r = rect(name), M = spin((rand() - 0.5) * 2.4, rand() * 6.3, rand() * 6.3), a = q.v;
      q.need(4, 6);
      for (let j = 0; j < 4; j++) {
        const px = ((j === 1 || j === 2 ? 1 : -1) * w) / 2, py = ((j > 1 ? 1 : -1) * h) / 2, dx = M[0] * px + M[1] * py, dy = M[3] * px + M[4] * py, dz = M[6] * px + M[7] * py, l = Math.hypot(dx, dy + h * 0.45, dz) || 1;
        this.vert(q, x + dx, y + dy, z + dz, dx / l, (dy + h * 0.45) / l, dz / l, j === 1 || j === 2 ? r[2] : r[0], j > 1 ? r[3] : r[1], c, 1 + sway * 120, 0.86 + (dy / h) * 0.3);
      }
      this.fan(q, a, 4);
    }
    return this;
  }
  // Leaves that cover a round body: the card looks along `dir`, its light comes from the middle `mid`.
  leaf(name, hex, x, y, z, [nx, ny, nz], size, mid, sway = 0.12, k = 1) {
    const q = this.buffer("cut"), c = this.paint(hex), r = rect(name), l = Math.hypot(nx, nz), ux = l > 0.05 ? nz / l : 1, uz = l > 0.05 ? -nx / l : 0, v = [ny * uz, nz * ux - nx * uz, -ny * ux], t = rand() * 6.3, s = (Math.sin(t) * size) / 2, o = (Math.cos(t) * size) / 2, a = q.v;
    const U = [ux * o + v[0] * s, v[1] * s, uz * o + v[2] * s], V = [v[0] * o - ux * s, v[1] * o, v[2] * o - uz * s];
    q.need(4, 6);
    for (let i = 0; i < 4; i++) {
      const p = i === 1 || i === 2 ? 1 : -1, w = i > 1 ? 1 : -1, dx = x + U[0] * p + V[0] * w, dy = y + U[1] * p + V[1] * w, dz = z + U[2] * p + V[2] * w, ex = dx - mid[0], ey = dy - mid[1] + size * 0.35, ez = dz - mid[2], e = Math.hypot(ex, ey, ez) || 1;
      this.vert(q, dx, dy, dz, ex / e, ey / e, ez / e, p > 0 ? r[2] : r[0], w > 0 ? r[3] : r[1], c, 1 + sway * 120, k * (0.8 + 0.3 * Math.max(-0.6, ey / e)));
    }
    this.fan(q, a, 4);
    return this;
  }
  // Sign or picture on a wall: flat, looking along +z after the turn.
  sign(name, x, y, z, w, h = w / shape(name), turn = 0, { glow = 0, hex = 0xffffff, lean = 0, roll = 0, part } = {}) { return this.card(name, hex, x, y, z, w, h, turn, { glow, lean, roll, part }); }
  // Stain on the ground.
  mark(name, hex, x, z, w, d = w, turn = 0, alpha = 1, y = 0.012) {
    const q = this.buffer("decal"), c = this.paint(hex), r = rect(name), s = Math.sin(turn), o = Math.cos(turn), a = q.v;
    q.need(4, 6);
    for (let i = 0; i < 4; i++) {
      const u = i === 1 || i === 2 ? 1 : -1, v = i > 1 ? 1 : -1, px = (u * w) / 2, pz = (-v * d) / 2;
      this.vert(q, x + px * o + pz * s, y, z - px * s + pz * o, 0, 1, 0, u > 0 ? r[2] : r[0], v > 0 ? r[3] : r[1], c, alpha * 255);
    }
    this.fan(q, a, 4);
    return this;
  }
  // The same on a wall that looks along +z after the turn.
  smear(name, hex, x, y, z, w, h, turn = 0, alpha = 1, roll = 0) {
    const q = this.buffer("decal", y), c = this.paint(hex), r = rect(name), M = spin(0, turn, roll), a = q.v;
    q.need(4, 6);
    for (let i = 0; i < 4; i++) {
      const px = ((i === 1 || i === 2 ? 1 : -1) * w) / 2, py = ((i > 1 ? 1 : -1) * h) / 2;
      this.vert(q, x + M[0] * px + M[1] * py, y + h / 2 + M[3] * px + M[4] * py, z + M[6] * px + M[7] * py, M[2], M[5], M[8], px > 0 ? r[2] : r[0], py > 0 ? r[3] : r[1], c, alpha * 255);
    }
    this.fan(q, a, 4);
    return this;
  }
  // Soft shadow under a thing that stands on the ground.
  shade(w, d, alpha = 0.55, x = 0, z = 0) { return this.mark("shade", 0x000000, x, z, w * 1.55 + 0.25, d * 1.55 + 0.25, 0, alpha, 0.008); }
  pane(hex, alpha, pts) {
    const q = this.buffer("glass", Math.min(...pts.map((v) => v[1]))), c = tone(hex), [p, r, s] = pts, e = [r[0] - p[0], r[1] - p[1], r[2] - p[2]], f = [s[0] - p[0], s[1] - p[1], s[2] - p[2]], N = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]], l = Math.hypot(...N) || 1, a = q.v;
    q.need(pts.length, (pts.length - 2) * 3);
    for (const v of pts) this.vert(q, ...v, N[0] / l, N[1] / l, N[2] / l, v[0] + v[2], v[1], c, alpha * 255);
    this.fan(q, a, pts.length);
    return this;
  }
  // Upright sheet of glass in the current frame.
  glass(x, y, z, w, h, turn = 0, hex = 0xbfe0e6, alpha = 0.22) {
    const c = (Math.cos(turn) * w) / 2, s = (-Math.sin(turn) * w) / 2;
    return this.pane(hex, alpha, [[x - c, y, z - s], [x + c, y, z + s], [x + c, y + h, z + s], [x - c, y + h, z - s]]);
  }

  // Turns the buffers into meshes. Named groups come back separately, what lies under the ground goes to `deep`.
  build(root, deep = root) {
    const groups = new Map();
    let faces = 0;
    for (const [key, s] of this.squares) for (const type of ["solid", "tall", "cut", "decal", "glass"]) {
      if (!s[type]) continue;
      const m = new T.Mesh(s[type].geometry(), MAT[type]);
      faces += s[type].i / 3;
      m.castShadow = type === "solid" || type === "tall" || type === "cut";
      m.receiveShadow = type !== "glass";
      m.renderOrder = type === "decal" ? 1 : type === "glass" ? 3 : 0;
      if (type !== "decal" && type !== "glass") m.customDepthMaterial = type === "cut" ? DEPTH.cut : DEPTH.solid;
      if (m.geometry.userData.cast !== undefined) { m.onBeforeShadow = slight.before; m.onAfterShadow = slight.after; if (!m.geometry.userData.cast) m.castShadow = false; }
      m.matrixAutoUpdate = false;
      m.userData.type = type;
      m.userData.square = this.built + "/" + key;
      (/:-\d+$/.test(s.name) ? deep : root).add(m);
      if (s.name) (groups.get(s.name) || groups.set(s.name, []).get(s.name)).push(m);
    }
    this.squares.clear();
    this.built++;
    return { groups, faces };
  }
  // A single thing that moves by itself: a door, a wheel, a boat.
  mesh() {
    const g = new T.Group();
    this.build(g);
    for (const m of g.children) m.matrixAutoUpdate = true;
    return g;
  }
}

// gap: while he kneels at a car nothing that stands between his eye and it is drawn, only the ground: [the way to his eye, how far along it
// that begins, from which height on], and for a wall beside it [where the car stands, its sine and cosine], [half of its size, its middle].
// See stripview.js. The shadow of all that stays.
// rise: in this box of the ground nothing is drawn above lift, because it is only growing. mark: this one glows as much as lure
// says: he has chosen it.
// Shared by all materials: heights of the walls, who has to stay visible: where he is, and how wide the hole is before him. slim: so much narrower it is in what is
// solid than in leaves. wind: the seconds that whatever moves by itself goes
// by, and where plants are shaken: x, z, how far around, how hard. The air is calm: a plant moves only where it is touched. quake: a part
// that trembles: which one, how far its top gives way in x and z, and how high it is.
export const U = { tilesMap: { value: null }, decorMap: { value: null }, wordsMap: { value: null }, cuts: { value: Array.from({ length: 64 }, () => new T.Vector4(99, 99, 99, 99)) }, focus: { value: Array.from({ length: 4 }, () => new T.Vector4()) }, wind: { value: 0 }, stir: { value: Array.from({ length: 7 }, () => new T.Vector4(0, 0, 0, 0)) }, quake: { value: Array.from({ length: 3 }, () => new T.Vector4(-1, 0, 0, 2)) }, air: { value: new T.Color(0x9fb4c4) }, rise: { value: new T.Vector4() }, lift: { value: 99 }, heat: { value: 1 }, mark: { value: new T.Vector4() }, lure: { value: 0 }, hollow: { value: 0 }, slim: { value: 1 }, gap: { value: Array.from({ length: 3 }, () => new T.Vector4()) }, rough: { value: tiles.names.map((n) => LAYER[n][1]) } };
// Walls keep the height they are cut at, 99 is a whole wall. Closed rooms keep the height of the dark
// that covers them, OPENING is added while it sinks, and BRIGHT rooms are open.
export const setCut = (id, v) => U.cuts.value[id >> 2].setComponent(id & 3, v);
export const OPENING = 1000, BRIGHT = 1e4, PARTS = 255;

const VERTEX = `attribute vec4 tint, part; uniform vec4 cuts[64], focus[4], stir[7], quake[3]; uniform float wind; varying vec4 vTint; varying vec2 vArt; varying vec3 vAt;`;
const PLACE = `
  vTint = tint; vArt = uv;
  int id = int(part.x + .5), room = int(part.w + .5);
  bool gone = false, veil = part.y > 1.5;
  if (room > 0) {
    float q = cuts[room >> 2][room & 3];
    if (!veil) gone = q < 500.;
    else if (q > 5000.) gone = true;
    else if (q > 500. || id == 0) transformed.y = min(transformed.y, q > 500. ? q - 1000. : q);
  }
  if (id > 0) {
    for (int i = 0; i < 3; i++) if (abs(quake[i].x - float(id)) < .5) transformed.xz += quake[i].yz * pow(clamp(transformed.y / quake[i].w, 0., 1.), 1.5);
    float top = cuts[id >> 2][id & 3], up = (modelMatrix * vec4(transformed, 1.)).y;
    if (part.y > .5 && !veil) { if (top < 50.) gone = true; }
    else if (up > top) { if (part.z > 0.) vArt.y += (top - up) * 32. / part.z; transformed.y -= up - top; }
  }
  if (gone) transformed.y = -60.;
  #ifdef PLANTS
  float sway = tint.a < .5 ? max(0., tint.a * 255. - 1.) / 120. : 0.;
  if (sway > 0.) {
    vec2 off = position.xz - focus[0].xz; float d = length(off), q = sway * smoothstep(1.15, .15, d);
    transformed.xz += off / max(d, .05) * q * .75; transformed.y -= q * .5;
    for (int i = 0; i < 7; i++) if (stir[i].w > 0.) {
      vec2 o = position.xz - stir[i].xy; float e = length(o), k = sway * stir[i].w * smoothstep(stir[i].z, .1, e);
      transformed.xz += (o / max(e, .05) * .24 + vec2(sin(wind * 21. + position.x * 5.), cos(wind * 17. + position.z * 6.)) * .2) * k;
    }
  }
  #endif
  vAt = (modelMatrix * vec4(transformed, 1.)).xyz;`;
const FRAGMENT = `precision highp sampler2DArray; uniform sampler2DArray tilesMap; uniform sampler2D decorMap, wordsMap; uniform vec4 focus[4], gap[3], rise, mark; uniform vec3 air; uniform float rough[32], lift, heat, lure, hollow, slim; varying vec4 vTint; varying vec2 vArt; varying vec3 vAt;`;
// Nothing tall may hide the hero: what stands between him and the camera gets a hole.
const HOLE = `
  bool grows = vAt.x > rise.x && vAt.x < rise.z && vAt.z > rise.y && vAt.z < rise.w; if (grows && vAt.y > lift) discard;
  #ifndef DEPTH_PACKING
  if (gap[0].w > 0. && vAt.y > gap[0].w) {
    if (dot(vAt.xz, gap[0].xy) > gap[0].z) discard;
    mat2 r = mat2(gap[1].w, gap[1].z, -gap[1].z, gap[1].w); vec3 e = cameraPosition - vec3(gap[1].x, gap[2].w, gap[1].y), m = vAt - cameraPosition;
    e.xz = r * e.xz; m.xz = r * m.xz; vec3 q = abs(e + m) - gap[2].xyz + vec3(.14, 0., .4); m = 1. / m; vec3 k = abs(m) * gap[2].xyz, a = -m * e - k, b = k - m * e; float t = max(max(a.x, a.y), a.z), u = min(min(b.x, b.y), b.z);
    if (t < u && u > 1. && (t > 1. || q.x > 0. || q.z > 0.)) discard;
  }
  #endif
  #ifdef HOLES
  { float grain = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))));
    for (int i = 0; i < 4; i++) if (focus[i].w > 0.) {
      vec3 ray = normalize(cameraPosition - focus[i].xyz), off = vAt - focus[i].xyz; float t = dot(off, ray), wide = focus[i].w;
      #ifndef PLANTS
      wide *= slim;
      #endif
      if (t > .55 && smoothstep(wide * .5, wide, length(off - ray * t)) < grain) discard;
    } }
  #endif`;
const inject = (m, { defines = {}, map, rough, normal, light, end }) => {
  Object.assign((m.defines ??= {}), defines);
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\n" + VERTEX).replace("#include <begin_vertex>", "#include <begin_vertex>\n" + PLACE);
    let f = sh.fragmentShader.replace("#include <common>", "#include <common>\n" + FRAGMENT).replace("#include <map_fragment>", HOLE + map);
    if (rough) f = f.replace("#include <roughnessmap_fragment>", rough);
    if (normal) f = f.replace("#include <normal_fragment_begin>", "#include <normal_fragment_begin>\n" + normal);
    if (light) f = f.replace("#include <emissivemap_fragment>", light);
    if (end) f = f.replace("#include <opaque_fragment>", end + "\n#include <opaque_fragment>");
    sh.fragmentShader = f;
  };
  const key = JSON.stringify([m.type, Object.keys(defines), map.length]);
  m.customProgramCacheKey = () => key;
  return m;
};
const SOLID = {
  map: `
  float code = floor(vTint.a * 255. + .5), glow = step(63.5, code); code -= glow * 64.; float shine = step(31.5, code); code -= shine * 32.;
  diffuseColor.rgb = vTint.rgb * vTint.rgb * texture(tilesMap, vec3(vArt, code)).rgb;`,
  rough: "float roughnessFactor = mix(rough[int(code)], .3, shine);",
  light: "totalEmissiveRadiance += diffuseColor.rgb * glow * 1.8 + shine * air * (.03 + .5 * pow(1. - abs(dot(normal, normalize(vViewPosition))), 3.));",
  // The dark of closed rooms is pure black, no sun and no shadow falls on it.
  end: "if (vTint.r + vTint.g + vTint.b < .002) outgoingLight = vec3(0.); if (grows) outgoingLight += vec3(1., .5, .16) * smoothstep(.16, 0., lift - vAt.y) * heat; if (vAt.x > mark.x && vAt.x < mark.z && vAt.z > mark.y && vAt.z < mark.w && vAt.y > .02 && (hollow < .5 || min(min(vAt.x - mark.x, mark.z - vAt.x), min(vAt.z - mark.y, mark.w - vAt.z)) < hollow)) outgoingLight += vec3(.34, .26, .1) * lure;",
};
const solid = (o = {}, defines = {}) => inject(new T.MeshStandardMaterial({ roughness: 0.9, ...o }), { ...SOLID, defines });
const PICTURE = `
  vec2 px = vArt * 2048.; float lod = max(0., .5 * log2(max(dot(dFdx(px), dFdx(px)), dot(dFdy(px), dFdy(px)))));
  vec4 pic = texture2D(decorMap, vArt); bool plant = vTint.a < .5;
  diffuseColor = vec4(vTint.rgb * vTint.rgb * pic.rgb, pic.a * (1. + lod * .22));`;
export const MAT = {
  solid: solid(),
  tall: solid({}, { HOLES: "" }),
  cut: inject(new T.MeshStandardMaterial({ roughness: 0.95, side: T.DoubleSide, alphaTest: 0.42 }), { defines: { HOLES: "", PLANTS: "" }, map: PICTURE, normal: "if (plant) normal = normalize(vNormal);", light: "if (!plant) totalEmissiveRadiance += diffuseColor.rgb * (vTint.a * 2. - 1.) * 1.7;" }),
  decal: inject(new T.MeshStandardMaterial({ roughness: 0.95, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), { map: "\nvec4 pic = texture2D(decorMap, vArt), word = texture2D(wordsMap, vArt - vec2(2., 0.)); if (vArt.x > 1.5) pic = word; diffuseColor = vec4(vTint.rgb * vTint.rgb * pic.rgb, pic.a * vTint.a);" }),
  glass: inject(new T.MeshStandardMaterial({ roughness: 0.12, transparent: true, depthWrite: false, side: T.DoubleSide }), { map: "\ndiffuseColor = vec4(vTint.rgb * vTint.rgb, vTint.a);", light: "float rim = pow(1. - abs(dot(normal, normalize(vViewPosition))), 2.5); totalEmissiveRadiance += air * rim * .55; diffuseColor.a = min(1., diffuseColor.a + rim * .4);" }),
};
// A roof on its way out gets a material of its own.
export const fading = () => solid({ transparent: true });
const depth = (o, map) => inject(new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, ...o }), { map });
const DEPTH = { solid: depth({}, "\n"), cut: depth({ alphaTest: 0.4 }, "\ndiffuseColor.a = texture2D(decorMap, vArt).a;") };

let art;
const picture = (url) => new Promise((done, fail) => { const i = new Image(); i.onload = () => done(i); i.onerror = fail; i.src = url; });
// Loads the pictures once. Small screens get half the size, which is all they can show.
export function loadArt(sharp) {
  return (art ??= (async () => {
    const n = tiles.names.length, size = sharp ? tiles.size : tiles.size / 2, [sheet, atlas] = await Promise.all([new URL("./tiles.webp", import.meta.url).href, new URL("./decor.webp", import.meta.url).href].map(picture));
    const data = new Uint8Array(size * size * 4 * n).fill(200), c = document.createElement("canvas"), x = c.getContext("2d", { willReadFrequently: true });
    c.width = c.height = size;
    x.imageSmoothingQuality = "high";
    for (let i = 0; i < n; i++) {
      x.drawImage(sheet, (i % tiles.cols) * tiles.size, Math.floor(i / tiles.cols) * tiles.size, tiles.size, tiles.size, 0, 0, size, size);
      // Canvas rows run downwards, texture rows upwards.
      const rows = x.getImageData(0, 0, size, size).data, line = size * 4;
      for (let y = 0; y < size; y++) data.set(rows.subarray(y * line, (y + 1) * line), i * size * line + (size - 1 - y) * line);
    }
    const a = new T.DataArrayTexture(data, size, size, n);
    Object.assign(a, { colorSpace: T.SRGBColorSpace, wrapS: T.RepeatWrapping, wrapT: T.RepeatWrapping, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter, generateMipmaps: true, anisotropy: 4, needsUpdate: true });
    U.tilesMap.value = a;
    const d = new T.Texture(atlas);
    Object.assign(d, { colorSpace: T.SRGBColorSpace, anisotropy: 4, needsUpdate: true });
    U.decorMap.value = d;
    const s = document.createElement("canvas");
    [s.width, s.height] = SHEET;
    letter(s.getContext("2d"));
    U.wordsMap.value = Object.assign(new T.CanvasTexture(s), { colorSpace: T.SRGBColorSpace, anisotropy: 4 });
  })().catch((e) => { art = null; throw e; }));
}
