// Everything on the old airfield that was meant to fly: the airliner that has broken in two, the propeller plane on its jacks,
// small ones in a row in the grass, a helicopter without its rotor. All of them are our own designs. Their nose looks along +z.
import { kit } from "./props.js";
import { write } from "./letters.js";

const P = Math.PI, E = P / 2, { sin, cos, max, min, abs } = Math, { pick, wob } = kit;
export const WHITE = 0xe9ebe6, TEAL = 0x2f8a88, CREAM = 0xe8dcb8, STEEL = 0x9aa6aa, DARKER = 0x3a4448, SOOT = 0x2a2624, GLASS = 0x18262e;
const both = (draw) => { draw(-1); draw(1); };

// A skin over rings along x: every ring { x, y, r, w }: how far along, how high its middle is, how high and how wide it is. a0, a1:
// from here to there around it, 0 is the top, a quarter is the south side. hex: a colour, or one for every strip.
export function skin(b, m, hex, rings, a0 = -E, a1 = E, n = 12) {
  const at = (q, a) => [q.x, q.y + cos(a) * q.r, sin(a) * (q.w ?? q.r)];
  for (let i = 0; i < rings.length - 1; i++) for (let k = 0; k < n; k++) {
    // From the south over the top to the north: so all of them look outwards.
    const s = a1 + ((a0 - a1) * k) / n, t = a1 + ((a0 - a1) * (k + 1)) / n, p = rings[i], q = rings[i + 1];
    b.face(m, typeof hex === "function" ? hex((s + t) / 2, i) : hex, [at(p, s), at(q, s), at(q, t), at(p, t)], 0, 1);
  }
}
// The same from inside, darker: whoever looks into the open end sees the ribs.
export function lining(b, x0, x1, y, r, w, n = 10) {
  for (let k = 0; k < n; k++) { const s = -E + (P * k) / n, t = -E + (P * (k + 1)) / n, at = (x, a) => [x, y + cos(a) * r, sin(a) * w]; b.face("plain", 0x6a7276, [at(x0, s), at(x1, s), at(x1, t), at(x0, t)], 0, 1); }
}
// A flat wing with a round nose: [x, z] of its corners, y how high, t how thick.
export function wing(b, m, hex, pts, y, t, { tip = 0, under = 0x8a9498 } = {}) {
  const top = pts.map(([x, z]) => [x, y + t + (tip * abs(x)) / 10, z]), low = pts.map(([x, z]) => [x, y + (tip * abs(x)) / 10, z]), n = pts.length;
  b.face(m, hex, top, 0, 2).face(m, under, [...low].reverse(), 0, 2);
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; b.face(m, hex, [low[i], low[j], top[j], top[i]], abs(pts[i][0] - pts[j][0]) > abs(pts[i][1] - pts[j][1]) ? 0 : 2, 1); }
}
// Three blades and a spinner. a: how it has stopped.
export function prop(b, x, y, z, r, a = 0.3, n = 3, bent = 0) {
  b.lathe("*metal", 0xc83a2c, [[0.17, 0], [0.15, 0.16], [0.07, 0.3], [0, 0.34]], x, y, z, 12, E);
  for (let i = 0; i < n; i++) { const t = a + (i * 2 * P) / n; b.frame(x, y, z + 0.1, 0, 0, t, () => b.box("*metal", 0x2c3234, 0, 0.08, i === bent - 1 ? 0.14 : 0, 0.13, r - 0.08, 0.035, i === bent - 1 ? 0.5 : 0, 0.5, 0).box("*metal", 0xe8b83a, 0, r - 0.1, i === bent - 1 ? r * 0.44 : 0, 0.12, 0.1, 0.036, i === bent - 1 ? 0.5 : 0, 0.5, 0)); }
}
const wheel = (b, x, y, z, r = 0.24, w = 0.14) => b.ring("plain", 0x1e2022, x, y, z, r - w / 2, w / 2, 0, 0, E, 14, 6).cyl("*metal", 0x9aa4a8, x, y - w * 0.4, z, r * 0.5, w * 0.8, 10, r * 0.5, 0, 0, E);

// ---------- the airliner ----------
// Its lower half are the walls of a house, see airfield.js: this is what lies over it. L, D: half as long and half as wide as the
// room, H: how high the walls are. nose: the end with the pilots, else the end with the tail. open: the side where it has broken.
export const HULL = 2.02;
const WINDOWS = (b, x0, x1, H, D, s) => { const n = Math.floor((x1 - x0) / 0.62); for (let i = 0; i < n; i++) { const x = x0 + 0.31 + i * 0.62, a = 1.13, y = H + cos(a) * HULL * 0.86, z = s * sin(a) * D * 1.005; b.frame(x, y - 0.17, z, 0, 0, 0, () => b.box("*plain", GLASS, 0, 0, 0, 0.26, 0.36, 0.05, -s * 0.36).box("*plain", 0xd0d6d6, 0, -0.03, -s * 0.012, 0.34, 0.42, 0.04, -s * 0.36)); } };
export function hull(b, L, D, H, { nose = false } = {}) {
  const W = D + 0.12, tone = (a) => (abs(a) > 1.36 ? TEAL : abs(a) > 1.24 ? 0xd8a838 : WHITE), ring = (x, k = 1, y = 0) => ({ x, y: H + y, r: HULL * k, w: W * k });
  if (nose) {
    skin(b, "*metal", tone, [ring(-L + 2.2), ring(L)]);
    // The room of the pilots: it falls away in front, with four panes.
    skin(b, "*metal", tone, [ring(-L - 0.1, 0.74, 0), ring(-L + 1, 0.93), ring(-L + 2.2)]);
    for (const [a, w] of [[0.32, 0.74], [-0.32, 0.74], [0.86, 0.6], [-0.86, 0.6]]) b.frame(-L + 0.42, H + cos(a) * 1.66, sin(a) * W * 0.86, 0, 0, 0.42, () => b.box("*plain", GLASS, 0, 0, 0, 0.72, 0.05, w, a * 0.9, 0, 0));
  } else {
    skin(b, "*metal", tone, [ring(-L), ring(L - 2.6), ring(L, 0.86, 0.16)]);
  }
  for (const s of [-1, 1]) WINDOWS(b, nose ? -L + 2.8 : -L + 0.7, nose ? L - 0.8 : L - 2.8, H, W, s);
  // Seams, and what the fall has left on it.
  for (let x = -L + (nose ? 2.2 : 1.6); x < L - 0.6; x += 2.4) for (let k = 0; k < 9; k++) { const s = 1.3 - k * 0.29, t = s - 0.29; b.bar("*metal", 0xb8c0c0, x, H + cos(s) * HULL * 1.004, sin(s) * W * 1.004, x, H + cos(t) * HULL * 1.004, sin(t) * W * 1.004, 0.035, 0.02); }
  write(b, nose ? "СЕВЕР" : "АЭРО", { x: nose ? L * 0.2 : -L * 0.2, y: H + 0.62, z: W * 0.97, h: 0.62, t: 0.11, d: 0.03, m: "*plain", hex: 0x1f5f66 });
  return HULL + 0.1;
}
// Where it has broken: ribs that stand out, sheets torn into points, wires. x: the end, out: which way it is open.
export function breach(b, x, out, D, H, n = 11) {
  for (let i = 0; i < n; i++) {
    const a = -E * 1.1 + (P * 1.1 * i) / (n - 1), z = sin(a) * (D + 0.1), y = max(0.15, H + cos(a) * HULL), long = 0.35 + ((i * 7) % 5) * 0.17;
    b.bar("*metal", 0x8a9498, x, y, z, x + out * long, y + wob(0.18), z + wob(0.16), 0.06, 0.05);
    if (i < n - 1) { const c = a + 0.15, q = [x + out * (0.3 + ((i * 3) % 4) * 0.14), max(0.1, H + cos(c) * HULL * (1 + wob(0.05))), sin(c) * (D + 0.12)], p1 = [x, H + cos(a) * HULL, z], p2 = [x, H + cos(a + 0.3) * HULL, sin(a + 0.3) * (D + 0.1)]; const list = out > 0 ? [p1, q, p2] : [p2, q, p1]; b.face("*metal", 0xb8c0c0, list, 0, 1).face("*metal", 0x6a7478, [...list].reverse(), 0, 1); }
  }
  for (let i = 0; i < 7; i++) { const a = wob(2), y = H + cos(a) * HULL * 0.92; b.rod("plain", pick([0xc83a2c, 0x2c2e30, 0xd8a838]), x, y, sin(a) * D * 0.9, x + out * (0.5 + abs(wob(0.7))), max(0.1, y - 0.5 - abs(wob(0.8))), sin(a) * D * 0.9 + wob(0.4), 0.016, 4); }
}
// The nose that sticks out of the grass, and the tail with its fin: they stay where they are when he is inside.
export function snout(b, x, H, D) {
  const W = D + 0.12; skin(b, "*metal", (a) => (abs(a) > 1.36 ? TEAL : WHITE), [{ x: x - 1.5, y: H - 0.5, r: 0.1, w: 0.1 }, { x: x - 1.36, y: H - 0.46, r: 0.55, w: 0.6 }, { x: x - 0.8, y: H - 0.24, r: 1.05, w: 1.24 }, { x: x - 0.1, y: H, r: HULL * 0.74, w: W * 0.74 }], -2.6, 2.6, 16);
  b.mark("rubble", 0xffffff, x - 1.2, 0, 3.4, 4.4, 0.6, 0.9, 0.02); for (let i = 0; i < 6; i++) b.box("dirt", 0x9a8468, x - 1.6 + wob(1.4), 0, wob(3), 0.7 + abs(wob(0.7)), 0.3 + abs(wob(0.3)), 0.6, wob(0.4), wob(3), wob(0.4));
}
export function fin(b, x, H, D) {
  skin(b, "*metal", (a) => (abs(a) > 1.36 ? TEAL : WHITE), [{ x, y: H + 0.16, r: HULL * 0.86, w: (D + 0.12) * 0.86 }, { x: x + 1.6, y: H + 0.5, r: 1.05, w: 1.05 }, { x: x + 3, y: H + 0.8, r: 0.4, w: 0.4 }, { x: x + 3.3, y: H + 0.86, r: 0.05, w: 0.05 }], -P, P, 14);
  // Its fin is as high as a house, with a crane on it: that was the sign of the line.
  b.on({ tall: true }, () => {
    const y = H + 1.7, top = 3.9, f = (z) => [[x - 0.7, y, z], [x + 2.4, y - 0.5, z], [x + 3.7, y + top, z], [x + 2.2, y + top, z]];
    b.face("*metal", TEAL, f(0.11), 0, 1).face("*metal", TEAL, [...f(-0.11)].reverse(), 0, 1).bar("*metal", 0x257370, x - 0.7, y, 0, x + 2.2, y + top, 0, 0.22, 0.1).bar("*metal", 0x257370, x + 2.4, y - 0.5, 0, x + 3.7, y + top, 0, 0.22, 0.08).box("*metal", 0xd8a838, x + 2.95, y + top - 0.02, 0, 1.55, 0.1, 0.24);
    for (const s of [-1, 1]) b.frame(x + 1.7, y + 1.4, s * 0.125, 0, s < 0 ? P : 0, 0, () => { b.face("*plain", 0xf0ece0, [[-0.62, 0.34, 0], [0.1, 0.52, 0], [0.62, 1.24, 0], [0.2, 0.86, 0]]).face("*plain", 0xf0ece0, [[-0.1, 0.5, 0.002], [0.34, 0.14, 0.002], [0.8, 0.42, 0.002], [0.22, 0.62, 0.002]]).bar("*plain", 0xf0ece0, -0.62, 0.36, 0, -1, 0.7, 0, 0.05, 0.05); });
  });
  for (const s of [-1, 1]) wing(b, "*metal", WHITE, s > 0 ? [[x + 0.6, 0.7], [x + 2.6, 0.5], [x + 3, 3.2], [x + 2.1, 3.2]] : [[x + 2.1, -3], [x + 3, -3], [x + 2.6, -0.5], [x + 0.6, -0.7]], H + 0.66, 0.12);
}
// One of its engines: it lies in the grass and has dug itself in.
export function jet(b, burnt = true) {
  b.shade(1.7, 3, 0.5).cyl("*metal", burnt ? 0x8a8078 : WHITE, 0, 0.82 - 1.3, 0, 0.8, 2.6, 18, 0.62, E).ring("*metal", 0xc8d0d0, 0, 0.82, 1.32, 0.76, 0.09, E, 0, 0, 20, 6).cyl("plain", 0x101214, 0, 0.82 - 0.05, 1.27, 0.7, 0.1, 18, 0.7, E).lathe("*metal", 0x6a7478, [[0.2, 0], [0.12, 0.2], [0, 0.26]], 0, 0.82, 1.28, 12, E);
  for (let i = 0; i < 12; i++) b.frame(0, 0.82, 1.32, 0, 0, (i * P) / 6, () => b.box("*metal", 0x8a9498, 0, 0.2, 0, 0.1, 0.48, 0.02, 0, 0.5, 0)); if (burnt) b.smear("soot", 0xffffff, 0, 0.9, 1.45, 1.3, 1, 0, 0.7);
}

// ---------- the small ones ----------
const SHIRT = [[0xe8e4d8, 0xc84a34], [0xe8e0c4, 0x3a6a9a], [0xd8dcd8, 0x3a8a5a], [0xf0e6c8, 0xd89a2c]];
// A high wing over a small cabin, three wheels, one propeller. o.k: whose colours, lost: a wing that lies beside it, down: its nose
// in the ground, burnt.
function flyer(b, o) {
  const [body, trim] = o.burnt ? [0x4a4440, 0x3a3432] : SHIRT[o.k || 0], up = o.down ? 0.55 : 0.86;
  b.shade(1.6, 5.4, 0.45).shade(o.lost ? 4 : 7.4, 1.3, 0.3);
  b.frame(0, up, 0, o.down ? 0.2 : 0, 0, o.tip || 0, () => {
    const R = (z, w, h, y) => ({ z, w, h, y }), rings = [R(1.75, 0.34, 0.3, 0.1), R(1.2, 0.46, 0.42, 0.12), R(0.55, 0.52, 0.62, 0.26), R(-0.7, 0.5, 0.62, 0.28), R(-1.6, 0.3, 0.36, 0.22), R(-2.9, 0.1, 0.16, 0.24)], n = 10, at = (q, a) => [sin(a) * q.w, q.y + cos(a) * q.h, q.z];
    for (let i = 0; i < rings.length - 1; i++) for (let k = 0; k < n; k++) { const s = (2 * P * k) / n, t = (2 * P * (k + 1)) / n, [p, q] = [rings[i], rings[i + 1]]; b.face("*metal", cos((s + t) / 2) < -0.2 ? trim : body, [at(p, s), at(q, s), at(q, t), at(p, t)], 2, 1); }
    b.cyl("*metal", DARKER, 0, 0.1 - 0.06, 1.75, 0.33, 0.12, 14, 0.33, E); prop(b, 0, 0.1, 1.8, 0.92, o.a ?? 0.4, 2, o.down ? 1 : 0);
    // Panes in front and at the sides.
    b.box("*plain", GLASS, 0, 0.56, 0.84, 0.78, 0.44, 0.05, -0.55).box("*plain", GLASS, 0.5, 0.46, 0.1, 0.05, 0.36, 0.95).box("*plain", GLASS, -0.5, 0.46, 0.1, 0.05, 0.36, 0.95).bar("*metal", trim, 0, 0.36, -0.9, 0, 0.32, -2.8, 0.03, 0.02);
    b.on({ tall: true }, () => { for (const s of o.lost ? [-o.lost] : [-1, 1]) { wing(b, "*metal", body, s > 0 ? [[0, 0.62], [3.5, 0.5], [3.6, -0.35], [0, -0.5]] : [[0, -0.5], [-3.6, -0.35], [-3.5, 0.5], [0, 0.62]], 0.88, 0.1, { tip: 0.4 }); b.box("*metal", trim, s * 3.3, 1.02, 0.08, 0.55, 0.1, 0.9); b.bar("*metal", STEEL, s * 0.48, 0.05, 0.2, s * 1.7, 0.92, 0.1, 0.05, 0.07); } });
    for (const s of [-1, 1]) wing(b, "*metal", body, s > 0 ? [[0, -2.45], [1.15, -2.6], [1.15, -3], [0, -3]] : [[0, -3], [-1.15, -3], [-1.15, -2.6], [0, -2.45]], 0.3, 0.05);
    const f = (x) => [[x, 0.34, -3], [x, 0.34, -2.2], [x, 1.3, -2.8], [x, 1.3, -3.15]]; b.face("*metal", trim, f(0.035), 2, 1).face("*metal", trim, [...f(-0.035)].reverse(), 2, 1);
  });
  for (const s of [-1, 1]) if (!(o.down && s > 0)) { b.bar("*metal", STEEL, s * 0.35, up - 0.1, 0.1, s * 0.86, 0.24, 0.1, 0.05, 0.08); wheel(b, s * 0.94, 0.22, 0.1, 0.22, 0.13); } if (!o.down) { b.bar("*metal", STEEL, 0, up - 0.1, 1.3, 0, 0.2, 1.4, 0.05); wheel(b, 0, 0.18, 1.4, 0.18, 0.1); }
  if (o.lost) b.frame(o.lost * 2.6, 0.08, -0.9, 0, 0.7, 0.05, () => wing(b, "*metal", body, [[-1.7, 0.5], [1.8, 0.45], [1.8, -0.4], [-1.7, -0.5]], 0, 0.1));
  if (o.burnt) b.mark("soot", 0xffffff, 0, 0, 5, 6, 0.4, 0.9);
}
// The helicopter: an egg of glass and a long tail, the mast on its back is empty.
function copter(b) {
  const red = 0xb8482c, pale = 0xe8e2d0; b.shade(2.2, 7, 0.45);
  for (const s of [-1, 1]) { b.rod("*metal", STEEL, s * 1.02, 0.1, -1.5, s * 1.02, 0.1, 1.9, 0.055, 7).rod("*metal", STEEL, s * 1.02, 0.1, 1.9, s * 1.02, 0.34, 2.3, 0.05, 6); for (const z of [-0.8, 0.9]) b.rod("*metal", STEEL, s * 1.02, 0.12, z, s * 0.5, 0.75, z, 0.045, 6); }
  b.ball("*metal", red, 0, 1.4, 0.1, 0.98, 0.86, 1.6, 16, 9).ball("*plain", GLASS, 0, 1.46, 0.62, 0.92, 0.8, 1.24, 14, 8).box("*metal", pale, 0, 1.36, 0.1, 2, 0.1, 2.4).box("*metal", red, 0, 2.06, -0.5, 0.9, 0.44, 1.5).cyl("*metal", 0x50585c, 0, 2.45, -0.4, 0.09, 0.6, 9, 0.06).cyl("*metal", 0x3a4246, 0, 2.9, -0.4, 0.2, 0.12, 12, 0.2);
  for (const a of [0.4, 1.97]) b.bar("*metal", 0x50585c, 0, 2.98, -0.4, cos(a) * 0.5, 2.94, -0.4 + sin(a) * 0.5, 0.08, 0.05);
  b.rod("*metal", pale, 0, 1.62, -1.2, 0, 1.86, -5, 0.24, 10, 0.1).box("*metal", red, 0, 1.76, -5, 0.06, 1.1, 0.6, 0.3).ring("*metal", 0x3a4246, 0.1, 2.02, -4.9, 0.02, 0.05, 0, 0, E, 10, 5); for (let i = 0; i < 2; i++) b.frame(0.14, 2.02, -4.9, 0.6 + i * P, 0, 0, () => b.box("*metal", 0x2c3234, 0, 0.05, 0, 0.03, 0.55, 0.09));
  // The door hangs open, someone has taken the seat out.
  b.frame(1, 0.85, 0.9, 0, 0.9, 0, () => b.soft("*metal", red, 0, 0, -0.45, 0.06, 1.05, 0.9, 0.04)).box("plain", 0x14181a, 0.94, 0.86, 0.46, 0.05, 1, 0.84); b.mark("oil", 0xffffff, 0.3, -0.4, 1.8, 1.6, 0.4, 0.8);
}
// The one that will fly again one day: two engines, a tall tail, a skin of cream and green. It stands on three jacks, one of its
// engines lies open.
function veteran(b, o, W) {
  const up = 1.35, green = 0x3f6f5a; b.shade(2.4, 9, 0.5).shade(11, 2.4, 0.35);
  b.frame(0, up, 0, 0, 0, 0, () => {
    const rings = [[4.4, 0.16, 0.16, 0.5], [4.1, 0.46, 0.46, 0.55], [3.3, 0.74, 0.74, 0.68], [2.2, 0.88, 0.94, 0.86], [-1.4, 0.88, 0.94, 0.88], [-3.2, 0.5, 0.56, 0.98], [-4.7, 0.12, 0.16, 1.1]].map(([z, w, h, y]) => ({ z, w, h, y })), n = 16, at = (q, a) => [sin(a) * q.w, q.y + cos(a) * q.h, q.z];
    b.on({ tall: true }, () => { for (let i = 0; i < rings.length - 1; i++) for (let k = 0; k < n; k++) { const s = (2 * P * k) / n, t = (2 * P * (k + 1)) / n, [p, q] = [rings[i], rings[i + 1]], c = cos((s + t) / 2); b.face("*metal", c < -0.3 ? green : c < 0.05 ? 0xd89a2c : CREAM, [at(p, s), at(q, s), at(q, t), at(p, t)], 2, 1); }
      b.box("*plain", GLASS, 0.3, 1.32, 2.86, 0.56, 0.5, 0.05, -0.62, 0.3).box("*plain", GLASS, -0.3, 1.32, 2.86, 0.56, 0.5, 0.05, -0.62, -0.3); both((s) => { for (let i = 0; i < 5; i++) b.box("*plain", GLASS, s * 0.87, 0.98, 1.6 - i * 0.62, 0.05, 0.36, 0.36); });
      // The wing goes over the cabin.
      both((s) => wing(b, "*metal", CREAM, s > 0 ? [[0, 1.75], [5.4, 1.2], [5.5, 0.2], [0, -0.2]] : [[0, -0.2], [-5.5, 0.2], [-5.4, 1.2], [0, 1.75]], 1.74, 0.17, { tip: 0.35 })); both((s) => b.box("*metal", green, s * 4.9, 2.04, 0.72, 1, 0.05, 1.02));
      for (const s of [-1, 1]) { b.cyl("*metal", s > 0 ? 0x5a6468 : green, s * 2.05, 1.66 - 1.1, 1.3, 0.46, 2.2, 14, 0.3, E).ring("*metal", 0xc8b070, s * 2.05, 1.66, 2.42, 0.4, 0.07, E, 0, 0, 16, 5); for (let i = 0; i < 7; i++) b.frame(s * 2.05, 1.66, 2.34, 0, 0, (i * 2 * P) / 7, () => b.box("*metal", 0x3a3e40, 0, 0.12, 0, 0.13, 0.26, 0.14)); prop(b, s * 2.05, 1.66, 2.46, 1.12, s > 0 ? 0.2 : 0.9, 3); }
      both((s) => wing(b, "*metal", CREAM, s > 0 ? [[0, -3.5], [1.9, -3.9], [1.9, -4.5], [0, -4.6]] : [[0, -4.6], [-1.9, -4.5], [-1.9, -3.9], [0, -3.5]], 1.22, 0.08));
      const f = (x) => [[x, 1.2, -4.8], [x, 1.2, -3], [x, 2.9, -4.2], [x, 2.9, -4.9]]; b.face("*metal", green, f(0.06), 2, 1).face("*metal", green, [...f(-0.06)].reverse(), 2, 1); for (const s of [-1, 1]) b.frame(s * 0.07, 1.62, -4.3, 0, s * E, 0, () => write(b, "21", { y: 0, z: 0, h: 0.42, t: 0.08, d: 0.02, m: "*plain", hex: 0xf4ecd0 })); });
    both((s) => { b.bar("*metal", STEEL, s * 0.8, 0.3, 0.8, s * 2.05, 1.3, 0.9, 0.07, 0.1); });
  });
  // Jacks: three legs each, red.
  for (const [x, z] of [[-2.05, 0.9], [2.05, 0.9], [0, -3.4]]) { for (let i = 0; i < 3; i++) { const a = i * 2.09 + 0.5; b.rod("*metal", 0xc83a2c, x + cos(a) * 0.42, 0, z + sin(a) * 0.42, x, 1, z, 0.04, 6); } b.cyl("*metal", 0xd8dcdc, x, 0.7, z, 0.06, z < 0 ? up + 0.1 : 1.55, 8); }
  both((s) => wheel(b, s * 2.05, 1.1, 0.4, 0.34, 0.2));
  W.solids.push(...[[0, 0.4, 0.7, 3.4], [-2.05, 0.9, 0.42, 0.42], [2.05, 0.9, 0.42, 0.42], [0, -3.4, 0.42, 0.42]].map(([x, z, hw, hd]) => { const [X, Z] = W.world(x, z); return { x: X, z: Z, hw, hd, turn: o.turn || 0, h: 1.4 }; }));
}
export const PLANES = {
  flyer: [1.15, 5, 1.5, flyer], copter: [2, 3.6, 2.4, copter], veteran: [0, 0, 0, veteran], jet12: [1.6, 2.7, 1.6, (b, o) => jet(b, o.burnt !== 0)],
};
