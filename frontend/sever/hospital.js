// The old hospital: wards, a theatre, a laboratory, quarantine tents and a helicopter that did not make it.
import { rand } from "./models.js";
import { FLOOR } from "./houses.js";
import { YARD } from "./outdoor.js";
import { kit, pad, stone, PROPS } from "./props.js";
import { lies } from "./wheels.js";

const P = Math.PI, E = P / 2, { pick, wob, legs, wheel, goods, book } = kit;
const WHITE = 0xe8ecea, TEAL = 0x4a9a94, MINT = 0xa9c6c0, RED = 0xb8382e, STEEL = 0x8a9294, SAGE = 0x6f7a5c;

// Round-cornered rings along z for hulls: [z, width, height, middle].
const ring = ([z, w, h, y], from = 0, to = 6.2832, n = 14, k = 1, p = 0.62) => Array.from({ length: n }, (_, i) => {
  const a = from + ((to - from) * i) / (to - from > 6.2 ? n : n - 1), c = Math.cos(a), s = Math.sin(a);
  return [Math.sign(c) * Math.abs(c) ** p * (w / 2) * k, y + Math.sign(s) * Math.abs(s) ** p * (h / 2) * k, z];
});

const THINGS = {
  // ---------- the helicopter ----------
  heli: [0, 0, 0, (b, o, W) => {
    const hull = [[-2.45, 0.5, 0.52, 1.76], [-2.2, 0.68, 0.74, 1.7], [-1.7, 1.26, 1.34, 1.48], [-0.95, 1.7, 1.76, 1.3], [0.5, 1.74, 1.78, 1.28], [1.4, 1.6, 1.52, 1.16], [2.02, 1.12, 0.98, 1], [2.36, 0.5, 0.42, 0.94]];
    b.frame(0, -0.16, 0, 0.05, 0, 0.15, () => {
      b.loft("*plain", WHITE, hull.map((r) => ring(r))).loft("*plain", 0x17242c, [[0.62, 1.74, 1.78, 1.28], [1.4, 1.61, 1.54, 1.16], [2.02, 1.13, 1, 1], [2.22, 0.76, 0.66, 0.97]].map((r) => ring(r, 0.3, 2.84, 10, 1.022)), { closed: false, caps: false });
      b.bar("*plain", WHITE, 0, 2.21, 0.66, 0, 1.55, 2.06, 0.07, 0.06).soft("*plain", RED, 0, 2.02, -0.5, 0.86, 0.42, 1.9, 0.12).box("plain", 0x14181a, 0, 2.14, 0.46, 0.5, 0.18, 0.02).box("*plain", RED, 0, 0.62, -0.1, 1.77, 0.13, 2.9);
      for (const s of [-1, 1]) b.cyl("*metal", 0x3a3e40, s * 0.3, 2.2, -1.5, 0.1, 0.3, 9, 0.12, -1.1, 0, 0).box("*plain", 0x17242c, s * 0.872, 1.28, 0.24, 0.03, 0.5, 0.5).sign("redcross", s * 0.892, 0.86, -1.02, 0.42, 0.42, s * E);
      b.box("plain", 0x101416, 0.868, 0.66, -0.36, 0.03, 1.24, 0.72).soft("*plain", WHITE, 0.92, 0.64, -1.02, 0.06, 1.28, 0.8, 0.03).box("*plain", 0x17242c, 0.955, 1.3, -1.02, 0.01, 0.48, 0.54).sign("redcross", 0.957, 0.8, -1.02, 0.4, 0.4, E);
      for (const s of [-1, 1]) { b.rod("*metal", 0x4a5054, s * 0.92, s > 0 ? 0.06 : 0.24, -1.4, s * 0.92, s > 0 ? 0.06 : 0.24, 1.3, 0.045, 7).rod("*metal", 0x4a5054, s * 0.92, s > 0 ? 0.06 : 0.24, 1.3, s * 0.9, 0.34, 1.62, 0.045, 7); for (const z of [-0.8, 0.8]) b.rod("*metal", 0x4a5054, s * 0.92, s > 0 ? 0.08 : 0.26, z, s * 0.55, 0.5, z, 0.035, 6); }
      b.on({ tall: true }, () => {
        b.cyl("*metal", 0x5a6266, 0, 2.4, -0.3, 0.07, 0.46, 9).cyl("*metal", 0x3a3e40, 0, 2.8, -0.3, 0.2, 0.12, 12, 0.14);
        const blade = (a, l, dip, tip) => b.frame(0, 2.86, -0.3, 0, a, 0, () => { const n = 6, rows = []; for (let i = 0; i <= n; i++) { const t = i / n, x = 0.15 + t * l, y = -dip * t * t; rows.push([[x, y + 0.02, 0.15], [x, y + 0.02, -0.15], [x, y - 0.02, -0.15], [x, y - 0.02, 0.15]]); } b.loft("*metal", 0x3a4246, rows.map((r) => r.slice().reverse())); if (tip) b.box("*plain", 0xe0b838, 0.15 + l - 0.2, -dip - 0.02, 0, 0.4, 0.05, 0.31); });
        blade(0.55, 4.5, 0.75, 1); blade(2.2, 4.3, 0.55, 1); blade(3.6, 1.5, 0.12, 0); blade(5.15, 4.4, 2.5, 0);
      });
    });
    // The tail broke off, only cables still hold it.
    for (const [x, y, u, v, c] of [[-0.12, 1.9, -0.72, 0.74, 0x1a1c1e], [0.1, 1.7, -0.5, 0.62, 0xa83a2c], [0, 1.45, -0.66, 0.4, 0x1a1c1e]]) b.rod("plain", c, x, y, -2.4, (x + u) / 2, v * 0.55, -2.75, 0.022, 5).rod("plain", c, (x + u) / 2, v * 0.55, -2.75, u, v, -3.12, 0.022, 5);
    b.frame(-0.75, 0.3, -3.4, 0.1, 0.42, 0.24, () => {
      b.loft("*plain", WHITE, [[-3.2, 0.2, 0.22, 0], [-2.4, 0.26, 0.28, 0], [0, 0.46, 0.48, 0], [0.28, 0.34, 0.4, 0.03]].map((r) => ring(r))).loft("*plain", RED, [[-1.6, 0.35, 0.37, 0], [-1.05, 0.4, 0.42, 0]].map((r) => ring(r, 0, 6.2832, 14, 1.02)), { caps: false });
      b.face("*plain", RED, [[0.05, 0.02, -2.5], [0.05, 0.02, -3.2], [0.05, 1.15, -3.75], [0.05, 1.15, -3.35]], 2, 1).face("*plain", RED, [[-0.05, 0.02, -3.2], [-0.05, 0.02, -2.5], [-0.05, 1.15, -3.35], [-0.05, 1.15, -3.75]], 2, 1).bar("*plain", RED, 0, 0.02, -3.2, 0, 1.15, -3.75, 0.1, 0.05).bar("*plain", RED, 0, 0.06, -2.5, 0, 1.15, -3.35, 0.1, 0.05).box("*plain", WHITE, 0, 0, -2.2, 1.5, 0.05, 0.42);
      b.cyl("*metal", 0x3a3e40, 0.1, 0.5, -3.3, 0.06, 0.12, 8, 0.06, 0, 0, E); for (const a of [0.5, 0.5 + P]) b.bar("*metal", 0x3a4246, 0.16, 0.5, -3.3, 0.16, 0.5 + Math.sin(a) * 0.62, -3.3 + Math.cos(a) * 0.62, 0.03, 0.12);
    });
    b.frame(3.1, 0.05, 2.1, 0.02, 0.8, 0.05, () => b.box("*metal", 0x3a4246, 0, 0, 0, 3, 0.05, 0.3).box("*plain", 0xe0b838, 1.35, 0.005, 0, 0.3, 0.055, 0.31)); b.mark("soot", 0xffffff, -0.4, -2.6, 3.4, 3.4, 1, 0.9, 0.095).mark("soot", 0xffffff, 1.2, 0.8, 2.8, 2.8, 2, 0.7, 0.096).mark("shards", 0xffffff, 0.6, 2.7, 2, 2, 1, 1, 0.097).mark("shards", 0xffffff, -1.6, 1.4, 1.4, 1.4, 3, 1, 0.097).mark("oil", 0xffffff, -0.6, -1.6, 1.8, 1.8, 0, 0.8, 0.098);
    for (const [x, z, hw, hd, t] of [[0, 0, 0.98, 2.3, 0], [-1.22, -4.45, 0.3, 2.2, 0.42]]) { const [X, Z] = W.world(x, z); W.solids.push({ x: X, z: Z, hw, hd, turn: (o.turn || 0) + t }); }
  }],
  truck: [2.3, 6.2, 2.8, (b, o) => {
    const c = SAGE, d = 0x4a5240; b.box("*metal", 0x2c302a, 0, 0.5, -0.1, 1, 0.2, 6).soft("*plain", c, 0, 0.72, 1.55, 2, 1.36, 1.45, 0.1).soft("*plain", c, 0, 0.72, 2.6, 1.46, 0.66, 1.1, 0.08).box("*metal", 0x2c302a, 0, 0.78, 3.16, 1.1, 0.5, 0.03).box("*metal", d, 0, 0.42, 3.22, 2.1, 0.2, 0.14);
    for (let i = 0; i < 6; i++) b.box("*metal", 0x8a9080, -0.42 + i * 0.17, 0.8, 3.18, 0.05, 0.46, 0.02); for (const s of [-1, 1]) b.cyl("!plain", 0xf0e8c0, s * 0.78, 0.98, 3.05, 0.12, 0.08, 12, 0.12, E).soft("*plain", c, s * 0.9, 0.66, 2.62, 0.5, 0.2, 1.24, 0.07).box("*plain", 0x18242a, s * 1.003, 1.42, 1.6, 0.02, 0.44, 0.9).rod("*metal", 0x2c302a, s * 1, 1.4, 2.2, s * 1.3, 1.55, 2.26, 0.016, 4).box("*metal", 0x2c302a, s * 1.3, 1.36, 2.26, 0.05, 0.36, 0.18);
    b.box("*plain", 0x18242a, 0, 1.42, 2.278, 1.7, 0.46, 0.02).box("*plain", c, 0, 1.4, 2.285, 0.06, 0.5, 0.03).soft("*plain", 0x4a7f9a, 0, 2.08, 1.7, 0.7, 0.12, 0.2, 0.04);
    b.box("wood", 0x9a9478, 0, 0.8, -1.28, 2.2, 0.08, 3.9); for (const s of [-1, 1]) for (let i = 0; i < 3; i++) b.box("wood", pick([0x8a8a68, 0x7e8060]), s * 1.08, 0.88 + i * 0.19, -1.28, 0.05, 0.17, 3.9); for (let i = 0; i < 3; i++) b.box("wood", 0x8a8a68, 0, 0.88 + i * 0.19, 0.64, 2.2, 0.17, 0.05);
    const arc = (z, k = 1) => [[1.12, 1.42], [1.12, 2.12], [0.84, 2.5], [0.3, 2.7], [-0.3, 2.7], [-0.84, 2.5], [-1.12, 2.12], [-1.12, 1.42]].map(([x, y]) => [x * k, 1.42 + (y - 1.42) * k, z]), rows = []; for (let i = 0; i <= 8; i++) rows.push(arc(-3.24 + i * 0.488, i % 2 ? 0.975 : 1)); b.loft("canvas", o.cover ?? 0xc8d0a4, rows, { closed: false, caps: false }).loft("canvas", o.cover ?? 0xc8d0a4, rows.map((r) => r.slice().reverse()), { closed: false, caps: false });
    b.face("canvas", o.cover ?? 0xc8d0a4, arc(0.66), 0, 1); for (const s of [-1, 1]) if (!o.army) b.box("*plain", 0xf0ece4, s * 1.135, 1.5, -1.3, 0.01, 0.62, 0.62).sign("redcross", s * 1.145, 1.52, -1.3, 0.58, 0.58, s * E);
    for (const [x, z] of b.bare ? [[-0.5, -1.9], [0.5, -1.8]] : [[-0.5, -2.6], [0.5, -2.7], [0, -1.7]]) b.box("grain", pick([0xc8a878, 0xb89868]), x, 0.88, z, 0.8, 0.62, 0.7, 0, wob(0.2));
    for (const s of [-1, 1]) for (const z of [2.6, -1.7, -2.85]) wheel(b, s * 0.92, 0.46, z, 0.46, 0.32, 0x5a6050);
  }],
  shower: [0, 0, 0, (b, o, W) => {
    b.box("*metal", 0x9aa4a8, 0, 0, 0, 2, 0.05, 2.6).box("plain", 0x3a4448, 0, 0.05, 0, 1.7, 0.008, 2.4); for (const z of [-1.1, 0, 1.1]) { for (const s of [-1, 1]) b.rod("*metal", 0xd8b838, s * 0.95, 0, z, s * 0.95, 2.35, z, 0.04, 7).cyl("*metal", 0xc8ced0, s * 0.87, 1.1, z, 0.03, 0.1, 7, 0.05, 0, 0, s * E).cyl("*metal", 0xc8ced0, s * 0.87, 1.7, z, 0.03, 0.1, 7, 0.05, 0, 0, s * E); b.rod("*metal", 0xd8b838, -0.95, 2.35, z, 0.95, 2.35, z, 0.04, 7).cyl("*metal", 0xc8ced0, 0, 2.22, z, 0.07, 0.1, 9, 0.03); }
    for (const s of [-1, 1]) { b.pane(0xa8d0d8, 0.28, [[s * 0.95, 0.15, 1.1], [s * 0.95, 0.15, -1.1], [s * 0.95, 2.1, -1.1], [s * 0.95, 2.1, 1.1]]); const [X, Z] = W.world(s * 0.95, 0); W.solids.push({ x: X, z: Z, hw: 0.08, hd: 1.3, turn: o.turn || 0 }); } b.on({ tall: true }, () => b.sign("quarantine", 0, 2.42, 1.12, 1.4, 0.7)).lathe("*plain", 0x3f6a9a, [[0.3, 0], [0.3, 0.9], [0.1, 1.05], [0, 1.05]], 1.5, 0, -0.6, 12).rod("plain", 0x26282a, 1.3, 0.8, -0.6, 0.95, 0.9, -0.1, 0.02, 5);
  }],
  tapes: [0, 0, 0, (b, o) => { const l = o.l || 3; for (const s of [-1, 1]) b.rod("*metal", 0xe8e4dc, s * l * 0.5, 0, 0, s * l * 0.5, 0.95, 0, 0.018, 5).cyl("concrete", 0xb8b2a8, s * l * 0.5, 0, 0, 0.13, 0.06, 9); const n = Math.round(l / 0.28); for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, y = 0.82 - Math.sin(t * P) * 0.12; b.box("*plain", i % 2 ? 0xc83a2c : 0xf0ece4, -l / 2 + l * t, y, 0, l / n + 0.01, 0.07, 0.008); } }],
  bedring: [0, 0, 0, (b, o, W) => {
    const r = 2.7; b.cyl("concrete", 0xc8ccc8, 0, 0, 0, r, 0.24, 36).cyl("dirt", 0x9a8a78, 0, 0.03, 0, r - 0.24, 0.24, 30); const [X, Z] = W.world(0, 0);
    for (let x = -r; x <= r; x += 0.3) for (let z = -r; z <= r; z += 0.3) { if (Math.hypot(x, z) > r - 0.36) continue; const cross = (Math.abs(x) < 0.5 && Math.abs(z) < 1.5) || (Math.abs(z) < 0.5 && Math.abs(x) < 1.5); b.on({ vary: 0.12 }, () => b.plant("bloom", cross ? pick([0xc8281e, 0xd83a2c]) : pick([0xf4f0e8, 0xe8ece8, 0xf0e8d8]), x + wob(0.1), z + wob(0.1), 0.42, 0.36, rand() * 3, 1, 0.12, 0.26)); }
    W.solids.push({ x: X, z: Z, hw: r, hd: r, turn: 0, test: (x, z, q) => Math.hypot(x - X, z - Z) < r + q });
  }],
  helipad: [0, 0, 0, (b) => { b.cyl("concrete", 0xb8c0c0, 0, 0, 0, 5.7, 0.08, 44).mark("pad", 0xf4f0e0, 0, 0, 8.6, 8.6, 0, 0.92, 0.088); for (let i = 0; i < 12; i++) { const a = i * 0.5236, x = Math.cos(a) * 5.4, z = Math.sin(a) * 5.4; b.cyl("*metal", 0x4a5054, x, 0.06, z, 0.1, 0.06, 9).cyl(i % 3 ? "*plain" : "!plain", i % 3 ? 0x8a3a30 : 0xff5a3a, x, 0.12, z, 0.07, 0.07, 9, 0.03); } for (let i = 0; i < 5; i++) b.mark(i % 2 ? "crackA" : "crackB", 0xffffff, wob(7), wob(7), 2.6, 2.6, rand() * 6, 0.7, 0.086); }],
  windsock: [0.3, 0.3, 4, (b) => b.on({ tall: true }, () => { b.rod("*metal", 0xe8ecea, 0, 0, 0, 0, 4.4, 0, 0.045, 7, 0.03); for (let i = 0; i < 5; i++) b.cyl("fabric", i % 2 ? 0xf0ece4 : 0xe0602c, 0.24 + i * 0.32, 4.2 - i * i * 0.035, 0, 0.2 - i * 0.022, 0.33, 10, 0.18 - i * 0.022, 0, 0, -E - i * 0.07); })],

  // ---------- the boiler house ----------
  boiler: [1.7, 3, 2.2, (b) => {
    b.lathe("*metal", 0x5a7a7c, [[0, 0], [0.55, 0.02], [0.78, 0.12], [0.82, 0.3], [0.82, 2.5], [0.78, 2.68], [0, 2.75]], 0, 1.02, 1.38, 20, -E).box("concrete", 0xa8a298, 0, 0, 0.8, 1.4, 0.34, 0.4).box("concrete", 0xa8a298, 0, 0, -0.8, 1.4, 0.34, 0.4); for (const z of [0.9, 0, -0.9]) b.ring("*metal", 0x3a4a4c, 0, 1.02, z, 0.83, 0.035, E, 0, 0, 22, 4);
    b.cyl("*metal", 0x2c3032, 0, 0.86, 1.36, 0.4, 0.1, 14, 0.4, E).box("!plain", 0xff7a28, 0, 0.84, 1.47, 0.3, 0.09, 0.02).box("!plain", 0xffa040, 0, 0.98, 1.47, 0.24, 0.05, 0.02).cyl("*plain", 0xf0ece0, 0.44, 1.38, 1.36, 0.12, 0.06, 12, 0.12, E).cyl("*plain", 0xf0ece0, -0.44, 1.38, 1.36, 0.12, 0.06, 12, 0.12, E).rod("*metal", 0x8a4a34, 0.4, 1.8, 0.5, 0.4, 2.6, 0.5, 0.07, 8).rod("*metal", 0x8a4a34, 0.4, 2.55, 0.5, 0.4, 2.55, -1.6, 0.07, 8).rod("*metal", STEEL, -0.35, 1.8, -0.7, -0.35, 2.7, -0.7, 0.16, 10).ring("*metal", RED, 0.4, 2.2, 0.62, 0.12, 0.018, E, 0, 0, 14, 5);
  }],
  chimney: [2.2, 2.2, 10, (b) => { b.box("brick", 0xd8b8a8, 0, 0, 0, 2.2, 1.5, 2.2).box("concrete", 0xb8b0a8, 0, 1.5, 0, 2.3, 0.14, 2.3).on({ tall: true }, () => { const H = 11; b.lathe("brick", 0xd8b0a0, [[0.92, 1.6], [0.86, 4], [0.76, 7.5], [0.68, H]], 0, 0, 0, 18); for (const [y, c] of [[H - 0.7, WHITE], [H - 1.4, RED], [H - 2.1, WHITE], [H - 2.8, RED]]) b.lathe("*plain", c, [[0.72 + (H - y) * 0.012, y], [0.7 + (H - y - 0.7) * 0.012, y + 0.7]], 0, 0, 0, 18); b.lathe("concrete", 0x8a847c, [[0.68, H], [0.78, H + 0.05], [0.78, H + 0.25], [0.56, H + 0.25], [0.56, H - 0.4], [0, H - 0.4]], 0, 0, 0, 18); for (let i = 0; i < 20; i++) b.box("*metal", 0x4a4e50, 0.4, 1.9 + i * 0.45, 0.86 - i * 0.0085, 0.4, 0.035, 0.1); for (const s of [-1, 1]) b.rod("*metal", 0x4a4e50, 0.4 + s * 0.2, 1.7, 0.92, 0.4 + s * 0.2, 10.6, 0.74, 0.016, 4); }); }],
  coal: [2.2, 1.6, 0.8, (b) => { b.lathe("rock", 0x62666e, [[1.05, 0], [0.75, 0.32], [0.3, 0.68], [0, 0.74]], 0, 0, 0, 10, 0, 1, 0, 1, 0.8); for (let i = 0; i < 26; i++) { const a = rand() * 6.3, r = Math.sqrt(rand()), k = 0.08 + rand() * 0.09; b.geo("*plain", pick([0x3a3e46, 0x4c5058, 0x2c3036]), stone(i), Math.cos(a) * r * 1.02, 0.7 * (1 - r) + 0.03, Math.sin(a) * r * 0.82, [k, k * 0.8, k], 0, a); } b.bar("wood", 0xb89474, 0.7, 0.1, 0.55, 0.35, 1.2, 0.2, 0.04).soft("*metal", 0x5a6266, 0.75, 0, 0.6, 0.26, 0.05, 0.34, 0.02, 0.3, 0.6); }],
  pipes: [0, 0, 0, (b, o) => { const l = o.l || 4; for (const [y, r, c] of [[1.9, 0.09, 0x8a4a34], [1.6, 0.07, 0x3f6a7a], [0.35, 0.06, STEEL]]) { b.rod("*metal", c, -l / 2, y, r + 0.03, l / 2, y, r + 0.03, r, 9); for (let i = 0; i <= l / 1.3; i++) b.ring("*metal", 0x3a3e40, -l / 2 + 0.2 + i * 1.3, y, r + 0.03, r + 0.012, 0.018, 0, 0, E, 12, 4); } b.rod("*metal", 0x3f6a7a, l * 0.22, 0.35, 0.09, l * 0.22, 1.6, 0.09, 0.04, 7).ring("*metal", RED, l * 0.22, 1, 0.2, 0.11, 0.016, E, 0, 0, 14, 5); }, "wall"],

  // ---------- indoors ----------
  mattress: [1, 2, 0.25, (b, o) => { b.soft("fabric", o.hex ?? 0xc8c0b0, 0, 0, 0, 0.95, 0.18, 1.95, 0.06, 0, wob(0.1)).soft("fabric", o.wool ?? 0x5a7068, 0.08, 0.14, 0.3, 0.9, 0.12, 1.2, 0.05, 0, 0.16).soft("fabric", 0xe0dccc, 0, 0.17, -0.76, 0.5, 0.12, 0.3, 0.05, 0, 0.2); }],
  gunrack: [1.5, 0.4, 1.9, (b) => b.box("*metal", 0x4a5240, 0, 0, -0.12, 1.5, 1.85, 0.08).box("*metal", 0x5a6450, 0, 0.1, 0.02, 1.5, 0.1, 0.3).box("*metal", 0x5a6450, 0, 1.1, -0.02, 1.5, 0.07, 0.16)],
  blood: [0, 0, 0, (b, o) => b.mark(o.art || "blood", 0xffffff, 0, 0, o.w || 1.3, o.d || o.w || 1.3, o.art ? 0 : rand() * 6, 0.9)],
  mains: [0, 0, 0, (b, o) => { const l = o.l || 4; for (const [z, r, c] of [[0.11, 0.08, 0x8a4a34], [0.29, 0.06, 0x3f6a7a]]) b.rod("*metal", c, -l / 2, 2.4, z, l / 2, 2.4, z, r, 8); for (let i = 0; i < l / 2; i++) b.box("*metal", 0x3a3e40, -l / 2 + 0.3 + i * 2, 2.29, 0.18, 0.05, 0.2, 0.36); }, "wall"],
  aquarium: [1.7, 0.6, 1.5, (b) => {
    b.box("grain", 0x6a4c3a, 0, 0, 0, 1.7, 0.62, 0.58).box("plain", 0x1c2224, 0, 0.62, 0, 1.72, 0.05, 0.6).box("dirt", 0xe0cca0, 0, 0.67, 0, 1.6, 0.08, 0.5).box("!plain", 0x2a8a9a, 0, 0.68, -0.25, 1.6, 0.7, 0.01).box("plain", 0x1c2224, 0, 1.4, 0, 1.72, 0.09, 0.6); for (let i = 0; i < 5; i++) b.geo("rock", pick([0x8a8a90, 0xa89a90]), stone(i), -0.6 + i * 0.3, 0.76, wob(0.3), [0.09, 0.07, 0.08], 0, i);
    for (const x of [-0.66, -0.3, 0.42, 0.68]) b.plant("grass", 0x6ac88a, x, wob(0.2), 0.26, 0.5, rand() * 3, 2, 0.3, 0.72); for (const [x, y, z, c] of [[-0.42, 1.1, 0.05, 0xf08a2c], [0.12, 0.98, -0.05, 0xf0d040], [0.3, 1.22, 0.1, 0xe85a3a], [-0.08, 1.2, 0.12, 0xf08a2c], [0.56, 1.05, 0, 0xe8ecf0]]) b.ball("*plain", c, x, y, z, 0.05, 0.035, 0.02, 9, 6).box("*plain", c, x - 0.06, y - 0.03, z, 0.035, 0.06, 0.008, 0, 0, 0.7);
    b.glass(0, 0.67, 0.285, 1.66, 0.74, 0, 0x8ad8e8, 0.2); b.pane(0x8ad8e8, 0.2, [[0.835, 0.67, 0.28], [0.835, 0.67, -0.28], [0.835, 1.41, -0.28], [0.835, 1.41, 0.28]]);
  }],
  lift: [0, 0, 0, (b, o) => { b.box("*metal", 0xa8b0b2, 0, 0, 0.03, 1.7, 2.3, 0.08).box("plain", 0x0e1214, 0, 0, 0.055, 1.3, 2.02, 0.06); for (const [x, w] of [[-0.42, 0.45], [0.46, 0.36]]) b.box("*metal", 0xc8d0d2, x, 0, 0.09, w, 2, 0.03).box("*metal", 0x9aa2a4, x, 0, 0.107, 0.02, 2, 0.004); b.box("plain", 0x14181a, 0, 2.1, 0.09, 0.4, 0.13, 0.02).box("!plain", 0xff6a3a, 0, 2.13, 0.103, 0.09, 0.07, 0.004).box("*metal", 0xc8d0d2, 1.05, 1, 0.03, 0.14, 0.26, 0.03).cyl("!plain", 0xffb050, 1.05, 1.16, 0.045, 0.026, 0.02, 8, 0.026, E); }, "wall"],
  teddy: [0, 0, 0, (b, o) => { const c = o.hex ?? 0xb8804c, d = 0xe0b890; b.soft("fabric", c, 0, 0.02, 0, 0.24, 0.26, 0.2, 0.09).ball("fabric", d, 0, 0.14, 0.07, 0.075, 0.09, 0.045, 9, 6).ball("fabric", c, 0, 0.36, 0.01, 0.12, 0.11, 0.105, 11, 7).ball("fabric", d, 0, 0.33, 0.1, 0.05, 0.04, 0.04, 8, 5).ball("plain", 0x201814, 0, 0.35, 0.138, 0.016, 0.013, 0.012, 6, 4); for (const s of [-1, 1]) b.ball("fabric", c, s * 0.09, 0.45, 0, 0.042, 0.042, 0.025, 8, 5).ball("plain", 0x201814, s * 0.042, 0.39, 0.108, 0.012, 0.012, 0.01, 6, 4).rod("fabric", c, s * 0.11, 0.22, 0.02, s * 0.19, 0.12, 0.1, 0.042, 7).rod("fabric", c, s * 0.07, 0.05, 0.05, s * 0.12, 0.045, 0.2, 0.05, 7).ball("fabric", d, s * 0.12, 0.045, 0.215, 0.04, 0.045, 0.02, 8, 5); }],
  blocks: [0, 0, 0, (b) => { for (const [x, y, z, c, t] of [[0, 0, 0, 0xd84a3a, 0.2], [0.16, 0, 0.05, 0x3f8ac8, 0.6], [0.07, 0.13, 0.02, 0xf0c040, 0.4], [-0.3, 0, 0.2, 0x5aa85a, 0.9], [0.34, 0, 0.28, 0xe88a3a, 0.1], [-0.12, 0, 0.36, 0x9a6ab8, 1.2]]) b.soft("*plain", c, x, y, z, 0.125, 0.125, 0.125, 0.015, 0, t); b.ring("*plain", 0xf0c040, 0.5, 0.03, -0.12, 0.09, 0.03, 0, 0, 0, 14, 7).ring("*plain", 0xd84a3a, 0.5, 0.08, -0.12, 0.07, 0.026, 0, 0, 0, 14, 7).ring("*plain", 0x3f8ac8, 0.5, 0.125, -0.12, 0.05, 0.023, 0, 0, 0, 14, 7); }],
  balloons: [0, 0, 0, (b) => { for (const [x, y, z, c] of [[-0.14, 1.95, 0, 0xe04a3a], [0.16, 2.12, 0.06, 0x3f8ac8], [0.02, 1.76, 0.18, 0xf0c040]]) b.ball("*plain", c, x, y, z, 0.15, 0.19, 0.15, 14, 9).lathe("*plain", c, [[0.025, 0], [0, 0.04]], x, y - 0.21, z, 6).rod("plain", 0xe8e8e0, x, y - 0.2, z, 0, 0.6, 0, 0.004, 3); }],
  toyshelf: [1.4, 0.36, 0.95, (b) => { const c = 0xf0e0b8; b.box("grain", c, 0, 0, -0.15, 1.4, 0.92, 0.03); for (const x of [-0.7, 0, 0.7]) b.box("grain", c, x, 0, 0, 0.04, 0.92, 0.34); for (const y of [0, 0.44, 0.9]) b.box("grain", c, 0, y, 0, 1.44, 0.035, 0.36); for (const [x, y, k] of [[-0.45, 0.04, 0xd84a3a], [-0.2, 0.04, 0x5aa85a], [0.3, 0.04, 0x3f8ac8], [0.52, 0.48, 0xf0c040], [-0.5, 0.48, 0x9a6ab8]]) b.soft("*plain", k, x, y, 0, 0.2, 0.2 + rand() * 0.1, 0.22, 0.03); b.ball("*plain", 0xe88a3a, 0.24, 0.58, 0.02, 0.1); for (let i = 0; i < 5; i++) book(b, -0.24 + i * 0.055, 0.48, 0, 0); b.frame(0.42, 0.935, 0, 0, -0.2, 0, () => THINGS.teddy[3](b, { hex: 0xd8a870 })).frame(-0.4, 0.935, 0, 0, 0.3, 0, () => THINGS.teddy[3](b, { hex: 0x8a5a3c })); }],
  skeleton: [0.6, 0.6, 1.9, (b) => {
    const c = 0xf0e8d0; b.cyl("*metal", 0x3a3e40, 0, 0, 0, 0.26, 0.04, 14).rod("*metal", 0x5a6266, 0, 0.04, -0.06, 0, 1.75, -0.06, 0.014, 5).ball("*plain", c, 0, 1.68, 0.01, 0.095, 0.115, 0.115, 12, 8).box("*plain", c, 0, 1.53, 0.05, 0.1, 0.06, 0.09).rod("*plain", c, 0, 0.95, -0.03, 0, 1.56, -0.02, 0.024, 6).ball("*plain", c, 0, 0.94, 0, 0.14, 0.08, 0.08, 10, 5); for (const s of [-1, 1]) b.ball("plain", 0x181410, s * 0.038, 1.69, 0.1, 0.024, 0.026, 0.02, 7, 5);
    for (let i = 0; i < 6; i++) b.ring("*plain", c, 0, 1.12 + i * 0.058, 0.03, 0.125 - Math.abs(i - 2.4) * 0.012, 0.01, 0.14, 0, 0, 14, 4); for (const s of [-1, 1]) { b.rod("*plain", c, 0, 1.45, 0.02, s * 0.2, 1.43, -0.01, 0.014, 5).rod("*plain", c, s * 0.2, 1.43, 0, s * 0.25, 1.12, 0, 0.018, 5).rod("*plain", c, s * 0.25, 1.12, 0, s * 0.24, 0.84, 0.08, 0.016, 5).ball("*plain", c, s * 0.24, 0.78, 0.1, 0.03, 0.06, 0.02, 7, 4).rod("*plain", c, s * 0.09, 0.92, 0, s * 0.11, 0.5, 0.02, 0.024, 6).ball("*plain", c, s * 0.11, 0.5, 0.02, 0.035, 0.035, 0.035, 7, 5).rod("*plain", c, s * 0.11, 0.5, 0.02, s * 0.1, 0.1, -0.02, 0.019, 6).box("*plain", c, s * 0.1, 0.06, 0.04, 0.05, 0.035, 0.18); }
  }],
  capsule: [1.1, 1.1, 2.3, (b, o, W) => {
    b.cyl("*metal", 0x4a5458, 0, 0, 0, 0.56, 0.34, 22, 0.5).cyl("*metal", 0x4a5458, 0, 1.94, 0, 0.5, 0.26, 22, 0.42).ring("!plain", 0x4af0d0, 0, 0.36, 0, 0.44, 0.02, 0, 0, 0, 26, 4).ring("!plain", 0x4af0d0, 0, 1.92, 0, 0.44, 0.02, 0, 0, 0, 26, 4).lathe("!plain", 0x1a8a7c, [[0.3, 0.36], [0.33, 0.8], [0.3, 1.3], [0.33, 1.9]], 0, 0, 0, 18); for (let i = 0; i < 12; i++) b.ball("!plain", 0xb0fff0, wob(0.62), 0.5 + rand() * 1.3, wob(0.62), 0.025 + rand() * 0.02);
    const n = 12; for (let i = 0; i < n; i++) { const a = (i / n) * 6.2832, c = ((i + 1) / n) * 6.2832; b.pane(0x9af0e8, 0.2, [[Math.sin(a) * 0.46, 0.34, Math.cos(a) * 0.46], [Math.sin(c) * 0.46, 0.34, Math.cos(c) * 0.46], [Math.sin(c) * 0.46, 1.94, Math.cos(c) * 0.46], [Math.sin(a) * 0.46, 1.94, Math.cos(a) * 0.46]]); }
    b.box("*metal", 0x3a4448, 0, 0.34, 0.5, 0.5, 0.36, 0.12, -0.3).sign("pulse", 0, 0.44, 0.57, 0.34, 0.24, 0, { glow: 0.7, lean: -0.3 }); for (const s of [-1, 1]) b.rod("plain", 0x26282a, s * 0.3, 2.1, -0.2, s * 0.5, 2.55, -0.5, 0.035, 6); W.lamp(...((q) => [q[0], 1.3, q[1]])(W.world(0.7, 0.9)), 0x40e8c8, 9, 6);
  }],
  formulas: [0, 0, 0, (b) => { b.box("*metal", 0xb8bec0, 0, 1, 0.02, 1.8, 1.04, 0.03).box("*plain", 0xf4f6f2, 0, 1.03, 0.037, 1.72, 0.98, 0.004); const c = [0x2a5a9a, 0xb83a2c, 0x2a2e30]; for (let i = 0; i < 7; i++) b.box("plain", c[i % 3], -0.55 + wob(0.16), 1.86 - i * 0.115, 0.041, 0.3 + rand() * 0.4, 0.018, 0.001); for (let i = 0; i < 6; i++) { const a = i * 1.047, x = 0.42 + Math.cos(a) * 0.17, y = 1.55 + Math.sin(a) * 0.17, X = 0.42 + Math.cos(a + 1.047) * 0.17, Y = 1.55 + Math.sin(a + 1.047) * 0.17; b.bar("plain", 0x2a5a9a, x, y, 0.042, X, Y, 0.042, 0.004, 0.014).cyl("plain", i % 2 ? 0xb83a2c : 0x2a5a9a, x, y, 0.04, 0.03, 0.006, 9, 0.03, E); } b.box("*metal", 0xb8bec0, 0, 0.98, 0.07, 1.2, 0.02, 0.08); }, "wall"],
  sheets: [3, 0.3, 1.8, (b) => { for (const s of [-1, 1]) b.rod("*metal", 0xb8bec0, s * 1.5, 0, 0, s * 1.5, 1.85, 0, 0.022, 6).rod("*metal", 0xb8bec0, s * 1.5, 0.02, -0.3, s * 1.5, 0.02, 0.3, 0.022, 6); b.rod("plain", 0xe8e8e0, -1.5, 1.8, 0, 1.5, 1.8, 0, 0.008, 3); for (const [x, w, h, c] of [[-0.95, 0.86, 1.3, 0xf4f4ee], [0, 0.8, 1.1, 0xdce8ec], [0.92, 0.9, 1.36, 0xf4f0e4]]) b.soft("drape", c, x, 1.82 - h, 0, w, h, 0.07, 0.03); }],
  basket: [0.5, 0.4, 0.45, (b, o) => { b.box("*plain", o.hex ?? 0x5a9ab0, 0, 0, 0, 0.5, 0.32, 0.36); for (let i = 0; i < 4; i++) b.soft("fabric", pick([0xf4f4ee, 0xdce8ec, 0xc8dce0]), wob(0.16), 0.24 + i * 0.03, wob(0.1), 0.34, 0.13, 0.24, 0.05, wob(0.3), rand() * 3); }],
  ironing: [0.45, 1.3, 1, (b) => { b.bar("*metal", STEEL, -0.16, 0, 0.4, 0.16, 0.82, -0.3, 0.03).bar("*metal", STEEL, 0.16, 0, 0.4, -0.16, 0.82, -0.3, 0.03).bar("*metal", STEEL, 0, 0, -0.45, 0, 0.82, 0.3, 0.03).soft("fabric", 0x8ab0b8, 0, 0.82, 0, 0.4, 0.05, 1.28, 0.02).soft("*plain", 0x3f6a9a, 0.04, 0.88, 0.32, 0.11, 0.1, 0.24, 0.03).box("*metal", 0xc8ced0, 0.04, 0.87, 0.32, 0.12, 0.02, 0.26); }],
  linen: [1.6, 0.45, 1.8, (b) => { for (const x of [-0.78, 0.78]) for (const z of [-0.18, 0.18]) b.box("*metal", 0xb8bec0, x, 0, z, 0.04, 1.8, 0.04); for (let i = 0; i < 4; i++) { b.box("*metal", 0xd0d6d8, 0, 0.12 + i * 0.52, 0, 1.6, 0.03, 0.42); if (i < 3 && !b.bare) for (let j = 0; j < 4; j++) for (let k = 0; k < 2 + ((i + j) % 3); k++) b.soft("fabric", pick([0xf4f4ee, 0xdce8ec, 0xc4dcd8, 0xe8dcc4]), -0.57 + j * 0.38, 0.15 + i * 0.52 + k * 0.075, 0, 0.34, 0.075, 0.36, 0.025); } }],
  radio: [0, 0, 0, (b) => b.soft("*plain", SAGE, 0, 0, 0, 0.5, 0.3, 0.26, 0.03).cyl("*metal", 0x2c302a, -0.14, 0.15, 0.135, 0.07, 0.02, 12, 0.07, E).box("!plain", 0xf0b040, 0.12, 0.19, 0.133, 0.18, 0.06, 0.006).rod("*metal", 0xc8ced0, 0.2, 0.3, -0.08, 0.3, 1.05, -0.12, 0.007, 4)],
  cubicle: [0.06, 1.3, 1.8, (b) => b.box("plain", 0x7fb0b0, 0, 0.16, 0, 0.04, 1.6, 1.3).box("*metal", 0xc8ced0, 0, 0, 0.64, 0.06, 1.8, 0.06)],
  spill: [0, 0, 0, (b) => b.mark("oil", 0xffffff, 0, 0, 1.2, 1.2, rand() * 6, 0.85)],
  poster: [0, 0, 0, (b, o) => b.sign(o.art, 0, o.y ?? 1.1, 0.012, o.w, o.h, 0, { roll: o.roll || 0, glow: o.glow || 0 }), "wall"],
  tag: [0, 0, 0, (b, o) => b.smear(o.art, 0xffffff, 0, o.y ?? 0.75, 0.014, o.w, o.h, 0, 0.92, o.roll || 0), "wall"],
  mess: [0, 0, 0, (b, o) => { const r = o.r || 0.9, n = o.n ?? 6; for (let i = 0; i < n; i++) { const a = rand() * 6.3, q = Math.sqrt(rand()) * r, x = Math.cos(a) * q, z = Math.sin(a) * q; if (i % 2) b.cyl("*plain", pick([0xe8e8e0, 0xc87a3c, 0x5a9ab0]), x, 0.03, z, 0.03, 0.1, 8, 0.03, E, rand() * 6); else b.box("*plain", pick([0xe8e8e0, 0x5aa89c, 0xd86a5a]), x, 0, z, 0.14, 0.06, 0.1, 0, rand() * 6); } b.mark("papers", 0xffffff, 0, 0, r * 1.8, r * 1.8, rand() * 6, 0.92); }],
  closed: [1.6, 0.4, 1.2, (b) => { for (const [x1, y1, x2, y2] of [[-0.8, 0.5, 0.8, 1.05], [-0.8, 1.3, 0.8, 0.8], [-0.82, 0.18, 0.8, 0.42]]) b.bar("wood", pick([0xd8b890, 0xc8a47c]), x1, y1, wob(0.04), x2, y2, wob(0.04), 0.05, 0.17); b.sign("noentry", 0.02, 0.76, 0.05, 0.84, 0.42, 0, { roll: -0.08 }); }],
  overturned: [0.5, 0.9, 0.5, (b) => b.frame(0, 0.24, 0, 0, 0, 1.5, () => PROPS.chair[3](b, {}))],
  ceiling: [0, 0, 0, (b) => { b.frame(0, 0.2, 0, 0.12, 0, 0.34, () => b.box("*metal", 0xd0d6d8, 0, 0, 0, 1.3, 0.09, 0.32).box("*plain", 0xf0f4f0, 0, -0.012, 0, 1.2, 0.02, 0.24)); b.rod("plain", 0x26282a, 0.4, 0.4, 0, 0.55, 1.9, 0.1, 0.01, 4).mark("rubble", 0xffffff, 0, 0, 1.8, 1.8, rand() * 6, 0.9).mark("shards", 0xffffff, 0.3, 0.3, 1.2, 1.2, 1, 1); }],
};

const onRoof = {
  ac(b, x, z, t = 0) { b.frame(x, 0, z, 0, t, 0, () => { b.soft("*metal", 0xc8ceca, 0, 0.08, 0, 1.5, 1, 1, 0.04).cyl("plain", 0x1a2022, 0, 1.08, 0, 0.38, 0.012, 14).ring("*metal", STEEL, 0, 1.1, 0, 0.39, 0.03, 0, 0, 0, 14, 4); for (let i = 0; i < 7; i++) b.box("plain", 0x5a6264, 0, 0.2 + i * 0.11, 0.502, 1.3, 0.04, 0.01); for (let i = 0; i < 3; i++) b.box("*metal", 0x5a6264, 0, 1.095, 0, 0.7, 0.012, 0.1, 0, i * 1.05); }); },
  vent(b, x, z, h = 0.6) { b.cyl("*metal", 0xa8b0b2, x, 0, z, 0.17, h, 9).lathe("*metal", 0xb8c0c2, [[0.31, 0], [0.27, 0.1], [0, 0.2]], x, h + 0.02, z, 10); },
  duct(b, x, z, l, t = 0) { b.frame(x, 0, z, 0, t, 0, () => { b.box("*metal", 0xb0b8ba, 0, 0.2, 0, l, 0.5, 0.6); for (let i = 0; i <= l / 1.2; i++) b.box("*metal", 0x98a0a2, -l / 2 + i * 1.2, 0.17, 0, 0.06, 0.56, 0.66); }); },
  light(b, x, z, w, d) { b.box("metal", 0xd8dcd8, x, 0, z, w, 0.3, d).box("!plain", 0x8ab0b8, x, 0.3, z, w - 0.2, 0.04, d - 0.2); for (let i = 1; i < 4; i++) b.box("metal", 0xd8dcd8, x - w / 2 + (w * i) / 4, 0.32, z, 0.06, 0.05, d - 0.1); },
};

export const hospital = {
  edge: 32,
  things: THINGS,
  start: [-5.5, 29.8],
  paint: [["asphalt", 0xb8bec8], ["paving", 0xc8ccd0], ["gravel", 0xa8a49c]],
  wet: 1,
  turf: 5600,
  tufts: 950,
  herbs: [["grass", 0xc4dcc4, 0.64, 0.46], ["meadow", 0xd4e4dc, 0.62, 0.48], ["fern", 0xb4d0b4, 0.8, 0.5], ["hay", 0xd0d0b4, 0.5, 0.4]],
  litter: 60,
  drift: { n: 20, tones: [0xc87a3a, 0x9a8a4a, 0xe0e4e0, 0x8aa07a] },
  build(W, paint) {
    const { batch: b, put, fence } = W;
    // ---------- roads and paths ----------
    paint.road(1, [[-5.5, 52], [-5.5, 10]], 8.6, 0.2); paint.disc(1, -5.5, 4.4, 8.6); paint.area(1, -20, -4, 8, -1.8); paint.area(1, -21.8, -23.6, -20, -1.8); paint.area(1, 8, -23.6, 9.4, -4);
    paint.road(0, [[-5.5, 52], [-5.5, 9]], 5.6, 0.1); paint.disc(0, -5.5, 4.4, 7.1); paint.road(0, [[-2, 4.2], [5, 3.8], [11, 1.6], [10.9, -6], [10.9, -24]], 4.6, 0.2); paint.area(0, 8.6, -16.8, 13.4, -8.8); paint.area(0, 12, -14.8, 26.4, -9.2);
    paint.area(0, -4, 16.8, 5.2, 21.4); paint.area(0, 4.4, 13.8, 23.2, 24.8);
    paint.area(2, 13.7, -8.4, 30.8, 12.2, 0.9); for (const [x, z, r] of [[15, 11, 2.6], [29.4, 3, 2.4], [28, 11.4, 2.2], [22, -8, 2.4]]) paint.blob(2, x, z, r, 0.8); paint.road(1, [[17.4, 14.4], [17.4, 5.2], [17.4, 1]], 2.1, 0.3); paint.road(1, [[17.4, 7.4], [24.6, 7.4]], 1.8, 0.3); paint.road(1, [[17.4, 2.4], [26.8, 2.4]], 1.8, 0.3);
    paint.road(1, [[-20, -12.7], [-23.4, -12.7], [-23.2, -4], [-23.4, 4], [-21.5, 8.6]], 1.7, 0.4); paint.road(1, [[-17.4, 9.6], [-14.6, 6.4], [-11.6, 5]], 1.7, 0.4); paint.road(1, [[-23.3, 1.4], [-26.4, 1.8]], 1.5, 0.4); paint.area(2, -31.4, -20.4, -21.8, -17.2, 0.9); paint.blob(2, -27, -19, 3, 0.8);
    for (let i = 0; i < 12; i++) if (rand() < 0.92) b.at(-5.5, 13 + i * 3.1).mark("stripe", 0xf0f0e8, 0, 0, 0.15, 1.6, 0, 0.75, 0.01);
    for (const [x, z, t] of [[-6.9, 15.2, 0], [-4.1, 14.4, P], [4.4, 3.8, E]]) b.at(x, z).mark("arrow", 0xf0f0e8, 0, 0, 0.62, 1.7, t, 0.75, 0.01);
    for (let i = 0; i < 8; i++) b.at(-9.1 + i * 0.95, 12.2).mark("stripe", 0xf4f4ec, 0, 0, 0.5, 2.2, 0, 0.8, 0.012);
    for (const z of [16.4, 22.2]) for (let i = 0; i < 7; i++) b.at(6.2 + i * 2.6, z).mark("stripe", 0xf0f0e8, 0, 0, 0.11, 4.6, 0, 0.75, 0.01);
    b.at(11, -12.8).mark("yellow", 0xf0d060, -1.6, 0, 0.14, 7, 0, 0.8, 0.011).mark("yellow", 0xf0d060, 1.6, 0, 0.14, 7, 0, 0.8, 0.011).mark("redcross", 0xffffff, 0, 0, 1.7, 1.7, 0, 0.7, 0.011);
    for (let i = 0; i < 42; i++) { const [x, z, w, d] = pick([[-5.5, 22, 5, 26], [-5.5, 4.4, 13, 13], [14, 19.3, 18, 10], [10.9, -8, 4, 24]]), k = 1.6 + rand() * 2; b.at(x + wob(w), z + wob(d)).mark(i % 2 ? "crackA" : "crackB", 0xffffff, 0, 0, k, k, rand() * 6, 0.62, 0.009); }
    for (const [x, z] of [[-3.4, 20], [9.8, -3], [-11, 3], [16.6, 19.3]]) b.at(x, z).mark("manhole", 0xd0d4d8, 0, 0, 0.8, 0.8, rand() * 6, 1, 0.011); for (const [x, z] of [[8.6, 22.4], [19, 16], [11.4, -11]]) b.at(x, z).mark("oil", 0xffffff, 0, 0, 1.5, 1.5, rand() * 6, 0.8);
    for (const [x, z] of [[-12, -2.6], [2.6, -2.8], [12.6, -21.4], [16.4, 13], [-9.6, 14.6], [6, 12.6], [22, 4]]) b.at(x, z).mark("papers", 0xffffff, 0, 0, 1.6, 1.6, rand() * 6, 0.9);

    // ---------- the main building ----------
    const X = -20, Z = -22;
    W.house({
      id: "hospital", at: [X, Z], high: 3, skin: ["plaster", 0xe4e8e4], trim: 0xf0f2ee, base: ["tile", 0x6a9a96], map: "#7fa8a6", metal: true, plinth: 0.5, post: ["plaster", 0xd4dcd8],
      roof: {
        type: "floors", floors: 2, bays: 10, lit: 1, gone: (s, f, i) => f === 1 && ((s === "s" && i > 7) || (s === "e" && i < 3)),
        crown: { type: "flat", deck: "gravel", deckHex: 0xa8aaac, wall: 0.55, top(q, w, d) {
          for (const x of [-10.6, -8.6, 7.4]) onRoof.ac(q, x, -5.2); onRoof.duct(q, -4.4, -5.2, 5.4); onRoof.duct(q, -7.2, -1.4, 5.2, E); onRoof.light(q, -1, 1.8, 4.4, 2); onRoof.light(q, 5.6, 1.8, 4.4, 2); for (const [x, z] of [[-12, 2], [-12, 4], [2.4, -6], [11.4, -1]]) onRoof.vent(q, x, z);
          q.box("plaster", 0xd8dedc, 1.6, 0, -4.4, 4.2, 2.2, 3.4).box("sheet", 0x8a9294, 1.6, 2.2, -4.4, 4.5, 0.12, 3.7).box("*metal", 0x5a6a70, 1.2, 0.05, -2.69, 0.95, 1.9, 0.03); q.rod("*metal", STEEL, 3.2, 2.3, -5.4, 3.2, 6.4, -5.4, 0.04, 5); for (let i = 0; i < 4; i++) q.rod("*metal", STEEL, 2.6 + i * 0.07, 4.4 + i * 0.5, -5.4, 3.8 - i * 0.07, 4.4 + i * 0.5, -5.4, 0.014, 4); q.ball("!plain", 0xff4a30, 3.2, 6.45, -5.4, 0.08);
          for (const x of [-7.6, -3.8, 0, 3.8]) q.bar("*metal", 0x4a5458, x - 1.9, 0.1, 6.4, x - 1.9, 1.5, 7.4, 0.07); q.box("*metal", 0x3a4a4e, -1.9, 0.55, 7.52, 9.6, 1.95, 0.1).sign("hospital", -1.9, 0.62, 7.58, 9.2, 1.8, 0, { glow: 0.35 }); q.box("*plain", 0xf0ece4, -8.2, 0.5, 7.52, 2, 2, 0.12).sign("redcross", -8.2, 0.56, 7.59, 1.86, 1.86, 0, { glow: 0.7 });
          q.mark("moss", 0xffffff, 9, 4, 3, 3, 0, 0.7, 0.02).mark("leavesB", 0xffffff, 0, 5.6, 3, 3, 1, 0.9, 0.02).mark("rubble", 0xffffff, 11, 6, 3.4, 3.4, 1, 1, 0.02);
        } },
      },
      rooms: [
        { name: "Операционная", r: [0, 0, 7.4, 8], floor: ["tile", 0xa8ccc8], wall: ["tile", 0x9accc6] },
        { name: "Рентген", r: [7.4, 0, 12.4, 8], floor: ["floor", 0x8a9094], wall: ["plaster", 0x8aa0b4] },
        { name: "Лаборатория", r: [12.4, 0, 18.6, 8], floor: ["tile", 0xe0e6e8], wall: ["tile", 0xe4ecee] },
        { name: "Лестница", r: [18.6, 0, 22.4, 8], floor: ["terrazzo", 0xb0b4b0], wall: ["plaster", 0xa8c0b0], skirt: 0 },
        { name: "Санузел", r: [22.4, 0, 28, 3.4], floor: ["tile", 0xb4c4c8], wall: ["tile", 0xc8dce0] },
        { name: "Склад лекарств", r: [22.4, 3.4, 28, 8], floor: ["concrete", 0xb0b0ac], wall: ["plaster", 0xc0c4b8], skirt: 0 },
        { name: "Коридор", r: [0, 8, 28, 10.6], floor: ["checker", 0xd8e8e4], wall: ["plaster", 0xb4d0c8] },
        { name: "Палата № 1", r: [0, 10.6, 6.6, 18], floor: ["floor", 0xb0b8b0], wall: ["plaster", 0xb8d4d0] },
        { name: "Регистратура", r: [6.6, 10.6, 10.4, 18], floor: ["floor", 0xc0a888], wall: ["plaster", 0xe0d8b8] },
        { name: "Холл", r: [10.4, 10.6, 18.6, 18], floor: ["terrazzo", 0xe4e8e4], wall: ["plaster", 0xd8e4dc] },
        { name: "Детская палата", r: [18.6, 10.6, 23.4, 18], floor: ["floor", 0xd8b888], wall: ["stripes", 0xf0d890] },
        { name: "Кабинет врача", r: [23.4, 10.6, 28, 18], floor: ["herring", 0xc8a078], wall: ["damask", 0xa8c0b0] },
      ],
      stairs: [{ from: 0, at: [19.27, 5.2], go: "n", run: 3.4 }, { from: -1, at: [21.73, 3], go: "s", run: 3.2 }, { from: -1, at: [28.67, 1.2], go: "s", run: 3.2 }],
      above: [{
        rooms: [
          { name: "Площадка второго этажа", r: [18.6, 0, 22.4, 8], floor: ["terrazzo", 0xb8b4a8], wall: ["plaster", 0xa8c0b0], skirt: 0 },
          { name: "Коридор второго этажа", r: [0, 8, 28, 10.6], floor: ["checker", 0xe8dcc8], wall: ["plaster", 0xd0d0a8] },
          { name: "Палата № 2", r: [0, 0, 7, 8], floor: ["floor", 0xb0b4b0], wall: ["plaster", 0xb4c8dc] },
          { name: "Палата № 3", r: [7, 0, 12.8, 8], floor: ["floor", 0xa89880], wall: ["plaster", 0xd0c098] },
          { name: "Сестринская", r: [12.8, 0, 18.6, 8], floor: ["tile", 0xe0e4d8], wall: ["tile", 0xd0e8dc] },
          { name: "Реанимация", r: [22.4, 0, 28, 8], floor: ["tile", 0xa8c4cc], wall: ["tile", 0xa4c8d4] },
          { name: "Палата № 4", r: [0, 10.6, 6.6, 18], floor: ["floor", 0xb8a890], wall: ["plaster", 0xd8c8b0] },
          { name: "Буфет и комната отдыха", r: [6.6, 10.6, 18.6, 18], floor: ["terrazzo", 0xe8dcc8], wall: ["plaster", 0xc8dcb8] },
          { name: "Ординаторская", r: [18.6, 10.6, 23.4, 18], floor: ["floor", 0xc0a080], wall: ["plaster", 0xb8d0d0] },
          { name: "Главврач", r: [23.4, 10.6, 28, 18], floor: ["herring", 0xb88a60], wall: ["damask", 0xc0a078] },
        ],
        h: {
          0: [["window", 2.4, 1.6, { metal: true }], ["window", 5.2, 1.6, { metal: true, broken: true }], ["window", 9.9, 2, { metal: true, board: true, broken: true }], ["window", 15.95, 2, { metal: true }], ["window", 25.2, 2.4, { metal: true }]],
          8: [["door", 5.4, 1.5, { leaf: "ward", hex: 0xd0dcda, sign: "ward", signW: 1.1, signY: 2.3 }], ["door", 10, 1.4, { leaf: "ward", hex: 0xc8d0c0, sign: "ward", signW: 1.1, signY: 2.3, lock: "bar" }], ["door", 15.7, 1.4, { leaf: "ward", hex: 0xd0dcda }], ["arch", 20.5, 2.4], ["door", 25.2, 1.9, { leaf: "ward", hex: 0xa8ccd0 }]],
          10.6: [["door", 5, 1.5, { leaf: "ward", hex: 0xd0dcda }], ["arch", 12.6, 4.6], ["door", 21.4, 1.2, { hex: 0xb89878 }], ["door", 25.4, 1.3, { hex: 0x7a4a34, lock: "bar" }]],
          18: [["window", 1.8, 2, { metal: true }], ["window", 4.8, 2, { metal: true, broken: true }], ["window", 8.6, 2, { metal: true }], ["window", 11.3, 2, { metal: true }], ["window", 14, 2, { metal: true, broken: true }], ["window", 16.7, 2, { metal: true }], ["window", 21, 2.4, { metal: true }], ["window", 25.7, 2.2, { metal: true, curtain: 0x8a4a3a }]],
        },
        v: { 0: [["window", 4, 2.4, { metal: true }], ["window", 9.3, 1.3, { metal: true }], ["window", 14.3, 2, { metal: true }]], 28: [["window", 4, 2.4, { metal: true }], ["window", 9.3, 1.3, { metal: true, broken: true }], ["window", 14.3, 2, { metal: true, curtain: 0x8a4a3a }]] },
        inside(p, f) {
          // Landing and corridor.
          p("lift", 21.15, 0, 0); p("seats", 22, 4.4, -E, { n: 3, hex: 0x8a6a4a, w: 1.5 }); p("ficus", 22, 7.66, 0); p("poster", 18.6, 6.8, E, { art: "wash", w: 0.5, h: 0.68 }); p("tag", 18.6, 1, E, { art: "tagExit", w: 1.4, h: 0.51, y: 1.2 });
          p("linen", 7.7, 8.36, 0); p("seats", 12.9, 8.42, 0, { n: 4, hex: 0x8a6a4a }); p("gurney", 2.4, 10.07, E, { body: true }); p("gurney", 23, 8.6, E + 0.06, { hex: 0x5a7a6a }); p("drip", 24.2, 10.31, 0); p("mess", 8.6, 9.4, 0, { n: 5 }); p("mess", 18, 9.3, 0, { n: 3, r: 0.7 }); p("ceiling", 16.6, 9.3, 0.4); p("blood", 5.4, 9.2, 0, { w: 1.6 }); p("blood", 10.6, 9.4, E, { art: "smear", w: 0.7, d: 3 }); p("poster", 3.4, 8, 0, { art: "eyes", w: 0.5, h: 0.68 }); p("poster", 17.4, 8, 0, { art: "note2", w: 0.4, h: 0.4, y: 1.3 });
          // Ward 2: nobody made the beds any more.
          for (const [z, o] of [[0.67, { messy: true }], [4.97, { blood: true }], [5.94, { messy: true, hex: 0xc8d8dc }]]) p("hospbed", 1.2, z, E, o); for (const z of [2.6, 5]) p("curtainrail", 1.35, z, 0, { l: 2.3, hex: 0xa8bcd0 }); p("hospbed", 3.9, 1.17, 0, { hex: 0xe0c8b0 }); p("hospbed", 6.37, 1.25, 0, { flat: true, messy: true });
          p("nightstand", 0.42, 7.64, E); p("nightstand", 5.6, 0.36, 0); p("drip", 2.6, 3.1, 0); p("gurney", 6.5, 4.4, 0); p("mess", 3.6, 5.4, 0, { r: 1.1 }); p("blood", 4.6, 3.6, 0); p("tag", 0, 6.4, E, { art: "tagStay", w: 1.6, h: 0.59, y: 1.3 });
          // Ward 3: the last ones hid here until somebody nailed the door up.
          for (const [x, z, t, hex] of [[7.73, 1.24, 0.05, 0x5a7068], [8.91, 1.17, -0.08, 0x7a5a4a], [10.39, 1.23, 0.1, 0x4a5a78]]) p("mattress", x, z, t, { wool: hex }); p("lantern", 10.2, 2.2, 0, { lift: FLOOR }); p("hospbed", 8.15, 7.32, E, { flat: true }); p("medcab", 7.32, 4.9, E, { sure: { med: 1 } });
          p("crates", 12.2, 3.2, 0.1, { loot: "box" }); p("boxes", 12.18, 4.01, 0.2, { loot: 0 }); p("table", 10, 4.9, 0.1, { w: 1.4, d: 0.8, set: 0 }); p("overturned", 11.11, 5.66, 0.8); p("suitcase", 8.41, 3.42, 0.4); p("bucket", 12.47, 0.38, 0); p("mess", 10.6, 3.6, 0, { n: 9, r: 1.1 }); p("tag", 7, 2.6, E, { art: "tagAlive", w: 2.2, h: 0.9, y: 1 });
          // The nurses.
          p("medcab", 13.4, 0.36, 0); p("medcab", 14.4, 0.36, 0, { loot: 0 }); p("desk", 16.91, 0.56, 0, { lamp: true, on: true }); p("office", 16.66, 1.37, P + 0.3); p("fridge", 18.1, 0.5, 0); p("lockers", 13.14, 2.85, E, { n: 4, hex: 0x7aa89a }); p("sofa", 13.4, 5.6, E, { hex: 0x5a8a7a }); p("linen", 18.27, 3.4, -E, { loot: 0 }); p("tray", 18.15, 5.4, 0.2, { loot: 0 }); p("round", 15.5, 4.4, 0, { set: true, loot: 0 }); p("chair", 15.5, 3.6, 0); p("stool", 16.12, 4.84, 0); p("poster", 12.8, 4.3, E, { art: "clock", w: 0.46, h: 0.46, y: 1.7 }); p("mess", 16.6, 6.4, 0, { n: 4, r: 0.8 });
          // Intensive care: the monitors still run.
          for (const [x, o] of [[22.96, { blood: true }], [25.4, {}], [27.37, { messy: true }]]) p("hospbed", x, 1.25, 0, { hex: 0x9ac8d0, ...o });
          // The last bed has its things at the foot: beside it nobody could pass any more.
          p("monitor", 23.69, 0.42, 0); p("drip", 23.61, 0.86, 0); p("monitor", 27.62, 2.57, -E); p("drip", 27.22, 2.46, 0); p("medcab", 22.72, 5.9, E); p("oxygen", 22.7, 4.01, E); p("tray", 26.27, 4.3, 0.3, { loot: 0 }); p("desk", 26.27, 5.4, E, { pc: 1, on: true }); p("chair", 26.64, 5.33, -E + 0.2, { pad: 0x4a8a9a }); p("mess", 24.6, 4.6, 0, { n: 5 }); p("blood", 23.9, 3, 0, { w: 1.7 });
          W.lamp(X + 25.2, 2.2, Z + 3, 0xc8f0ff, 13, 7, 0.35);
          // Ward 4.
          for (const [x, z, t, o] of [[0.72, 11.82, 0, { hex: 0xd8b890 }], [3.34, 11.84, 0, { messy: true, hex: 0xd8b890 }], [0.66, 16.77, P, { messy: true }], [3.1, 16.84, P, { blood: true, hex: 0xd8b890 }]]) p("hospbed", x, z, t, o); p("nightstand", 1.57, 10.98, 0); p("nightstand", 2.37, 17.55, P, { loot: 0 }); p("gurney", 6.12, 12.9, 0, { hex: 0x8a6a5a }); p("round", 5.04, 15.6, 0, { set: true, loot: 0 }); p("stool", 4.92, 16.37, 0); p("overturned", 5.2, 13.61, 2); p("mess", 3, 14.2, 0, { n: 4 }); p("tag", 0, 11.96, E, { art: "tagShelter", w: 2.3, h: 0.72, y: 1.15 });
          // Canteen and rest room.
          p("vending", 8.6, 11.12, 0, { hex: 0xb8443a }); p("counter", 7.02, 13.4, E, { w: 2.4, sink: -0.5, hex: 0xd0b088, title: "Буфет" }); p("cupboard", 6.6, 13.4, E, { w: 2.4, hex: 0xd0b088 }); p("fridge", 7.05, 15.09, E); p("poster", 6.6, 11.6, E, { art: "menu", w: 0.7, h: 0.7, y: 1.3 });
          for (const [x, z, o] of [[9.64, 13.64, {}], [9.4, 16.4, { loot: 0 }], [12.2, 15.6, { loot: 0 }]]) { p("round", x, z, 0, { set: true, ...o }); p("chair", x + 0.1, z - 0.78, 0.2, { pad: 0x4a8a6a }); } p("overturned", 11.5, 12.9, 0.6); p("chair", 12.2, 16.4, P, { pad: 0x4a8a6a }); p("mess", 10.6, 12.6, 0, { r: 1.1 });
          p("tv", 16.9, 10.98, 0, { loot: 0 }); p("bookshelf", 15.69, 10.88, 0, { w: 1.1 }); p("rug", 16.8, 12.8, 0, { w: 3, d: 2.2, hex: 0x8a5a4a }); p("coffee", 16.92, 12.6, 0); p("sofa", 17.46, 14.55, P, { hex: 0x8a5a44 }); p("armchair", 15, 12.9, E, { hex: 0x5a7a8a }); p("ficus", 18.26, 17.59, 0); p("seats", 15.6, 17.56, P, { n: 4, hex: 0x8a6a4a });
          // The doctors.
          p("lockers", 19.59, 10.94, 0, { n: 4, hex: 0x8a9ab0 }); p("hooks", 22.7, 10.6, 0); p("desk", 19.12, 13.4, E, { on: true, lamp: true }); p("office", 19.87, 13.4, -E); p("desk", 19.16, 15.88, E, { pc: 0, loot: 0 }); p("chair", 19.91, 15.84, -E + 0.4); p("lightbox", 18.6, 14.4, E); p("sofa", 22.77, 14.6, -E, { hex: 0x6a7a9a, throw: true }); p("bookshelf", 18.9, 17.21, E, { w: 1.1, goods: ["books", "folders", "folders", "books", null] }); p("ficus", 23.03, 17.62, 0); p("mess", 21.2, 16.2, 0, { n: 4 });
          // The head doctor.
          p("bookshelf", 27.1, 10.9, 0, { w: 1.5 }); p("bookshelf", 23.74, 12.9, E, { w: 1.6, goods: ["books", "folders", "books", "bottles", "books"] }); p("rug", 25.8, 14.9, 0, { w: 3, d: 2.4, hex: 0x8a3c34 }); p("desk", 25.8, 14.2, 0, { lamp: true, on: true, hex: 0x6a3e2c }); p("office", 25.8, 14.97, P, { hex: 0x3a2420 }); p("chair", 25.33, 13.46, 0.2, { pad: 0x8a3c34 }); p("safe", 23.86, 17.47, E); p("files", 23.89, 15.25, E, { hex: 0x6a4a34 }); p("sofa", 27.38, 16.78, -E, { hex: 0x5a3428 }); p("picture", 23.4, 14.3, E, { art: "lake", w: 0.8, y: 1.5 }); p("floorlamp", 27.64, 12.6, 0); p("ficus", 25.54, 17.6, 0);
          for (const [k, x, z] of [["patient", 4.2, 9], ["medic", 14.8, 9.6], ["patient", 21.4, 9.2], ["spitter", 3.4, 4.2], ["patient", 5, 5.8], ["patient", 3.2, 6.9], ["sprinter", 10.2, 3.2], ["medic", 9.2, 6.2], ["medic", 16.6, 3.2], ["medic", 14.8, 6.6], ["patient", 24.4, 3.6], ["medic", 25.4, 5.8], ["patient", 2.2, 14.2], ["patient", 4, 13.2], ["patient", 10.9, 13.4], ["sprinter", 13.8, 14], ["medic", 21.4, 13], ["brute", 25, 16]]) f(k, x, z);
        },
      }],
      below: {
        rooms: [
          { name: "Лестница в подвал", r: [18.6, 0, 22.4, 8], floor: ["concrete", 0x9a9a94], wall: ["concrete", 0xa0aaa4], skirt: 0 },
          { name: "Спуск со двора", r: [28, 0, 31, 8], floor: ["concrete", 0x9a9a94], wall: ["concrete", 0xa0aaa4], skirt: 0 },
          { name: "Подвальный коридор", r: [6.4, 8, 31, 10.6], floor: ["concrete", 0x8e908a], wall: ["concrete", 0xa0aaa4], skirt: 0 },
          { name: "Морг", r: [6.4, 0, 18.6, 8], floor: ["tile", 0x98b0b0], wall: ["tile", 0xa8c8c4], skirt: 0 },
          { name: "Архив", r: [22.4, 0, 28, 8], floor: ["floor", 0x9a8a74], wall: ["plaster", 0xb8b09a], skirt: 0 },
          { name: "Тепловой узел", r: [6.4, 10.6, 13.6, 17], floor: ["concrete", 0x86827a], wall: ["brick", 0xb0a090], skirt: 0 },
          { name: "Склад гражданской обороны", r: [13.6, 10.6, 21, 17], floor: ["concrete", 0x9a958c], wall: ["concrete", 0x9aa890], skirt: 0 },
        ],
        h: { 8: [["door", 12.4, 1.9, { leaf: "metal", hex: 0x7a8c90, lock: "bar" }], ["arch", 20.5, 2.4], ["door", 25.4, 1.2, { hex: 0x8a6a4a }], ["arch", 29.8, 1.8]], 10.6: [["door", 10, 1.3, { leaf: "metal", hex: 0x8a5a44 }], ["door", 17.2, 1.3, { leaf: "metal", hex: 0x5a6a50, lock: "bar" }]] },
        inside(p, f) {
          // Stairs and corridor.
          p("boxes", 19.14, 0.56, 0.1); p("bucket", 19.69, 0.5, 0); p("tag", 18.6, 4.2, E, { art: "tagExit", w: 2, h: 0.73, y: 1.1 }); p("wheelchair", 19.26, 6.1, 0.8); p("mess", 19.6, 2.7, 0, { n: 4, r: 0.8 }); p("blood", 20.5, 4.6, 0, { art: "smear", w: 0.7, d: 3.4 });
          p("mains", 18.7, 8, 0, { l: 24.4 }); p("gurney", 28.52, 5.47, 0, { hex: 0x5a7a6a }); p("bodybag", 30.3, 5.4, 0.1); p("blood", 29.9, 7.6, 0, { art: "smear", w: 0.7, d: 3 }); p("blood", 26.4, 9.5, E, { art: "smear", w: 0.7, d: 3 }); p("gurney", 15.13, 9.96, E + 0.1, { body: true }); p("bodybag", 8.2, 9.9, E + 0.1); p("bodybag", 8.4, 9.1, E - 0.05); p("lockers", 23.3, 8.34, 0, { n: 3, w: 1.2, hex: 0x7a8a80, title: "Шкафчики санитаров" }); p("crates", 27.6, 10, 0.1); p("ceiling", 18.4, 9.3, 0.4); p("blood", 14.2, 9.2, 1.3, { art: "smear", w: 0.8, d: 3.4 }); p("blood", 12.4, 9.2, 0, { w: 1.7 }); p("mess", 21.8, 9.6, 0, { n: 3, r: 0.7 }); p("poster", 14.2, 8, 0, { art: "noentry", w: 1, h: 0.5, y: 1.2, roll: -0.06 });
          // The morgue. Here lies the one it all began with, or so they thought.
          for (const x of [7.88, 10.59, 13.29]) p("coldlockers", x, 0.56, 0); p("medcab", 15.13, 0.36, 0, { sure: { kit: 1 } }); p("basin", 15.96, 0.34, 0); p("lockers", 18.09, 0.36, 0, { n: 2, w: 0.8, hex: 0x6a7a80 }); p("mains", 6.4, 4.02, E, { l: 7.8 });
          p("gurney", 7.6, 3.09, E, { body: true }); p("gurney", 7.6, 4.8, E, { body: true }); p("bodybag", 7.5, 6.1, E); p("bodybag", 7.6, 6.9, E + 0.12, { hex: 0x3a4a46 }); p("optable", 12.82, 3.9, 0); p("oplamp", 12.6, 3.8, 0); p("tray", 11.12, 3.7, 0.2); p("bucket", 13.4, 4.6, 0); p("screenwall", 14.6, 5.9, 0.3, { hex: 0x9ab8b0 });
          p("desk", 16.32, 3.4, E, { lamp: true, on: true }); p("office", 16.95, 3.4, -E); p("files", 18.2, 5, -E, { loot: 0 }); p("biobarrel", 18.16, 6.64, 0); p("biobarrel", 17.52, 6.49, 0); p("blood", 12.4, 5.6, 0, { w: 1.9 }); p("blood", 10, 3.6, 0.7, { art: "smear", w: 0.9, d: 3 }); p("blood", 15.6, 3.8, 0); p("mess", 16.2, 5, 0, { n: 5 }); p("poster", 6.4, 5.8, E, { art: "bones", w: 0.6, h: 0.81 });
          // The archive.
          p("rack", 24.65, 0.41, 0, { w: 4.16, goods: "folders", loot: 0 }); p("files", 27.31, 0.4, 0, { n: 2, w: 1 }); p("rack", 22.84, 3.61, E, { w: 3.4, goods: "folders", loot: 0 }); p("rack", 22.77, 7.12, E, { w: 1.6, goods: "folders", loot: 0 }); p("files", 27.57, 3.6, -E, { n: 2, w: 1, loot: 0 }); p("desk", 25.4, 4, 0, { pc: 0, lamp: true, hex: 0x7a5a40 }); p("chair", 25.36, 4.74, P + 0.3); p("boxes", 27.39, 5.46, -0.2, { title: "Коробки с делами", loot: "desk" }); p("boxes", 27.4, 6.5, 0.3, { loot: 0 }); p("mess", 24.6, 6, 0, { n: 0, r: 1.2 }); p("mess", 25.8, 2, 0, { n: 0 });
          // Pipes and pumps.
          p("mains", 10, 10.6, 0, { l: 7 }); p("pipes", 6.4, 14.2, E, { l: 4 }); p("tank", 8.23, 13, P, { hex: 0x8a5a44 }); p("workbench", 12.42, 11.12, 0); p("toolbox", 11, 12.8, 0.5); p("generator", 12.9, 14.26, P, { lift: FLOOR + 0.03 }); p("barrel", 13.11, 12.9, 0, { hex: 0x5a7a5a }); p("barrel", 6.93, 16.47, 0, { hex: 0xa8543c }); p("spill", 9.4, 14.6, 0); p("spill", 11.4, 15.6, 0); p("bucket", 8.6, 16.62, 0);
          // Civil defence kept food and masks here for a war that never came.
          p("rack", 14.06, 14.33, E, { w: 3.6, goods: "tins" }); p("rack", 19.5, 11.06, 0, { w: 2.6 }); p("aid", 20.2, 13.4, 0); p("crates", 20.4, 14.73, 0.1, { title: "Ящик с противогазами", loot: "locker" }); p("crates", 19.1, 16.43, -0.1, { n: 1, loot: 0 }); p("sacks", 14.24, 16.54, 0); p("barrel", 15.1, 16.5, 0, { hex: 0x5a6a50 }); p("bunk", 17.5, 15.8, 0); p("lantern", 16.4, 14.6, 0, { lift: FLOOR });
          f("zero", 10.2, 2.6); for (const [k, x, z] of [["patient", 15.4, 2.7], ["patient", 16.2, 6.4], ["listener", 10, 9.2], ["medic", 22.4, 9.2], ["patient", 24.6, 6.7], ["brute", 10.4, 14.2], ["sprinter", 17.8, 13.4]]) f(k, x, z);
          for (const [x, z, hex, power, far, k] of [[20.4, 1.6, 0xffe0b0, 14, 8, 0], [10, 9.9, 0xffd8a0, 13, 7, 0.4], [16.4, 9.9, 0xffd8a0, 14, 8, 0], [24.6, 9.8, 0xffd8a0, 12, 8, 0.2], [29.8, 4.6, 0xc8dcff, 14, 8, 0], [12.4, 3.6, 0xc8f0ff, 22, 10, 0.25], [25, 4, 0xffd090, 15, 8, 0], [9.6, 13.6, 0xff9a50, 14, 8, 0.3], [17.4, 13.8, 0xffe0a8, 15, 8, 0]]) W.lamp(X + x, 2.1, Z + z, hex, power, far, k);
        },
      },
      h: {
        0: [["high", 3.7, 2.8], ["high", 15.5, 3], ["high", 19.55, 1.3], ["high", 25.2, 1.6]],
        3.4: [],
        8: [["door", 5.4, 1.9, { leaf: "ward", hex: 0xd0dcda, sign: "surgery", signW: 1.9, signY: 2.4, lock: "bar" }], ["door", 9.9, 1.3, { leaf: "metal", hex: 0xc8b048, sign: "xray", signW: 1.1, signY: 2.38 }], ["door", 14.6, 1.4, { leaf: "ward", hex: 0xd0dcda, sign: "lab", signW: 1.8, signY: 2.4, lock: "bar" }], ["arch", 20.5, 2.4], ["door", 25.4, 1.4, { leaf: "metal", hex: 0x8a9a9c, lock: "saw" }]],
        10.6: [["door", 5, 1.5, { leaf: "ward", hex: 0xd0dcda }], ["door", 8.8, 1.2, { hex: 0xb89878 }], ["arch", 14.5, 4.6], ["door", 21.4, 1.4, { hex: 0xe0a84a }], ["door", 25, 1.2, { hex: 0x9a6a4a }]],
        18: [["window", 1.8, 2, { metal: true }], ["window", 4.8, 2, { metal: true, broken: true }], ["window", 8.5, 1.8, { metal: true }], ["shop", 11.9, 1.9, { metal: true }], ["door", 14.5, 2.4, { leaf: "glass", metal: true, hex: 0xc8d4d2, light: true }], ["shop", 17.1, 1.9, { metal: true, broken: true }], ["window", 21, 2.4, { metal: true, curtain: 0xf0b850 }], ["window", 25.7, 2.2, { metal: true, curtain: 0x7a9a8a }]],
      },
      v: {
        0: [["high", 3.4, 2.4], ["door", 9.3, 1.3, { leaf: "metal", hex: 0x5a8a86, light: true, sign: "exit", signW: 0.9, signY: 2.34, signSide: 1 }], ["window", 14.3, 2, { metal: true }]],
        6.6: [], 7.4: [], 10.4: [["window", 14, 3.4, { sill: 0.92, top: 2.2, glass: null, metal: true, sign: "reception", signW: 2.6, signY: 2.32, signSide: 1 }]], 12.4: [["window", 5.4, 1.6, { metal: true }]], 18.6: [], 22.4: [["door", 1.7, 1.2, { leaf: "ward", hex: 0xd0dcda }]], 23.4: [],
        28: [["high", 1.7, 0.9], ["high", 5.7, 1.2], ["door", 9.3, 2, { leaf: "glass", metal: true, hex: RED, light: true, canopy: RED, sign: "emergency", signW: 3.8, signH: 0.735, signY: 2.6 }], ["window", 14.3, 2, { metal: true }]],
      },
      inside(p, f) {
        const line = (z, hex) => { for (let i = 0; i < 27; i++) b.at(X + 0.7 + i, Z + z).mark("stripe", hex, 0, 0, 1.02, 0.07, 0, 0.9, FLOOR + 0.006); }; line(8.62, 0xc83a2c); line(8.78, 0x2f7ab8); line(8.94, 0xe0b030);
        // Theatre.
        p("optable", 2.99, 4, 0); p("oplamp", 3.7, 3.9, 0); p("tray", 2.25, 3.31, 0.2); p("tray", 4.9, 4.6, -0.3, { loot: 0 }); p("monitor", 5.1, 2.9, -0.5); p("drip", 2.6, 2.8, 0); p("medcab", 0.62, 0.4, 0, { sure: { med: 1 } }); p("medcab", 1.6, 0.4, 0); p("medcab", 6.75, 0.4, 0); p("basin", 0.42, 5.38, E); p("basin", 0.42, 6, E); p("mirror", 0, 5.69, E); p("oxygen", 7.04, 3, -E); p("screenwall", 1.51, 6.4, 0.1, { hex: MINT }); p("bin", 7.03, 7.66, 0); p("mess", 3, 5.9, 0, { r: 1 }); p("poster", 7.4, 5.6, -E, { art: "wash", w: 0.5, h: 0.68 });
        // X-ray.
        p("xray", 9.9, 2.6, 0); p("lightbox", 8.6, 0, 0); p("desk", 10.9, 6.21, E, { pc: 1, on: true }); p("office", 10.52, 6.37, -E); p("screenwall", 8.43, 5.89, 0.1, { hex: 0x5a6a78 }); p("files", 7.8, 7.57, E, { loot: 0 }); p("poster", 11.4, 0, 0, { art: "xray", w: 1.1, h: 0.37, y: 1.7, glow: 0.8 }); p("mess", 10, 4.8, 0, { n: 3, r: 0.8 }); p("ceiling", 8.7, 3.6, 0.5);
        // Laboratory.
        p("labbench", 13.82, 0.5, 0, { w: 2.6 }); p("labbench", 16.43, 0.5, 0, { w: 2.6 }); p("labbench", 14.28, 3.81, 0, { w: 2, loot: 0 }); p("capsule", 17, 3.84, 0); p("formulas", 12.4, 2, E); p("stool", 14.3, 4.4, 0); p("overturned", 15.6, 5.6, 1); p("medcab", 12.7, 7.39, E); p("biobarrel", 18.19, 6.03, 0); p("biobarrel", 18.16, 7.63, 0); p("fridge", 18.12, 0.46, 0, { title: "Холодильник с реактивами", loot: "lab" }); p("mess", 15.8, 6.6, 0, { r: 0.9 }); p("cooler", 12.86, 3.9, E, { w: 0.9, title: "Холодильник с препаратами", loot: "medicine" });
        // Stairs and lift.
        p("lift", 21.15, 0, 0); p("ficus", 18.94, 7.72, 0); p("poster", 18.6, 6.6, E, { art: "plan", w: 1, h: 0.72, y: 1.2 });
        // Washroom.
        for (const x of [24.4, 24.96, 27.6]) p("toilet", x, 0.56, 0); p("cubicle", 24.67, 0.75, 0); p("cubicle", 26.35, 0.75, 0); p("basin", 27.6, 2.4, -E); p("basin", 27.6, 3, -E, { solid: 1 }); p("bucket", 23, 0.31, 0); p("lockers", 22.75, 2.87, E, { n: 2, w: 0.8, hex: 0x7a9a9c, title: "Шкаф уборщицы" });
        // Behind the grille: all the medicine there is.
        p("rack", 24.31, 3.75, 0, { w: 3.4, loot: "medicine" }); p("rack", 26.96, 3.86, 0, { w: 1.7, loot: "medicine" }); p("rack", 22.85, 5.95, E, { w: 3.84, loot: "medicine", sure: { kit: 3 } }); p("aid", 26.13, 4.75, 0); p("boxes", 27.21, 7.55, 0.2, { title: "Коробки с лекарствами", loot: "medicine" }); p("bin", 26.56, 7.65, 0);
        // Corridor.
        p("gurney", 2.4, 8.42, E, { messy: true }); p("mess", 7.8, 9.4, 0, { r: 1 }); p("ceiling", 17.8, 9.4, 0.3); p("gurney", 23.2, 9.96, E + 0.1); p("mess", 26.2, 9.4, 0, { n: 4 }); p("drip", 3.93, 10.26, 0); p("seats", 12.2, 8.42, 0, { n: 3, hex: 0x4a8a9a }); p("poster", 17, 8, 0, { art: "missing", w: 0.42, h: 0.57 }); p("poster", 17.6, 8, 0, { art: "missing", w: 0.42, h: 0.57, roll: 0.08 }); p("poster", 7.7, 8, 0, { art: "eyes", w: 0.5, h: 0.68 }); p("suitcase", 10.99, 8.5, 0.3, { hex: 0x4a5a6a }); p("blood", 26.4, 9.2, E, { art: "smear", w: 0.7, d: 3.2 }); p("blood", 22.4, 8.9, 1.3, { art: "smear", w: 0.7, d: 3 }); p("blood", 20.6, 7.2, 0, { w: 1.5 });
        // Ward.
        for (const [z, o] of [[11.15, { messy: true }], [14.5, {}], [17.29, { flat: true, messy: true, hex: 0xc8d8dc }]]) { p("hospbed", 1.2, z, E, o); p("curtainrail", 1.35, z + 1.08, 0, { l: 2.3 }); } p("hospbed", 5.4, 14.36, -E); p("hospbed", 5.4, 16.33, -E, { messy: true, hex: 0xe0c8b0 }); p("nightstand", 6.18, 13.54, -E, { loot: 0 }); p("nightstand", 0.42, 15.27, E); p("monitor", 0.45, 13.71, E); p("drip", 2.4, 14, 0); p("drip", 4.2, 16.77, 0); p("picture", 0, 12.3, E, { art: "lake", w: 0.6, y: 1.5 }); p("mess", 3.3, 15.6, 0, { n: 4 }); p("tag", 6.6, 12, -E, { art: "tagAlive", w: 1.5, h: 0.61, y: 1.1 });
        // Reception.
        p("counter", 9.95, 14, E, { w: 3.2, hex: 0xb0906a, loot: 0 }); p("office", 9.27, 14.62, -E); p("chair", 9.22, 12.97, -E + 0.5); p("files", 7.02, 11.17, E, { n: 2, w: 1 }); p("files", 7.02, 13.13, E, { n: 2, w: 1, loot: 0 }); p("wallshelf", 6.98, 15.03, E, { w: 2.6, loot: 0, hex: 0xb8c0b8, goods: ["folders", "folders", "books", "folders", "folders"] }); p("desk", 7.07, 17.1, E, { on: true }); p("stool", 7.59, 17.1, 0); p("mess", 8.4, 12, 0, { n: 0, r: 1 });
        // Hall.
        p("aquarium", 10.86, 16.92, E); p("seats", 15.62, 13, E, { n: 4, hex: 0x4a8a9a }); p("seats", 17.18, 11.67, -E, { n: 4, hex: 0x4a8a9a }); p("vending", 17.99, 11.1, 0, { hex: 0x2f6ea0 }); p("ficus", 10.79, 10.94, 0); p("ficus", 18.26, 17.61, 0); p("board", 11.36, 10.6, 0, { w: 1.1 }); p("wheelchair", 12.4, 15, 0.9); p("mess", 14.6, 13.6, 0, { r: 1.3, n: 5 }); p("mat", 14.5, 17.3, 0, { w: 2, d: 0.9, hex: 0x4a5a58 }); p("poster", 17.5, 10.6, 0, { art: "clock", w: 0.5, h: 0.5, y: 2.05 }); p("suitcase", 16.2, 14.15, 0.5, { hex: 0x7a3a4a }); p("coffee", 16.55, 16, 0, { solid: 1 });
        // Children's ward.
        p("hospbed", 19.25, 11.82, 0, { hex: 0xf0b850 }); p("hospbed", 22.77, 11.72, 0, { hex: 0x7ac0d8, messy: true }); p("teddy", 19.25, 12.22, 0.2, { lift: 0.76 }); p("balloons", 19.3, 13.2, 0); p("nightstand", 20.03, 10.94, 0, { hex: 0xe0a86a }); p("rug", 21, 15.2, 0, { w: 2.6, d: 1.9 }); p("blocks", 21, 14.8, 0.3); p("teddy", 21.9, 15.6, -0.6, { hex: 0xd8a870 }); p("toyshelf", 18.86, 15.4, E); p("round", 22.74, 17.3, 0, { hex: 0xe08a5a, loot: 0 }); p("stool", 22.08, 17.6, 0); p("poster", 19.9, 10.6, 0, { art: "family", w: 0.5, h: 0.5, y: 1.4 }); p("poster", 18.6, 13.6, E, { art: "kitchen", w: 0.42, h: 0.53, y: 1.2, roll: 0.05 }); p("poster", 18.6, 17, E, { art: "note", w: 0.4, h: 0.4, y: 1.2 });
        // The doctor's room.
        p("desk", 25.86, 13.95, 0, { lamp: true, on: true, hex: 0x8a5a3c }); p("office", 26, 14.31, P, { hex: 0x4a3028 }); p("bookshelf", 27.4, 10.98, 0, { w: 1, goods: ["books", "folders", "books", "bottles", null] }); p("skeleton", 27.41, 12.58, -0.5); p("gurney", 23.82, 15.53, 0); p("screenwall", 25.04, 16.3, 0.1, { hex: MINT }); p("poster", 23.4, 13.4, E, { art: "eyes", w: 0.56, h: 0.76, y: 1.2 }); p("medcab", 23.7, 12.11, E); p("bin", 27.69, 17.4, 0); p("rug", 26, 15.3, 0, { w: 1.9, d: 1.3 }); p("ficus", 24, 17.68, 0); p("lightbox", 26.32, 10.6, 0);
        // Who is left on this floor.
        for (const [k, x, z] of [["medic", 2.4, 5.4], ["medic", 5.7, 6], ["patient", 8.7, 6.5], ["medic", 15.7, 2.3], ["sprinter", 13.6, 5.8], ["patient", 20.5, 1.6], ["patient", 24.6, 2.4], ["patient", 4.8, 9.1], ["medic", 14.6, 9.5], ["patient", 25.6, 9.2], ["patient", 3.4, 12.4], ["spitter", 3.4, 15.4], ["medic", 8.6, 15.8], ["screamer", 12.8, 13.2], ["patient", 14.8, 15.6], ["patient", 21.2, 13.2], ["medic", 25, 14.7]]) f(k, x, z);
      },
    });
    W.lamp(-16.3, 2.5, -17.6, 0xd8f4ff, 16, 8, 0.2); W.lamp(-5.5, 2.7, -7, 0xffe0b0, 13, 9); W.lamp(9.6, 2.9, -12.4, 0xff6a50, 14, 8, 0.5);
    // A roof over the entrance.
    for (const x of [-9, -2]) { b.at(x, -0.9).box("concrete", 0xc8d0ce, 0, 0, 0, 0.4, 3.3, 0.4).box("tile", 0x6a9a96, 0, 0, 0, 0.44, 0.9, 0.44); W.solids.push({ x, z: -0.9, hw: 0.24, hd: 0.24, turn: 0 }); }
    W.cover("entry", [-9.6, -4, -1.4, -0.5], 3.9, (q) => { q.box("concrete", 0xd8dedc, 0, 3.3, 0, 8.2, 0.34, 3.5).box("*plain", 0x2f7a76, 0, 3.34, 1.77, 8.24, 0.26, 0.04).box("*plain", 0x2f7a76, 4.12, 3.34, 0, 0.04, 0.26, 3.52).box("gravel", 0xa8aaac, 0, 3.64, 0, 7.8, 0.03, 3.1).box("*metal", 0x3a4a4e, 0, 3.66, 1.5, 5.4, 0.98, 0.08).sign("emergency", 0, 3.7, 1.55, 4.8, 0.928, 0, { glow: 0.3 }).mark("leavesA", 0xffffff, -2, -0.4, 2.4, 2.4, 1, 0.95, 3.69).mark("moss", 0xffffff, 2.6, -0.6, 2, 2, 1, 0.7, 3.685); for (const x of [-2, 2]) q.box("!plain", 0xf0f4e8, x, 3.28, 0, 1, 0.03, 0.4); }, [-9.6, -11.4, -1.4, -4]);
    W.solids.push({ x: -5.5, z: 4.4, hw: 0.1, hd: 0.1, turn: 0 }); put("bedring", -5.5, 4.4, 0);
    for (const [x, z] of [[-18.06, -3.5], [-14.53, -3.5], [-10.95, -3.5], [0.8, -3.5], [5.04, -3.5], [6.92, -3.5]]) put("planter", x, z, 0, { w: 1.9, tones: [0xf0ece4, 0xc8a0d0, 0xe8c0c8] }); put("bench", -12.74, -3.5, 0); put("bench", 2.35, -1.34, 0); put("bin", -9.78, -3.62); put("wheelchair", -7.4, -1.6, 0.6);
    put("car", -9.86, 6.21, P + 0.1, { kind: "van", hex: 0xf0f2ee, side: "ambulance", bar: 0x2a5ad8, lit: true, open: true }); put("car", 10.6, -12.6, P - 0.06, { kind: "van", hex: 0xf0f2ee, side: "ambulance", bar: 0x2a5ad8, lit: true, open: true }); put("gurney", 11.72, -8.41, 0.5, { messy: true }); put("car", 3.6, 2.8, E + 0.35, { hex: 0x4a5a68, hood: true, flat: true });

    // ---------- the garage and the laundry ----------
    W.house({
      id: "garage", at: [14.2, -24.4], high: 3.2, skin: ["brick", 0xd8ccc8], trim: 0xe0e4e2, base: ["concrete", 0x98a0a0], map: "#8a8f98", metal: true, post: ["brick", 0xc8bcb8],
      roof: { type: "flat", deck: "metal", deckHex: 0x5a5e62, wall: 0.45, top(q) { for (const x of [2.2, 3.4, 4.6]) onRoof.vent(q, x, -2.8, 0.9); onRoof.light(q, -2.4, 0, 3.6, 1.8); onRoof.ac(q, 3.6, 1.6); q.mark("leavesB", 0xffffff, -3, 3, 2.6, 2.6, 1, 0.9, 0.02).mark("moss", 0xffffff, 1, 3, 2.4, 2.4, 1, 0.7, 0.015); } },
      rooms: [
        { name: "Гараж скорой", r: [0, 0, 6.6, 9.6], floor: ["concrete", 0xb8bab8], wall: ["brick", 0xd0ccc8], skirt: 0 },
        { name: "Прачечная", r: [6.6, 0, 11, 9.6], floor: ["tile", 0xc8d4d8], wall: ["tile", 0xe0e8ea] },
      ],
      h: { 0: [["high", 3.6, 2.2], ["high", 8.8, 1.6]], 9.6: [["gate", 3.3, 4.6, { roll: true, top: 2.8, lock: "bar" }], ["door", 8.8, 1.3, { leaf: "metal", hex: 0x5a8a86, light: true, canopy: 0x5a6a70 }]] },
      v: { 0: [["high", 5, 2.4]], 6.6: [["door", 7.4, 1.2, { leaf: "metal", hex: 0x8a9a9c, lock: "bar" }]], 11: [["window", 3, 1.6, { metal: true }], ["window", 6.8, 1.6, { metal: true }]] },
      inside(p, f) {
        p("car", 2.71, 4.4, P, { kind: "van", hex: 0xf0f2ee, side: "ambulance", bar: 0x2a5ad8, bare: 1, leaves: 0, sure: { fuel: 1 } }); p("workbench", 1.21, 1.87, 0, { sure: { battery: 1 } }); p("toolwall", 1.3, 0, 0, { w: 2 }); p("rack", 0.48, 7.66, E, { w: 2.2, goods: "parts" }); p("oxygen", 3.39, 0.3, 0); p("oxygen", 4.3, 0.32, 0); p("tires", 5.96, 3.85, 0.4); p("lockers", 5.66, 0.41, 0, { n: 4, hex: 0xb8483c, title: "Шкафчики водителей" });
        // The petrol pump of the ambulance lies on a box behind it, for «Гром», see grom.js.
        p("part", 5.17, 2.1, 0.4, { part: "pump", w: 0.6, d: 0.6 });
        if (lies(W.state, "pump")) { f("medic", 4.9, 1.3, { guard: true }); f("patient", 4.4, 3.6, { guard: true }); }
        // Two wheels of a motorcycle beside the ambulance, and who keeps watch over them.
        p("part", 4.35, 5.7, 0.5, { part: "tyre", w: 0.9, d: 0.9 });
        if (lies(W.state, "tyre")) { f("soldier", 5.5, 5.6, { guard: true }); f("medic", 4.5, 2.4, { guard: true }); f("patient", 5.9, 6.7, { guard: true }); f("patient", 1.3, 8.3, { guard: true }); } p("gurney", 5.02, 7.14, 0.15); p("spill", 2.7, 7.6, 0); p("poster", 0, 4.6, E, { art: "redcross", w: 0.9, h: 0.9, y: 0.5 }); p("barrel", 0.5, 9.08, 0, { hex: 0x4a7a9a });
        for (const x of [7.11, 7.76, 9.9, 10.57]) p("washer", x, 0.46, 0); p("linen", 6.94, 5.27, E); p("sheets", 8.19, 3.32, 0.03); p("basket", 7.06, 1.14, 0.4); p("basket", 8.94, 1.79, 1, { hex: 0xd88a4a }); p("ironing", 8.76, 5.95, 0.5); p("basket", 9.56, 6.67, 0.2); p("rack", 10.56, 4.9, -E, { goods: "bottles", w: 1.4, loot: 0 }); p("mess", 9, 7.8, 0, { n: 2, r: 0.6 }); f("medic", 4.8, 5.2); f("patient", 8.8, 8.2);
      },
    });
    b.at(17.5, -14.72).sign("redcross", -2.9, 1.9, 0, 0.9, 0.9); put("dumpster", 26.83, -16.4, E, { hex: 0x4a7a76 }); put("trash", 26.8, -18.6); put("tires", 13.54, -15.6, 0.4); put("generator", 27, -21.6, 0); put("lamp", 13.08, -9.73, E); put("cone", 14.4, -12.4); put("cone", 20.6, -11.2);

    // ---------- quarantine ----------
    const CANVAS = 0xe4e8e0, tent = (id, at, r, extra) => W.house({ id, at, high: 2.2, skin: ["fabric", CANVAS], trim: 0xb8bcb0, base: null, plinth: 0, map: "#d8c878", metal: true, post: ["*metal", 0x9aa4a8, 0.14], roof: { type: "gable", mat: ["fabric", 0xecf0e6], rise: 1.25, over: 0.3 }, ...extra });
    const cloth = { floor: ["sheet", 0x9aa4a4], wall: ["fabric", 0xe8ece4], skirt: 0 };
    tent("tentA", [14.8, -7.2], 0, {
      rooms: [{ name: "Палатка: приём", r: [0, 0, 5.4, 8.4], ...cloth }], h: { 0: [], 8.4: [["arch", 2.7, 1.7, { top: 2 }]] }, v: { 0: [["window", 2.6, 1.3, { top: 1.75, metal: true }], ["window", 6, 1.3, { top: 1.75, metal: true }]], 5.4: [["arch", 4, 1.6, { top: 2 }], ["window", 6.7, 1.3, { top: 1.75, metal: true }]] },
      inside(p, f) { for (const [z, hex, at] of [[0.5, 0x6f7f68, 1.68], [3.4, 0x5a6a7a], [5.6, 0x6f7f68, 6.6]]) { p("fieldbed", 1.1, z, E, { hex }); if (at) p("fieldbed", 4.3, at, -E, { hex: 0x7a6a5a }); p("drip", 2.2, at === 1.68 ? 0.84 : z - 0.4, 0); } p("tray", 2.41, 0.37, 0, { loot: 0 }); p("lantern", 2.41, 0.47, 0, { lift: 0.92, shade: 0 }); p("oxygen", 5.04, 2.5, -E); p("mess", 2.8, 4.8, 0, { n: 5 }); p("aid", 0.8, 7.57, 0, { n: 2, sure: { kit: 1 } }); f("patient", 3, 2.4); f("soldier", 3, 5.6); },
    });
    tent("tunnel", [20.2, -4.3], 0, { rooms: [{ name: "Переход", r: [0, 0, 3.8, 2.2], ...cloth }], h: { 0: [["window", 1.9, 1.6, { top: 1.75, metal: true }]], 2.2: [["window", 1.9, 1.6, { top: 1.75, metal: true }]] }, v: { 0: [["arch", 1.1, 1.5, { top: 2 }]], 3.8: [["arch", 1.1, 1.5, { top: 2 }]] }, roof: { type: "gable", mat: ["fabric", 0xecf0e6], rise: 0.6, over: 0.05 }, inside(p) { p("mess", 1.9, 1.1, 0, { n: 2, r: 0.6 }); } });
    tent("tentB", [24, -7.2], 0, {
      rooms: [{ name: "Палатка: изолятор", r: [0, 0, 5.4, 8.4], ...cloth }], h: { 0: [], 8.4: [["arch", 2.7, 1.7, { top: 2 }]] }, v: { 0: [["arch", 4, 1.6, { top: 2 }], ["window", 1.6, 1.3, { top: 1.75, metal: true }]], 5.4: [["window", 2.6, 1.3, { top: 1.75, metal: true }], ["window", 6, 1.3, { top: 1.75, metal: true }]] },
      inside(p, f) { p("hospbed", 0.63, 1.15, 0, { hex: 0x9ac0bc }); p("hospbed", 4.76, 1.2, 0, { messy: true }); p("hospbed", 4.2, 5.4, -E, { hex: 0xc8d8dc }); p("curtainrail", 2.7, 1.3, E, { l: 2.2, hex: 0xc8e0e4 }); p("curtainrail", 4.1, 4.4, 0, { l: 2.2, hex: 0xc8e0e4 }); p("monitor", 1.37, 0.5, 0); p("monitor", 1.86, 0.4, 0); p("drip", 1.27, 1.89, 0); p("tray", 3, 7.21, 0.4); p("biobarrel", 0.48, 7.92, 0); p("biobarrel", 1.14, 7.95, 0); p("screenwall", 1.04, 6.2, 0.2, { hex: 0xc8e0e4 }); p("mess", 2.4, 4, 0, { n: 3 }); p("crates", 4.8, 3.2, 0.1, { title: "Ящик военных медиков", loot: "medicine", sure: { kit: 1 } }); f("patient", 2.6, 2.4); f("patient", 1.6, 5); },
    });
    tent("staff", [24.2, 5.2], 0, {
      rooms: [{ name: "Штаб", r: [0, 0, 5.6, 4.6], ...cloth }], h: { 0: [], 4.6: [["window", 1.2, 1.2, { top: 1.75, metal: true }], ["window", 4.4, 1.2, { top: 1.75, metal: true }]] }, v: { 0: [["arch", 2.3, 1.8, { top: 2 }]], 5.6: [] }, skin: ["canvas", 0x9aa284], roof: { type: "gable", mat: ["canvas", 0x9aa284], rise: 1.1, over: 0.3 },
      inside(p, f) { p("table", 2.79, 2.66, 0, { w: 1.9, d: 1.1, set: 0, loot: 0 }); p("board", 2, 0, 0, { w: 1.5 }); p("poster", 3.8, 0, 0, { art: "plan", w: 1.2, h: 0.87, y: 0.95 }); p("radio", 2.2, 2.66, 0.2, { lift: 0.78 }); p("lantern", 3.4, 2.56, 0, { lift: 0.78, shade: 0 }); p("chair", 2.6, 1.8, 0); p("chair", 3.16, 3.25, P); p("crates", 5, 0.8, 0.1, { loot: "army" }); p("fieldbed", 5.09, 3.51, 0); p("lockers", 0.6, 0.42, 0, { n: 2, w: 0.8, hex: SAGE, title: "Шкаф штаба", loot: "armoury", sure: { kevlar: 2 } }); f("soldier", 1.3, 3.4); },
    });
    fence(13.6, -8.6, 31.04, -8.6, "mesh", { wire: true }); fence(31.04, -8.6, 31.04, 12.2, "mesh", { wire: true, cloth: 0x4a5a48 }); fence(13.6, -8.6, 13.6, 12.2, "mesh", { wire: true }); fence(13.6, 12.2, 16.3, 12.2, "mesh", { wire: true }); fence(18.5, 12.2, 31.04, 12.2, "mesh", { wire: true }); W.openings.push({ x: 17.4, z: 12.2, along: true });
    put("shower", 17.4, 10.95, 0); put("post", 15.73, 12.44, 0, { art: "quarantine", w: 1.1 }); put("post", 19.07, 12.44, 0, { art: "stopsign", w: 1.1 }); put("tower", 21.7, 4.6, 0.4); put("generator", 21.44, -7, E); put("biobarrel", 15.13, 3.4); put("biobarrel", 15.8, 3.2); put("biobarrel", 15.3, 3.97); put("aid", 15.42, 7.12, 0.1); put("aid", 15.4, 8.14, -0.1, { n: 2 }); put("aid", 30.25, 3.4, 0.05); put("tapes", 20.4, 2.9, 0.1, { l: 2.4 }); put("tapes", 21, 9.8, 0.3, { l: 2.6 }); put("crates", 22.4, 11.46, 0.3, { loot: "army" });
    W.lamp(21.4, 3.4, 5.4, 0xe8f4ff, 20, 11);

    // ---------- what the soldiers locked away ----------
    paint.area(2, 23, 16.6, 31, 20.2, 0.9); for (const [x, z, r] of [[24.4, 20, 1.8], [29.8, 20.2, 2]]) paint.blob(2, x, z, r, 0.8);
    W.house({
      id: "depot", at: [24, 13.4], high: 2.5, skin: ["sheet", 0x8a9a6c], trim: 0x4a5240, base: ["metal", 0x3a4034], map: "#6f7a5c", metal: true, plinth: 0.14, post: ["metal", 0x5a6448, 0.26],
      roof: { type: "flat", deck: "sheet", deckHex: 0x7a8a60, wall: 0.06, top(q) { q.soft("canvas", 0x8a9468, -1.4, 0, 0.1, 2.6, 0.3, 1.9, 0.08, 0, 0.2).box("*plain", 0xf0ece4, 1.6, 0.012, 0, 1.6, 0.01, 1.6).mark("redcross", 0xffffff, 1.6, 0, 1.4, 1.4, 0, 0.9, 0.03).mark("leavesB", 0xffffff, 0.6, 0.7, 2, 2, 1, 0.9, 0.035); } },
      rooms: [{ name: "Армейский склад", r: [0, 0, 6.8, 3.4], floor: ["plank", 0x9a8a70], wall: ["sheet", 0x9aa582], skirt: 0 }],
      h: { 3.4: [["door", 3.4, 1.5, { leaf: "metal", hex: 0x5a6448, light: true, mat: 0, lock: "saw" }]] },
      inside(p, f) {
        p("rack", 2.03, 0.46, 0, { w: 3.6, loot: "armoury", sure: { armor: 1, helmet: 1 } }); p("rack", 5.28, 0.49, 0, { w: 2.7, loot: "army" }); p("gunrack", 0.38, 2.47, E); p("crates", 6.2, 1.7, 0.08, { title: "Армейский ящик", loot: "army" }); p("lantern", 5.3, 2.5, 0, { lift: FLOOR }); W.lamp(27.4, 2, 15.4, 0xffe8b8, 14, 7); f("soldier", 4, 2.2);
      },
    });
    fence(24, 20.6, 26.2, 20.6, "sand"); fence(28.6, 20.6, 30.8, 20.6, "sand"); put("barrel", 24.7, 17.34, 0, { hex: 0x5a6a50 }); put("crates", 30.2, 17.51, 0.2, { loot: 0 }); put("post", 26.2, 19.27, 0.1, { art: "noentry", w: 1 });

    // ---------- the parking and the gate ----------
    for (const [x, z, t, o] of [[7.35, 16.2, P, { hex: 0x7a3a34 }], [10.35, 16.39, 0.04, { hex: 0xb8c0c0, kind: "hatch", flat: true }], [15.3, 16.2, P, { hex: 0x3f5a78, open: true }], [20.6, 16.1, P, { hex: 0xc8b088, kind: "hatch" }], [8.02, 22.45, 0, { burnt: true }], [12.8, 22.3, P + 0.05, { hex: 0x55735c, roof: true }], [18, 22.4, 0.02, { hex: 0xe0e0d8, kind: "pickup" }], [10.69, 19.71, E + 0.5, { hex: 0x9a6a50, hood: true, flat: true }]]) put("car", x, z, t, o);
    put("lamp", 8.86, 13.09, 0); put("lamp", 21.49, 12.5, 0, { off: true }); put("cart", 14.26, 18.79, 0.4); put("overturned", 5.6, 24.2, 0.4);
    W.house({
      id: "guard", at: [-1.9, 20.7], high: 2.6, skin: ["metal", 0xe0e0d4], trim: 0x5a7a86, base: ["concrete", 0xa0a4a4], map: "#7a96a0", metal: true, post: ["metal", 0x5a7a86, 0.24],
      roof: { type: "flat", deck: "sheet", deckHex: 0x9aa4a8, wall: 0.2, top(q) { q.rod("*metal", STEEL, 1.4, 0, -1.2, 1.4, 2.2, -1.2, 0.025, 5).ball("!plain", 0xff4a30, 1.4, 2.25, -1.2, 0.06); onRoof.vent(q, -1, -1, 0.4); q.mark("leavesA", 0xffffff, 0, 0.4, 2, 2, 1, 0.9, 0.02); } },
      rooms: [{ name: "Проходная", r: [0, 0, 4.4, 3.9], floor: ["floor", 0xa89880], wall: ["plank", 0xc8b8a0] }],
      h: { 0: [["window", 2.2, 1.6, { metal: true }]], 3.9: [["window", 3.1, 1.5, { metal: true }], ["door", 1.1, 1.2, { leaf: "metal", hex: 0x5a7a86, light: true }]] }, v: { 0: [["window", 1.7, 1.7, { metal: true }]], 4.4: [["window", 1.8, 1.4, { metal: true }]] },
      inside(p, f) { p("desk", 0.6, 1.46, E, { on: true, lamp: true }); p("office", 1.23, 1.73, -E); p("bunk", 3.85, 1.2, 0); p("stove", 2.82, 0.5, 0, { solid: 1 }); p("bin", 4.06, 3.45, 0); p("lockers", 0.56, 0.4, 0, { n: 2, w: 0.8, hex: 0x5a6a70, title: "Шкаф охраны", loot: "police" }); p("poster", 0, 3.2, E, { art: "plan", w: 0.8, h: 0.58, y: 1.3 }); p("mess", 2.4, 2.8, 0, { n: 3, r: 0.6 }); f("soldier", 2.5, 2.2); },
    });
    fence(-31, 26.8, -9, 26.8, "iron"); fence(-2, 26.8, 31, 26.8, "iron"); W.openings.push({ x: -5.5, z: 26.8, along: true });
    put("gatebar", -2.32, 26.44, P, { up: 0.95 }); fence(-8.9, 24.2, -7.4, 24.2, "jersey"); fence(-8.6, 20.4, -7.1, 20.4, "jersey"); fence(-3.9, 18.8, -2.9, 18.8, "jersey"); put("truck", -11.65, 20.38, P + 0.12, { sure: { berets: 1 } }); put("aid", -14.66, 18.45, 0.2); put("aid", -14.59, 19.87, -0.1, { n: 2 }); put("aid", -14.2, 22.2, 0.1); put("post", -9.6, 27.6, 0.15, { art: "stopsign", w: 1.3 }); put("post", -1.5, 28, -0.1, { art: "quarantine", w: 1.1 }); put("barrier", -7.99, 26.99, 0.2, { lamp: true, solid: 1 });
    put("lamp", -9.4, 15.8, E); put("lamp", -1.7, 15.6, -E, { off: true }); put("lamp", -13.4, 1.4, E); put("lamp", 2.6, 6.8, P);

    // ---------- the helicopter ----------
    paint.disc(1, -21.5, 13.5, 6.4); put("helipad", -21.5, 13.5, 0); W.floor(-26, 9, -17, 18, 0.08, false); put("heli", -21.2, 13.2, 0.7, { lift: 0.08 }); put("windsock", -28.6, 9.4, 0.4); put("aid", -16.2, 17.8, 0.5, { n: 1 }); put("boxes", -17.05, 10.44, 0.4, { loot: 0 }); put("crates", -16.4, 11, 0.5, { title: "Груз с вертолёта", loot: "medicine", sure: { med: 1 } }); put("cone", -15.6, 14.6); put("cone", -16.4, 8.8); put("gurney", -17.06, 13.6, -0.9, { messy: true }); put("mess", -24.4, 9.6, 0, { r: 1.4 }); W.lamp(-19.6, 2.2, 14.8, 0xff7a50, 7, 7, 0.6);
    b.at(-29.4, 17.6).mark("tyres", 0xffffff, 0, 0, 1.6, 5, 1.2, 0.8, 0.02);

    // ---------- the garden ----------
    const px = -27.4, pz = -6.6, R = (a) => 3 * (1 + 0.12 * Math.sin(2 * a + 0.4) + 0.06 * Math.sin(3 * a + 1.1));
    W.water(px, pz, R, 0.045, 0x1c3c44); W.chart.push({ t: "area", hex: "#4a8a92b0", pts: Array.from({ length: 24 }, (_, i) => { const a = (i / 24) * 6.2832; return [px + Math.cos(a) * R(a), pz + Math.sin(a) * R(a)]; }) });
    W.solids.push({ x: px, z: pz, hw: 3.6, hd: 3.6, turn: 0, test: (x, z, r) => { const dx = x - px, dz = z - pz; return Math.hypot(dx, dz) < R(Math.atan2(dz, dx)) - 0.3 + r; } });
    for (let i = 0; i < 26; i++) { const a = (i / 26) * 6.2832 + wob(0.1), r = R(a) + wob(0.3), x = px + Math.cos(a) * r, z = pz + Math.sin(a) * r; W.rock(x, z, 0.2 + rand() * 0.22); if (rand() < 0.6) b.at(x + wob(0.5), z + wob(0.5)).on({ vary: 0.2 }, () => b.plant("reed", 0xe0f0e4, 0, 0, 0.8, 1.3 + wob(0.4), rand() * 3, 2, 0.6)); }
    for (let i = 0; i < 7; i++) { const a = rand() * 6.2832, r = R(a) * (0.3 + rand() * 0.45); b.at(px + Math.cos(a) * r, pz + Math.sin(a) * r).geo("plain", 0x4a7a58, pad(), 0, 0.058, 0, [0.28, 1, 0.28], 0, rand() * 6, 0); if (i % 2) b.plant("bloom", 0xf4e8f4, 0.05, 0, 0.3, 0.2, 0, 2, 0, 0.06); }
    W.pavilion(-28, 2, 0x5a8a86); put("bench", -27.88, 0.7, 0, { lift: 0.14 }); put("bench", -24.6, -7, E); put("bench", -24.6, -2.6, E); put("bench", -22, 3.4, -E); put("statue", -26.6, -13.6, 0.4); put("wheelchair", -24, -8.31, 2.2);
    W.hedge(-21.6, -10.8, -21.6, -2.4, { h: 0.7, w: 0.5 }); W.hedge(-30.6, -15.8, -24.6, -15.8, { h: 0.8, w: 0.5 }); for (const [x, z, c] of [[-24.8, -10.6, 0xf0e0f0], [-30.4, -2, 0xe8c0d0], [-25.4, 4.8, 0xf0f0e0], [-30.6, -11, 0xd8c0e8], [-22.2, 6.2, 0xf0e0f0]]) W.bush(x, z, { flowers: c });
    put("bench", 5.6, 8.6, P - 0.3); put("bench", -14, 1.2, 0.5);

    // ---------- the boiler house ----------
    W.house({
      id: "boiler", at: [-30.8, -26.6], high: 3.2, skin: ["brick", 0xe0b8a8], trim: 0x5a5450, base: ["concrete", 0x989490], map: "#9a6a58", metal: true, post: ["brick", 0xd0a898],
      roof: { type: "gable", mat: ["sheet", 0x8a7468], rise: 1.5, over: 0.4 },
      rooms: [{ name: "Котельная", r: [0, 0, 7.4, 6.2], floor: ["concrete", 0xa8a49c], wall: ["brick", 0xc8b8ac], skirt: 0 }],
      h: { 0: [], 6.2: [["window", 1.7, 1.6, { metal: true, bars: 4 }], ["door", 4.7, 1.5, { leaf: "metal", hex: 0x6a5a50, light: true, lock: "bar" }]] }, v: { 0: [["high", 1.9, 1.6]], 7.4: [["window", 2.2, 1.6, { metal: true, bars: 4 }]] },
      inside(p, f) { p("boiler", 2.34, 1.62, 0); p("boiler", 4.1, 1.68, 0); p("coal", 6.15, 0.99, 0); p("pipes", 0, 4.4, E, { l: 3 }); p("workbench", 6.86, 3.8, -E, { sure: { disc: 2 } }); p("barrel", 0.5, 5.68, 0, { hex: 0x4a6a78 }); p("armchair", 0.81, 4.88, 0.6, { hex: 0x5a4a40, solid: 1 }); p("mess", 3.2, 4.6, 0, { n: 3 }); p("toolbox", 5.23, 3.23, 0.4); f("citizen", 3.4, 4.8); },
    });
    W.lamp(-27.4, 1.3, -22.4, 0xff8a40, 12, 6, 0.4); put("chimney", -22.2, -26.2, 0); put("crates", -22.79, -20.02, 0.1, { loot: 0 }); put("barrel", -22.59, -18.37, 0, { hex: 0x4a6a78 }); put("barrel", -31.01, -19.04, 0, { hex: 0x6a5a4a });

    // ---------- who walks outside, and what grows here ----------
    const C = "citizen", Q = "sprinter", O = "soldier", S = "patient", B = "brute";
    for (const [x, z, list, r] of [
      [-5.5, -1.2, [S, C, S], 2.2], [0.4, 6.6, [C, C], 1.8], [-12, 0.6, [C, S], 1.8], [11, -3.4, [C, C], 2], [17.6, -12, ["medic", B, C], 2.4], [5, -25.4, [C, Q], 2], [-13.6, -25, [C], 1],
      [6, 19.4, [C, C], 1.8], [15.4, 19.4, [C, Q], 2], [21.8, 19.6, [C], 1], [-23.6, -9.4, [S, C], 1.8], [-24.6, 1.2, [C, S], 1.6],
      [0.6, 18.8, [O, O], 1.8], [4, 22.4, [O], 1], [-16.8, 20.6, [O, O], 1.6], [-19, 10.6, [O, "medic"], 1.8], [-24.6, 16, [O], 1], [-19.6, 18, [O], 1],
      [17.4, 4, [O, O], 1.8], [21.4, 8.4, [O, B], 1.8], [27.4, 3.4, [O], 1], [16.9, 14.4, [O], 1], [27.4, 18.8, [O, O, O], 2],
    ]) W.pack(x, z, list, r);
    for (const [t, x, z] of [["tree", -10, -26.4], ["tree", 7.4, -27.2], ["tree", 27, -27.4], ["tree", 13.22, 12.43], ["tree", 22, 25.39], ["tree", -27.6, 22.6], ["maple", -30.6, -13.4], ["maple", -30.4, 10.6], ["maple", 3.56, 9.46], ["maple", -14.52, 13.52], ["rock", -17.4, -26.2], ["rock", 13.4, -27], ["rock", 2.8, 10.8], ["rock", -30.8, 17.6], ["bush", -17.2, 5.8], ["bush", 12.4, 9.6], ["bush", -26.6, 7], ["stick", -11.4, 11.8], ["stick", 3.8, 15.6], ["stick", -27.8, -12], ["stick", 23.8, -26.6], ["pebble", 6.4, -24.4], ["pebble", -17.6, 0.6], ["pebble", 19.6, -26.4], ["pebble", -30.4, 25.4]]) W.node(t, x, z);
    for (const [x, z, t, hex] of [[-3.3, -1.79, 0.6, 0x7a4a30], [-8.2, 12.4, 1.3, 0x3f5a6a], [4.9, 20.6, -0.5, 0x8a4a34], [-3.6, 17, 0.3, 0x5a6a4a], [13.4, 13.2, 1.1, 0x6a5a3a], [-14.4, 7.4, -0.7, 0x7a3a4a]]) put("suitcase", x, z, t, { hex });
  },
};
