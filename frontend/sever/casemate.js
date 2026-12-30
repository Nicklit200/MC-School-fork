// Things of the bunker: machines, lamps in cages, steel doors, and those who stayed. Every one is drawn around the origin with
// its front to the south, like everything in props.js.
import * as T from "three";
import { rand } from "./dice.js";
import { Batch } from "./batch.js";
import { FLOOR } from "./houses.js";
import { kit, PROPS } from "./props.js";
import { YARD } from "./outdoor.js";
import { hospital } from "./hospital.js";

const P = Math.PI, E = P / 2, { sin, cos } = Math, { pick, wob, legs, goods, wheel } = kit, both = (fn) => { fn(-1); fn(1); }, times = (n, fn) => { for (let i = 0; i < n; i++) fn(i); };
export const STEEL = 0x5c686c, DARK = 0x2e3639, OLIVE = 0x5f6b48, YELLOW = 0xe0b02c, RED = 0xc8362a, BLUE = 0x3f86c8, CREAM = 0xe6dfc8;
// Stripes of danger along an edge: l long, w wide, flat on the floor or upright.
const hazard = (b, x, y, z, l, w, h, turn = 0) => b.frame(x, y, z, 0, turn, 0, () => times(Math.round(l / 0.26), (i) => b.box("*plain", i % 2 ? 0x1a1c1d : YELLOW, -l / 2 + (i + 0.5) * (l / Math.round(l / 0.26)), 0, 0, l / Math.round(l / 0.26), h, w)));
// A row of small lights that need current.
const leds = (b, W, list) => W.lit(...W.world(0, 0.6), () => list.forEach(([hex, x, y, z, w = 0.03, h = 0.03]) => b.box("!plain", hex, x, y, z, w, h, 0.008)));
// Something that turns under the ground.
const spins = (W, g, axis, pace) => {
  const { l, level } = W;
  let R;
  // In a room that nobody has opened yet it does not shine through the dark.
  W.stirs.push((t, dt) => { if (R === undefined) R = W.roomAt(g.position.x, g.position.z, l) || null; g.visible = !!level?.shown && (!R || !!R.open); if (W.grid.on && g.visible) g.rotation[axis] += dt * pace; });
};

export const CASEMATE = {
  // ---------- lamps and signs ----------
  // Iron on the wall. The glass is grey until there is current. battery: it burns without.
  bulb: [0, 0, 0, (b, o, W) => {
    const hex = o.hex ?? 0xffe2b0, y = o.y ?? 1.96;
    b.soft("*metal", 0x4a5458, 0, y - 0.04, 0.05, 0.42, 0.24, 0.07, 0.03).soft("*plain", 0x59635f, 0, y, 0.11, 0.3, 0.16, 0.08, 0.035);
    const glass = () => b.soft("!plain", hex, 0, y - 0.005, 0.115, 0.31, 0.17, 0.09, 0.035), [X, Z] = W.world(0, 0.95);
    if (o.battery) glass(); else W.lit(X, Z, glass);
    for (const x of [-0.1, 0, 0.1]) b.box("*metal", 0x2c3437, x, y - 0.04, 0.17, 0.014, 0.24, 0.02); b.box("*metal", 0x2c3437, 0, y + 0.07, 0.17, 0.36, 0.014, 0.02);
    if (o.dead) return;
    W.lamp(X, y - 0.05, Z, o.light ?? hex, o.power ?? 17, o.far ?? 8.5, o.flicker || 0, !o.battery);
  }, "wall"],
  // A tube under the ceiling of a big room, on two chains.
  tube: [0, 0, 0, (b, o, W) => b.on({ tall: true }, () => {
    const l = o.l || 1.5, hex = o.hex ?? 0xe8f2ff, [X, Z] = W.world(0, 0), y = o.y ?? 2.5;
    b.box("*metal", 0x8a9496, 0, y, 0, l, 0.06, 0.2); both((s) => b.rod("*metal", 0x3a4245, s * l * 0.4, y + 0.06, 0, s * l * 0.4, y + 0.4, 0, 0.008, 3)); b.box("*plain", 0x6a7472, 0, y - 0.035, 0, l - 0.1, 0.035, 0.1);
    W.lit(X, Z, () => b.box("!plain", hex, 0, y - 0.04, 0, l - 0.09, 0.042, 0.105));
    // Its light comes from a little higher, or the tops of high shelves would stay black.
    if (!o.dead) W.lamp(X, y + 0.55, Z, hex, (o.power ?? 18) * 1.15, o.far ?? 9.5, o.flicker || 0, true);
  })],
  // Paint on the lower half of a wall, a dark line on top of it.
  band: [0, 0, 0, (b, o) => b.box("plaster", o.hex, 0, FLOOR, 0.006, o.w, o.h ?? 1.12, 0.012).box("plain", o.line ?? DARK, 0, FLOOR + (o.h ?? 1.12), 0.007, o.w, 0.035, 0.014), "wall"],
  // A word through a sheet of tin.
  word: [0, 0, 0, (b, o) => { const w = o.w || 1.5, h = o.h || w * 0.27; if (o.plate !== undefined) b.box("*metal", o.plate, 0, (o.y ?? 1.45) - 0.05, 0.012, w + 0.16, h + 0.1, 0.02); b.smear(o.art, o.hex ?? 0xf0ece0, 0, o.y ?? 1.45, 0.026, w, h, 0, o.alpha ?? 0.92, o.roll || 0); }, "wall"],
  // A line of paint on the floor that leads somewhere, with an arrow now and then. It glows a little by itself.
  lead: [0, 0, 0, (b, o) => { const l = o.l, dim = { [YELLOW]: 0x7a5e10, [RED]: 0x7a1c12, [BLUE]: 0x123f6e }[o.hex]; b.box("!plain", dim, 0, 0.003, 0, 0.09, 0.006, l); for (let i = 0.9; i < l; i += 3.4) b.mark("arrow2", o.hex, 0, -l / 2 + i, 0.4, 0.5, P, 0.95, 0.014); }],
  floorword: [0, 0, 0, (b, o) => b.mark(o.art, o.hex ?? 0xe8e4d8, 0, 0, o.w || 1.6, (o.w || 1.6) * 0.28, 0, o.alpha ?? 0.75, 0.013)],
  hatch: [0, 0, 0, (b, o) => { const w = o.w || 2, d = o.d || 2; hazard(b, 0, 0.002, -d / 2, w, 0.12, 0.006); hazard(b, 0, 0.002, d / 2, w, 0.12, 0.006); hazard(b, -w / 2, 0.002, 0, d, 0.12, 0.006, E); hazard(b, w / 2, 0.002, 0, d, 0.12, 0.006, E); }],
  // Water that has nowhere to go. It mirrors every lamp.
  wet: [0, 0, 0, (b, o) => {
    const r = (o.r || 0.8) * 1.2, i = rand() * 9, hex = o.hex ?? 0x31403f, dark = o.hex ? 0.82 : 0.5;
    b.mark("puddle", o.hex ? 0x14100c : 0x2a3432, 0, 0, r * 2.8, r * 2.4, i, o.hex ? 0.6 : 0.34, 0.006);
    for (const [x, z, k, a] of [[0, 0, 1, i], [wob(r * 1.7), wob(r * 1.7), 0.17, i + 2], [wob(r * 1.7), wob(r * 1.7), 0.11, i + 4]]) b.pane(hex, dark, Array.from({ length: 36 }, (_, n) => { const t = (-n / 36) * 2 * P, q = r * k * (0.78 + 0.2 * sin(t * 2 + a * 1.7) + 0.13 * sin(t * 3 + a * 2.9) + 0.07 * sin(t * 5 + a)); return [x + cos(t) * q, 0.011, z + sin(t) * q * 0.84]; }));
  }],
  // Where steam comes out of a pipe, see circuit.js.
  leak: [0, 0, 0, (b, o, W) => { b.rod("*metal", 0x8a4a34, -0.5, 1.5, 0.1, 0.5, 1.5, 0.1, 0.07, 8).ring("*metal", DARK, 0, 1.5, 0.1, 0.085, 0.03, 0, 0, E, 10, 5); const [X, Z] = W.world(0, 0.2); W.vents.push({ x: X, y: W.batch.base + 1.5, z: Z, l: W.l, way: [sin(o.turn || 0), cos(o.turn || 0)] }); }, "wall"],
  cables: [0, 0, 0, (b, o) => { const l = o.l || 4, y = o.y || 2.3; b.box("*metal", 0x6a7476, 0, y, 0.1, l, 0.03, 0.16); for (const [z, c] of [[0.05, 0x1c1e20], [0.09, 0x7a2a20], [0.13, 0x26343c]]) b.box("plain", c, 0, y + 0.03, z, l, 0.03, 0.03); times(Math.round(l / 1.1), (i) => b.box("*metal", 0x4a5256, -l / 2 + 0.4 + i * 1.1, y - 0.12, 0.05, 0.04, 0.2, 0.09)); }, "wall"],
  fan: [0, 0, 0, (b, o, W) => {
    const y = o.y ?? 1.85, r = 0.36; b.box("*metal", 0x6a7476, 0, y - r - 0.06, 0.05, r * 2 + 0.16, r * 2 + 0.12, 0.09).cyl("plain", 0x0c0f10, 0, y - 0.01, 0.1, r, 0.02, 20, r, E).ring("*metal", 0x8a9496, 0, y, 0.12, r, 0.022, E, 0, 0, 20, 5); for (let i = 0; i < 4; i++) b.bar("*metal", 0x4a5256, cos(i * 0.785) * r, y + sin(i * 0.785) * r, 0.17, -cos(i * 0.785) * r, y - sin(i * 0.785) * r, 0.17, 0.014);
    const [X, Z] = W.world(0, 0.13), g = W.own((q) => { times(5, (i) => q.frame(0, 0, 0, 0, 0, i * 1.257, () => q.box("*metal", 0x9aa6a8, 0, 0.03, 0, 0.13, r - 0.07, 0.014, 0.5))); q.cyl("*metal", DARK, 0, -0.02, 0, 0.05, 0.05, 9, 0.05, E); }, X, W.batch.base + y, Z, o.turn || 0);
    g.rotation.order = "YXZ"; spins(W, g, "z", 7 + rand() * 4);
  }, "wall"],
  // The reader beside a door that wants a card: red while it is locked, green when it has let him through. Dark without current.
  reader: [0, 0, 0, (b, o, W) => {
    const c = o.card === "red" ? RED : BLUE; b.box("*metal", 0x3a4245, 0, 1.05, 0.035, 0.2, 0.32, 0.07).box("*plain", c, 0, 1.3, 0.073, 0.2, 0.07, 0.008).box("plain", 0x0c0f10, 0, 1.1, 0.073, 0.14, 0.03, 0.006).box("*plain", 0x39413f, 0, 1.2, 0.073, 0.12, 0.05, 0.006);
    const [X, Z] = W.world(0, 0.5), q = { x: X, z: Z, l: W.l, card: o.card, shut: W.part(), open: W.part() }; W.readers.push(q);
    b.on({ room: q.shut }, () => b.box("!plain", 0xff3018, 0, 1.2, 0.076, 0.12, 0.05, 0.008)).on({ room: q.open }, () => b.box("!plain", 0x38ff5a, 0, 1.2, 0.076, 0.12, 0.05, 0.008));
  }, "wall"],
  // A plate that hangs over a door.
  plate7: [0, 0, 0, (b, o) => { const w = o.w || 1.5; b.box("*metal", o.hex ?? DARK, 0, o.y ?? 2.2, 0.05, w, 0.36, 0.05).smear(o.art, 0xf4f0e4, 0, (o.y ?? 2.2) + 0.05, 0.078, w - 0.14, 0.26, 0, 0.95); }, "wall"],

  // ---------- machines ----------
  // The generator: a diesel as long as a car, its wheel, the board with the lever before it.
  dynamo: [3.7, 1.5, 1.8, (b, o, W) => {
    const c = 0x6f7f5a; b.box("concrete", 0xb0aca2, 0, 0, 0, 3.7, 0.16, 1.5).box("*metal", DARK, 0.2, 0.16, 0, 3, 0.16, 0.9);
    b.soft("*plain", c, -0.35, 0.32, 0, 1.9, 0.86, 0.86, 0.06).soft("*plain", 0x5d6c4a, -0.35, 1.14, 0, 1.8, 0.22, 0.5, 0.05); times(6, (i) => { b.cyl("*metal", 0x9aa4a0, -1.1 + i * 0.3, 1.33, 0, 0.09, 0.16, 9).box("*metal", 0x3a4245, -1.1 + i * 0.3, 0.5, 0.44, 0.2, 0.36, 0.05); });
    b.cyl("*plain", 0x8a4a34, 0.98, 0.3, 0, 0.44, 0.9, 20, 0.44, 0, 0, E); times(5, (i) => b.ring("*metal", 0x4a2a20, 0.66 + i * 0.16, 0.75, 0, 0.445, 0.014, 0, 0, E, 20, 4)); b.box("*metal", DARK, 0.98, 1.16, 0, 0.5, 0.22, 0.3);
    b.rod("*metal", 0x7a5240, -0.9, 1.4, -0.3, -0.9, 2.55, -0.3, 0.11, 10).rod("*metal", 0x7a5240, -0.9, 2.5, -0.3, -0.9, 2.5, -1.6, 0.11, 10).cyl("*metal", 0x3a4245, -0.9, 1.7, -0.3, 0.18, 0.5, 12);
    b.lathe("*plain", 0xa83a2a, [[0.2, 0], [0.2, 0.5], [0, 0.52]], -1.55, 1.1, 0.1, 12).rod("*metal", 0xb8905a, -1.55, 1.12, 0.1, -1.2, 0.8, 0.42, 0.02, 5);
    // The board.
    b.box("*metal", 0x4a5654, 1.02, 0, 0.98, 0.9, 1.16, 0.3).box("*metal", 0x6a7672, 1.02, 1.12, 0.96, 0.94, 0.34, 0.24, -0.5).box("*plain", CREAM, 1.02, 0.72, 1.135, 0.72, 0.3, 0.012); for (const [x, y] of [[0.78, 0.87], [1.02, 0.87], [1.26, 0.87]]) b.cyl("*plain", 0x1c2224, x, y - 0.01, 1.14, 0.09, 0.02, 14, 0.09, E).box("plain", RED, x + 0.02, y + 0.01, 1.153, 0.008, 0.07, 0.004, 0, 0, -0.7);
    b.box("*plain", YELLOW, 1.02, 0.36, 1.135, 0.8, 0.16, 0.01).smear("bolt2", 0x1a1c1d, 0.74, 0.37, 1.145, 0.14, 0.14).smear("diesel", 0x1a1c1d, 1.1, 0.385, 1.145, 0.5, 0.11);
    leds(b, W, [[0x40ff60, 0.76, 1.34, 1.06, 0.05, 0.05], [0x40ff60, 0.9, 1.34, 1.06, 0.05, 0.05], [0xffc040, 1.16, 1.34, 1.06, 0.05, 0.05], [0x40ff60, 1.3, 1.34, 1.06, 0.05, 0.05]]);
    const [X, Z] = W.world(1.68, 0), g = W.own((q) => { q.ring("*metal", 0xc84a34, 0, 0, 0, 0.5, 0.07, 0, 0, E, 24, 7).cyl("*metal", DARK, 0, -0.06, 0, 0.1, 0.12, 10, 0.1, 0, 0, E); times(5, (i) => q.bar("*metal", 0xa83c2a, 0, 0, 0, 0, cos(i * 1.257) * 0.5, sin(i * 1.257) * 0.5, 0.05)); }, X, W.batch.base + FLOOR + 0.75, Z, o.turn || 0);
    g.rotation.order = "YXZ"; spins(W, g, "x", 13);
    // The lever: down, and up when it runs.
    const [LX, LZ] = W.world(1.36, 1.16), v = (W.lever = W.own((q) => q.rod("*metal", 0xd0d6d6, 0, 0, 0, 0, 0.3, 0.03, 0.018, 6).ball("*plain", RED, 0, 0.32, 0.035, 0.05), LX, W.batch.base + FLOOR + 1.02, LZ, o.turn || 0)); v.rotation.order = "YXZ"; v.rotation.x = 2.3;
  }],
  switchboard: [2.4, 0.4, 2, (b, o, W) => { times(3, (i) => { const x = -0.8 + i * 0.8; b.box("*metal", [0x5c6a64, 0x64726c, 0x56645e][i], x, 0.06, 0, 0.78, 1.92, 0.36).box("*metal", 0x46524e, x, 0.14, 0.185, 0.68, 0.8, 0.012).box("plain", 0x1a2022, x, 1.06, 0.185, 0.64, 0.78, 0.01); times(6, (j) => b.box("*plain", j % 3 ? 0x2a3234 : 0xb8402c, x - 0.24 + (j % 3) * 0.24, 1.14 + Math.floor(j / 3) * 0.3, 0.2, 0.1, 0.17, 0.03)); }); leds(b, W, Array.from({ length: 9 }, (_, i) => [pick([0x40ff60, 0x40ff60, 0xff5030, 0xffc040]), -1.04 + i * 0.26, 1.74, 0.192, 0.035, 0.035])); b.box("*plain", YELLOW, 0, 0.5, 0.193, 0.3, 0.3, 0.004).smear("bolt2", 0x1a1c1d, 0, 0.52, 0.197, 0.26, 0.26); }],
  // Pumps with their pipes and wheels.
  pumpset: [2.6, 1, 1.4, (b) => { for (const x of [-0.75, 0.75]) { b.box("concrete", 0xaaa69c, x, 0, 0, 1.1, 0.14, 0.9).cyl("*plain", 0x3f6a7a, x - 0.14, 0.2, 0, 0.26, 0.62, 14, 0.26, 0, 0, E).lathe("*metal", 0x5a7a84, [[0.3, 0], [0.36, 0.12], [0.3, 0.26], [0, 0.26]], x + 0.3, 0.44, 0, 16, 0, 0, -E).rod("*metal", 0x3f6a7a, x + 0.42, 0.5, 0, x + 0.42, 2.4, 0, 0.08, 9).ring("*metal", RED, x + 0.42, 1.25, 0.14, 0.15, 0.02, E, 0, 0, 14, 5).cyl("*metal", 0xc8ced0, x + 0.42, 1.2, 0.05, 0.025, 0.1, 6, 0.025, E); } b.rod("*metal", 0x3f6a7a, -1.2, 2.38, 0, 1.3, 2.38, 0, 0.1, 9); }],
  // A tracked thing of the army that has come down with the lift and never got any further.
  apc: [2.5, 5.2, 2.1, (b, o) => {
    const c = o.hex ?? 0x5d6a48, d = 0x475236, hull = [[-2.5, 0.7, 1.5, 0.98], [-2.3, 0.55, 1.72, 1.14], [1.2, 0.55, 1.72, 1.14], [2.15, 0.62, 1.3, 1.08], [2.55, 0.85, 1.02, 0.95]].map(([z, y0, y1, w]) => [[w, y0, z], [w * 1.04, (y0 + y1) / 2, z], [w * 0.8, y1, z], [-w * 0.8, y1, z], [-w * 1.04, (y0 + y1) / 2, z], [-w, y0, z]]);
    b.frame(0, 0, 0, 0.015, 0, 0.03, () => {
      b.loft("*plain", c, hull, { crease: 0.95 }); both((s) => { for (const z of [-1.75, -0.65, 0.55, 1.6]) wheel(b, s * 1.08, 0.46 - (s > 0 && z === 1.6 ? 0.1 : 0), z, 0.46, 0.3, 0x4a5242); b.soft("*plain", d, s * 1.1, 0.88, -0.05, 0.34, 0.09, 4.5, 0.03); b.box("*metal", d, s * 0.6, 1.34, 2.1, 0.24, 0.14, 0.1).cyl("*plain", 0xd8d0b0, s * 0.72, 0.98, 2.42, 0.09, 0.05, 10, 0.09, E); });
      b.lathe("*plain", 0x687652, [[0.62, 0], [0.5, 0.36], [0.3, 0.44], [0, 0.44]], -0.1, 1.7, 0.1, 16).rod("*metal", DARK, -0.1, 1.94, 0.5, -0.1, 2.02, 1.9, 0.045, 8).rod("*metal", DARK, 0.12, 1.94, 0.5, 0.12, 1.98, 1.2, 0.028, 6).cyl("*plain", d, -0.16, 2.12, -0.12, 0.24, 0.05, 14);
      b.box("plain", 0x101416, 0, 1.36, 2.165, 0.8, 0.12, 0.02, 0.4).smear("star5", 0xc83a2a, 1.03, 1.02, -0.7, 0.5, 0.5, E, 0.9).smear("level3", 0xe8e4d4, 1.03, 1.08, 0.2, 0.5, 0.4, E, 0.8); both((s) => b.box("*metal", d, s * 0.42, 0.76, -2.5, 0.72, 0.82, 0.06));
      b.mark("soot", 0xffffff, 0.4, -1.6, 1.8, 1.8, 1, 0.7, 1.735);
    });
    b.mark("oil", 0xffffff, 1, 1.6, 2, 2, 0, 0.9, 0.02).mark("shards", 0xffffff, 1.3, -1.4, 1.2, 1.2, 1, 1, 0.02);
  }],
  // The end of a shower: a pipe with a rose, a drain under it.
  rose: [0, 0, 0, (b, o) => { b.rod("*metal", 0xb8c0c2, 0, 0.9, 0.05, 0, 2.05, 0.05, 0.02, 6).rod("*metal", 0xb8c0c2, 0, 2.03, 0.05, 0, 1.98, 0.36, 0.018, 6).lathe("*metal", 0xc8d0d2, [[0.1, 0], [0.03, 0.06], [0, 0.06]], 0, 1.9, 0.36, 10).ring("*metal", 0x3f7ab0, -0.09, 1.1, 0.09, 0.05, 0.014, E, 0, 0, 9, 4).ring("*metal", RED, 0.09, 1.1, 0.09, 0.05, 0.014, E, 0, 0, 9, 4); }, "wall"],
  bench7: [1.8, 0.4, 0.5, (b, o) => { const w = o.w || 1.8; both((s) => b.box("*metal", 0x4a5256, s * (w / 2 - 0.2), 0, 0, 0.05, 0.42, 0.34)); for (const z of [-0.11, 0.05]) b.box("wood", 0xc8a478, 0, 0.42, z + 0.03, w, 0.045, 0.14); }],

  // ---------- where they lived ----------
  bunk2: [0.95, 2, 1.7, (b, o) => { const c = 0x55646a; for (const x of [-1, 1]) for (const z of [-1, 1]) b.box("*metal", c, x * 0.43, 0, z * 0.95, 0.05, 1.72, 0.05); for (const y of [0.34, 1.16]) { b.box("*metal", c, 0, y, 0, 0.86, 0.05, 1.9); b.soft("fabric", 0xb8bcae, 0, y + 0.05, 0, 0.8, 0.13, 1.84, 0.04).soft("fabric", 0xe4e2d6, 0, y + 0.15, -0.74, 0.54, 0.1, 0.3, 0.04); if (y < 1 || !o.bare) b.soft("fabric", pick([0x5f6b50, 0x6a5f50, 0x54626c]), wob(0.06), y + 0.13, 0.34, 0.84, 0.09, 1.02, 0.03, 0, wob(0.14)); } for (let i = 0; i < 4; i++) b.rod("*metal", c, 0.45, 0.3 + i * 0.3, 0.7, 0.45, 0.3 + i * 0.3, 0.98, 0.014, 4); }],
  messtable: [3, 1.7, 0.8, (b, o) => {
    const w = o.w || 3; b.box("*plain", 0xc8ccb8, 0, 0.72, 0, w, 0.05, 0.8).box("*metal", 0x8a9496, 0, 0.7, 0, w + 0.03, 0.03, 0.83); both((s) => { b.box("*metal", 0x5a666a, s * (w / 2 - 0.3), 0, 0, 0.08, 0.7, 0.6); b.box("wood", 0xb89468, 0, 0.42, s * 0.68, w, 0.05, 0.28); both((q) => b.box("*metal", 0x5a666a, q * (w / 2 - 0.3), 0, s * 0.68, 0.06, 0.42, 0.24)); });
    times(5, (i) => { const x = -w / 2 + 0.3 + i * ((w - 0.6) / 4), z = i % 2 ? 0.2 : -0.18; if (i % 3 === 2) return; b.box("*metal", 0xb8c2c4, x, 0.77, z, 0.36, 0.015, 0.26, 0, wob(0.3)); if (i % 2) b.cyl("*metal", 0xa8b2b4, x + 0.2, 0.785, z - 0.1, 0.04, 0.09, 8); });
  }],
  // Pots for two hundred, on a stove of steel.
  range7: [3, 0.9, 1.3, (b) => { b.box("*metal", 0xaab4b6, 0, 0.06, 0, 3, 0.8, 0.86).box("*metal", 0x3a4245, 0, 0.86, 0, 3.04, 0.05, 0.9); times(4, (i) => { const x = -1.1 + i * 0.74; b.box("*metal", 0x8a9496, x, 0.16, 0.435, 0.64, 0.5, 0.02).rod("*metal", 0x2e3639, x - 0.22, 0.58, 0.47, x + 0.22, 0.58, 0.47, 0.014, 5).cyl("*plain", 0x1c2022, x + 0.2, 0.74, 0.43, 0.03, 0.03, 8, 0.03, E); }); for (const [x, r, c] of [[-1, 0.32, 0xb8c2c4], [-0.2, 0.36, 0xa8b2b4], [0.66, 0.28, 0xb8c2c4]]) b.lathe("*metal", c, [[r, 0], [r, r * 1.2], [r * 1.05, r * 1.24], [r * 0.2, r * 1.36], [0, r * 1.36]], x, 0.91, -0.02, 18); b.lathe("*metal", 0x26292b, [[0.2, 0], [0.24, 0.06], [0, 0.03]], 1.2, 0.91, 0.1, 14).rod("*metal", 0x26292b, 1.35, 0.95, 0.2, 1.55, 0.98, 0.42, 0.016, 5); }],
  hood: [0, 0, 0, (b, o) => { const w = o.w || 3; b.loft("*metal", 0xb8c2c4, [[[w / 2, 1.9, 0.95], [w / 2, 1.9, 0.02], [-w / 2, 1.9, 0.02], [-w / 2, 1.9, 0.95]].reverse(), [[w / 2 - 0.5, 2.4, 0.5], [w / 2 - 0.5, 2.4, 0.02], [-w / 2 + 0.5, 2.4, 0.02], [-w / 2 + 0.5, 2.4, 0.5]].reverse()], { crease: 0.9 }); }, "wall"],
  // Shelves to the ceiling. What lies on them is there to be taken, see finds.js.
  bigrack: [2.4, 0.62, 2.5, (b, o) => b.on({ tall: true }, () => {
    const w = o.w || 2.4, n = 5; for (const x of [-1, 0, 1]) for (const z of [-1, 1]) b.box("*metal", 0x4a6470, x * (w / 2), 0, z * 0.28, 0.05, 2.5, 0.05); both((s) => b.bar("*metal", 0x4a6470, s * (w / 2), 0.2, -0.28, s * (w / 2), 2.3, 0.28, 0.02));
    for (let i = 0; i < n; i++) { const y = 0.1 + i * 0.5; b.box("*metal", 0xc8742c, 0, y, 0.28, w, 0.07, 0.03).box("*metal", 0xc8742c, 0, y, -0.28, w, 0.07, 0.03).box("*metal", 0x8a9496, 0, y + 0.055, 0, w - 0.04, 0.02, 0.54); }
  })],
  // Cartons on it, as they came from the factory: every one of them can be taken.
  pallet7: [1.3, 1.1, 1.2, (b) => { for (let i = 0; i < 5; i++) b.box("wood", 0xd0ac80, -0.5 + i * 0.25, 0.1, 0, 0.19, 0.03, 1.05); for (const x of [-0.5, 0, 0.5]) b.box("wood", 0xb08c64, x, 0, 0, 0.09, 0.1, 1.05); }],
  // Guns stand in it side by side, the empty places can be seen.
  armsrack: [3, 0.36, 1.3, (b, o) => {
    const w = o.w || 3, n = Math.round((w - 0.2) / 0.3); b.box("grain", 0x6a4c34, 0, 0, 0, w, 0.16, 0.34).box("grain", 0x7a5a3c, 0, 0.16, -0.14, w, 1.16, 0.05).box("grain", 0x5a4030, 0, 0.92, 0.0, w, 0.07, 0.24).box("grain", 0x5a4030, 0, 1.3, -0.08, w + 0.04, 0.06, 0.18); both((s) => b.box("grain", 0x5a4030, s * (w / 2), 0, 0, 0.06, 1.36, 0.34));
    for (let i = 0; i <= n; i++) b.box("*metal", 0x8a8f8a, -(w - 0.2) / 2 + (i * (w - 0.2)) / n, 0.93, 0.12, 0.025, 0.08, 0.06); b.box("*metal", 0xb89a3c, 0, 1.18, -0.1, 0.5, 0.09, 0.02);
  }],
  // A line across the room, uniforms and sheets on it since the last washing day.
  wash7: [3.4, 0.2, 1.9, (b, o) => {
    const w = o.w || 3.4; both((s) => b.rod("*metal", 0x8a9496, s * w * 0.5, 0, 0, s * w * 0.5, 1.95, 0, 0.03, 6).box("*metal", 0x59656a, s * w * 0.5, 0, 0, 0.5, 0.05, 0.4)); b.rod("plain", 0xd8d4c8, -w / 2, 1.9, 0, w / 2, 1.9, 0, 0.008, 4);
    let x = -w / 2 + 0.3; for (let i = 0; x < w / 2 - 0.5; i++) { const q = [0.92, 0.5, 0.62][i % 3], h = [1.35, 0.8, 1.05][i % 3], c = [0xe4e2d8, 0x5f6b48, 0xb8c8cc, 0x6a7454][(i + (o.k || 0)) % 4]; b.soft("fabric", c, x + q / 2, 1.9 - h, 0.01 + wob(0.03), q, h, 0.06, 0.02, wob(0.05)).soft("fabric", c, x + q / 2, 1.9 - h * 0.7, -0.04, q, h * 0.7, 0.04, 0.02, 0.06); x += q + 0.12; }
  }],
  screen7: [0, 0, 0, (b, o, W) => { const w = o.w || 5; b.box("*metal", DARK, 0, 0.62, 0.03, w + 0.16, 1.66, 0.04).box("plain", 0x9aa09a, 0, 0.7, 0.056, w, 1.5, 0.006); const [X, Z] = W.world(0, 0.8); W.lit(X, Z, () => { b.box("!plain", 0x46505a, 0, 0.7, 0.061, w, 1.5, 0.004); b.box("!plain", 0x8a8c80, -w * 0.12, 0.9, 0.066, w * 0.5, 1.1, 0.003).box("!plain", 0x23282c, -w * 0.2, 0.9, 0.07, w * 0.12, 0.76, 0.003).box("!plain", 0x23282c, w * 0.02, 0.9, 0.07, w * 0.16, 0.62, 0.003).ball("!plain", 0x23282c, -w * 0.2, 1.76, 0.07, 0.14, 0.17, 0.004, 12, 7).ball("!plain", 0x23282c, w * 0.02, 1.62, 0.07, 0.15, 0.17, 0.004, 12, 7).box("!plain", 0x5a5c54, w * 0.32, 0.9, 0.066, w * 0.2, 0.5, 0.003); }); W.screens.push({ x: X, z: Z, l: W.l }); }, "wall"],
  projector: [0.7, 0.8, 1.3, (b, o, W) => { legs(b, "*metal", 0x4a5256, 0.6, 0.6, 0.86, 0.05).box("*metal", 0x6a7476, 0, 0.86, 0, 0.7, 0.04, 0.7).soft("*plain", 0x3c4a44, 0, 0.9, 0.05, 0.36, 0.34, 0.56, 0.04).cyl("*metal", 0x9aa4a6, 0, 1, -0.3, 0.075, 0.2, 12, 0.09, E); W.lit(...W.world(0, 0), () => b.cyl("!plain", 0xfff6d8, 0, 1.02, -0.405, 0.066, 0.02, 12, 0.066, E)); for (const [z, y] of [[-0.12, 1.42], [0.24, 1.36]]) { const [X, Z] = W.world(0, z), g = W.own((q) => { q.ring("*metal", 0xa8b2b4, 0, 0, 0, 0.19, 0.012, 0, 0, E, 18, 4).ring("plain", 0x1a1612, 0, 0, 0, 0.12, 0.05, 0, 0, E, 16, 5); times(3, (i) => q.bar("*metal", 0xa8b2b4, 0, 0, 0, 0, cos(i * 2.094) * 0.19, sin(i * 2.094) * 0.19, 0.02)); }, X, W.batch.base + FLOOR + y, Z, o.turn || 0); g.rotation.order = "YXZ"; spins(W, g, "x", 2.6); } }],
  chairs7: [2.4, 0.6, 0.85, (b, o) => { const n = o.n || 4, w = n * 0.56; times(n, (i) => { const x = (i - (n - 1) / 2) * 0.56, up = (i * 7 + (o.k || 0)) % 3 === 0; b.soft("fabric", 0x8a2f2a, x, 0.44, -0.2, 0.48, 0.5, 0.1, 0.04, -0.14); if (up) b.soft("fabric", 0x7a2824, x, 0.34, -0.06, 0.46, 0.44, 0.08, 0.03, -0.1); else b.soft("fabric", 0x9a3a32, x, 0.36, 0.06, 0.46, 0.1, 0.42, 0.04); }); for (let i = 0; i <= n; i++) b.box("grain", 0x5a3c28, (i - n / 2) * 0.56, 0.1, 0, 0.05, 0.5, 0.46).box("*metal", DARK, (i - n / 2) * 0.56, 0, 0, 0.04, 0.12, 0.3); }],

  // ---------- command ----------
  // The table with the map: light from below, valleys and towns, little flags.
  maptable: [3.8, 2.2, 1, (b, o, W) => {
    b.box("*metal", 0x3c464a, 0, 0, 0, 3.3, 0.78, 1.7).box("*metal", 0x566266, 0, 0.78, 0, 3.8, 0.1, 2.2).box("*plain", 0x26343c, 0, 0.88, 0, 3.5, 0.012, 1.9); hazard(b, 0, 0.8, 1.1, 3.8, 0.012, 0.06);
    W.lit(...W.world(0, 0), () => {
      b.box("!plain", 0x1c5a78, 0, 0.893, 0, 3.46, 0.01, 1.86); for (const [x, z, w, d] of [[-1, -0.3, 1.1, 0.8], [0.4, 0.3, 1.3, 0.9], [1.2, -0.5, 0.7, 0.6]]) b.box("!plain", 0x2f8a7a, x, 0.904, z, w, 0.006, d, 0, wob(0.4)); times(7, (i) => b.box("!plain", 0x59b8d8, 0, 0.911, -0.84 + i * 0.28, 3.4, 0.003, 0.008)); times(12, (i) => b.box("!plain", 0x59b8d8, -1.65 + i * 0.3, 0.911, 0, 0.008, 0.003, 1.8));
      for (const [x, z] of [[-1.2, 0.2], [-0.5, -0.5], [0.3, 0.5], [0.9, -0.2], [1.4, 0.6]]) b.box("!plain", 0xff5030, x, 0.914, z, 0.09, 0.006, 0.09);
    });
    for (const [x, z, c] of [[-1.2, 0.2, RED], [0.3, 0.5, RED], [0.9, -0.2, BLUE], [1.4, 0.6, RED]]) b.rod("*metal", 0xd8d8d0, x, 0.89, z, x, 1.2, z, 0.008, 4).box("*plain", c, x + 0.07, 1.1, z, 0.14, 0.09, 0.008);
    W.lamp(...W.world(0, 1.7).flatMap((v, i) => (i ? [1.35, v] : [v])), 0x58c8f0, 15, 7.5, 0, true); W.lamp(...W.world(-0.4, -1.7).flatMap((v, i) => (i ? [1.35, v] : [v])), 0x58c8f0, 9, 6, 0, true);
  }],
  // A wall of screens. Most of them are dead for ever, a few show snow.
  wallscreens: [0, 0, 0, (b, o, W) => { const n = o.n || 6, w = 1.02, [X, Z] = W.world(0, 0.8); for (let i = 0; i < n; i++) for (let j = 0; j < 2; j++) { const x = (i - (n - 1) / 2) * w, y = 0.88 + j * 0.74, k = (i * 5 + j * 3 + 1) % 4; b.box("*metal", 0x39434a, x, y, 0.09, w - 0.03, 0.71, 0.18).box("*plain", 0x10181c, x, y + 0.05, 0.182, w - 0.15, 0.6, 0.008); if (k === 0) W.lit(X, Z, () => { b.box("!plain", [0x2a5a72, 0x2f6a5a][j], x, y + 0.05, 0.188, w - 0.15, 0.6, 0.004); times(5, (q) => b.box("!plain", 0x7ac8e0, x + wob(0.5), y + 0.12 + q * 0.1, 0.192, 0.16 + rand() * 0.3, 0.02, 0.002)); }); else if (k === 1) b.mark("shards", 0xffffff, x, 0.24, 0.5, 0.5, i, 0.9, 0.02); } b.box("*metal", 0x39434a, 0, 0.76, 0.12, n * w, 0.12, 0.24); W.lamp(...((q) => [q[0], 1.3, q[1]])(W.world(-1.4, 1.2)), 0x5ab8e0, 8, 6, 0.25, true); }, "wall"],
  console7: [2, 0.8, 1.1, (b, o, W) => { const w = o.w || 2; b.box("*metal", 0x46525a, 0, 0, 0, w, 0.72, 0.62).box("*metal", 0x56646c, 0, 0.72, 0.06, w + 0.04, 0.06, 0.8).box("*metal", 0x3c4850, 0, 0.78, -0.2, w, 0.42, 0.24, -0.3); times(Math.round(w / 0.5), (i) => b.box("*plain", 0x10181c, -w / 2 + 0.3 + i * 0.5, 0.86, -0.07, 0.36, 0.26, 0.012, -0.3)); times(Math.round(w * 8), (i) => b.box("*plain", pick([0xc8ccc0, 0x8a2f26, 0xc8a030, 0x3a4a52]), -w / 2 + 0.12 + i * 0.122, 0.785, 0.16 + (i % 3) * 0.09, 0.05, 0.02, 0.05)); leds(b, W, Array.from({ length: Math.round(w * 4) }, (_, i) => [pick([0xff4028, 0x40e0ff, 0x40ff70, 0xffb030]), -w / 2 + 0.16 + i * 0.24, 0.8, 0.42, 0.04, 0.02])); if (o.live) W.lit(...W.world(0, 0.8), () => b.box("!plain", 0x2f7a94, -w / 2 + 0.3, 0.87, -0.062, 0.34, 0.24, 0.012, -0.3)); }],
  server: [0.8, 0.9, 2.1, (b, o, W) => b.on({ tall: true }, () => { b.box("*metal", 0x20282c, 0, 0, 0, 0.78, 2.06, 0.86).box("*metal", 0x39464c, 0, 0.06, 0.435, 0.7, 1.94, 0.01); times(9, (i) => b.box("*metal", i % 2 ? 0x2a3438 : 0x323e44, 0, 0.12 + i * 0.2, 0.442, 0.62, 0.16, 0.012)); leds(b, W, Array.from({ length: 18 }, (_, i) => [rand() < 0.62 ? 0x38ff88 : rand() < 0.6 ? 0x40b8ff : 0xff5030, -0.24 + (i % 2) * 0.1 + (i % 3) * 0.05, 0.17 + Math.floor(i / 2) * 0.2, 0.452, 0.028, 0.028])); })],
  // Glass with something in it that nobody has let out.
  tank7: [1.5, 1.5, 2.4, (b, o, W) => {
    const g = o.hex ?? 0x4af0a0; b.cyl("*metal", 0x3e4a4e, 0, 0, 0, 0.76, 0.42, 26, 0.7).cyl("*metal", 0x3e4a4e, 0, 2.06, 0, 0.68, 0.3, 26, 0.6).ring("*metal", 0x8a9496, 0, 0.42, 0, 0.64, 0.035, 0, 0, 0, 28, 5).ring("*metal", 0x8a9496, 0, 2.06, 0, 0.64, 0.035, 0, 0, 0, 28, 5);
    W.lit(...W.world(0, 0), () => { b.ring("!plain", g, 0, 0.45, 0, 0.56, 0.022, 0, 0, 0, 28, 4).ring("!plain", g, 0, 2.02, 0, 0.56, 0.022, 0, 0, 0, 28, 4).lathe("!plain", [0x123a30, 0x2a1238][o.v || 0], [[0.4, 0.44], [0.44, 1.2], [0.4, 2.04]], 0, 0, 0, 20); times(12, () => b.ball("!plain", 0xb0ffe0, wob(0.8), 0.6 + rand() * 1.3, 0.3 + rand() * 0.2, 0.02 + rand() * 0.02)); });
    // What swims in there: pale, curled up, too long in the arms.
    if (!o.empty) b.on({}, () => { const c = 0xc8c0a8; b.frame(wob(0.1), 1.02, 0.02, 0.35, o.turn2 || 0.4, 0.1, () => { b.ball("*plain", c, 0, 0.62, 0.1, 0.15, 0.17, 0.16, 10, 7).soft("*plain", c, 0, 0.12, 0, 0.36, 0.5, 0.24, 0.1, 0.35); both((s) => b.rod("*plain", c, s * 0.2, 0.5, 0.04, s * 0.3, 0.1, 0.26, 0.045, 6).rod("*plain", c, s * 0.3, 0.1, 0.26, s * 0.12, -0.28, 0.32, 0.036, 6).rod("*plain", c, s * 0.1, 0.12, 0, s * 0.16, -0.12, 0.34, 0.07, 6).rod("*plain", c, s * 0.16, -0.12, 0.34, s * 0.12, -0.5, 0.1, 0.05, 6)); }); });
    const n = 14; for (let i = 0; i < n; i++) { const a = (i / n) * 2 * P, q = ((i + 1) / n) * 2 * P; b.pane(o.v ? 0xc8a0f0 : 0x9af0d0, 0.2, [[sin(a) * 0.62, 0.42, cos(a) * 0.62], [sin(q) * 0.62, 0.42, cos(q) * 0.62], [sin(q) * 0.62, 2.06, cos(q) * 0.62], [sin(a) * 0.62, 2.06, cos(a) * 0.62]]); }
    if (o.empty) b.mark("shards", 0xffffff, 0.3, 1, 1.5, 1.5, 1, 1, 0.02).geo("*plain", 0x1c3a30, disc(), 0.2, 0.006, 1.1, [0.9, 1, 0.6]);
    W.lamp(...((q) => [q[0], 1.2, q[1]])(W.world(0.2, 1.3)), o.v ? 0xb070ff : g, 11, 5.5, 0, true);
  }],
  // Where a canister stands: the canister itself comes and goes, see finds.js.
  jerry: [0.5, 0.36, 0.5, (b) => b.box("wood", 0xb89468, 0, 0, 0, 0.6, 0.03, 0.4).mark("oil", 0xffffff, 0.1, 0.2, 0.9, 0.9, 1, 0.7, 0.015)],
  // The frame around the door of the vault.
  vaultframe: [0, 0, 0, (b, o) => { b.ring("*metal", 0x7a868a, 0, 1.2, 0.1, 1.33, 0.13, E, 0, 0, 36, 7); times(16, (i) => { const a = (i / 16) * 2 * P; b.cyl("*metal", 0xc8d0d2, cos(a) * 1.33, 1.2 + sin(a) * 1.33 - 0.03, 0.22, 0.05, 0.05, 8, 0.05, E); }); hazard(b, 0, FLOOR + 0.004, 0.5, 2.9, 0.14, 0.006); }, "wall"],
  hoist7: [0, 0, 0, (b, o, W) => { b.box("*metal", 0x6a767a, 0, 0, 0.04, 2.1, 2.42, 0.1).box("plain", 0x0c1012, 0, FLOOR, 0.085, 1.5, 2.06, 0.03); both((s) => { b.box("*metal", 0xa8b2b4, s * 0.38, FLOOR, 0.11, 0.74, 2.04, 0.03); hazard(b, s * 0.38, FLOOR + 0.9, 0.13, 0.72, 0.008, 0.1); }); b.box("plain", 0x101416, 0, 2.2, 0.1, 0.7, 0.18, 0.02).box("*metal", 0x3a4245, 1.2, 1, 0.05, 0.18, 0.34, 0.06); const [X, Z] = W.world(0, 0.6); W.lit(X, Z, () => { b.box("!plain", 0xff8030, 0, 2.23, 0.113, 0.14, 0.12, 0.006).cyl("!plain", 0xffb050, 1.2, 1.2, 0.085, 0.032, 0.02, 9, 0.032, E); }); }, "wall"],
  // tall: whoever stands behind it can be seen through it.
  pillar: [0.6, 0.6, 2.6, (b, o) => b.on({ tall: true }, () => b.box("concrete", 0xb4b8b8, 0, 0, 0, 0.56, 2.72, 0.56).box("*plain", 0x37474f, 0, FLOOR - 0.1, 0, 0.58, 1.2, 0.58).box("*plain", YELLOW, 0, 1.1, 0, 0.585, 0.05, 0.585))],
  chart7: [0, 0, 0, (b, o) => b.box("grain", 0x6a4c34, 0, 0.95, 0.02, (o.w || 1.8) + 0.1, 1.26, 0.03).box("plain", 0xd8d2b4, 0, 1, 0.037, o.w || 1.8, 1.16, 0.006).box("plain", 0x7a9a78, -0.3, 1.2, 0.041, 0.7, 0.6, 0.002).box("plain", 0x6a94a8, 0.5, 1.1, 0.041, 0.4, 0.8, 0.002).bar("plain", RED, -0.6, 1.3, 0.043, 0.6, 1.8, 0.043, 0.004, 0.016).smear("star5", RED, -0.6, 1.2, 0.045, 0.16, 0.16), "wall"],
  rocketbox: [1.7, 0.6, 0.7, (b) => { b.box("wood", OLIVE, 0, 0, 0, 1.7, 0.5, 0.56).box("wood", 0x545f40, 0, 0.5, 0, 1.74, 0.07, 0.6); both((s) => b.box("wood", 0x545f40, s * 0.6, 0, 0, 0.09, 0.56, 0.6).rod("fabric", 0xb8a070, s * 0.88, 0.3, -0.14, s * 0.88, 0.3, 0.14, 0.02, 5)); b.smear("star5", 0xd8d0b0, 0, 0.12, 0.285, 0.26, 0.26, 0, 0.8); }],

  // ---------- those who stayed ----------
  // An officer on his back, the card in his hand.
  fallen: [0, 0, 0, (b, o) => {
    const c = o.coat ?? 0x4c5a44, k = 0x2a2c28, skin = 0xa8a890; b.mark("blood", 0xffffff, -0.1, 0.1, 1.5, 1.5, 1, 0.9);
    b.soft("fabric", c, 0, 0.02, 0, 0.5, 0.22, 0.72, 0.09).soft("fabric", c, 0, 0.02, 0.42, 0.56, 0.16, 0.5, 0.06, 0, 0.06).box("plain", 0x5a4430, 0, 0.1, 0.24, 0.52, 0.15, 0.07).box("*metal", 0xd8b050, 0, 0.2, 0.24, 0.08, 0.06, 0.05); both((s) => b.box("*plain", 0xd8b050, s * 0.17, 0.235, -0.28, 0.12, 0.012, 0.16));
    b.ball("plain", skin, 0.02, 0.16, -0.54, 0.12, 0.13, 0.14, 11, 7).cyl("*plain", 0x3c4a38, 0.34, 0, -0.84, 0.16, 0.07, 16, 0.19).cyl("*plain", RED, 0.34, 0.03, -0.84, 0.168, 0.025, 16);
    b.soft("fabric", 0x3a4436, -0.13, 0.03, 0.96, 0.2, 0.17, 0.62, 0.06, 0, -0.08).soft("fabric", 0x3a4436, 0.15, 0.03, 0.94, 0.2, 0.17, 0.6, 0.06, 0, 0.2); b.soft("plain", k, -0.16, 0.01, 1.32, 0.13, 0.22, 0.2, 0.04).soft("plain", k, 0.24, 0.01, 1.28, 0.13, 0.22, 0.2, 0.04);
    b.rod("fabric", c, 0.25, 0.14, -0.26, 0.62, 0.07, -0.02, 0.075, 8).rod("fabric", c, 0.62, 0.07, -0.02, 0.78, 0.06, 0.36, 0.062, 8).ball("plain", skin, 0.8, 0.06, 0.46, 0.05, 0.035, 0.07, 8, 5); b.rod("fabric", c, -0.25, 0.14, -0.26, -0.5, 0.07, 0.12, 0.075, 8).ball("plain", skin, -0.52, 0.06, 0.2, 0.05, 0.035, 0.06, 8, 5);
  }],
  // He sat down in the first row and watched the film to its end, many times.
  sitter: [0, 0, 0, (b, o) => {
    const c = 0x54604a, skin = 0x9aa088, k = 0x24262a; b.soft("fabric", c, 0, 0.5, -0.06, 0.46, 0.62, 0.26, 0.1, -0.1).box("plain", 0x5a4430, 0, 0.56, -0.04, 0.48, 0.07, 0.3); both((s) => { b.soft("fabric", 0x3a4436, s * 0.12, 0.44, 0.2, 0.18, 0.17, 0.5, 0.06).rod("fabric", 0x3a4436, s * 0.12, 0.5, 0.42, s * 0.14, 0.12, 0.5, 0.08, 8).soft("plain", k, s * 0.14, 0, 0.56, 0.13, 0.14, 0.28, 0.04).rod("fabric", c, s * 0.24, 0.98, -0.08, s * 0.32, 0.66, 0.04, 0.072, 8).rod("fabric", c, s * 0.32, 0.66, 0.04, s * 0.27, 0.62, 0.32, 0.06, 8).ball("plain", skin, s * 0.27, 0.62, 0.38, 0.05, 0.05, 0.06, 8, 5); });
    b.frame(0.02, 1.12, -0.08, 0.35, 0, 0.3, () => b.ball("plain", skin, 0, 0.16, 0, 0.115, 0.14, 0.13, 11, 7).cyl("*plain", 0x3c4a38, 0, 0.24, 0, 0.15, 0.07, 16, 0.18).cyl("*plain", RED, 0, 0.255, 0, 0.158, 0.025, 16).box("plain", k, 0, 0.25, 0.13, 0.2, 0.015, 0.1, 0.2));
  }],

  // ---------- above ----------
  // Where the air comes from: a mushroom of concrete that breathes.
  shaft7: [1.8, 1.8, 2.4, (b, o, W) => { b.lathe("concrete", 0xc8c6bc, [[0.86, 0], [0.78, 0.16], [0.74, 1.45], [0.8, 1.5]], 0, 0, 0, 18); times(12, (i) => { const a = (i / 12) * 2 * P; b.box("*metal", 0x5a5c54, sin(a) * 0.66, 1.5, cos(a) * 0.66, 0.05, 0.42, 0.05, 0, a); }); b.cyl("plain", 0x0e1112, 0, 1.5, 0, 0.56, 0.4, 14).on({ tall: true }, () => b.lathe("concrete", 0xb4b2a8, [[1.04, 1.9], [1.06, 2.02], [0.7, 2.26], [0, 2.34]], 0, 0, 0, 20)).mark("moss", 0xffffff, 0.2, 0.9, 1.6, 1.2, 0, 0.8, 0.02); const [X, Z] = W.world(0, 0); W.vents.push({ x: X, y: 2.2, z: Z, l: 0, wide: 0.8, much: 2.2 }); }],
  mast7: [1.5, 1.5, 9, (b, o, W) => { b.box("concrete", 0xb8b6ac, 0, 0, 0, 1.5, 0.24, 1.5).on({ tall: true }, () => { const H = 9.5; both((i) => both((j) => b.rod("*metal", 0xb0503c, i * 0.52, 0.2, j * 0.52, i * 0.1, H, j * 0.1, 0.045, 5))); times(9, (i) => { const y = 0.6 + i, r = 0.52 - (0.42 * y) / H, q = 0.52 - (0.42 * (y + 1)) / H, c = i % 2 ? 0xd8d4c8 : 0xb0503c; both((s) => { b.bar("*metal", c, -r, y, s * r, q, y + 1, s * q, 0.03).bar("*metal", c, s * r, y, r, s * q, y + 1, -q, 0.03); }); }); b.rod("*metal", 0xc8c8c0, 0, H, 0, 0, H + 1.4, 0, 0.03, 5).ball("!plain", 0xff3018, 0, H + 1.45, 0, 0.13); }); const [X, Z] = W.world(0, 0); W.lamp(X + 0.4, 3.2, Z + 0.8, 0xff3a20, 7, 7, 0.9); }],
  liftbox: [2.6, 2.2, 2.6, (b, o, W) => { b.box("concrete", 0xc0beb4, 0, 0, 0, 2.6, 2.6, 2.2).on({ tall: true }, () => b.box("concrete", 0xa8a69c, 0, 2.6, 0, 2.9, 0.2, 2.5).mark("moss", 0xffffff, 0.3, 0.2, 2, 1.8, 1, 0.8, 2.82)); b.frame(0, 0, 1.1, 0, 0, 0, () => CASEMATE.hoist7[3](b, o, { ...W, lit: (x, z, draw) => draw() })); b.smear("hoist2", 0x2c302c, -0.02, 2.44, 1.21, 0.5, 0.14); }],
};
// What the hospital, the houses and the yards have in common with this place.
const LENT = ["blood", "mains", "pipes", "poster", "tag", "mess", "overturned", "ceiling", "spill", "radio", "cubicle", "mattress", "truck", "linen", "basket", "gunrack", "cap"];
for (const k of LENT) if (hospital.things[k]) CASEMATE[k] = hospital.things[k];
export const THINGS = CASEMATE;
let flat = null;
const disc = () => (flat ??= new T.CircleGeometry(1, 22).rotateX(-E));
export { hazard, Batch, PROPS, YARD, goods };
