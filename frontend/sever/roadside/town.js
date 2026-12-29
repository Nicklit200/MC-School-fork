// The road from the hospital to the empty town: asphalt with a kerb and lamp posts, first between grass and garages,
// then a pavement, a barricade and the first street of the town.
import { rand } from "../models.js";
import { PROPS, kit as parts } from "../props.js";
import { YARD } from "../outdoor.js";
import { shape } from "../batch.js";
import { P, pick, wob } from "./kit.js";

// KERB: how high the pavement of the last part is. UP: for a thing that stands on it.
const E = P / 2, STEEL = 0x9aa4a6, PALE = 0xf4eee0, WOOD = 0xf0dcc0, GLASS = 0x7a8c94, WARM = 0xe08c38, ROAD = 0xe0dcd8, KERB = 0.13, UP = { lift: KERB };
// Flat sheets: upright ones look along +z, for panes, frames and paint, the others lie on the ground.
const sheet = (b, m, hex, x, y, w, h, z) => b.face(m, hex, [[x - w / 2, y, z], [x + w / 2, y, z], [x + w / 2, y + h, z], [x - w / 2, y + h, z]]);
const floor = (b, m, hex, w, d, y = 0.014) => b.face(m, hex, [[-w / 2, y, d / 2], [w / 2, y, d / 2], [w / 2, y, -d / 2], [-w / 2, y, -d / 2]], 0, 2);
// A tyre: it lies flat until it is turned.
const tyre = (b, x, y, z, rx = 0, rz = 0, hex = pick([0x46484c, 0x505256, 0x3e4044])) => b.lathe("plain", hex, [[0.18, -0.1], [0.32, -0.11], [0.37, -0.05], [0.37, 0.05], [0.32, 0.11], [0.18, 0.1], [0.18, -0.1]], x, y, z, 10, rx, 0, rz);

// ---------- along the road ----------
// A lamp post, its arm reaches over the road. lean: how far a car has pushed it over.
function mast(b, x, m, { on = true, lean = 0, tip = 0 } = {}) {
  b.at(x, -m, x > 0 ? -E : E).shade(0.6, 0.6, 0.5).frame(0, 0, 0, tip, 0, lean, () => {
    // Plain: the tile of the concrete would look like wood on something so thin.
    b.lathe("plain", 0xa8a49a, [[0.2, 0], [0.2, 0.5], [0.14, 0.62], [0.09, 6.1], [0, 6.1]], 0, 0, 0, 8);
    b.rod("*metal", STEEL, 0, 5.8, 0, 0, 6.55, 0.4, 0.045, 5).rod("*metal", STEEL, 0, 6.55, 0.4, 0, 6.75, 1.6, 0.045, 5);
    b.soft("*metal", 0xb4bcba, 0, 6.68, 1.95, 0.28, 0.16, 0.8, 0.06).box(on ? "!plain" : "*plain", on ? 0xffdca0 : 0xc8ccc4, 0, 6.655, 1.98, 0.2, 0.03, 0.56);
  });
}
// A wire between two points, it hangs down in the middle.
function wire(b, x1, y1, m1, x2, y2, m2, sag = 0.5) {
  b.at(0, 0);
  let p = [x1, y1, -m1];
  for (let i = 1; i <= 8; i++) { const t = i / 8, q = [x1 + (x2 - x1) * t, y1 + (y2 - y1) * t - Math.sin(t * P) * sag, -m1 + (m1 - m2) * t]; b.rod("plain", 0x5a6266, ...p, ...q, 0.018, 3); p = q; }
}
// A panel of the concrete fence that stands around every yard here, cast with rows of diamonds.
function slab(b, lean = 0, hex = pick([0xdcd6cc, 0xd0cabe, 0xe4ded4])) {
  b.shade(3.9, 0.5, 0.4).frame(0, 0, 0, lean, 0, wob(0.015), () => {
    b.box("concrete", hex, 0, 0, 0, 3.92, 2.3, 0.14);
    for (let j = 0; j < 6; j++) for (let i = 0; i < 5 - (j % 2); i++) {
      const x = -1.48 + i * 0.74 + (j % 2) * 0.37, y = 0.4 + j * 0.3, p = [[x - 0.32, y, 0.07], [x, y - 0.25, 0.07], [x + 0.32, y, 0.07], [x, y + 0.25, 0.07]];
      p.forEach((q, n) => b.face("concrete", hex, [q, p[(n + 1) % 4], [x, y, 0.14]]));
    }
  });
}
// A row of garages. The doors have the colours of their owners.
function garages(b, tones) {
  const n = tones.length, w = 3.3, d = 5.4, L = n * w;
  b.shade(L, d, 0.4, 0, -d / 2);
  b.box("brick", 0xe8d0c4, 0, 0, -d / 2 - 0.3, L, 2.5, d).box("concrete", 0xc8c2b8, 0, 2.5, -d / 2 + 0.1, L + 0.4, 0.16, d + 0.9, 0.02).mark("moss", 0xc8d0a8, -L * 0.2, -1.6, 4, 2.4, 1, 0.8, 2.72);
  for (let i = 0; i <= n; i++) b.box("brick", 0xf0dcd0, -L / 2 + i * w + (i ? (i < n ? 0 : -0.17) : 0.17), 0, -0.15, 0.36, 2.5, 0.34);
  tones.forEach((hex, i) => {
    const x = -L / 2 + (i + 0.5) * w;
    b.box("brick", 0xf0dcd0, x, 2.2, -0.15, w - 0.3, 0.3, 0.3);
    for (const s of [-1, 1]) {
      b.box("metal", hex, x + s * 0.73, 0.04, -0.2, 1.43, 2.14, 0.06).box("*metal", 0x8a9296, x + s * 1.38, 0.4, -0.15, 0.07, 0.2, 0.06).box("*metal", 0x8a9296, x + s * 1.38, 1.6, -0.15, 0.07, 0.2, 0.06);
      b.bar("metal", hex, x + s * 0.1, 0.2, -0.15, x + s * 1.36, 2, -0.15, 0.03, 0.09);
    }
    b.box("*metal", 0xb0b6b8, x, 1.04, -0.12, 0.34, 0.07, 0.05);
  });
}
// The low fence of pipes around a yard, along the road or away from it.
function rail(b, x0, m0, m1, x1 = x0) {
  const n = Math.round(Math.hypot(x1 - x0, m1 - m0) / 2.2), at = (i, y) => [x0 + ((x1 - x0) * i) / n, y, -m0 - ((m1 - m0) * i) / n];
  b.at(0, 0);
  for (let i = 0; i <= n; i++) {
    b.rod("*metal", 0xd8d4c8, ...at(i, 0), ...at(i, 0.62), 0.035, 5);
    if (i < n && (!i || i > n - 2 || rand() < 0.85)) for (const y of [0.32, 0.58]) b.rod("*metal", i % 2 ? 0x7aa088 : 0xe0b848, ...at(i, y), ...at(i + 1, y + wob(0.04)), 0.026, 5);
  }
}

// A window on a wall: the glass, a white frame, a sill.
function pane(b, x, y, w, h, warm) {
  sheet(b, warm ? "!plain" : "*plain", warm ? WARM : GLASS, x, y, w, h, 0.02);
  for (const s of [-1, 0, 1]) b.box("plain", PALE, x + (s * w) / 2, y - 0.04, 0.03, 0.08, h + 0.08, 0.07);
  for (const v of [0, 0.6, 1]) b.box("plain", PALE, x, y - 0.04 + v * h, 0.03, w + 0.08, 0.08, 0.07);
  b.box("concrete", 0xe0dad0, x, y - 0.14, 0.08, w + 0.3, 0.1, 0.22);
}
// A fence of boards, panel after panel. Here and there one is gone.
function boards(b, x, m0, m1, h, tones) {
  const n = Math.round((m1 - m0) / 2.2), q = (m1 - m0) / n;
  for (let i = 0; i < n; i++) {
    b.at(x, -(m0 + (i + 0.5) * q), x > 0 ? -E : E).box("wood", WOOD, -q / 2, 0, -0.09, 0.12, h + 0.12, 0.12);
    for (const y of [0.25, h - 0.3]) b.box("wood", WOOD, 0, y, -0.05, q, 0.09, 0.05);
    // Every panel shows another part of the picture.
    const u = rand() * 1.7; if (rand() < 0.93) b.frame(-u, 0, 0, 0, 0, 0, () => b.box("plank", pick(tones), u, 0.07, 0, q - 0.03, h, 0.04, wob(0.06), 0, wob(0.025)));
  }
}
// The hut of the transformer that every quarter has.
function hut(b) {
  b.shade(3, 3, 0.5, 0, -1.5).box("brick", 0xf4e0d4, 0, 0, -1.5, 2.9, 2.9, 2.9).box("concrete", 0xd4ccc0, 0, 2.9, -1.5, 3.3, 0.18, 3.3).box("concrete", 0xc8c0b4, 0, 0, -1.5, 3, 0.35, 3);
  for (const s of [-1, 1]) b.box("metal", 0xa8b8b0, s * 0.56, 0.35, 0.02, 1.08, 2, 0.05).box("*metal", STEEL, s * 0.56, 1.7, 0.05, 0.6, 0.3, 0.02);
  b.box("plain", 0xf4d050, 0.56, 1.15, 0.05, 0.36, 0.32, 0.01).box("*metal", STEEL, 0.1, 1.2, 0.07, 0.05, 0.2, 0.05);
  // A flash of lightning: high voltage.
  for (const l of [[[0.6, 1.44], [0.5, 1.28], [0.59, 1.3]], [[0.53, 1.32], [0.52, 1.18], [0.62, 1.34]]]) b.face("plain", 0x3a3c3e, l.map(([x, y]) => [x, y, 0.058]));
}
// A house for pigeons on legs, somebody has always kept them behind the flats.
function dovecote(b) {
  b.shade(2.2, 2, 0.5).box("~plank", 0xb8d8e8, 0, 1.3, 0, 2.1, 1.05, 1.8);
  for (const x of [-0.95, 0.95]) for (const z of [-0.8, 0.8]) b.box("wood", WOOD, x, 0, z, 0.12, 3.5, 0.12);
  for (const z of [0.86, -0.86]) for (const x of [-0.5, 0.5]) b.card("mesh", 0xffffff, x, 2.35, z, 0.95, 1.1, 0, { part: [0, 0, 0.5, 0.5] });
  for (const s of [-1, 1]) { b.card("mesh", 0xffffff, s * 1, 2.35, 0, 1.6, 1.1, E, { part: [0, 0, 0.7, 0.5] }).box("shingle", 0xf0e4d8, s * 0.62, 3.6, 0, 1.4, 0.07, 2.2, 0, 0, -s * 0.5).rod("wood", WOOD, s * 0.22, 0, 1.7, s * 0.2, 2.3, 0.95, 0.035, 5); }
  for (let i = 0; i < 6; i++) b.rod("wood", WOOD, -0.21, 0.3 + i * 0.36, 1.6 - i * 0.117, 0.21, 0.3 + i * 0.36, 1.6 - i * 0.117, 0.022, 4);
  b.box("wood", WOOD, 0, 2.3, 1.05, 2.2, 0.06, 0.4); for (const x of [-0.7, 0.1, 0.5]) b.soft("fabric", pick([0xf0f0ec, 0xb8c4cc]), x, 2.4, 1.1, 0.11, 0.13, 0.24, 0.05, -0.15, wob(2)).ball("fabric", 0xd0d8dc, x, 2.57, 1.16, 0.05, 0.05, 0.05, 6, 4);
}
// A wooden house where the town begins. Its gable with the carved windows looks at the road.
function cottage(b) {
  const w = 6, d = 7, h = 3.1, rise = 2.5, teal = 0xb4dccc, blue = 0x9cbcd8, trim = 0xfcf6ea;
  b.shade(w, d, 0.5, 0, -d / 2).box("concrete", 0xd0c8bc, 0, 0, -d / 2, w + 0.1, 0.45, d + 0.1).box("~plank", teal, 0, 0.45, -d / 2, w, h - 0.45, d);
  for (const [z, s] of [[0, 1], [-d, -1]]) { const g = [[-w / 2 * s, h, z], [w / 2 * s, h, z], [0, h + rise, z]]; b.face("plank", 0xc4e4d4, g); }
  for (const s of [-1, 1]) {
    const e = [[s * (w / 2 + 0.45), h - 0.36, 0.5], [s * (w / 2 + 0.45), h - 0.36, -d - 0.5], [0, h + rise + 0.06, -d - 0.5], [0, h + rise + 0.06, 0.5]];
    b.face("shingle", 0xf0e4d8, s > 0 ? e : [...e].reverse(), 2, 0).face("plank", 0xd8d0c0, s > 0 ? [...e].reverse() : e, 2, 0).bar("grain", trim, s * (w / 2 + 0.45), h - 0.4, 0.5, 0, h + rise + 0.02, 0.5, 0.05, 0.24).box("grain", trim, s * (w / 2), 0.45, 0.02, 0.2, h - 0.45, 0.06);
    b.frame(s * 1.35, 1.2, 0.02, 0, 0, 0, () => {
      pane(b, 0, 0, 0.9, 1.2, s < 0);
      b.face("grain", trim, [[-0.7, 1.24, 0.08], [0.7, 1.24, 0.08], [0.42, 1.44, 0.08], [0, 1.68, 0.08], [-0.42, 1.44, 0.08]]);
      for (const q of [-1, 1]) b.box("grain", blue, q * 0.78, -0.04, 0.05, 0.42, 1.26, 0.05).box("grain", trim, q * 0.78, 0.14, 0.08, 0.26, 0.4, 0.02).box("grain", trim, q * 0.78, 0.68, 0.08, 0.26, 0.4, 0.02);
    });
    b.frame(s * (w / 2 + 0.02), 1.2, -2.2, 0, s * E, 0, () => pane(b, 0, 0, 0.9, 1.2)).frame(s * (w / 2 + 0.02), 1.2, -4.8, 0, s * E, 0, () => pane(b, 0, 0, 0.9, 1.2));
  }
  pane(b, 0, h + 0.55, 0.6, 0.7); b.box("brick", 0xf0d8cc, 1, h + 1, -4, 0.6, 2.2, 0.6).box("concrete", 0xd8d0c4, 1, h + 3.2, -4, 0.76, 0.1, 0.76);
}

// ---------- 45 m: the crash ----------
// One car has run into the side of the other and pushed it against the lamp post.
function crash({ b, put }) {
  const blue = 0x9cc0cc, rope = (...p) => b.rod("plain", 0xc8b890, ...p, 0.014, 4);
  put("car", -7.2, 44.2, P + 0.16, { hex: blue, hood: true, leaves: 0, flat: true });
  b.at(-7.6, -47.1, E - 0.1, 0.07).shade(1.8, 4.3).frame(0, 0, 0, 0, 0, -0.11, () => {
    YARD.car[3](b, { hex: 0xd86a50, kind: "hatch", lit: true, leaves: 0 });
    // Somebody wanted to take his bed along.
    b.soft("fabric", 0xe8dcc4, 0, 1.45, -0.6, 1.15, 0.2, 1.5, 0.08, 0.02, 0.05).soft("canvas", 0xf4e8c8, 0.1, 1.64, -0.35, 0.72, 0.24, 0.46, 0.06, 0, 0.2);
    for (const z of [-1, -0.3]) { rope(-0.66, 1.4, z, -0.5, 1.68, z); rope(-0.5, 1.68, z, 0.5, 1.68, z + 0.05); rope(0.5, 1.68, z + 0.05, 0.66, 1.4, z); }
  });
  // The nose of the first one is folded into the doors of the other, its bumper lies at the kerb.
  b.at(-7.5, -46.12, P + 0.16);
  for (const [x, y, z, w, d, rx, ry, rz] of [[-0.55, 0.84, -0.16, 0.66, 0.5, -0.75, 0.3, 0.3], [0.45, 0.9, -0.14, 0.74, 0.46, -1, -0.25, -0.25], [0, 0.7, -0.02, 0.9, 0.34, -1.35, 0.1, 0.08], [-0.92, 0.56, -0.3, 0.44, 0.6, 0.2, 0.3, 1.25], [0.93, 0.5, -0.28, 0.44, 0.6, 0.2, -0.3, -1.2]]) b.box("*plain", pick([blue, 0x8cb0bc]), x, y, z, w, 0.03, d, rx, ry, rz);
  b.at(-5.4, -42.9, 0.9).frame(0, 0.1, 0, 1.2, 0, 0.05, () => b.box("*metal", 0xc8ced0, 0, 0, 0, 0.95, 0.17, 0.05).box("*metal", 0xc8ced0, 0.82, 0.03, 0.1, 0.8, 0.17, 0.05, 0, -0.35, 0.16).sign("plateA", 0, 0.03, 0.03, 0.42));
  b.at(-5, -50.2).cyl("*metal", 0xb8c0c2, 0, 0.08, 0, 0.16, 0.05, 10); tyre(b, 0, 0.11, 0);
  for (const [x, m, t, art, w, d] of [[-0.9, 33.5, 0.1, "tyres", 1.7, 7], [-3.1, 39.6, 0.52, "tyres", 1.7, 7], [-3.4, 46, 1, "shards", 1.9, 1.9], [-2.6, 44.4, 3, "shards", 1.3, 1.3], [-6.2, 46.4, 0, "oil", 2, 2], [-3.7, 47.6, 2, "oil", 1.1, 1.1], [-3.2, 49.4, 1, "papers", 1.5, 1.5]]) b.at(x, -m).mark(art, 0xffffff, 0, 0, w, d, t, 0.9);
  // The warning triangle still stands where it was put up.
  b.at(-4.9, -36.5, 0.2);
  for (let i = 0; i < 3; i++) { const a = i * 2.094 + E, c = a + 2.094; b.bar("!plain", 0xd83424, Math.cos(a) * 0.26, 0.2 + Math.sin(a) * 0.26, 0, Math.cos(c) * 0.26, 0.2 + Math.sin(c) * 0.26, 0, 0.05, 0.03); }
}

// ---------- 87 m: the billboard ----------
// A cheerful picture of the north, sprayed over by somebody who knew better.
function board(b) {
  const poly = (hex, z, ...l) => b.face("plain", hex, l.map(([x, y]) => [x, 2.6 + y, z]));
  b.shade(4.6, 1.6, 0.5);
  for (const s of [-1, 1]) {
    b.box("concrete", 0xd0cac0, s * 1.9, 0, -0.2, 0.8, 0.3, 0.8).box("*metal", STEEL, s * 1.9, 0.3, -0.2, 0.26, 5.4, 0.3).bar("*metal", STEEL, s * 1.9, 3.9, -0.3, s * 1.9, 0.1, -1.9, 0.14).box("concrete", 0xd0cac0, s * 1.9, 0, -1.95, 0.6, 0.2, 0.6);
    b.bar("*metal", STEEL, s * 1.9, 0.6, -0.2, -s * 1.9, 2.4, -0.2, 0.07);
  }
  b.box("metal", 0xb8c0c2, 0, 2.5, 0, 6.1, 3.1, 0.12);
  for (const y of [2.5, 5.55]) b.box("*metal", 0x8a9496, 0, y, 0.02, 6.2, 0.09, 0.22);
  for (const x of [-3.06, 3.06]) b.box("*metal", 0x8a9496, x, 2.5, 0.02, 0.09, 3.1, 0.22);
  for (const y of [3.1, 4.05, 5]) b.box("*metal", 0x9aa4a6, 0, y, -0.1, 6, 0.1, 0.1);
  poly(0xd2c8b0, 0.066, [-3, 0], [3, 0], [3, 2.92], [-3, 2.92]);
  poly(0xe8bc74, 0.074, [-2.85, 0.56], [2.85, 0.56], [2.85, 2.06], [-2.85, 2.06]);
  poly(0xf4ecd0, 0.082, ...Array.from({ length: 18 }, (_, i) => [1.05 + Math.cos(i * 0.349) * 0.42, 1.5 + Math.sin(i * 0.349) * 0.42]));
  poly(0x7aa08a, 0.09, [-2.85, 0.56], [-0.2, 0.56], [-1.5, 1.86], [-2.85, 1.04]); poly(0x7aa08a, 0.09, [0.4, 0.56], [2.85, 0.56], [2.85, 1.62], [2.1, 1.34]);
  poly(0x527a68, 0.098, [-2.85, 0.56], [2.85, 0.56], [2.85, 0.74], [1.5, 0.94], [0.1, 1.16], [-1.2, 0.86], [-2.85, 0.7]);
  b.sign("travel", 0, 4.91, 0.1, 2.9, 0.6, 0, { part: [0.03, 0.825, 0.97, 0.965] }).sign("travel", 0, 2.64, 0.1, 2.9, 0.42, 0, { part: [0.03, 0.03, 0.97, 0.13] });
  // The paper comes off at one corner.
  b.face("metal", 0xc8ced0, [[1.7, 2.6, 0.108], [3, 2.6, 0.108], [3, 4.3, 0.108], [2.5, 3.5, 0.108]]);
  b.frame(2.55, 3.5, 0.12, 0.5, 0, -0.55, () => b.box("plain", 0xd2c8b0, 0, -1, 0, 0.5, 1.1, 0.01).box("plain", 0xe0b878, 0, -0.99, 0.008, 0.46, 0.6, 0.004));
  b.smear("tagExit", 0xffffff, -0.3, 3.0, 0.125, 4.6, 1.7, 0, 0.95, 0.06).smear("tagAlive", 0xffffff, 0.1, 3.3, -0.17, 2.9, 1.25, P, 0.95);
  // A walkway for the man with the glue, and lamps that light the picture.
  b.box("wood", 0xd0b898, 0, 2.38, 0.4, 5.6, 0.06, 0.6);
  for (const x of [-1.9, 1.9]) b.bar("*metal", STEEL, x, 2.36, 0.66, x, 1.7, -0.06, 0.07);
  for (const x of [-2.4, 0, 2.4]) { b.rod("*metal", STEEL, x, 5.6, 0, x, 6.05, 0.95, 0.03, 5).soft(x ? "*metal" : "!plain", x ? 0xa8b0b0 : 0xffe0b0, x, 5.92, 1, 0.42, 0.12, 0.2, 0.03, 0.5); }
}

// ---------- 130 m: the bus ----------
// Front to +z. Shells with round corners at both ends, flat panels between them with holes for the doors, posts and glass
// above, so everybody can look through it.
function bus(b) {
  const L = 4.6, W = 1.24, R = 0.42, paint = 0xf4c858, cream = 0xf6f0e0, band = 0xc8604a;
  const plan = (y, k, from = 0, to = 4) => Array.from({ length: (to - from) * 4 }, (_, i) => { const q = from + (i >> 2), a = (q + (i % 4) / 3) * E, sx = q === 0 || q === 3 ? 1 : -1, sz = q < 2 ? -1 : 1; return [sx * (W - R) + Math.cos(a) * (R - k), y, sz * (L - R) - Math.sin(a) * (R - k)]; });
  const open = { closed: false, caps: false };
  b.shade(2.6, 9.2, 0.6);
  for (const q of [0, 2]) {
    b.loft("*plain", paint, [plan(0.4, 0.05, q, q + 2), plan(0.52, 0, q, q + 2), plan(1.14, 0, q, q + 2)], open).loft("*plain", band, [plan(0.96, -0.012, q, q + 2), plan(1.06, -0.012, q, q + 2)], open);
    for (const c of [q, q + 1]) b.loft("*plain", cream, [plan(1.14, 0, c, c + 1), plan(2.3, 0.06, c, c + 1)], open).loft("*plain", 0xc8c4b8, [plan(1.14, 0.05, c, c + 1).reverse(), plan(2.3, 0.11, c, c + 1).reverse()], open);
  }
  b.loft("*plain", cream, [plan(2.3, 0.06), plan(2.42, 0.02), plan(2.62, 0.06), plan(2.78, 0.18), plan(2.86, 0.4)]);
  // Sides: panels, posts and panes. The passengers get in on the right, the driver has a door of his own on the left.
  const holes = { "-1": [[-0.95, 0.15], [2.75, 3.75]], 1: [[2.85, 3.65]] }, ends = L - R;
  for (const s of [-1, 1]) {
    let z = -ends;
    for (const [z0, z1] of [...holes[s], [ends, ends]]) {
      const l = z0 - z, n = Math.max(1, Math.round(l / 1.25));
      b.box("*plain", paint, s * (W - 0.03), 0.4, z + l / 2, 0.06, 0.74, l).box("*plain", band, s * (W + 0.004), 0.96, z + l / 2, 0.02, 0.1, l);
      for (let i = 0; i <= n; i++) b.bar("*plain", cream, s * (W - 0.03), 1.12, z + (l * i) / n, s * (W - 0.09), 2.32, z + (l * i) / n, 0.1, 0.06);
      for (let i = 0; i < n; i++) if (!(s > 0 && i === 3)) { const u = z + (l * i) / n + 0.04, v = z + (l * (i + 1)) / n - 0.04, pts = [[s * (W - 0.03), 1.14, s > 0 ? v : u], [s * (W - 0.03), 1.14, s > 0 ? u : v], [s * (W - 0.09), 2.3, s > 0 ? u : v], [s * (W - 0.09), 2.3, s > 0 ? v : u]]; b.pane(0xc8e0e4, 0.34, pts); }
      z = z1;
    }
    for (const a of [-2.35, 2]) {
      const pts = Array.from({ length: 9 }, (_, i) => [s * (W + 0.01), 0.42 + Math.sin((i / 8) * P) * 0.54, a - s * Math.cos((i / 8) * P) * 0.58]);
      b.face("plain", 0x34383a, pts, 2, 1); parts.wheel(b, s * (W - 0.14), 0.45, a, 0.45, 0.28, 0xc0c6c8);
    }
  }
  // Doors stand open, the lamp inside still burns.
  const leaf = (x, z, w, turn, hex) => b.frame(x, 0.44, z, 0, turn, 0, () => { b.box("*plain", hex, w / 2, 0, 0, w, 0.66, 0.04).box("*plain", hex, w / 2, 1.68, 0, w, 0.08, 0.04); for (const q of [0.03, w - 0.03]) b.box("*plain", hex, q, 0.66, 0, 0.06, 1.04, 0.04); b.pane(0xc8e0e4, 0.34, [[0, 0.66, 0], [w, 0.66, 0], [w, 1.68, 0], [0, 1.68, 0]]); });
  for (const [z0, z1] of holes[-1]) { leaf(-W, z0 + 0.03, 0.5, P - 0.2, paint); leaf(-W, z1 - 0.03, 0.5, P + 0.25, paint); b.box("*metal", 0xa0a8aa, -W + 0.2, 0.4, (z0 + z1) / 2, 0.4, 0.06, z1 - z0).box("*metal", 0x8a9294, -W + 0.42, 0.56, (z0 + z1) / 2, 0.36, 0.06, z1 - z0); }
  leaf(W, 3.62, 0.78, -0.3, paint); b.box("*metal", 0xa0a8aa, W - 0.2, 0.46, 3.25, 0.4, 0.06, 0.78);
  // The floor is narrow at both ends, so that it stays inside the round corners.
  b.box("metal", 0x9aa2a2, 0, 0.74, 0, W * 2 - 0.1, 0.06, L * 2 - 0.7).box("metal", 0x9aa2a2, 0, 0.735, 0, W * 2 - 0.9, 0.06, L * 2 - 0.1).box("plain", 0x3a3e40, 0, 0.3, 0, 1.9, 0.44, 7.9);
  for (const z of [-2.4, 0.6]) b.box("!plain", 0xffd898, 0, 2.27, z, 0.22, 0.03, 1.3);
  for (let i = 0; i < 6; i++) for (const s of [-1, 1]) { const z = -3.7 + i * 0.98; if (s < 0 && (i === 3 || i === 2)) continue; b.box("fabric", i % 2 ? 0xb87a6a : 0x7a9ab0, s * 0.72, 1.12, z, 0.86, 0.1, 0.42).box("fabric", i % 2 ? 0xb87a6a : 0x7a9ab0, s * 0.72, 1.18, z - 0.22, 0.86, 0.56, 0.09, -0.12); }
  for (const [x, z] of [[-0.5, 0.35], [-0.5, 2.5], [0.4, 2.3]]) b.rod("*metal", 0xf0c850, x, 0.78, z, x, 2.3, z, 0.022, 5);
  b.box("plain", 0x5a5e60, 0.62, 1.1, 3, 0.5, 0.7, 0.12, -0.1).soft("*plain", 0x6a6e70, 0.3, 0.95, 4.15, 1.5, 0.26, 0.4, 0.06).ring("plain", 0x3a3c3e, 0.62, 1.36, 3.8, 0.24, 0.024, 0.95, 0, 0, 12, 4);
  // The face: two big panes, lamps, a grille and the number of the route.
  for (const s of [-1, 1]) {
    b.pane(0xc8e0e4, 0.36, [[s > 0 ? 0.03 : -0.82, 1.16, L], [s > 0 ? 0.82 : -0.03, 1.16, L], [s > 0 ? 0.82 : -0.03, 2.3, L - 0.06], [s > 0 ? 0.03 : -0.82, 2.3, L - 0.06]]);
    b.cyl("*metal", 0xd0d6d8, s * 0.82, 0.6, L - 0.03, 0.17, 0.08, 14, 0.17, E).cyl(s > 0 ? "!plain" : "*plain", s > 0 ? 0xffeec0 : 0xe8ecdf, s * 0.82, 0.6, L + 0.025, 0.13, 0.04, 12, 0.13, E).soft("*plain", 0xf09838, s * 0.82, 0.86, L - 0.02, 0.2, 0.08, 0.06, 0.02);
    b.rod("*metal", 0x5a6264, s * 0.9, 2.2, L - 0.1, s * 1.42, 2.1, L + 0.2, 0.02, 5).soft("*plain", 0x5a6264, s * 1.44, 1.62, L + 0.2, 0.2, 0.46, 0.08, 0.03);
    b.bar("plain", 0x3a3e40, s * 0.42, 1.18, L + 0.02, s * 0.1, 1.72, L, 0.025).soft("*plain", 0xb83a30, s * 0.95, 0.7, -L + 0.02, 0.2, 0.34, 0.08, 0.03);
  }
  b.box("*plain", cream, 0, 1.12, L - 0.03, 0.07, 1.2, 0.06, -0.05).box("plain", 0x4a5052, 0, 0.56, L - 0.01, 1, 0.34, 0.05);
  for (let i = 0; i < 5; i++) b.box("*metal", 0xd0d6d8, 0, 0.59 + i * 0.065, L + 0.02, 0.98, 0.02, 0.03);
  // The bumpers run around the corners.
  for (const q of [0, 2]) b.loft("*metal", 0xd8dcdc, [[0.3, 0], [0.33, -0.09], [0.47, -0.09], [0.5, 0]].map(([y, k]) => plan(y, k, q, q + 2)), open);
  b.sign("plateA", 0, 0.34, L + 0.1, 0.5).sign("plateB", 0, 0.34, -L - 0.1, 0.5, undefined, P);
  b.box("*plain", 0x5a6264, 0, 2.36, L - 0.05, 1.62, 0.36, 0.1).sign("tickets", 0, 2.38, L + 0.01, 1.54, 0.32);
  b.pane(0xc8e0e4, 0.36, [[0.8, 1.2, -L], [-0.8, 1.2, -L], [-0.8, 2.25, -L + 0.06], [0.8, 2.25, -L + 0.06]]);
  b.smear("crackB", 0xffffff, 0.42, 1.24, L + 0.012, 0.76, 0.86, 0, 0.8).smear("moss", 0xb8a890, W + 0.012, 0.3, -1, 3, 0.6, E, 0.6).smear("moss", 0xb8a890, -W - 0.012, 0.3, -2.4, 3, 0.6, -E, 0.6);
  b.mark("leavesA", 0xffffff, 0.1, 1.4, 1.9, 1.9, 1, 0.95, 2.875).mark("leavesB", 0xffffff, -0.1, -2, 1.9, 1.9, 2, 0.95, 2.875);
}

// ---------- 172 m: the barricade ----------
// What the last people carried out of their flats: name, x, height, m, how it is turned over, options.
const HEAP = [
  ["wardrobe", 5.75, 0, 172, -0.1, 0.12, 0, { hex: 0xc89468 }], ["sofa", 7.35, 1, 172.1, 0, 0.1, E, { hex: 0x9ab0a0 }], ["table", 6.5, 0.45, 171.2, E - 0.12, -0.1, 0.05, { set: 0, hex: 0xe0b888 }],
  ["chair", 5.9, 1.98, 172.1, 0.3, 0.6, 1.2, { hex: 0xd0a078 }], ["chair", 6.7, 0.5, 170.7, 1.7, 0.4, 0.4, { hex: 0xc89468 }], ["armchair", 7.8, 0.7, 171.2, 1.2, 0.3, 0.2, { hex: 0xb8c0b0 }],
  ["piano", -5.35, 0, 171.9, 0, 0.08, 0, {}], ["bookshelf", -6.75, 0, 172.1, -0.08, -0.1, 0.05, { hex: 0xb88860 }], ["bed", -5.9, 1.08, 172.75, E - 0.08, 0, 0.06, { frame: 0xc89468 }], ["fridge", -7.75, 0, 171.8, 0, 0.3, 0.1, {}],
  ["chair", -5.2, 1.2, 171.95, 0, 2.6, 0, { hex: 0xd0a078 }], ["table", -6.4, 0.45, 171.1, E - 0.2, 0.12, -0.08, { set: 0, hex: 0xd8a878, w: 1.3 }], ["armchair", -7.3, 0.1, 170.7, 0.25, 0.5, 0.35, { hex: 0xb87a60 }],
];
const PLANKS = [[-1.5, 0.2, 1, 1.6, 1.5, 0.7], [-1.2, 1.7, 0.4, 1.8, 0.7, 0.95], [-0.6, 0, 1.4, 0.2, 2.3, 0], [1.9, 0, 1.3, 1, 2.5, -0.1], [-1.3, 0, -1.7, -0.9, 1.7, -0.3], [0.5, 0, -1.9, 0.5, 1.9, -0.3], [1.7, 0, -1.8, 1.6, 1.8, -0.2]];
function barricade({ b, put }) {
  for (const [name, x, y, m, rx, ry, rz, o] of HEAP) b.at(x, -m, 0, KERB).frame(0, y, 0, rx, ry, rz, () => PROPS[name][3](b, o));
  for (const s of [-1, 1]) {
    b.at(s * 6.3, -171.8, 0, KERB).shade(4, 2.2, 0.6);
    // Tyres at the gap, some of them painted white so that everybody sees them.
    for (let i = 0; i < 5; i++) tyre(b, s * -1.6 + wob(0.05), 0.11 + i * 0.215, 0.7 + wob(0.06), 0, 0, i % 2 ? 0xe4e0d4 : 0x46484c);
    for (let i = 0; i < 2; i++) tyre(b, s * -1.55 + wob(0.05), 0.11 + i * 0.215, -0.25 + wob(0.06));
    tyre(b, s * -0.98, 0.33, 1.12, 1.2, s * 0.3); tyre(b, s * 0.7, 0.33, 1.5, 1.15, s * -0.2);
    // Planks hold it together, sharpened poles look at whoever comes.
    for (const [x1, y1, z1, x2, y2, z2] of PLANKS) b.bar("wood", pick([0xe8c8a0, 0xd0b08c, 0xf0d4ac]), x1 * s, y1, z1, x2 * s, y2, z2, 0.05, 0.16);
    for (let i = 0; i < 4; i++) { const x = s * (-1.1 + i * 0.85); b.rod("bark", 0xf0d0b0, x, 0.1, 0.5, x + wob(0.3), 1.15 + wob(0.2), 2.1, 0.055, 6, 0.012); }
    for (let i = 0; i < 3; i++) b.card("wire", 0xffffff, s * (-0.9 + i * 1.2), 1.85 + (i % 2) * 0.12, 0.2, 1.3, 0.42, wob(0.3));
    b.mark("rubble", 0xffffff, 0, 1.2, 3.4, 2.4, rand() * 6, 0.9).mark("papers", 0xffffff, s * -1.4, -1.6, 1.4, 1.4, rand() * 6, 0.9);
    // A pole with a red lamp on each side of the gap, and what the wind has left of the yellow flag of the quarantine.
    const x = s * -1.76;
    b.rod("wood", 0xf0d8b4, x, 0, 0.2, x, 4, 0.2, 0.07, 7, 0.05).box("!plain", 0xd8301c, x, 4.03, 0.2, 0.17, 0.26, 0.17);
    for (const y of [3.98, 4.29]) b.box("*metal", 0x8a9294, x, y, 0.2, 0.26, 0.05, 0.26);
    [1.15, 0.8, 1.3].forEach((l, i) => {
      const y = 3.55 - i * 0.24, u = s * l, dip = i * 0.03, f = [[x, y, 0.22], [x + u * 0.55, y - 0.1, 0.34], [x + u, y - 0.2 - dip, 0.26], [x + u * 0.9, y - 0.02 - dip, 0.26], [x + u * 0.55, y + 0.14, 0.34], [x, y + 0.24, 0.22]];
      for (const g of [f, [...f].reverse()]) b.face("fabric", [0xfcd060, 0xf0c050, 0xfcd878][i], g);
    });
  }
  b.at(6.3, -171.8, 0, KERB).box("metal", 0xc8ced0, -0.55, 1.03, 0.72, 1.36, 0.7, 0.02, 0, 0, -0.07).sign("noentry", -0.55, 1.05, 0.74, 1.3, 0.65, 0, { roll: -0.07 });
  b.at(-6.3, -171.8, 0, KERB).box("sheet", 0xc8c0b8, 1, 0, 1.05, 1.5, 1, 0.03, -0.25, 0.1, 0.05).sign("quarantine", 1, 0.3, 1.08, 1, 0.5, 0.1, { lean: -0.25, roll: 0.05 });
  // Three rails welded to a hedgehog stop a car.
  for (const [x, m, t] of [[-5.1, 169.4, 0.4], [6.1, 168.9, 1.2]]) { b.at(x, -m, t, KERB).shade(1.2, 1.2, 0.4); for (const [x1, z1] of [[0.62, 0.36], [-0.62, 0.36], [0, -0.72]]) b.bar("metal", 0xb89888, -x1, 0, -z1, x1, 1.25, z1, 0.12, 0.14); }
  // The other side: here they stood guard, with a sofa and a fire in a barrel.
  put("sofa", -6.1, 173.7, P + 0.08, { ...UP, hex: 0xb8886c, throw: true }); put("boxes", -4.95, 174.5, 0.3, UP); put("crates", 6.7, 173.6, 0.2, UP); put("files", 7.7, 173.3, P - 0.2, UP); put("chair", 6.1, 174.4, 2.6, { ...UP, hex: 0xd0a078 });
  b.at(5.2, -174.2, 0.4, KERB).lathe("*metal", 0xb8786a, [[0.29, 0], [0.29, 0.86], [0.26, 0.86], [0.26, 0.7]], 0, 0, 0, 12).cyl("!plain", 0xe0641c, 0, 0.66, 0, 0.26, 0.05, 12);
}

// ---------- the street ----------
// The ground floor, every storey above it, the depth of a house, and how far its front stands from the middle of the road.
const BASE = 3.6, STOREY = 3, DEEP = 8, FRONT = 6.8;
// A lamp on a cable across the street.
function cable(b, m, y, on = true) {
  wire(b, -FRONT, y + 0.5, m, FRONT, y + 0.5, m + 0.6);
  for (const s of [-1, 1]) b.box("*metal", STEEL, s * FRONT, y + 0.36, -m - 0.3 - s * 0.3, 0.12, 0.26, 0.2);
  b.at(0, -m - 0.3).rod("*metal", STEEL, 0, y - 0.24, 0, 0, y + 0.02, 0, 0.02, 4).lathe("*metal", 0x9ab0a4, [[0.36, 0], [0.12, 0.2], [0, 0.24]], 0, y - 0.46, 0, 10).ball(on ? "!plain" : "*plain", on ? 0xffdca0 : 0xe0e4e0, 0, y - 0.46, 0, 0.13, 0.11, 0.13, 8, 5);
}
// A shop window. Behind the glass a light may still burn over the shelves, or boards hide what is left.
function shop(b, x, l, { lit, goods = [], cafe, bars, boards, awning, frame = PALE }) {
  const x0 = x - l / 2, n = Math.max(1, Math.round(l / 1.2)), glow = "!plain";
  sheet(b, lit ? glow : "*plain", lit ? 0xc88a48 : 0x7a8a90, x, 0.5, l, 2.25, -0.26);
  goods.forEach((art, j) => b.sign(art, x, 0.62 + j * 0.62, -0.24, l - 0.1, 0.44, 0, { part: [0.02 + j * 0.1, 0, 0.02 + j * 0.1 + Math.min(0.8, l / 4), 1], glow: lit ? 0.35 : 0 }));
  if (cafe) {
    // A curtain, lamps over the tables, chairs that nobody has put up.
    sheet(b, "!drape", 0xb0642e, x, 2.3, l, 0.45, -0.235);
    for (const u of [x - 0.27 * l, x + 0.23 * l]) {
      b.face(glow, 0x8a4c24, [[u - 0.26, 1.7, -0.24], [u + 0.26, 1.7, -0.24], [u + 0.07, 1.92, -0.24], [u - 0.07, 1.92, -0.24]]);
      for (const [a, y, w, h] of [[0, 1.9, 0.02, 0.4], [0, 1.02, 0.8, 0.06], [0, 0.5, 0.06, 0.52], [0.52, 0.5, 0.05, 0.95], [0.4, 0.9, 0.26, 0.05], [0.29, 0.5, 0.04, 0.4]]) sheet(b, glow, 0x885028, u + a, y, w, h, -0.238);
    }
  }
  for (let i = 0; i <= n; i++) b.box("plain", frame, x0 + 0.04 + (i * (l - 0.08)) / n, 0.5, -0.16, 0.08, 2.25, 0.1);
  for (const y of [0.5, 2.1, 2.67]) b.box("plain", frame, x, y, -0.16, l, 0.08, 0.1);
  if (bars) for (let i = 1; i < 9; i++) b.box("*metal", 0xa8b0b4, x0 + (i * l) / 9, 0.5, 0.02, 0.03, 2.2, 0.03);
  if (boards) for (let i = 0; i < 6; i++) b.box("wood", pick([0xe0c4a0, 0xc8a884, 0xd4b490]), x + wob(0.2), 0.55 + i * 0.36, 0.03, l + 0.2, 0.26, 0.04, 0, 0, wob(0.07));
  if (!awning) return;
  const c = Math.round(l / 0.45), k = (l + 0.4) / c;
  for (let i = 0; i < c; i++) {
    const u = x0 - 0.2 + i * k, v = u + k;
    for (const [y, y1, z] of [[2.36, 2.9, 0.02], [2.16, 2.36, 1.15]]) { const g = [[u, y, 1.15], [v, y, 1.15], [v, y1, z], [u, y1, z]]; b.face("fabric", awning[i % 2], g).face("fabric", awning[i % 2], g.reverse(), 0, 1, 0.8); }
  }
}
function door(b, x, l, { lit, hex = 0xa87858, roof }, trim) {
  b.box("grain", hex, x, 0.12, -0.26, l, 2.05, 0.06).box("concrete", 0xd0cac0, x, 0, 0.05, l + 0.4, 0.14, 0.7).box("plain", trim, x, 2.17, -0.18, l, 0.08, 0.1);
  sheet(b, lit ? "!plain" : "*plain", lit ? WARM : GLASS, x, 2.24, l, 0.5, -0.24); sheet(b, "*plain", 0x8a9aa0, x, 1.1, l * 0.55, 0.85, -0.222);
  for (const s of [-1, 1]) b.box("plain", trim, x + s * (l / 2 - 0.05), 0.1, -0.18, 0.1, 2.65, 0.1);
  if (roof) b.box("metal", roof, x, 2.86, 0.55, l + 0.8, 0.07, 1.1, 0.12);
}
// A window of a flat: lit, dark, with curtains or behind boards.
function flat(b, x, y, h, trim, warm, bare, plain) {
  const w = 1.2;
  if (warm) sheet(b, "!plain", WARM, x, y, w, h, -0.225);
  if (warm || rand() < 0.45) { const c = warm ? 0xc4783a : pick([0xe8dcc8, 0xc8d4c8, 0xe0c0b0]); for (const s of [-1, 1]) sheet(b, warm ? "!drape" : "drape", c, x + s * 0.42, y, 0.34, h, -0.21); }
  for (const s of [-1, 0, 1]) sheet(b, "plain", trim, x + s * (w / 2 - 0.04), y, 0.08, h, -0.19);
  for (const v of [0, 0.62, 0.94]) sheet(b, "plain", trim, x, y + v * h, w, 0.08, -0.185);
  b.box("concrete", trim, x, y - 0.1, 0.05, w + 0.3, 0.1, 0.24);
  if (bare) for (let j = 0; j < 3; j++) b.box("wood", 0xe0c4a0, x, y + 0.12 + j * 0.45, 0.02, w + 0.3, 0.18, 0.04, 0, 0, wob(0.2));
  if (plain) return;
  b.box("plain", trim, x, y + h, 0.02, w + 0.36, 0.2, 0.1);
  for (const s of [-1, 1]) b.box("plain", trim, x + s * (w / 2 + 0.09), y, 0.02, 0.16, h, 0.07);
}
// The face of a house of the old town. It looks along +z, the middle of its foot is the origin: shops below, flats above.
// low: what is on the ground floor, as kind, middle, width, options. lit and bare count the windows from the left and from below.
function front(b, { w, up = 2, wall: [m, hex], trim = PALE, bays, low = [], lit = [], bare = [], notes = [], plain = false, pipe = 1 }) {
  const H = BASE + up * STOREY, q = w / bays, h = 1.45, foot = 0xc8c0b4;
  // Bands under and over the windows, piers between them: the panes lie deep in the wall.
  for (let f = 0; f <= up; f++) { const y0 = f ? BASE + f * STOREY - 0.75 : 2.75, y1 = f < up ? BASE + f * STOREY + 0.8 : H; b.box(m, hex, 0, y0, -0.15, w, y1 - y0, 0.3); }
  for (let f = 0; f < up; f++) {
    const y = BASE + f * STOREY + 0.8;
    sheet(b, "*plain", 0x6a7c84, 0, y, w - 0.2, h, -0.24);
    for (let i = 0; i <= bays; i++) { const l = i % bays ? q - 1.2 : (q - 1.2) / 2, x = i ? (i < bays ? -w / 2 + q * i : (w - l) / 2) : (l - w) / 2; b.box(m, hex, x, y, -0.15, l, h, 0.3); }
    for (let i = 0; i < bays; i++) flat(b, -w / 2 + q * (i + 0.5), y, h, trim, lit.includes(f * bays + i), bare.includes(f * bays + i), plain);
  }
  let at = -w / 2;
  for (const [kind, x, l, o = {}] of [...low, ["end", w / 2, 0]]) {
    const gap = x - l / 2 - at, mid = at + gap / 2;
    if (gap > 0.02) b.box(m, hex, mid, 0, -0.15, gap, 2.75, 0.3).box("concrete", foot, mid, 0, -0.12, gap, 0.5, 0.34);
    at = x + l / 2;
    if (kind === "shop") { b.box("concrete", foot, x, 0, -0.12, l, 0.5, 0.34); shop(b, x, l, o); }
    if (kind === "door") door(b, x, l, o, trim);
    if (o.sign) b.box("metal", 0x8a9294, x, 2.96, 0.06, o.w + 0.12, o.w / shape(o.sign) + 0.12, 0.1).sign(o.sign, x, 3.02, 0.12, o.w);
  }
  for (const [art, x, y, l] of notes) b.sign(art, x, y, 0.02, l, undefined, 0, { roll: wob(0.12) });
  // A belt over the shops, a cornice, a pipe for the rain.
  b.box("plain", trim, 0, BASE + 0.42, 0.03, w + 0.06, 0.14, 0.16).box("plain", trim, 0, H - 0.28, 0.08, w + 0.2, 0.28, 0.3).box("plain", trim, 0, H - 0.08, 0.16, w + 0.36, 0.12, 0.5);
  b.rod("*metal", 0xb8c0c0, pipe * (w / 2 - 0.16), 0.2, 0.08, pipe * (w / 2 - 0.16), H - 0.2, 0.08, 0.06, 6);
}
// The whole house. first: which of its two end walls is seen first. gable: what is on that wall, a picture or a front of its own.
function house(b, o, first) {
  const { w, up = 2, side = ["brick", 0xf0d8c8], trim = PALE, roof: [tile, hex, rise] = ROOF, gable } = o, H = BASE + up * STOREY, y = H + 0.04, back = -DEEP - 0.75, mid = (back + 0.4) / 2, W = w / 2 + 0.15;
  b.box(...side, 0, 0, -DEEP / 2 - 0.3, w - 0.02, H, DEEP);
  front(b, { ...o, pipe: first });
  // The two sides of the roof, with boards under them.
  for (const s of [1, -1]) { const z = s > 0 ? 0.42 : back, r = [[-s * W, y, z], [s * W, y, z], [s * W, y + rise, mid], [-s * W, y + rise, mid]]; b.face(tile, hex, r, 0, 2, 1, -s).face("plank", 0xd8d0c0, [...r].reverse(), 0, 2); }
  for (const s of [-1, 1]) {
    // The gable begins a little below the top of the wall and ends right under the roof, so that no sky shines through.
    const x = s * (w / 2 + 0.005), low = H - 0.06, top = H + 0.02 + rise * 0.09, g = [[x, low, 0], [x, low, -DEEP - 0.3], [x, top, -DEEP - 0.3], [x, y + rise - 0.02, mid], [x, top, 0]];
    b.face(...side, s > 0 ? g : g.reverse(), 2, 1);
    for (const [z, q] of [[0.42, -0.04], [back, 0.04]]) b.bar("plain", trim, s * W, y - 0.05, z, s * W, y + rise - 0.03, mid + q, 0.08, 0.16);
  }
  for (const x of [-w * 0.28, w * 0.24]) b.box("brick", 0xf0d8cc, x, H + rise * 0.4, mid + 0.7, 0.7, rise * 0.95, 0.5).box("concrete", 0xd8d0c4, x, H + rise * 1.35, mid + 0.7, 0.86, 0.1, 0.66);
  // The bones of an aerial.
  const x = w * 0.05, top = H + rise * 0.8 + 2.4, z = mid + 0.4;
  b.rod("*metal", STEEL, x, top - 2.4, z, x, top, z, 0.03, 4);
  for (let i = 0; i < 4; i++) b.rod("*metal", STEEL, x, top - 0.12 - i * 0.26, z - 0.31 - i * 0.08, x, top - 0.12 - i * 0.26, z + 0.31 + i * 0.08, 0.016, 3);
  if (gable) b.frame(first * (w / 2 + (gable.bays ? 0.3 : 0)), 0, -DEEP / 2 - 0.15, 0, first * E, 0, () => (gable.bays ? front(b, { ...o, notes: [], ...gable, w: DEEP + 0.3, pipe: first }) : gable(b, H)));
}
// Wild vine on a wall. It is red and gold at this time of the year.
const vine = (b, x, w, h) => b.card("ivy", 0xffffff, x, 0, 0.08, w, h, 0, { sway: 0.03, up: 0.4 }).card("ivy", 0xffffff, x + w * 0.16, 0, 0.14, w * 0.7, h * 0.66, 0.05, { sway: 0.04, up: 0.4, flip: true });
// Cranes fly over a lake: a picture from better days on the first wall of the town.
function mural(b) {
  const poly = (hex, z, l, m = "plaster") => b.face(m, hex, l.map(([x, y]) => [x, y, z])), round = (n, r) => Array.from({ length: n }, (_, i) => [-0.7 + Math.cos((i / n) * 2 * P) * r, 4.3 + Math.sin((i / n) * 2 * P) * r]);
  // To where a ray of the sun reaches inside the picture.
  const ray = (a) => { const c = Math.cos(a), r = Math.min((c > 0 ? 4.1 : 2.7) / Math.abs(c), 4.6 / Math.sin(a)); return [-0.7 + c * r, 4.3 + Math.sin(a) * r]; };
  poly(0xa8ccd0, 0.02, [[-3.4, 2.5], [3.4, 2.5], [3.4, 8.9], [-3.4, 8.9]]);
  for (let i = 0; i < 9; i++) poly(0xf0e4b8, 0.028, [[-0.7, 4.3], ray(0.1 + i * 0.35), ray(0.25 + i * 0.35)]);
  poly(0xf8cc78, 0.036, round(16, 1.15));
  poly(0x94b4a4, 0.044, [[-3.4, 2.5], [3.4, 2.5], [3.4, 4.5], [2, 5.1], [0.7, 4.1], [-0.9, 4.4], [-2.3, 3.7], [-3.4, 4.2]]); poly(0x7aa8b4, 0.052, [[-3.4, 2.5], [3.4, 2.5], [3.4, 3.4], [-3.4, 3.5]]);
  for (const [x, y, k] of [[-1.5, 6.3, 1.05], [0.5, 7.2, 1.35], [2.2, 6, 1], [2.3, 8, 0.8], [-2, 8, 0.8]]) {
    const part = (hex, z, l) => poly(hex, z, l.map(([u, v]) => [x + u * k, y + v * k]));
    part(0xffffff, 0.06, [[-0.95, -0.12], [-0.1, -0.06], [0.75, 0.16], [0.72, 0.24], [0.02, 0.12]]); part(0xe8eef0, 0.065, [[-0.04, 0], [0.26, 0.06], [0.34, 0.72]]); part(0xffffff, 0.07, [[-0.2, 0], [0.12, 0.04], [-0.34, 0.85]]);
  }
  // The paint falls off at the edges. A fan around the middle, so that a ragged flake still looks to the front.
  for (const [x, y, k] of [[-3.4, 8.8, 1.3], [3.2, 2.7, 1.3], [-3.5, 5.6, 0.8], [3.5, 6.7, 0.8], [-1.2, 2.3, 0.7], [1.6, 9.1, 0.7]]) {
    const rim = Array.from({ length: 10 }, (_, i) => { const a = i * 0.628 + wob(0.35), r = k * (0.6 + rand() * 0.45); return [Math.max(-4, Math.min(4, x + Math.cos(a) * r)), y + Math.sin(a) * r]; });
    poly(0xf0d8c8, 0.08, [[x, y], ...rim, rim[0]], "brick");
  }
  b.smear("tagShelter", 0xffffff, 0.2, 0.7, 0.03, 4.4, 1.4, 0, 0.95, 0.03);
}
// Vine and two old windows, one of them has been bricked up.
function overgrown(b, H) {
  pane(b, 1.8, 4.2, 1.1, 1.4); pane(b, 0, H + 0.35, 0.8, 0.8); b.box("brick", 0xfce8dc, -1.4, 4.1, 0.02, 1.1, 1.5, 0.05);
  vine(b, -1.9, 4.4, 5.6); vine(b, 2.8, 2.5, 3);
}
// Somebody has a light on up there.
function alive(b) {
  pane(b, -1.6, 4.6, 1.1, 1.4); pane(b, -1.6, 7.4, 1.1, 1.4); pane(b, 1.7, 7.4, 1.1, 1.4, true);
  vine(b, 2.5, 3.1, 6); vine(b, -3.3, 1.6, 2.6); b.smear("tagAlive", 0xffffff, -0.85, 1.7, 0.03, 3.3, 1.35, 0, 0.95, 0.04);
}
const ROOF = ["metal", 0xb8a08c, 2.2], YELLOW = ["plaster", 0xffe4ac], ROSE = ["plaster", 0xfcd4c4], MINT = ["plaster", 0xd4ecdc], CREAM = ["plaster", 0xfcf0dc], RED = ["brick", 0xf8dccc], GREY = ["brick", 0xe0dcd8];
// Both sides of the street: the side, how far behind the gate, the house. Between 3 and 11 m lies the crossing.
const STREET = [
  [1, -18.5, {
    w: 14, bays: 5, wall: YELLOW, gable: mural, lit: [6], bare: [2], notes: [["missing", 3.72, 1.25, 0.44], ["missing", 4.24, 1.12, 0.44], ["news", -0.45, 1.3, 0.4]],
    low: [["shop", -4.4, 3.6, { sign: "shop", w: 3.6, lit: true, goods: ["packs", "bottles", "jars"], awning: [0xec7460, 0xfcf6e8] }], ["door", -1.4, 1.2], ["shop", 1.6, 3.4, { boards: true }], ["door", 5.2, 1.2, { roof: 0xa8a098 }]],
  }],
  [1, -4, {
    w: 15, up: 1, bays: 5, wall: RED, roof: ["claytile", 0xf0a890, 2.4], lit: [1, 3], notes: [["menu", -2.58, 1.2, 0.5]],
    low: [["shop", -4.6, 3.4, { sign: "cafe", w: 3.3, lit: true, cafe: true, frame: 0xb08060 }], ["door", -1.6, 1.3, { lit: true, hex: 0xb07850 }], ["shop", 1.6, 3.2, { lit: true, cafe: true, frame: 0xb08060, awning: [0xd89070, 0xfcf4e4] }], ["door", 5.4, 1.2]],
  }],
  [1, 18.75, {
    w: 14.5, bays: 5, wall: MINT, lit: [2, 8], low: [["shop", -4, 3.4, { boards: true }], ["door", 0, 1.3, { roof: 0xa8a098 }], ["shop", 4, 3.4]],
    gable: { bays: 3, lit: [4], low: [["shop", -2, 2.8, { sign: "kiosk", w: 2, lit: true, goods: ["books", "folders", "books"] }], ["door", 2.2, 1.2, { roof: 0xa8a098 }]] },
  }],
  [1, 33.5, { w: 14, up: 1, bays: 5, wall: CREAM, plain: true, low: [["door", 0, 1.3]] }],
  [-1, -20, {
    w: 11, up: 1, bays: 4, wall: GREY, side: ["brick", 0xf0ece8], trim: 0xe4ecf0, roof: ["metal", 0xa8b0b4, 2], gable: overgrown, lit: [2], notes: [["missing", -1.4, 1.2, 0.46]],
    low: [["shop", -3, 2.2, { bars: true, frame: 0xc8d4dc }], ["door", 0, 1.8, { sign: "police", w: 3.3, hex: 0x7a94b8, roof: 0x7a94b8 }], ["shop", 3, 2.2, { boards: true }]],
  }],
  [-1, -5.5, {
    w: 18, bays: 6, wall: ROSE, lit: [3, 10], bare: [7], notes: [["plan", -1.55, 1.2, 1.1], ["missing", -0.66, 1.25, 0.44], ["house12", -1.5, 2.55, 0.7]],
    low: [["shop", -6.2, 3.6, { sign: "pharmacy", w: 3.4, goods: ["medicine", "bottles", "medicine"], frame: 0x7ab89a }], ["door", -3.2, 1.2, { hex: 0x7ab89a }], ["door", 0.4, 1.4, { roof: 0xa8a098 }], ["shop", 3.4, 3, { boards: true }], ["shop", 7, 2.6]],
  }],
  [-1, 19.25, { w: 15.5, bays: 5, wall: YELLOW, gable: alive, lit: [4, 5], low: [["shop", -4.2, 3.4], ["door", -1, 1.3], ["shop", 3.6, 3.4, { boards: true }]] }],
  [-1, 34, { w: 14, up: 1, bays: 5, wall: MINT, plain: true, low: [["door", 0, 1.3]] }],
];
// A steel frame over the road with the name of the town, and the traffic lights nobody waits for.
function gantry(b) {
  for (const s of [-1, 1]) b.box("concrete", 0xd8d2c8, s * 4.6, 0, 0, 0.6, 0.3, 0.6).box("*metal", STEEL, s * 4.6, 0.3, 0, 0.22, 5.2, 0.22);
  for (const y of [4.95, 5.42]) b.box("*metal", STEEL, 0, y, 0, 9.4, 0.09, 0.12);
  for (let i = 0; i < 12; i++) b.bar("*metal", STEEL, -4.5 + i * 0.75, i % 2 ? 5.42 : 4.99, 0, -3.75 + i * 0.75, i % 2 ? 4.99 : 5.42, 0, 0.05);
  b.box("metal", 0xc0c8ca, 0, 3.45, 0, 3.72, 1.16, 0.06);
  for (const s of [-1, 1]) b.sign("town", 0, 3.49, s * 0.04, 3.62, 1.07, s > 0 ? 0 : P).rod("*metal", STEEL, s * 1.4, 4.6, 0, s * 1.4, 4.96, 0, 0.03, 5);
  for (const x of [-3.05, 3.05]) {
    b.rod("*metal", STEEL, x, 4.4, 0, x, 4.96, 0, 0.04, 6).soft("*metal", 0x5a6466, x, 3.36, 0, 0.4, 1.12, 0.3, 0.06);
    // Only the yellow one still burns, on the side of whoever comes.
    for (const s of [-1, 1]) [0x8a4a42, 0x8a7448, 0x4a7a5a].forEach((hex, i) => { const on = i === 1 && x * s > 0; b.cyl(on ? "!plain" : "*plain", on ? 0xe08a18 : hex, x, 4.18 - i * 0.34, s * 0.16, 0.12, 0.03, 12, 0.12, E).box("*metal", 0x5a6466, x, 4.31 - i * 0.34, s * 0.24, 0.28, 0.03, 0.18); });
  }
}
// The line around some points, against the clock.
function hull(points) {
  const l = [...points].sort((p, q) => p[0] - q[0] || p[1] - q[1]), half = (list) => {
    const o = [];
    for (const p of list) { while (o.length > 1 && (o.at(-1)[0] - o.at(-2)[0]) * (p[1] - o.at(-2)[1]) <= (o.at(-1)[1] - o.at(-2)[1]) * (p[0] - o.at(-2)[0])) o.pop(); o.push(p); }
    return o.slice(0, -1);
  };
  return [...half(l), ...half(l.reverse())];
}
// The shape of a house in the fog. It is painted at one distance, so every point is brought there first. What stands
// before the gate is near enough to be seen by itself.
function shadow(s, z, { w, up = 2, roof: [, , rise] = ROOF }) {
  const H = BASE + up * STOREY, near = Math.max(z - w / 2, -5), far = z + w / 2, D = 40 + z;
  if (far < 0) return [];
  const to = (x, y, q) => [(s * (FRONT + x) * D) / (40 + q) - s * FRONT, 1.65 + ((y - 1.65) * D) / (40 + q)];
  const wall = (q) => [[0, 0], [0, H], [DEEP / 2, H + rise], [DEEP, H], [DEEP, 0]].map(([x, y]) => to(x, y, q)), line = hull([...wall(near), ...wall(far)]), out = [...line, line[0]];
  // Two windows are holes in it: a light burns behind them.
  if (near < 0) for (const [x, y] of [[4.6, H - 2.2], [6.4, up > 1 ? H - 5.2 : H - 2.2]]) { const [a, y0] = to(x, y, near), [c, y1] = to(x + 0.9, y + 1.3, near), x0 = Math.min(a, c), x1 = Math.max(a, c); out.push([x0, y0], [x0, y1], [x1, y1], [x1, y0], [x0, y0], line[0]); }
  const chimneys = [near + 2.5, far - 3].map((q) => [[3.1, 0.7], [3.9, 0.7], [3.9, 1.45], [3.1, 1.45]].map(([x, y]) => to(x, H + rise * y, q)));
  return [out, ...chimneys];
}
const own = (x, z, outline, part, draw) => ({ t: "own", x, z, outline, draw: (b) => b.on({ name: part }, () => draw(b)) });
// What stands at this place, for everybody who comes out of the fog there. See ends.js.
export const end = {
  wide: 50, at: 0,
  list: [
    ...STREET.map(([s, z, o]) => own(s * FRONT, z, shadow(s, z, o), z < 8 ? "street1" : "street2", (b) => b.frame(0, 0, 0, 0, -s * E, 0, () => house(b, o, s)))),
    own(0, 0, [], "street1", gantry),
  ],
};

// ---------- the horizon ----------
// In metres: the church at the end of the street and blocks of flats far away, roofs and a water tower before them.
function skyline({ row, rand }) {
  const metres = (wide, high, draw) => (c, w, h) => { c.save(); c.translate(w / 2, h * (1 - 1.4 / high)); c.scale(w / wide, -h / high); draw(c); c.restore(); };
  const fill = (c, ...l) => { c.beginPath(); l.forEach((q) => c.lineTo(...q)); c.fill(); }, box = (c, x, w, y0, y1) => c.fillRect(x - w / 2, y0, w, y1 - y0);
  // A dome like an onion with a cross, r is its radius.
  const onion = (c, x, y, r) => {
    c.beginPath(); c.moveTo(x - r * 0.62, y); c.bezierCurveTo(x - r * 1.45, y + r * 0.6, x - r * 1.05, y + r * 1.35, x - r * 0.2, y + r * 1.85); c.lineTo(x, y + r * 2.5); c.lineTo(x + r * 0.2, y + r * 1.85); c.bezierCurveTo(x + r * 1.05, y + r * 1.35, x + r * 1.45, y + r * 0.6, x + r * 0.62, y); c.fill();
    box(c, x, r * 0.12, y + r * 2.4, y + r * 3.7); box(c, x, r * 0.7, y + r * 3.15, y + r * 3.27); box(c, x, r * 0.4, y + r * 3.42, y + r * 3.5);
  };
  const flats = (c, x, w, h) => {
    box(c, x, w, 0, h); box(c, x + w * 0.2, 1.6, h, h + 1);
    for (let i = 0; i < 3; i++) box(c, x - w * 0.4 + rand() * w * 0.8, 0.12, h, h + 1.2 + rand() * 1.4);
    c.fillStyle = "#9a9a9a"; for (let y = 1.2; y < h - 1; y += 1.45) for (let u = 0.7 - w / 2; u < w / 2 - 0.6; u += 1.3) if (rand() < 0.8) c.fillRect(x + u, y, 0.62, 0.7);
    c.fillStyle = "#fff";
  };
  const far = (c) => {
    for (const [x, w, h] of [[-104, 16, 14], [-84, 24, 10.5], [-62, 13, 15.5], [-40, 20, 11], [24, 17, 11.5], [44, 13, 16.5], [62, 26, 11], [88, 15, 15], [108, 20, 12]]) flats(c, x, w, h);
    fill(c, [71.6, 0], [74.4, 0], [73.7, 22], [72.3, 22]);
    // The church with five domes, and its bell tower.
    const x = -6.5, t = x - 12;
    box(c, x, 11, 0, 10.5); fill(c, [x - 5.9, 10.5], [x + 5.9, 10.5], [x + 3.4, 12.2], [x - 3.4, 12.2]); box(c, x, 4, 12, 15.5); onion(c, x, 15.4, 2.5);
    for (const u of [x - 4, x + 4]) { box(c, u, 1.5, 11, 13.4); onion(c, u, 13.3, 1.05); }
    box(c, x - 8, 6, 0, 7); box(c, t, 4.6, 0, 13); box(c, t, 3.4, 13, 16.6); fill(c, [t - 2.2, 16.6], [t + 2.2, 16.6], [t, 22]); onion(c, t, 21, 0.7);
  };
  const near = (c) => {
    // Low houses with chimneys and aerials. The middle stays open for the street.
    for (let u = -90; u < 90; u += 7 + rand() * 5) {
      if (Math.abs(u) < 17) continue;
      const w = 7 + rand() * 6, h = 5 + rand() * 4.4, r = 1.8 + rand() * 1.6, o = w / 2 + 0.4, a = u - w * 0.24, t = h + r + 2.2 + rand();
      box(c, u, w, 0, h); fill(c, [u - o, h], [u + o, h], [u + o * 0.2, h + r], [u - o * 0.2, h + r]); box(c, u + w * 0.22, 0.8, h, h + r + 0.9);
      if (rand() < 0.7) { box(c, a, 0.11, h, t); for (let i = 0; i < 4; i++) box(c, a, 1.5 - i * 0.24, t - 0.35 - i * 0.42, t - 0.27 - i * 0.42); }
    }
    // The water tower, and wires from pole to pole.
    box(c, 39, 2, 0, 12); fill(c, [38, 11], [40, 11], [41.8, 12.4], [36.2, 12.4]); box(c, 39, 5.6, 12.4, 16); fill(c, [35.9, 16], [42.1, 16], [39.3, 18], [38.7, 18]);
    c.lineWidth = 0.09;
    for (let u = -84; u < 80; u += 21) { box(c, u, 0.34, 0, 11.4); box(c, u, 2, 10.6, 10.8); for (const d of [-0.8, 0.8]) { c.beginPath(); c.moveTo(u + d, 10.8); c.quadraticCurveTo(u + d + 10.5, 9.2, u + d + 21, 10.8); c.stroke(); } }
  };
  return [row(5, metres(236, 30, far)), row(9, metres(180, 20, near))];
}

// ---------- the road ----------
// Where a part of the road ends and the next one begins. Every part is drawn at once.
const PARTS = [26, 58, 84, 112, 142, 170, 205, 240];
// Five trees beside the road and one in the street: the wood is far away here.
const TREES = [[9.6, 20, "gold", 2.9, 1.7], [-9.8, 34, "red", 2.6, 1.5], [10.8, 101, "gold", 2.7, 1.6], [10.6, 148.5, "red", 2.8, 1.6], [-10, 161, "gold", 3, 1.8], [5.8, 217.4, "gold", 2.7, 1.25]];
// Where nothing grows: before the garages, around the kiosk, on the way of the bus. Side, x from and to, m from and to.
// The cars of the crash have only flattened the grass: it is low there, and everybody sees how they met.
const BARE = [[1, 4.4, 14, 50, 65], [-1, 4.4, 9.4, 101, 110], [1, 4.4, 30, 128.6, 137.4], [-1, 4.4, 10.5, 40.8, 50.4, true]];

export const town = {
  sky: skyline,
  ground: { lane: ["asphalt", [0.8, 0.78, 0.76]], stones: ["gravel", [0.52, 0.5, 0.48]], field: ["straw", [0.5, 0.44, 0.3]], turf: [1.05, 1.0, 0.66], ruts: 0.62, middle: 0, edge: 4.3, mix: 0.55 },
  drift: [0xd8942e, 0xc8702a, 0xb8502a, 0xe8e2d4],
  build(k) {
    const { b, put } = k, at = (m, draw) => b.on({ name: "town" + PARTS.findIndex((v) => m < v) }, draw);
    // Kerb stones, lower where a car has to get over them. They turn the corner where a side street begins.
    const stone = (m, x, l, turn = 0, h = 0.13 + rand() * 0.04) => at(m, () => b.at(x, -m, turn).box("concrete", pick([0xe0dad0, 0xd0cac0, 0xe8e2d8]), 0, 0, 0, 0.22, h, l, 0, rand() < 0.3 ? wob(0.02) : 0, 0));
    for (let m = -12.5; m < 240; m += 3) for (const s of [-1, 1]) if (!(s > 0 && m > 126 && m < 140) && !(m > 203 && m < 211)) stone(m, s * 4.34, 2.97, 0, s > 0 && m > 51 && m < 65 ? 0.05 : undefined);
    for (const m of [126, 128, 138, 140]) stone(m, 4.34, 1.97);
    for (const m of [129.05, 136.95]) for (const [x, h] of [[5.4], [7.4], [9.4, 0.11], [11.4, 0.07], [13.4, 0.03]]) stone(m, x, 1.97, E, h);
    for (const s of [-1, 1]) { stone(202.8, s * 4.34, 1.6); stone(145.9, s * 5.7, 2.5, E); for (const m of [203.7, 211.15]) for (const x of [5.4, 7.4]) stone(m, s * x, 1.97, E); }
    // The pavement of the last part, broken by the crossing.
    for (const [m0, m1] of [[146, 203.6], [211.2, 240]]) for (let m = m0; m < m1; m += 4.8) at(m, () => { const l = Math.min(4.8, m1 - m); for (const s of [-1, 1]) b.at(s * 5.7, -m - l / 2).box("paving", pick([0xf0eae0, 0xe4ded4, 0xf4f0e8]), 0, 0, 0, 2.5, KERB, l, 0, 0, wob(0.006)); });
    // Paint and cracks on the asphalt, a crossing for people before the gate.
    for (let m = 5; m < 188; m += 5.4) at(m, () => b.at(wob(0.04), -m).mark("stripe", 0xf0f0e8, 0, 0, 0.14, 2.6, 0, 0.75));
    for (let i = 0; i < 8; i++) at(197, () => b.at(-3.3 + i * 0.95, -197.2).mark("stripe", 0xf4f4ec, 0, 0, 0.5, 3, 0, 0.75, 0.01));
    for (let i = 0; i < 48; i++) { const m = i * 5 + rand() * 4, q = 1.3 + rand() * 1.1; at(m, () => b.at(wob(6.6), -m).mark(rand() < 0.5 ? "crackA" : "crackB", 0xffffff, 0, 0, q, q, rand() * 6, 0.6, 0.009)); }
    // Leaves gather at the kerb, one heap behind the other. Only a few lie in the middle.
    for (let m = -14; m < 240; m += 0.9) at(m, () => {
      const free = rand() < 0.2, x = (free ? rand() * 3 : 3.3 + rand() ** 2 * 3.4) * (rand() < 0.5 ? -1 : 1);
      for (let i = free ? 1 : 0; i < 2; i++) {
        const [art, hex, w] = rand() < 0.55 ? [pick(["leavesA", "leavesB"]), 0xffffff, 1.1 + rand() * 0.8] : ["maples", pick([0xd89040, 0xb87848, 0xa86848, 0xd0a858]), 0.4 + rand() * 0.45];
        b.at(x + wob(0.4), -m - i * 0.6).mark(art, hex, 0, 0, w, undefined, rand() * 6, 0.9, 0.014 + rand() * 0.01);
      }
    });
    // Grass that nobody cuts: low turf, and tall dry patches between it.
    for (let m = -14; m < 146; m += 0.085) at(m, () => b.on({ vary: 0.25 }, () => {
      const s = rand() < 0.5 ? -1 : 1, x = 4.5 + rand() ** 1.5 * 8.5, wild = Math.sin(m * 0.23 + s * 2) + 0.7 * Math.sin(m * 0.61 + x * 0.8 + s) + 0.4 * Math.sin(x * 1.9);
      const bare = BARE.find(([q, x0, x1, m0, m1]) => q === s && x > x0 && x < x1 && m > m0 && m < m1);
      if (bare && !bare[5]) return;
      b.at(s * x, -m);
      if (wild > 0.25 && !bare) { const h = (0.5 + rand() * 0.55) * (x < 5.2 ? 0.7 : 1); b.plant(pick(["hay", "wheat", "hay", "grass"]), pick([0xd8b878, 0xc89a58, 0xd0b078, 0xc8b080]), 0, 0, h * 1.15, h, rand() * 3, 2, 0.35); }
      else { const h = 0.2 + rand() * 0.2; b.plant(pick(["hay", "grass", "hay", "meadow"]), pick([0xc8d090, 0xd8d8a0, 0xd8c890]), 0, 0, h * 1.7, h, rand() * 3, 2, 0.35); }
    }));
    for (const [x, m, tone, h, r] of TREES) at(m, () => k.tree(x, m, { tone, h, r, k: 1 }));
    // Lamp posts on the left, a wire runs from one to the next. The third one has been hit, its wires hang down.
    const posts = [[2, 1], [24.5, 0], [48.45, 1, -6.9], [69.5, 1], [92, 1], [114.5, 0], [137, 1], [159.5, 1]], head = ([m, , x]) => (x ? [-7.58, 5.6, m - 1.75] : [-6.2, 6, m]);
    posts.forEach(([m, on, x], i) => at(m, () => {
      mast(b, x ?? -6.2, m, x ? { lean: 0.3, tip: -0.12 } : { on });
      if (i) for (const d of [0, 0.25]) { const [x1, y1, m1] = head(posts[i - 1]), [x2, y2, m2] = head(posts[i]); wire(b, x1, y1 - d, m1, x2, y2 - d, m2, x || posts[i - 1][2] ? 1.1 : 0.55); }
    }));

    // Beside the hospital: its concrete fence, a sign that looks both ways, a trolley that somebody has pushed this far.
    at(10, () => {
      for (let i = 0; i < 6; i++) { b.at(7 + wob(0.08), -(11 + i * 4), -E); slab(b, i === 5 ? -0.32 : wob(0.04)); }
      put("tag", 6.77, 17, -E, { art: "tagStay", w: 3.2, h: 1.2, y: 0.7 }); put("tag", 6.77, 26.6, -E, { art: "tagAlive", w: 3, h: 1.2, y: 0.7 });
      b.at(5.8, -8, -0.12).shade(2.4, 0.4, 0.4).box("metal", 0xb8c0c2, 0, 1.6, 0, 2.3, 0.72, 0.05).sign("town", 0, 1.63, 0.03, 2.2, 0.65).sign("hospital", 0, 1.74, -0.03, 2.2, 0.44, P);
      for (const s of [-1, 1]) b.rod("*metal", STEEL, s, 0, 0, s, 2.4, 0, 0.045, 7);
      put("gurney", -5.4, 8.4, 0.5); put("suitcase", -5, 21, 0.7, { hex: 0xb07a5a });
    });
    // 45 m: the crash. Then garages and the hut of the transformer.
    at(45, () => crash(k));
    at(57, () => { b.at(8.6, -58, -E); garages(b, [0x7a9a7e, 0x7a98b8, 0xb87a58, 0xc8b070]); b.at(6.4, -57.6).box("concrete", 0xc8c2b8, 0, 0, 0, 3.9, 0.05, 13); });
    at(73, () => { b.at(-8.2, -73, E); hut(b); });
    // 87 m: the billboard. Then a kiosk and a telephone on the left, a playground on the right.
    at(87, () => { b.at(8.5, -88.5, -0.3); board(b); });
    at(105, () => {
      b.at(-6.9, -105.6).box("paving", 0xf0eae0, 0, 0, 0, 4.9, 0.12, 8.8);
      put("kiosk", -7, 103.6, E, UP); b.sign("news", -0.72, 0.28, 0.93, 0.44); put("phone", -6.6, 107.6, E, UP); put("bench", -8.6, 109, P - 0.4, UP); put("bin", -5.2, 105.6, 0, UP);
      put("swing", 8.8, 105, 0.4); put("slide", 9.6, 111, -0.9); rail(b, 6.4, 98, 122); for (const m of [98, 122]) rail(b, 6.4, m, m, 13);
      b.at(2, -111.4).mark("hopscotch", 0xffffff, 0, 0, 1, 3, 0.12, 0.6).at(5.3, -107.2).ball("*plain", 0xe8705c, 0, 0.13, 0, 0.13, 0.13, 0.13, 10, 6);
    });
    // 130 m: the bus came out of a side street. On the left the first house with its garden.
    at(130, () => {
      b.at(18.2, -133); floor(b, "asphalt", ROAD, 28, 7.9); b.at(9.3, -132.6, -E + 0.24); bus(b);
      b.at(-8.2, -125.5, E); cottage(b); for (const [m0, m1] of [[115.6, 121.6], [129.4, 142.6]]) boards(b, -6.8, m0, m1, 1.1, [0xd8ecf4, 0xc8e4f0]);
    });
    // Yards on both sides of the pavement.
    at(160, () => {
      boards(b, -7.2, 146, 172.4, 2.1, [0xf4e8c0, 0xe8dcb0, 0xfcf0cc]); rail(b, 7.2, 146, 168); rail(b, 7.2, 146, 146, 13.8);
      put("laundry", 10, 155.4, E + 0.2); put("bench", 8.2, 163, -E); b.at(11.4, -166, -0.5); dovecote(b);
    });
    // 172 m: the barricade. Behind it the street, as it was left.
    at(172, () => {
      barricade(k); cable(b, 182.75, 5.7);
      put("letterbox", 6.3, 175.6, -E, UP); put("bin", -6.4, 183.5, 0, UP); put("suitcase", 5.4, 180.4, 0.6, { ...UP, hex: 0x7a9ab8 }); put("bench", 6.4, 188.4, -E, UP); for (const m of [189.2, 193.4]) put("planter", -6.3, m, E, { ...UP, w: 1.6 });
      put("parasol", 5.7, 196.4, 0.3, { ...UP, tones: [0xd86a54, 0xf8f0dc] }); for (const [m, t] of [[195.2, 2.8], [197.6, 0.4]]) put("chair", 5.7, m, t, { ...UP, hex: 0xd0a078 }); put("boxes", 6.2, 201.9, 0.4, UP);
    });
    // The crossing behind the gate.
    at(207, () => {
      for (const s of [-1, 1]) { b.at(s * 15, -207.4); floor(b, "asphalt", ROAD, 21.6, 8.2); }
      cable(b, 219, 6.6, false); mast(b, 6.3, 212.6); put("treepit", 5.8, 217.4, 0, { lift: 0.1 }); put("dumpster", 9.4, 210.4, 0.1, { hex: 0x8ab0a0 });
      for (const [x, m, art, l] of [[-7, 206.4, "crackA", 3], [-10.6, 208.6, "crackB", 3.4], [7.6, 206.2, "crackB", 3], [-14, 207.4, "crackA", 3], [-8.4, 209, "oil", 1.5], [-6.2, 208.4, "leavesA", 2], [-12, 205.6, "leavesB", 2.2], [6.4, 209.6, "leavesB", 2], [0.6, 206.8, "manhole", 0.8]]) b.at(x, -m).mark(art, 0xffffff, 0, 0, l, l, rand() * 6, 0.75, 0.02);
    });
  },
};
