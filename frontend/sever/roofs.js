// The roofs of the estate. From where the picture is taken roofs are what one sees most, so they are rich: ridges and gutters,
// dormers with light in them, skylights, chimneys, panels for the sun. Everything is drawn in the frame of the roof: x along
// the ridge, z across it, and on a slope v is the way from the ridge down to the eave.
import { rand } from "./dice.js";
import { kit } from "./props.js";

const P = Math.PI, E = P / 2, { pick, wob } = kit;
export const TONE = { oak: 0x4e3424, beam: 0x6a4630, cedar: 0xb97a48, honey: 0xd8a266, old: 0xa89a88, cream: 0xf0e6d2, slate: 0x5f6973, coal: 0x2b3135, iron: 0x3b444a, copper: 0xb4663a, stone: 0xd2c9bc, brick: 0xe4ccc0, warm: 0x8f5218 };

// What a slope is covered with. old: grey shingles with fresh boards where it leaked, wood: new shingles, slate: dark ones,
// steel: sheets with standing seams.
const COVER = {
  old: ["shingle", 0xd6c8b6], wood: ["shingle", 0xc99a6c], slate: ["shingle", 0x747d88], steel: ["plain", 0x39434b], rust: ["sheet", 0xc0b0a2],
};
// box: [x0, z0, x1, z1]. axis: "x" or "z", along which the ridge runs. y: where it begins, rise: how far it rises, over: how far
// it reaches over the walls, ends: whether there is a gable at its low and at its high end. more(slope, r): what lies on it.
// Returns how high it is over y.
export function gable(b, [x0, z0, x1, z1], o = {}) {
  const across = o.axis === "z", S = (across ? x1 - x0 : z1 - z0) / 2, L0 = (across ? z1 - z0 : x1 - x0) / 2, y = o.y ?? 2.6, rise = o.rise ?? S * 0.62, over = o.over ?? 0.5, a = Math.atan2(rise, S), long = (S + over) / Math.cos(a), ends = o.ends || [1, 1];
  const [mat, hex] = o.mat || COVER[o.kind || "slate"], trim = o.trim ?? TONE.oak, skin = o.skin || ["plank", TONE.cedar], t = 0.11, top = y + rise, lo = -L0 - (ends[0] ? o.out ?? 0.45 : 0.02), hi = L0 + (ends[1] ? o.out ?? 0.45 : 0.02), mid = (lo + hi) / 2, wide = hi - lo;
  b.at((x0 + x1) / 2, (z0 + z1) / 2, across ? E : 0);
  // One slope after the other. In here u and v lie on it, y stands upright on it.
  const slope = (side, draw) => b.frame(0, top, 0, a, side > 0 ? 0 : P, 0, () => draw(b, side));
  const r = { b, S, L: L0, y, rise, top, a, long, lo, hi, slope, at: (v) => [top - v * Math.sin(a), v * Math.cos(a)] };
  for (const side of [1, -1]) slope(side, () => {
    // The other slope is turned around: what lies left there is right here.
    const p = side > 0 ? lo : -hi, q = side > 0 ? hi : -lo, m = (p + q) / 2;
    b.face(mat, hex, [[p, t, long], [q, t, long], [q, t, 0], [p, t, 0]], 0, 2, 1, -1).face("plank", o.under ?? 0x7a5c44, [[q, 0, long], [p, 0, long], [p, 0, 0], [q, 0, 0]], 0, 2, 0.6);
    b.box("grain", trim, m, -0.1, long, q - p, 0.2, 0.06);
    for (const [e, on] of [[p, ends[side > 0 ? 0 : 1]], [q, ends[side > 0 ? 1 : 0]]]) if (on) b.box("grain", trim, e, -0.1, long / 2, 0.08, 0.24, long + 0.05);
    if (o.kind === "steel") { const n = Math.round((q - p) / 0.52); for (let i = 1; i < n; i++) b.box("plain", 0x47525a, p + ((q - p) * i) / n, t, long / 2, 0.035, 0.05, long); }
    if (o.kind === "old") for (let i = 0; i < (o.patches ?? 5); i++) { const u = p + 0.6 + rand() * (q - p - 1.2), v = 0.5 + rand() * (long - 1.1); for (let k = 0; k < 3; k++) b.box("wood", pick([0xffe0b4, 0xe8c494, 0xd2ac80]), u + wob(0.1), t + 0.01 + k * 0.004, v + (k - 1) * 0.2, 0.8 + rand() * 0.5, 0.035, 0.19, 0, wob(0.08)); }
    // The gutter under the edge, and its pipes at the corners.
    if (o.gutter) b.rod("*metal", o.gutter, p, 0.02, long + 0.07, q, 0.02, long + 0.07, 0.06, 6);
  });
  if (o.gutter) for (const s of [-1, 1]) for (const e of [-1, 1]) { const u = e * (L0 - 0.08), z = s * (S + 0.16); if (o.pipes?.(e, s) === false) continue; b.rod("*metal", o.gutter, u, y - (over * rise) / S, s * (S + over), u, y - 0.42, z, 0.04, 6).rod("*metal", o.gutter, u, 0.1, z, u, y - 0.42, z, 0.04, 6); }
  // The gables: the skin of the wall goes on, with a frame of beams over it.
  for (const [e, on] of [[-1, ends[0]], [1, ends[1]]]) if (on) {
    const X = e * (L0 + 0.06), pts = [[X, y - 0.02, e * S], [X, y - 0.02, -e * S], [X, top, 0]];
    b.face(skin[0], skin[1], pts, 2, 1);
    if (o.beams !== 0) {
      const f = o.beams ?? trim, F = X + e * 0.05, n = 0.13;
      b.box("grain", f, F, y - 0.1, 0, n, 0.2, S * 2).box("grain", f, F, y, 0, n, rise - 0.1, 0.16).bar("grain", f, F, y + 0.02, -S * 0.52, F, y + rise * 0.55, 0, 0.12, 0.14).bar("grain", f, F, y + 0.02, S * 0.52, F, y + rise * 0.55, 0, 0.12, 0.14);
    }
    if (o.attic) b.frame(X + e * 0.05, y + rise * 0.3, 0, 0, e * E, 0, () => pane(b, 0, 0, 0.02, 0.62, 0.62, o.frame ?? TONE.cream));
  }
  b.box(o.kind === "steel" ? "plain" : "metal", o.cap ?? (o.kind === "steel" ? 0x2c353b : 0x6a7076), mid, top + 0.06, 0, wide, 0.09, 0.34);
  o.more?.(r);
  return rise + 0.2;
}
// A small lit window in a frame, looking along +z.
export function pane(b, x, y, z, w, h, frame = TONE.cream, hex = TONE.warm) {
  b.box("!plain", hex, x, y, z, w, h, 0.02);
  for (const s of [-1, 1]) b.box("grain", frame, x + s * (w / 2 + 0.03), y - 0.04, z + 0.01, 0.08, h + 0.08, 0.07);
  return b.box("grain", frame, x, y - 0.07, z + 0.02, w + 0.2, 0.08, 0.1).box("grain", frame, x, y + h, z + 0.01, w + 0.14, 0.08, 0.07).box("grain", frame, x, y, z + 0.02, 0.045, h, 0.05).box("grain", frame, x, y + h * 0.55, z + 0.02, w, 0.04, 0.05);
}
// Lies in the slope: warm light under glass, or the sky in it.
export function skylight(r, side, u, v, w = 0.9, h = 1.2, lit = true) {
  r.slope(side, (b) => {
    b.box("*metal", TONE.iron, u, 0.09, v, w + 0.16, 0.12, h + 0.16).box(lit ? "!plain" : "*plain", lit ? 0x8a4c16 : 0x4c6a7c, u, 0.2, v, w, 0.02, h).box("*metal", TONE.iron, u, 0.21, v, 0.04, 0.025, h).box("*metal", TONE.iron, u, 0.21, v, w, 0.025, 0.04);
  });
}
// Panels for the sun: n beside each other, rows below each other.
export function solar(r, side, u, v, n = 3, rows = 1, w = 1, h = 1.55) {
  r.slope(side, (b) => {
    for (let i = 0; i < n; i++) for (let j = 0; j < rows; j++) {
      const x = u + (i - (n - 1) / 2) * (w + 0.06), z = v + j * (h + 0.06);
      b.box("*metal", 0xaab4ba, x, 0.13, z, w, 0.05, h).box("*plain", 0x162842, x, 0.145, z, w - 0.07, 0.05, h - 0.07);
      for (let k = 1; k < 4; k++) b.box("*plain", 0x4f6c94, x - w / 2 + (w * k) / 4, 0.15, z, 0.014, 0.05, h - 0.07);
      for (let k = 1; k < 6; k++) b.box("*plain", 0x4f6c94, x, 0.15, z - h / 2 + (h * k) / 6, w - 0.07, 0.05, 0.012);
    }
  });
}
// A window that looks out of the slope under a small roof of its own. v: how far down its front stands.
export function dormer(r, side, u, v, o = {}) {
  const { b } = r, w = o.w || 1.25, h = o.h || 0.95, [y, z] = r.at(v), k = Math.tan(r.a), up = 0.42, back = (h + 0.06) / k, far = (h + up) / k, hex = o.hex ?? TONE.cedar, trim = o.trim ?? TONE.cream, [mat, tint] = o.kind ? COVER[o.kind] : COVER.slate;
  b.frame(0, 0, 0, 0, side > 0 ? 0 : P, 0, () => {
    const X = side > 0 ? u : -u;
    b.box("plank", hex, X, y - 0.1, z - 0.05, w, h + 0.14, 0.1);
    for (const s of [-1, 1]) { const x = X + (s * w) / 2, p = [[x, y, z], [x, y + h, z], [x, y + h, z - back]]; b.face("plank", hex, s > 0 ? [p[0], p[2], p[1]] : p, 2, 1); }
    b.face("plank", hex, [[X - w / 2, y + h, z], [X + w / 2, y + h, z], [X, y + h + up, z]], 0, 1);
    pane(b, X, y + 0.12, z + 0.01, w - 0.5, h - 0.26, trim, o.lit ?? TONE.warm);
    for (const s of [-1, 1]) {
      const e = X + s * (w / 2 + 0.2), low = y + h - 0.13, f = z + 0.22, pts = [[e, low, f], [X, y + h + up + 0.03, f], [X, y + h + up + 0.03, z - far], [e, low, z - back + 0.1]];
      b.face(mat, tint, s > 0 ? [...pts].reverse() : pts, 2, 0, 1, -s).bar("grain", trim, e, low - 0.02, f, X, y + h + up, f, 0.06, 0.13);
    }
  });
}
// Bricks or steel, with a hat on top. Returns where the smoke comes out.
export function chimney(b, x, z, y, h, o = {}) {
  const w = o.w || 0.7, d = o.d || w, m = o.mat || ["brick", TONE.brick];
  if (o.steel) {
    b.cyl("*metal", 0x8c979c, x, y, z, w * 0.3, h, 12).lathe("*metal", 0x6b767b, [[w * 0.5, 0], [w * 0.5, 0.05], [0, 0.22]], x, y + h + 0.1, z, 12);
    for (const q of [0.3, 0.7]) b.ring("*metal", 0x5a656a, x, y + h * q, z, w * 0.31, 0.025, 0, 0, 0, 12, 5);
    return [x, y + h + 0.3, z];
  }
  b.box(m[0], m[1], x, y, z, w, h, d).box("concrete", 0xc4bcb0, x, y + h, z, w + 0.18, 0.11, d + 0.18).box(m[0], m[1], x, y + h - 0.32, z, w + 0.1, 0.12, d + 0.1);
  for (const s of o.pots === 1 ? [0] : [-1, 1]) b.lathe("claytile", 0xd89a78, [[0.12, 0], [0.1, 0.3], [0.13, 0.34], [0, 0.34]], x + s * w * 0.22, y + h + 0.11, z, 9);
  return [x, y + h + 0.5, z];
}
// A roof that leans to one side only, on posts or on a wall. low: the side where the water runs off.
export function lean(b, [x0, z0, x1, z1], o = {}) {
  const [mat, hex] = o.mat || COVER[o.kind || "rust"], low = o.low || "s", y0 = o.y ?? 2.15, y1 = y0 + (o.rise ?? 0.6), over = o.over ?? 0.3, turn = { s: 0, e: E, n: P, w: -E }[low], side = low === "e" || low === "w", W = (side ? z1 - z0 : x1 - x0) / 2 + over, D = (side ? x1 - x0 : z1 - z0) / 2, a = Math.atan2(y1 - y0, D * 2), long = (D * 2 + over * 2) / Math.cos(a), trim = o.trim ?? TONE.beam;
  b.at((x0 + x1) / 2, (z0 + z1) / 2, turn);
  b.frame(0, y1 + over * Math.tan(a), -D - over, a, 0, 0, () => {
    b.face(mat, hex, [[-W, 0.07, long], [W, 0.07, long], [W, 0.07, 0], [-W, 0.07, 0]], 0, 2, 1, -1).face("plank", 0x7a5c44, [[W, 0, long], [-W, 0, long], [-W, 0, 0], [W, 0, 0]], 0, 2, 0.6);
    for (const s of [-1, 1]) b.box("grain", trim, s * W, -0.07, long / 2, 0.06, 0.15, long);
    b.box("grain", trim, 0, -0.07, long, W * 2, 0.15, 0.06).box("grain", trim, 0, -0.07, 0, W * 2, 0.15, 0.06);
    const n = Math.round((W * 2) / 1.1);
    for (let i = 0; i <= n; i++) b.box("grain", trim, -W + 0.15 + ((W * 2 - 0.3) * i) / n, -0.13, long / 2, 0.08, 0.13, long - 0.1);
    if (o.kind === "steel") for (let i = 1; i < W * 3.8; i++) b.box("plain", 0x47525a, -W + (i * 2 * W) / (W * 3.8), 0.07, long / 2, 0.03, 0.045, long);
    if (o.patched) for (let i = 0; i < 4; i++) b.box("wood", pick([0xffe0b4, 0xe8c494, 0xd2ac80]), wob(W * 1.5), 0.08, long * (0.2 + rand() * 0.6), 0.9 + rand() * 0.6, 0.035, 0.2, 0, wob(0.2));
    o.more?.(b, W, long);
  });
  return y1 - y0 + 0.2;
}
