// Clay for small models: corners, colours and faces in plain arrays that grow. Everything that is put on it is one mesh in the
// end, drawn in one go. Without a screen, so that tests can count and measure.
// A colour carries a fourth number: what the corner is made of, see KIND. The shader in mapview.js reads it.
export const KIND = { ground: 0, water: 51, leaf: 102, glow: 178, plain: 255 };

const grown = (old, n) => { const a = new old.constructor(Math.max(n, old.length * 2)); a.set(old); return a; };
export class Clay {
  // v: corners, f: numbers in the list of faces.
  v = 0; f = 0;
  constructor(corners = 262000, faces = 290000) {
    this.pos = new Float32Array(corners * 3);
    this.nor = new Int8Array(corners * 4);
    this.col = new Uint8Array(corners * 4);
    this.idx = new Uint32Array(faces * 3);
    this.at(0, 0, 0);
  }
  // Where the next pieces stand, how far they are turned and how big they are.
  at(x, y, z, turn = 0, size = 1) {
    Object.assign(this, { x, y, z, c: Math.cos(turn), s: Math.sin(turn), k: size });
    return this;
  }
  room(v, f) {
    if ((this.v + v) * 3 > this.pos.length) for (const k of ["pos", "nor", "col"]) this[k] = grown(this[k], (this.v + v) * (k === "pos" ? 3 : 4));
    if (this.f + f > this.idx.length) this.idx = grown(this.idx, this.f + f);
  }
  // One corner, seen from the place the pieces stand on. hex: its colour, by: how bright, kind: what it is made of.
  put(x, y, z, nx, ny, nz, hex, by = 1, kind = KIND.plain) {
    const { c, s, k } = this, i = this.v * 3, j = this.v * 4;
    this.pos[i] = this.x + (x * c + z * s) * k;
    this.pos[i + 1] = this.y + y * k;
    this.pos[i + 2] = this.z + (z * c - x * s) * k;
    this.nor[j] = (nx * c + nz * s) * 127;
    this.nor[j + 1] = ny * 127;
    this.nor[j + 2] = (nz * c - nx * s) * 127;
    this.col[j] = Math.min(255, (hex >> 16) * by);
    this.col[j + 1] = Math.min(255, ((hex >> 8) & 255) * by);
    this.col[j + 2] = Math.min(255, (hex & 255) * by);
    this.col[j + 3] = kind;
    return this.v++;
  }
  face(a, b, c) { this.idx[this.f++] = a; this.idx[this.f++] = b; this.idx[this.f++] = c; }
  // Four corners against the clock, seen from outside. low: how dark the first two are, so that everything has its shadow at the foot.
  quad(a, b, c, d, hex, { low = 1, by = 1, kind } = {}) {
    this.room(4, 6);
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz) || 1;
    nx /= l; ny /= l; nz /= l;
    const i = this.put(...a, nx, ny, nz, hex, by * low, kind);
    this.put(...b, nx, ny, nz, hex, by * low, kind);
    this.put(...c, nx, ny, nz, hex, by, kind);
    this.put(...d, nx, ny, nz, hex, by, kind);
    this.face(i, i + 1, i + 2);
    this.face(i, i + 2, i + 3);
  }
  tri(a, b, c, hex, by = 1) {
    this.room(3, 3);
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2], nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, l = Math.hypot(nx, ny, nz) || 1;
    const i = this.put(...a, nx / l, ny / l, nz / l, hex, by);
    this.put(...b, nx / l, ny / l, nz / l, hex, by);
    this.put(...c, nx / l, ny / l, nz / l, hex, by);
    this.face(i, i + 1, i + 2);
  }
  // A box on its foot: x and z are its middle, y its lower edge. top: another colour for its lid.
  box(x, y, z, w, h, d, hex, { top = hex, low = 0.72, kind } = {}) {
    const a = x - w / 2, b = x + w / 2, e = z - d / 2, f = z + d / 2, t = y + h, o = { low, kind };
    this.quad([a, y, f], [b, y, f], [b, t, f], [a, t, f], hex, o);
    this.quad([b, y, f], [b, y, e], [b, t, e], [b, t, f], hex, o);
    this.quad([b, y, e], [a, y, e], [a, t, e], [b, t, e], hex, o);
    this.quad([a, y, e], [a, y, f], [a, t, f], [a, t, e], hex, o);
    this.quad([a, t, f], [b, t, f], [b, t, e], [a, t, e], top, { kind });
    return this;
  }
  // A roof with a ridge along x. over: how far it hangs over, wall: the colour of its two ends.
  roof(x, y, z, w, h, d, hex, { over = 0.18, wall = hex } = {}) {
    const a = x - w / 2 - over, b = x + w / 2 + over, e = z - d / 2 - over, f = z + d / 2 + over, t = y + h, lip = y - over * 0.5, i = x - w / 2, j = x + w / 2;
    this.quad([a, lip, f], [b, lip, f], [b, t, z], [a, t, z], hex, { low: 0.86 });
    this.quad([b, lip, e], [a, lip, e], [a, t, z], [b, t, z], hex, { low: 0.86 });
    this.tri([i, y, z - d / 2], [i, y, z + d / 2], [i, t - 0.04, z], wall, 0.95);
    this.tri([j, y, z + d / 2], [j, y, z - d / 2], [j, t - 0.04, z], wall, 0.95);
    // What one sees of the boards under the edge.
    this.quad([a, lip - 0.07, f], [b, lip - 0.07, f], [b, lip, f], [a, lip, f], hex, { by: 0.55 });
    return this;
  }
  // Something round that stands: r at its foot, r2 at its top.
  drum(x, y, z, r, h, hex, { r2 = r, sides = 8, top = hex, low = 0.72, kind, lid = true } = {}) {
    this.room(sides * 3 + 1, sides * 9);
    const slope = (r - r2) / (h || 1), l = Math.hypot(1, slope), at = this.v;
    for (let i = 0; i < sides; i++) {
      const q = (i / sides) * 6.2832, c = Math.cos(q), s = Math.sin(q);
      this.put(x + c * r, y, z + s * r, c / l, slope / l, s / l, hex, low, kind);
      this.put(x + c * r2, y + h, z + s * r2, c / l, slope / l, s / l, hex, 1, kind);
    }
    for (let i = 0; i < sides; i++) { const a = at + i * 2, b = at + ((i + 1) % sides) * 2; this.face(a, a + 1, b + 1); this.face(a, b + 1, b); }
    if (!lid || r2 < 0.03) return this;
    const m = this.put(x, y + h, z, 0, 1, 0, top, 1, kind);
    for (let i = 0; i < sides; i++) { const q = (i / sides) * 6.2832; this.put(x + Math.cos(q) * r2, y + h, z + Math.sin(q) * r2, 0, 1, 0, top, 1, kind); }
    for (let i = 0; i < sides; i++) this.face(m, m + 1 + ((i + 1) % sides), m + 1 + i);
    return this;
  }
  // A beam from one point to another, w thick.
  beam(a, b, w, hex, { by = 1, kind } = {}) {
    let dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
    const l = Math.hypot(dx, dy, dz) || 1;
    dx /= l; dy /= l; dz /= l;
    // Two directions across it.
    const flat = Math.abs(dy) > 0.95, px = flat ? 1 : -dz, pz = flat ? 0 : dx, pl = Math.hypot(px, pz), ux = (px / pl) * w / 2, uz = (pz / pl) * w / 2;
    const vx = dy * uz, vy = (dz * ux - dx * uz), vz = -dy * ux, c = (p, i) => { const s = [1, -1, -1, 1][i], t = [1, 1, -1, -1][i]; return [p[0] + ux * s + vx * t, p[1] + vy * t, p[2] + uz * s + vz * t]; };
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; this.quad(c(a, i), c(a, j), c(b, j), c(b, i), hex, { by, kind }); }
    return this;
  }
  // A round lump. flat: how high it is compared with its width, hang: how much its corners differ.
  lump(x, y, z, r, hex, { flat = 1, low = 0.62, kind, rough = 0, seed = 1 } = {}) {
    this.room(LUMP.length, LUMP_FACES.length);
    const at = this.v;
    LUMP.forEach(([a, b, c], i) => {
      const v = rough ? 1 + (((Math.sin(i * 12.9 + seed * 7.7) * 43758.5) % 1) - 0.1) * rough : 1;
      this.put(x + a * r * v, y + b * r * flat * v, z + c * r * v, a, b, c, hex, low + (1 - low) * (b * 0.5 + 0.5), kind);
    });
    for (const i of LUMP_FACES) this.idx[this.f++] = at + i;
    return this;
  }
  // A bead: half a ball that lies on the ground, round enough to shine.
  bead(x, y, z, r, hex) {
    const n = 11, at = this.v;
    this.room(n * 2 + 1, n * 9);
    for (const [k, up] of [[1, 0.12], [0.72, 0.7]]) for (let i = 0; i < n; i++) { const q = (i / n) * 6.2832, c = Math.cos(q), s = Math.sin(q); this.put(x + c * r * k, y + r * up, z + s * r * k, c * (1 - up * 0.45), 0.15 + up, s * (1 - up * 0.45), hex, 0.75 + up * 0.35); }
    const top = this.put(x, y + r, z, 0, 1, 0, hex, 1.2);
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; this.face(at + i, at + n + i, at + n + j); this.face(at + i, at + n + j, at + j); this.face(top, at + n + j, at + n + i); }
    return this;
  }
  // Smoke as on a model, tufts of cotton wool: from its foot up and away with the wind, bigger and lighter with every tuft.
  smoke(x, y, z, high, lean, r, hexes) {
    const n = 9;
    for (let i = 0; i < n; i++) { const u = i / (n - 1), k = r * (0.45 + u * 1.35); this.lump(x + lean * u * u + Math.sin(i * 2.4) * r * 0.35, y + high * u, z - lean * 0.3 * u * u + Math.cos(i * 1.7) * r * 0.3, k, hexes[Math.min(hexes.length - 1, Math.floor(u * hexes.length))], { flat: 0.9, low: 0.7, rough: 0.22, seed: i + 1 }); }
    return this;
  }
  // The finished heap, as much of the arrays as is full.
  done() {
    const { v, f } = this;
    return { position: this.pos.subarray(0, v * 3), normal: this.nor.subarray(0, v * 4), color: this.col.subarray(0, v * 4), index: this.idx.subarray(0, f), corners: v, faces: f / 3 };
  }
}
// Twelve corners and twenty faces: round enough at this size.
const G = 0.5257, H = 0.8507;
const LUMP = [[-G, H, 0], [G, H, 0], [-G, -H, 0], [G, -H, 0], [0, -G, H], [0, G, H], [0, -G, -H], [0, G, -H], [H, 0, -G], [H, 0, G], [-H, 0, -G], [-H, 0, G]];
const LUMP_FACES = [0, 11, 5, 0, 5, 1, 0, 1, 7, 0, 7, 10, 0, 10, 11, 1, 5, 9, 5, 11, 4, 11, 10, 2, 10, 7, 6, 7, 1, 8, 3, 9, 4, 3, 4, 2, 3, 2, 6, 3, 6, 8, 3, 8, 9, 4, 9, 5, 2, 4, 11, 6, 2, 10, 8, 6, 7, 9, 8, 1];
