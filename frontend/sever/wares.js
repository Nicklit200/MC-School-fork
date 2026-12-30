// What stands in the shops of the trading city: signs of light, glass cases, dummies, a wall of screens, a plush bear as tall as
// a door, a toy railway that has never stopped. Every one is drawn around the origin with its front to the south, like
// everything in props.js. What stands in the hall, before the house and on its roof is in plaza.js.
import * as T from "three";
import { rand } from "./dice.js";
import { FLOOR } from "./houses.js";
import { kit } from "./props.js";
import { write, span } from "./letters.js";

const P = Math.PI, E = P / 2, { sin, cos, round } = Math, { pick, wob, legs, goods, wheel, book } = kit, both = (fn) => { fn(-1); fn(1); }, times = (n, fn) => { for (let i = 0; i < n; i++) fn(i); };
export const CHROME = 0xb8c2c6, STEEL = 0x6a767c, DARK = 0x22282c, WHITE = 0xf0f0ea, GOLD = 0xe8b43c;
// The colour of a sign without current.
const tint = new T.Color();
export const dull = (hex, k = 0.34) => [].concat(hex).map((h) => tint.setHex(h).multiplyScalar(k).getHex());
// Glows only with current: grey letters, and the same ones a little before them.
const neon = (b, W, text, o, x = 0, z = 0.5) => { write(b, text, { ...o, m: "*plain", hex: dull(o.hex) }); W.lit(...W.world(x, z), () => write(b, text, { ...o, z: (o.z || 0) + 0.02 })); };
// A trolley: what he pushes who works here, and what flies at the hero. A few sheets of wire do for the basket.
export function trolley(b, o = {}) {
  const c = o.hex ?? 0xc2cace, red = o.grip ?? 0xc83a2c;
  for (const s of [-1, 1]) b.card("mesh", c, s * 0.24, 0.44, 0.02, 0.8, 0.46, E).rod("*metal", c, s * 0.24, 0.9, -0.42, s * 0.22, 0.94, 0.4, 0.013, 4).rod("*metal", c, s * 0.24, 0.16, -0.4, s * 0.24, 1, -0.5, 0.015, 4).rod("*metal", c, s * 0.24, 0.18, -0.38, s * 0.2, 0.2, 0.42, 0.014, 4);
  b.card("mesh", c, 0, 0.44, 0.42, 0.46, 0.46).card("mesh", c, 0, 0.44, 0, 0.48, 0.82, 0, { lean: -E }).box("*plain", red, 0, 0.985, -0.5, 0.56, 0.045, 0.045);
  for (const s of [-1, 1]) for (const z of [-0.36, 0.38]) b.cyl("plain", 0x1c1e20, s * 0.22, 0.02, z, 0.07, 0.04, 7, 0.07, 0, 0, E);
  if (o.full) b.box("plain", 0xc49a6a, -0.03, 0.47, 0.12, 0.32, 0.26, 0.26, 0, 0.2).box("*plain", pick([0xd86a4a, 0x4a8ab0, 0x6aa04a]), 0.06, 0.47, -0.18, 0.24, 0.2, 0.2, 0, -0.3);
}
// A word that lies on the floor.
const floorword = (b, text, hex, h, z = 0, y = 0.014) => b.frame(0, y, z + h / 2, -E, 0, 0, () => write(b, text, { h, d: 0.012, t: h * 0.16, m: "plain", hex }));
// The snow on the screens: one small picture for all of them, put somewhere else at every turn.
let snow = null;
function noise() {
  if (snow) return snow;
  const n = 96, d = new Uint8Array(n * n * 4);
  for (let i = 0; i < n * n; i++) { const v = 40 + Math.random() ** 1.5 * 215; d.set([v * 0.86, v * 0.95, v, 255], i * 4); }
  snow = new T.DataTexture(d, n, n);
  Object.assign(snow, { wrapS: T.RepeatWrapping, wrapT: T.RepeatWrapping, magFilter: T.LinearFilter, needsUpdate: true });
  return snow;
}

export const WARES = {
  // ---------- signs ----------
  // Over the way into a shop: a board, the name in letters of light. y: its lower edge.
  front: [0, 0, 0, (b, o, W) => {
    const h = o.h ?? 0.52, w = o.w ?? span(o.text) * h + 0.8, y = o.y ?? 2.5;
    b.box("*plain", o.board ?? 0x1a1e22, 0, y, 0.08, w, h + 0.26, 0.16).box("*metal", o.trim ?? CHROME, 0, y - 0.03, 0.09, w + 0.06, 0.04, 0.2).box("*metal", o.trim ?? CHROME, 0, y + h + 0.25, 0.09, w + 0.06, 0.04, 0.2);
    neon(b, W, o.text, { x: o.dx || 0, y: y + 0.13, z: 0.17, h, hex: o.hex, each: o.each });
  }, "wall"],
  // The same on two chains, over the head of whoever comes: for shops whose front one does not see from here.
  hang: [0, 0, 0, (b, o, W) => b.on({ tall: true }, () => {
    const h = o.h ?? 0.42, w = o.w ?? span(o.text) * h + 0.5, y = o.y ?? 2.3;
    both((s) => b.rod("*metal", 0x3a4245, s * w * 0.4, y + h + 0.2, 0, s * w * 0.4, y + h + 1, 0, 0.009, 3)); b.box("*plain", o.board ?? 0x1a1e22, 0, y, 0, w, h + 0.2, 0.09).box("*metal", o.trim ?? CHROME, 0, y - 0.025, 0, w + 0.05, 0.03, 0.12);
    for (const t of o.two ? [0, P] : [0]) b.frame(0, 0, 0, 0, t, 0, () => neon(b, W, o.text, { y: y + 0.1, z: 0.055, h, hex: o.hex, d: 0.03 }));
  })],
  // A carpet before the door, in the colours of the shop, its name woven into it.
  welcome: [0, 0, 0, (b, o) => { const w = o.w || 3, d = o.d || 1.2; b.box("fabric", o.edge ?? 0x20262a, 0, 0, 0, w, 0.014, d).box("fabric", o.hex, 0, 0.002, 0, w - 0.18, 0.016, d - 0.18); if (o.text) b.frame(0, 0, 0, 0, o.flip ? P : 0, 0, () => floorword(b, o.text, o.ink ?? WHITE, Math.min(d * 0.5, ((w - 0.6) / span(o.text))), 0, 0.022)); }],
  // Flat colours on the floor: stripes, courts, plates of foam.
  strip: [0, 0, 0, (b, o) => b.box("*plain", o.hex, 0, 0.001, 0, o.w || 1, 0.008, o.d || 1)],
  glowstrip: [0, 0, 0, (b, o, W) => { const l = o.l || 3; b.box("*plain", 0x2a3034, 0, 0.001, 0, l, 0.012, 0.1); W.lit(...W.world(0, 0), () => b.box("!plain", o.hex ?? 0x3ad8f0, 0, 0.004, 0, l - 0.04, 0.013, 0.05)); }],
  // The green man over the way out has a battery of his own.
  exit8: [0, 0, 0, (b, o, W) => { const y = o.y ?? 2.12; b.box("*metal", 0x39413f, 0, y, 0.05, 0.66, 0.26, 0.08).box("!plain", 0x1f9a50, 0, y + 0.02, 0.092, 0.6, 0.2, 0.006); write(b, "ВЫХОД", { y: y + 0.065, z: 0.1, h: 0.1, d: 0.006, hex: 0xe8fff0 }); const [X, Z] = W.world(0, 0.5); if (o.light !== 0) W.lamp(X, y - 0.1, Z, 0x3ae080, 5, 4.5); }, "wall"],

  // ---------- the supermarket ----------
  // Fruit on sloping boards. Most of it is long past its days.
  fruits: [2.6, 1.2, 1.1, (b) => {
    legs(b, "wood", 0xb08a5c, 2.5, 1, 0.4, 0.08).box("wood", 0xc8a06c, 0, 0.36, 0.06, 2.6, 0.06, 1.2, 0.38);
    times(6, (i) => { const x = -0.86 + (i % 3) * 0.86, back = i > 2, z = back ? -0.24 : 0.36, y = back ? 0.62 : 0.39; b.frame(x, y, z, 0.38, 0, 0, () => { b.box("wood", 0xe0bc88, 0, 0, 0, 0.8, 0.12, 0.54).box("plain", 0x4a3a28, 0, 0.1, 0, 0.72, 0.03, 0.46); const k = ["cabbage", "tomato", "cabbage"][i % 3]; if (i === 1 || i === 5) times(9, (j) => b.ball("*plain", pick([0xe07a22, 0xc89030, 0x8a6a2c]), -0.24 + (j % 3) * 0.24, 0.16, -0.14 + ((j / 3) | 0) * 0.14, 0.085, 0.075, 0.085, 6, 4)); else times(5, () => b.card(k, pick([0xf0f0d0, 0xb8a878, 0xd0c890]), wob(0.5), 0.14, 0.14 + wob(0.2), 0.36, 0.34, rand() * 6, { lean: -1.3, up: 0.8 })); }); });
    b.box("*plain", 0x3a8a4a, 0, 0.98, -0.56, 2.6, 0.24, 0.05); both((s) => b.box("wood", 0xb08a5c, s * 1.24, 0, -0.56, 0.07, 1.2, 0.07));
  }],
  // Trolleys, one pushed into the other.
  trolleys: [0.6, 2.4, 1, (b, o) => { const n = o.n || 6, l = 0.95 + (n - 1) * 0.24; times(n, (i) => b.frame(0, 0, l / 2 - 0.47 - i * 0.24, 0, 0, 0, () => trolley(b, { hex: i % 3 ? 0xc2cace : 0xaeb8bc }))); }],
  trolley8: [0.55, 0.95, 1, (b, o) => trolley(b, o)],
  // On its side since somebody has let go of it.
  fallen8: [0.95, 0.95, 0.6, (b, o) => { b.frame(0, 0.3, 0, 0, 0, E, () => b.frame(0, -0.5, 0, 0, 0, 0, () => trolley(b, {}))); times(4, (i) => b.cyl("*metal", pick([0xb8512a, 0xc8862c, 0x3f5f3a]), 0.4 + wob(0.5), 0.02, wob(0.9), 0.055, 0.13, 7, 0.055, E, rand() * 6)); }],
  // A tower of tins that somebody was proud of.
  tower8: [1.2, 1.2, 1.3, (b) => { let y = 0; for (let k = 4; k; k--) { times(k * k, (i) => { if (rand() < 0.1 && k < 3) return; b.cyl(i % 2 ? "*plain" : "*plain", (i + k) % 3 ? 0xd84a34 : 0xf0c040, ((i % k) - (k - 1) / 2) * 0.27, y, (((i / k) | 0) - (k - 1) / 2) * 0.27, 0.12, 0.27, 7); }); y += 0.275; } }],

  // ---------- gold ----------
  // Glass on dark wood, velvet under it. What lies there is there to be taken, see finds.js.
  vitrine: [1.7, 0.66, 1, (b, o, W) => {
    const w = o.w || 1.7, c = o.hex ?? 0x3a2018; b.box("*grain", c, 0, 0.06, 0, w, 0.66, 0.6).box("*plain", 0x100c0a, 0, 0, 0, w - 0.1, 0.07, 0.5).box("*metal", GOLD, 0, 0.7, 0, w + 0.03, 0.035, 0.63).box("fabric", o.velvet ?? 0x6a1420, 0, 0.735, 0, w - 0.06, 0.012, 0.56);
    b.pane(0xd8eef0, 0.16, [[-w / 2, 1, 0.3], [w / 2, 1, 0.3], [w / 2, 1, -0.3], [-w / 2, 1, -0.3]]).glass(0, 0.74, 0.3, w, 0.26, 0, 0xd8eef0, 0.16).glass(0, 0.74, -0.3, w, 0.26, 0, 0xd8eef0, 0.1);
    for (const x of [-1, 1]) for (const z of [-1, 1]) b.box("*metal", GOLD, x * (w / 2 - 0.01), 0.735, z * 0.295, 0.025, 0.27, 0.025);
    W.lit(...W.world(0, 0), () => b.box("!plain", 0xfff0c8, 0, 0.975, -0.27, w - 0.1, 0.015, 0.03));
  }],
  // A neck of velvet with a chain around it.
  bust: [0.4, 0.4, 1.5, (b, o) => { b.cyl("*grain", 0x3a2018, 0, 0, 0, 0.17, 0.9, 10, 0.12).soft("fabric", o.hex ?? 0x201418, 0, 0.9, 0, 0.36, 0.34, 0.2, 0.09).cyl("fabric", o.hex ?? 0x201418, 0, 1.2, 0, 0.07, 0.2, 9, 0.06).ring("*metal", GOLD, 0, 1.2, 0.05, 0.12, 0.014, 0.9, 0, 0, 16, 4).ball("!plain", o.gem ?? 0x3aa0e8, 0, 1.08, 0.13, 0.03, 0.04, 0.02, 6, 4); }],
  chandelier: [0, 0, 0, (b, o, W) => b.on({ tall: true }, () => { const y = o.y ?? 2.35; b.rod("*metal", GOLD, 0, y + 0.1, 0, 0, y + 0.9, 0, 0.012, 4).ring("*metal", GOLD, 0, y, 0, 0.42, 0.02, 0, 0, 0, 20, 4); times(8, (i) => { const a = i * 0.785; b.rod("*metal", GOLD, 0, y + 0.2, 0, sin(a) * 0.42, y, cos(a) * 0.42, 0.01, 3).cyl("*plain", 0xe8e0c8, sin(a) * 0.42, y, cos(a) * 0.42, 0.025, 0.09, 5); }); const [X, Z] = W.world(0, 0); W.lit(X, Z, () => times(8, (i) => b.ball("!plain", 0xffe0a0, sin(i * 0.785) * 0.42, y + 0.13, cos(i * 0.785) * 0.42, 0.035, 0.05, 0.035, 5, 4))); W.lamp(X, y + 0.1, Z, 0xffd890, o.power ?? 20, 8, 0, true); })],

  // ---------- the car show ----------
  // A round stage. The car on it turns as soon as there is current.
  stage8: [5.4, 5.4, 0.3, (b, o, W) => {
    b.cyl("*metal", 0x2a3034, 0, 0, 0, 2.72, 0.2, 40, 2.68).cyl("*plain", 0x14181c, 0, 0.2, 0, 2.5, 0.02, 40).ring("*metal", CHROME, 0, 0.2, 0, 2.6, 0.045, 0, 0, 0, 44, 5); const [X, Z] = W.world(0, 0); W.lit(X, Z, () => b.ring("!plain", o.hex ?? 0xff4a38, 0, 0.09, 0, 2.735, 0.028, 0, 0, 0, 44, 4)); times(8, (i) => b.box("*metal", 0x3a4248, sin(i * 0.785) * 1.2, 0.215, cos(i * 0.785) * 1.2, 0.05, 0.012, 2.3, 0, i * 0.785));
    const car = W.own((q) => W.draw("car", q, { kind: "sedan", hex: o.paint ?? 0xc01c14, leaves: 0 }), X, W.batch.base + FLOOR + 0.23, Z, 0.7); W.movers.push((t, dt) => { if (car.visible && W.grid.on) car.rotation.y += dt * 0.22; });
  }],
  // Rims and tyres on the wall.
  rims: [0, 0, 0, (b, o) => { const n = o.n || 4; b.box("*plain", 0x2a3034, 0, 0.5, 0.02, n * 0.74, 1.9, 0.04); times(n * 2, (i) => { const x = ((i % n) - (n - 1) / 2) * 0.72, y = 0.98 + ((i / n) | 0) * 0.86, c = [CHROME, 0x3a3e42, GOLD, 0xd84a34][i % 4]; b.ring("plain", 0x17181a, x, y, 0.13, 0.27, 0.075, E, 0, 0, 16, 5).ring("*metal", c, x, y, 0.16, 0.19, 0.02, E, 0, 0, 14, 4); times(5, (k) => b.bar("*metal", c, x, y, 0.17, x + sin(k * 1.257) * 0.19, y + cos(k * 1.257) * 0.19, 0.17, 0.03)); }); }, "wall"],
  // A motor on a stand, all of it to be seen.
  motor8: [1, 0.8, 1.3, (b) => { b.box("*metal", 0xc83a2c, 0, 0, 0, 0.9, 0.08, 0.7).box("*metal", 0xc83a2c, -0.34, 0.08, 0, 0.1, 0.6, 0.1).box("*metal", 0xc83a2c, 0.34, 0.08, 0, 0.1, 0.6, 0.1).soft("*metal", 0x8a9296, 0, 0.5, 0, 0.7, 0.4, 0.5, 0.05); both((s) => b.frame(0, 0.86, s * 0.14, s * 0.5, 0, 0, () => { b.box("*metal", 0xb03a2a, 0, 0, 0, 0.62, 0.14, 0.2); times(4, (i) => b.rod("*metal", CHROME, -0.23 + i * 0.155, 0.02, s * 0.1, -0.23 + i * 0.155, -0.26, s * 0.24, 0.03, 5)); })); b.cyl("*metal", CHROME, 0, 1.02, 0, 0.17, 0.1, 14, 0.19).ring("plain", 0x15181a, -0.4, 0.68, 0, 0.13, 0.02, 0, 0, E, 12, 4).ring("*metal", 0x4a5256, 0.42, 0.62, 0, 0.17, 0.03, 0, 0, E, 14, 4); }],
  // The mechanic's drawings are pinned to it.
  scheme8: [0, 0, 0, (b, o) => { b.box("*metal", 0x8a9296, 0, 0.96, 0.02, 1.7, 1.1, 0.03).box("*plain", 0x2a5fa4, 0, 1, 0.038, 1.6, 1.02, 0.004); for (const [x1, y1, x2, y2] of [[-0.6, 1.2, 0.5, 1.2], [-0.6, 1.2, -0.62, 1.44], [-0.62, 1.44, -0.2, 1.5], [-0.2, 1.5, 0, 1.76], [0, 1.76, 0.4, 1.76], [0.4, 1.76, 0.5, 1.46], [0.5, 1.46, 0.5, 1.2]]) b.bar("!plain", 0x9ac8f0, x1, y1, 0.044, x2, y2, 0.044, 0.004, 0.018); for (const x of [-0.34, 0.26]) b.ring("!plain", 0x9ac8f0, x, 1.2, 0.045, 0.12, 0.009, E, 0, 0, 14, 3); }, "wall"],

  // ---------- electronics ----------
  // Three rows of screens, as wide as the shop. They run on a battery of their own: snow, and nobody looks away.
  tvwall: [0, 0, 0, (b, o, W) => {
    const w = o.w || 9, n = round(w / 1.18), h = 0.76, y0 = o.y ?? 0.66, on = [], base = W.batch.base + FLOOR; b.box("*plain", 0x101418, 0, 0.05, 0.05, w + 0.2, 3.12, 0.1).box("*metal", 0x39434a, 0, y0 - 0.1, 0.13, w + 0.1, 0.05, 0.2).box("*metal", 0x39434a, 0, y0 + 3 * h + 0.02, 0.13, w + 0.1, 0.05, 0.2);
    times(n, (i) => times(3, (j) => { const x = (i - (n - 1) / 2) * (w / n), y = y0 + j * h, k = (i * 7 + j * 5 + 2) % 11; b.box("*metal", 0x242c31, x, y, 0.13, w / n - 0.05, h - 0.05, 0.12).box("*plain", 0x0c1216, x, y + 0.045, 0.193, w / n - 0.15, h - 0.15, 0.006); if (k === 3) { times(6, (q) => b.box("!plain", [0x8a8a80, 0x8a8420, 0x20807a, 0x208a30, 0x8a2070, 0x8a2018][q], x + (q - 2.5) * ((w / n - 0.15) / 6), y + 0.045, 0.198, (w / n - 0.15) / 6, h - 0.15, 0.004)); } else if (k !== 7 && k !== 0) on.push([x, y + 0.045, w / n - 0.15, h - 0.15, k]); }));
    // One drawing for all that show snow.
    const pos = [], uv = [], idx = [], tone = []; on.forEach(([x, y, q, r, k], i) => { const u = k * 0.37, v = i * 0.23, s = 0.4 + (k % 3) * 0.14, c = [0.5, 0.62, 0.42, 0.7][k % 4]; for (const [a, d] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { pos.push(x + (a - 0.5) * q, y + d * r, 0); uv.push(u + a * s * 1.3, v + d * s); tone.push(c * 0.82, c * 0.95, c * 1.12); } idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3); });
    const g = new T.BufferGeometry(); for (const [k, l, m] of [["position", pos, 3], ["uv", uv, 2], ["color", tone, 3]]) g.setAttribute(k, new T.Float32BufferAttribute(l, m)); g.setIndex(idx);
    const tex = noise(), [X, Z] = W.world(0, 0.2), m = W.own(new T.Mesh(g, new T.MeshBasicMaterial({ map: tex, vertexColors: true, fog: false })), X, base, Z, o.turn || 0); W.screens8 = m;
    W.junk.push({ material: { dispose() { g.dispose(); m.material.dispose(); } } });
    const [LX, LZ] = W.world(-w * 0.24, 1.5), [RX, RZ] = W.world(w * 0.24, 1.5), c = cos(o.turn || 0), s = sin(o.turn || 0); W.lamp(LX, 1.7, LZ, 0x86b8ff, 17, 8.5, 0.5); W.lamp(RX, 1.5, RZ, 0x9ac4ff, 17, 8.5, 0.6);
    // Whoever stands behind the wall sees nothing of it.
    let next = 0; W.movers.push((t, dt, hero) => { m.visible = !(hero.l || 0) && (hero.x - X) * s + (hero.z - Z) * c > -0.35; if (m.visible && (next -= dt) < 0) { next = 0.05; tex.offset.set(Math.random(), Math.random()); } });
  }, "wall"],
  gadgets: [2, 0.9, 0.86, (b, o, W) => { const w = o.w || 2; b.box("*plain", WHITE, 0, 0.78, 0, w, 0.07, 0.9); both((s) => b.box("*plain", 0xd0d4d4, s * (w / 2 - 0.2), 0, 0, 0.08, 0.78, 0.7)); times(round(w / 0.42), (i) => { const x = -w / 2 + 0.26 + i * 0.42; for (const z of [0.24, -0.2]) { if (rand() < 0.3) continue; b.box("*plain", 0x1a1e22, x, 0.85, z, 0.13, 0.02, 0.22, 0.35, wob(0.3)); } }); W.lit(...W.world(0, 0), () => times(round(w / 0.42), (i) => i % 2 && b.box("!plain", 0x3aa0c8, -w / 2 + 0.26 + i * 0.42, 0.875, 0.24, 0.1, 0.006, 0.18, 0.35))); }],
  // Old computers on a long table, chairs before them.
  arcade: [0.8, 0.8, 1.8, (b, o, W) => { const c = o.hex ?? 0x3a3ab0; b.loft("*plain", c, [-0.36, 0.36].map((x) => [[x, 0, -0.36], [x, 0, 0.3], [x, 0.85, 0.34], [x, 0.95, 0.1], [x, 1.45, -0.02], [x, 1.8, 0.16], [x, 1.8, -0.36]]), { crease: 0.95 }).box("*plain", 0x10141a, 0, 0.98, 0.075, 0.6, 0.46, 0.02, -0.22).box("*plain", DARK, 0, 0.86, 0.22, 0.66, 0.04, 0.24, 0.3).ball("*plain", 0xd83a2c, -0.16, 0.95, 0.22, 0.035, 0.035, 0.035, 6, 4); times(3, (i) => b.cyl("*plain", [0xf0c040, 0x3ac870, 0x3a8af0][i], 0.04 + i * 0.09, 0.89, 0.22, 0.025, 0.03, 6)); W.lit(...W.world(0, 0), () => { b.box("!plain", o.glow ?? 0x7a3ae0, 0, 1.0, 0.092, 0.54, 0.4, 0.01, -0.22).box("!plain", 0xf0d060, 0, 1.6, 0.13, 0.6, 0.14, 0.02, 0.5); }); }],

  // ---------- clothes ----------
  dummy: [0.5, 0.5, 1.8, (b, o) => {
    const skin = o.skin ?? 0xe8e2d8, top = o.top ?? 0xb8443a, low = o.low ?? 0x2f3a4a, a = o.arm ?? 0.3; b.cyl("*metal", CHROME, 0, 0, 0, 0.24, 0.03, 14).rod("*metal", CHROME, 0, 0.03, -0.12, 0, 0.9, -0.08, 0.016, 5);
    if (o.dress) b.lathe("fabric", top, [[0.27, 0.42], [0.2, 0.72], [0.13, 0.98], [0.17, 1.2], [0.15, 1.36], [0.05, 1.42]], 0, 0, 0, 12, 0, 0, 0, 1, 0.72); else b.soft("fabric", top, 0, 0.92, 0, 0.38, 0.5, 0.22, 0.09).soft("fabric", low, 0, 0.8, 0, 0.34, 0.18, 0.21, 0.07);
    both((s) => { b.rod(o.dress ? "*plain" : "fabric", o.dress ? skin : low, s * 0.09, 0.05, s * 0.03, s * 0.085, 0.84, 0, 0.07, 7, 0.085).rod("fabric", top, s * 0.19, 1.33, 0, s * (0.24 + a * 0.2), 1.06, 0.05, 0.058, 6, 0.05).rod("*plain", skin, s * (0.24 + a * 0.2), 1.06, 0.05, s * (0.2 + a * 0.3), 0.84, 0.16 + a * 0.2, 0.04, 6, 0.032); });
    b.cyl("*plain", skin, 0, 1.4, 0, 0.05, 0.1, 7).ball("*plain", skin, 0, 1.58, 0.01, 0.1, 0.13, 0.115, 9, 7); if (o.hat) b.cyl("fabric", o.hat, 0, 1.64, 0, 0.19, 0.02, 12).lathe("fabric", o.hat, [[0.11, 0], [0.1, 0.1], [0, 0.12]], 0, 1.65, 0, 10);
  }],
  // Whatever was in fashion that year.
  rail: [1.7, 0.6, 1.6, (b, o) => { const w = o.w || 1.7, n = round((w - 0.2) / 0.15), list = o.tones || [0xb8443a, 0x3f6a8a, 0xd8b070, 0x5a7a5c, 0x8a5a8a, 0xe8e0d0, 0x2f3438]; both((s) => b.rod("*metal", CHROME, s * w * 0.5, 0, 0, s * w * 0.5, 1.56, 0, 0.02, 6).box("*metal", CHROME, s * w * 0.5, 0, 0, 0.04, 0.03, 0.56)); b.rod("*metal", CHROME, -w / 2, 1.55, 0, w / 2, 1.55, 0, 0.016, 5); times(n, (i) => { if (rand() < 0.16) return; const h = 0.62 + ((i * 7) % 5) * 0.1; b.soft("fabric", list[(i * 3 + (o.k || 0)) % list.length], -w / 2 + 0.14 + i * 0.15, 1.5 - h, wob(0.05), 0.09, h, 0.46, 0.035, 0, wob(0.16)); }); }],
  // A table with folded things. They are there to be taken.
  folded: [1.8, 0.9, 0.8, (b, o) => { const w = o.w || 1.8; legs(b, "grain", o.hex ?? 0xc8a070, w - 0.06, 0.84, 0.72, 0.07).box("grain", o.hex ?? 0xc8a070, 0, 0.72, 0, w, 0.05, 0.9).box("grain", o.hex ?? 0xc8a070, 0, 0.24, 0, w - 0.1, 0.03, 0.76); times(round(w / 0.42), (i) => b.soft("fabric", pick([0xb8443a, 0x3f6a8a, 0xd8b070, 0x5a7a5c, 0xe8e0d0]), -w / 2 + 0.26 + i * 0.42, 0.27, 0, 0.34, 0.14, 0.5, 0.03)); }],
  cabin: [1.15, 1.1, 2.1, (b, o) => { const c = o.hex ?? 0xe8d8c8; both((s) => b.box("*plain", c, s * 0.56, 0, 0, 0.05, 2.05, 1.05)); b.box("*plain", c, 0, 0, -0.5, 1.15, 2.05, 0.05).box("*plain", 0xa8c2c8, 0, 0.5, -0.47, 0.6, 1.3, 0.01).rod("*metal", CHROME, -0.56, 1.95, 0.5, 0.56, 1.95, 0.5, 0.014, 5).soft("drape", o.cloth ?? 0x9a3a4a, -0.3, 0.2, 0.5, 0.5, 1.75, 0.1, 0.03).box("grain", 0xb08a5c, 0, 0.42, -0.36, 0.9, 0.04, 0.26); }],
  tallmirror: [0.8, 0.4, 1.9, (b) => b.frame(0, 0, 0, -0.1, 0, 0, () => b.box("grain", 0xc8a070, 0, 0.04, 0, 0.8, 1.86, 0.05).box("*plain", 0xb0ccd2, 0, 0.1, 0.03, 0.68, 1.74, 0.01))],

  // ---------- sport ----------
  // Boards with holds of all colours, up to the ceiling.
  climb: [0, 0, 0, (b, o) => { const w = o.w || 5, h = o.h || 3.1; times(round(w), (i) => { const x = -w / 2 + 0.5 + i; b.box("*plain", i % 2 ? 0xd8c8a8 : 0xc4b28c, x, 0, 0.09 + (i % 3) * 0.05, 0.99, h, 0.16); times(round(h * 4), (k) => { const X = x + wob(0.8), y = 0.3 + k * 0.25, z = 0.2 + (i % 3) * 0.05; b.box("*plain", pick([0xe83a2c, 0x3a8af0, 0xf0c030, 0x3ac05a, 0xf07a20, 0x9a4ad0]), X, y, z, 0.1 + rand() * 0.1, 0.08 + rand() * 0.07, 0.1, rand(), rand(), rand() * 3); }); }); both((s) => b.rod("fabric", 0xf0e6c0, s * w * 0.22, 0.1, 0.55, s * w * 0.22, h, 0.3, 0.018, 4)); }, "wall"],
  crash: [2.4, 1.3, 0.35, (b, o) => b.soft("plain", o.hex ?? 0x2a5aa8, 0, 0, 0, o.w || 2.4, 0.32, 1.3, 0.06).box("plain", 0xf0c030, 0, 0.1, 0.655, (o.w || 2.4) - 0.1, 0.1, 0.006)],
  ballbin: [0.95, 0.95, 1, (b) => { b.card("mesh", 0xd0d8da, 0, 0.05, 0.46, 0.92, 0.82).card("mesh", 0xd0d8da, 0.46, 0.05, 0, 0.92, 0.82, E); for (const x of [-1, 1]) for (const z of [-1, 1]) b.rod("*metal", CHROME, x * 0.46, 0, z * 0.46, x * 0.46, 0.9, z * 0.46, 0.018, 5); times(11, (i) => b.ball("*plain", [0xd87a2c, 0xf0f0ea, 0x3a7ac8, 0xd8c83a, 0xc83a3a][i % 5], -0.26 + (i % 3) * 0.26 + wob(0.06), 0.4 + ((i / 3) | 0) * 0.17, wob(0.5), 0.14, 0.14, 0.14, 8, 6)); }],
  treadmill: [0.8, 1.8, 1.35, (b, o, W) => { b.soft("*plain", 0x2a3034, 0, 0.02, 0, 0.78, 0.18, 1.75, 0.05).box("plain", 0x101214, 0, 0.2, 0.05, 0.54, 0.012, 1.5); both((s) => b.bar("*metal", CHROME, s * 0.35, 0.15, -0.62, s * 0.35, 1.2, -0.8, 0.05).bar("*metal", CHROME, s * 0.35, 0.92, -0.72, s * 0.35, 0.92, 0, 0.04)); b.soft("*plain", 0x3a4248, 0, 1.14, -0.78, 0.76, 0.28, 0.1, 0.03, -0.3); W.lit(...W.world(0, 0), () => b.box("!plain", 0xf0503a, 0, 1.22, -0.715, 0.4, 0.14, 0.01, -0.3)); }],
  dumbbells: [1.6, 0.5, 0.9, (b) => { both((s) => b.box("*metal", 0x3a4248, s * 0.74, 0, 0, 0.06, 0.86, 0.46)); times(2, (j) => { b.box("*metal", 0x59656a, 0, 0.3 + j * 0.4, 0, 1.5, 0.04, 0.34, 0.2); times(5, (i) => { const x = -0.58 + i * 0.29; b.rod("*metal", CHROME, x, 0.4 + j * 0.4, -0.12, x, 0.36 + j * 0.4, 0.12, 0.018, 5); for (const z of [-0.12, 0.12]) b.cyl("plain", [0x2a2e32, 0xc83a2c, 0x2a5aa8][(i + j) % 3], x, 0.31 + j * 0.4 - z * 0.16, z, 0.07, 0.07, 8, 0.07, E); }); }); }],
  // Bats, skis, sticks: they stand in a row.
  batrack: [1.6, 0.4, 1.2, (b) => { b.box("grain", 0x8a6040, 0, 0, 0, 1.6, 0.12, 0.38).box("grain", 0x8a6040, 0, 0.72, -0.1, 1.6, 0.06, 0.14); both((s) => b.box("grain", 0x7a5030, s * 0.78, 0, -0.08, 0.05, 1.1, 0.24)); times(7, (i) => { if (i === 4) return; b.lathe("grain", [0xe0b070, 0xc88a50, 0xb03a2c][i % 3], [[0.02, 0], [0.02, 0.2], [0.05, 0.6], [0.054, 0.84], [0, 0.88]], -0.6 + i * 0.2, 0.1, 0, 7, -0.1); }); }],

  // ---------- toys ----------
  // He sits there and is as tall as a door. He has seen all of it.
  bigbear: [2, 1.8, 2.4, (b, o) => b.on({ tall: true }, () => {
    const c = o.hex ?? 0xb07a44, d = 0xe4c49a, k = 0x1c1410; b.ball("fabric", c, 0, 0.82, 0, 0.78, 0.84, 0.66, 16, 11).ball("fabric", d, 0, 0.76, 0.3, 0.52, 0.58, 0.44, 13, 9).ball("fabric", c, 0, 1.92, 0.06, 0.58, 0.52, 0.52, 15, 10).ball("fabric", d, 0, 1.76, 0.46, 0.26, 0.2, 0.2, 11, 7).ball("*plain", k, 0, 1.87, 0.63, 0.09, 0.065, 0.06, 8, 6);
    both((s) => { b.ball("fabric", c, s * 0.42, 2.34, 0, 0.2, 0.2, 0.12, 10, 7).ball("fabric", d, s * 0.42, 2.33, 0.07, 0.12, 0.12, 0.08, 8, 6).ball("*plain", k, s * 0.2, 2.02, 0.51, 0.055, 0.06, 0.04, 7, 5).rod("fabric", c, s * 0.62, 1.32, 0.06, s * 1, 0.72, 0.42, 0.25, 9, 0.2).ball("fabric", c, s * 1, 0.7, 0.44, 0.22, 0.22, 0.22, 9, 6).rod("fabric", c, s * 0.42, 0.3, 0.3, s * 0.72, 0.28, 0.98, 0.3, 10, 0.27).ball("fabric", c, s * 0.74, 0.3, 1.02, 0.3, 0.32, 0.2, 10, 7).ball("fabric", d, s * 0.75, 0.3, 1.13, 0.2, 0.22, 0.12, 9, 6); });
    // A ribbon around his neck, and somebody has put out one of his eyes.
    b.ring("fabric", 0xc83040, 0, 1.47, 0.04, 0.42, 0.075, 0.12, 0, 0, 20, 6); both((s) => b.soft("fabric", 0xc83040, s * 0.2, 1.36, 0.5, 0.32, 0.2, 0.1, 0.05, 0.3, s * 0.3, s * 0.4));
  })],
  // An oval of rails on a green table, and a train that has never stopped: it has a battery of its own.
  railway: [3, 2, 0.75, (b, o, W) => {
    b.box("grain", 0xc84a3a, 0, 0, 0, 2.8, 0.5, 1.8).box("plain", 0x5a9a4a, 0, 0.5, 0, 3, 0.05, 2).box("*plain", 0xf0c030, 0, 0.44, 0, 3.04, 0.05, 2.04); const R = 0.62, L = 0.72, y = 0.555, at = (u) => { const a = L * 4, len = a + 2 * P * R; let d = (((u % 1) + 1) % 1) * len; if (d < L * 2) return [-L + d, R, 0]; d -= L * 2; if (d < P * R) { const t = d / R; return [L + sin(t) * R, cos(t) * R, t]; } d -= P * R; if (d < L * 2) return [L - d, -R, P]; d -= L * 2; const t = d / R; return [-L - sin(t) * R, -cos(t) * R, P + t]; };
    times(44, (i) => { const [x, z, t] = at(i / 44); b.box("grain", 0x7a5236, x, y - 0.005, z, 0.03, 0.012, 0.16, 0, t); }); for (const q of [-0.045, 0.045]) times(30, (i) => { const [x, z, t] = at(i / 30), [X, Z, u] = at((i + 1) / 30); b.bar("*metal", 0xb8c0c4, x + sin(t) * q, y + 0.018, z + cos(t) * q, X + sin(u) * q, y + 0.018, Z + cos(u) * q, 0.012, 0.014); });
    // Little houses, a tunnel, a few trees.
    for (const [x, z, c, r] of [[-0.3, 0.1, 0xf0e0c0, 0xc84a34], [0.1, -0.2, 0xd8e4f0, 0x3a6aa8], [0.45, 0.14, 0xf0d080, 0x8a4a2c]]) b.box("*plain", c, x, y, z, 0.2, 0.15, 0.17).box("*plain", r, x, y + 0.13, z + 0.045, 0.22, 0.03, 0.13, 0.7).box("*plain", r, x, y + 0.13, z - 0.045, 0.22, 0.03, 0.13, -0.7); for (const [x, z] of [[-0.6, -0.2], [-0.62, 0.24], [0.76, -0.14], [0.24, 0.3], [-0.05, 0.34]]) b.cyl("plain", 0x3a7a3a, x, y + 0.02, z, 0.07, 0.2, 6, 0.005); b.lathe("plain", 0x8a8a80, [[0.2, 0], [0.2, 0.1], [0.12, 0.2], [0, 0.23]], L + R * 0.7, y, -R * 0.7, 9);
    const [X, Z] = W.world(0, 0), g = W.own(new T.Group(), X, W.batch.base + FLOOR + y + 0.03, Z, o.turn || 0), cars = [0xd83a2c, 0x3a7ac8, 0xf0c030, 0x3aa85a].map((c, i) => { const m = W.own((q) => { q.box("*plain", c, 0, 0.02, 0, 0.17, i ? 0.075 : 0.06, 0.09); if (!i) q.cyl("*plain", 0x26282c, 0.03, 0.055, 0, 0.032, 0.13, 8, 0.032, 0, 0, E).box("*plain", c, -0.055, 0.06, 0, 0.06, 0.08, 0.09).cyl("*metal", GOLD, 0.07, 0.09, 0, 0.012, 0.06, 6, 0.018).ball("!plain", 0xfff0b0, 0.1, 0.06, 0, 0.018, 0.018, 0.018, 5, 4); both((s) => q.cyl("plain", 0x1c1e20, s * 0.05, 0.005, 0, 0.024, 0.1, 6, 0.024, E)); }, 0, 0, 0); g.add(m); return m; });
    let run = 0; W.movers.push((t, dt) => { if (!g.visible) return; run += dt * 0.085; cars.forEach((m, i) => { const [x, z, a] = at(run - i * 0.0275); m.visible = true; m.position.set(x, 0, z); m.rotation.y = a; }); });
  }],
  toys8: [1.9, 0.44, 1.7, (b, o) => { const w = o.w || 1.9, c = o.hex ?? 0xf0c030; b.box("*plain", c, 0, 0, -0.2, w, 1.7, 0.04); both((s) => b.box("*plain", c, s * (w / 2), 0, 0, 0.05, 1.7, 0.44)); times(4, (i) => { const y = 0.06 + i * 0.42; b.box("*plain", [0x3a8ad8, 0xe84a3a, 0x3ab05a, 0xf08a2a][i], 0, y, 0, w - 0.04, 0.04, 0.42); if (b.bare) return; for (let x = -w / 2 + 0.2; x < w / 2 - 0.1; x += 0.3) if (rand() < 0.75) { const s = 0.16 + rand() * 0.12; if (rand() < 0.5) b.box("*plain", pick([0xe84a3a, 0x3a8ad8, 0xf0c030, 0x3ab05a, 0xb05ad0, 0xf0f0ea]), x, y + 0.04, 0.02, s, s, s, 0, wob(0.6)); else b.ball("*plain", pick([0xe84a3a, 0x3a8ad8, 0xf0c030, 0xf07ab0]), x, y + 0.04 + s / 2, 0.02, s / 2, s / 2, s / 2, 7, 5); } }); }],
  // A pool full of balls.
  ballpool: [2.6, 2.6, 0.55, (b) => { times(8, (i) => { const a = i * 0.785 + 0.39; b.soft("plain", [0xe84a3a, 0xf0c030, 0x3a8ad8, 0x3ab05a][i % 4], sin(a) * 1.18, 0, cos(a) * 1.18, 1.02, 0.5, 0.24, 0.08, 0, a); }); b.cyl("plain", 0x2a5a9a, 0, 0, 0, 1.1, 0.3, 16); times(58, (i) => { const a = i * 2.4, r = 1.02 * Math.sqrt((i + 0.5) / 58); b.ball("*plain", [0xe84a3a, 0x3a8ad8, 0xf0c030, 0x3ab05a, 0xf0f0ea][i % 5], sin(a) * r, 0.31 + wob(0.05), cos(a) * r, 0.11, 0.11, 0.11, 6, 4); }); }],
  // Big blocks with letters nobody has put in order.
  cubes8: [1.6, 1, 1, (b, o) => { const q = (x, y, z, t, c, k) => b.frame(x, y, z, 0, t, 0, () => { b.soft("*plain", c, 0, 0, 0, 0.5, 0.5, 0.5, 0.05); write(b, k, { y: 0.11, z: 0.252, h: 0.28, d: 0.01, m: "*plain", hex: WHITE }); b.frame(0, 0, 0, 0, E, 0, () => write(b, k, { y: 0.11, z: 0.252, h: 0.28, d: 0.01, m: "*plain", hex: WHITE })); }); q(-0.5, 0, 0, 0.2, 0xe84a3a, "М"); q(0.1, 0, 0.1, -0.15, 0x3a8ad8, "И"); q(0.62, 0, -0.16, 0.5, 0x3ab05a, "Р"); q(-0.2, 0.5, 0.02, 0.35, 0xf0a020, "А"); }],
  foam: [0, 0, 0, (b, o) => { const n = o.n || 4, m = o.m || 3; times(n * m, (i) => b.box("*plain", [0xe85a4a, 0xf0c848, 0x4a9ae0, 0x5ac070][(i + ((i / n) | 0)) % 4], ((i % n) - (n - 1) / 2) * 0.9, 0.001, (((i / n) | 0) - (m - 1) / 2) * 0.9, 0.88, 0.018, 0.88)); }],

  // ---------- books and rooms ----------
  // A low case with books on both sides.
  bookisle: [2.2, 0.76, 1.3, (b, o) => { const w = o.w || 2.2, c = o.hex ?? 0x6a4028; b.box("grain", c, 0, 0, 0, w, 1.26, 0.05); both((s) => b.box("grain", c, s * (w / 2), 0, 0, 0.05, 1.3, 0.74)); b.box("grain", c, 0, 1.26, 0, w + 0.06, 0.04, 0.78); for (const t of [0, P]) b.frame(0, 0, 0, 0, t, 0, () => times(3, (i) => { const y = 0.05 + i * 0.41; b.box("grain", c, 0, y, 0.18, w - 0.05, 0.035, 0.34); goods(b, "books", 0, y + 0.035, 0.32, w - 0.14, 0.28); })); }],
  globe: [0.7, 0.7, 1.3, (b) => { times(3, (i) => b.rod("grain", 0x6a4028, sin(i * 2.1) * 0.3, 0, cos(i * 2.1) * 0.3, sin(i * 2.1) * 0.1, 0.7, cos(i * 2.1) * 0.1, 0.03, 5)); b.ring("*metal", GOLD, 0, 0.98, 0, 0.36, 0.018, 0, 0, E + 0.4, 20, 4).ball("*plain", 0x3a7aa8, 0, 0.98, 0, 0.31, 0.31, 0.31, 14, 10); for (const [a, y, s] of [[0.4, 1.08, 0.2], [2, 0.92, 0.24], [3.9, 1.02, 0.2], [5.2, 0.88, 0.16]]) b.ball("*plain", 0x9ab05a, sin(a) * 0.2, y, cos(a) * 0.2, s * 0.62, s * 0.62, s * 0.62, 7, 5); }],
  pricetag: [0, 0, 0, (b, o) => { b.box("*plain", o.hex ?? 0xf0c030, 0, 1.2, 0, 0.5, 0.3, 0.02).rod("*metal", CHROME, 0, 0, 0, 0, 1.2, 0, 0.012, 4).cyl("*metal", CHROME, 0, 0, 0, 0.12, 0.02, 9); write(b, o.text ?? "-50%", { y: 1.28, z: 0.016, h: 0.15, d: 0.008, m: "*plain", hex: 0xb82a1c }); }],

  // ---------- the hunter ----------
  trophy: [0, 0, 0, (b, o) => { const y = o.y ?? 1.5; b.soft("grain", 0x5a3a24, 0, y - 0.1, 0.03, 0.44, 0.56, 0.06, 0.03); if (o.boar) b.ball("fabric", 0x4a3a30, 0, y + 0.18, 0.26, 0.2, 0.2, 0.26, 10, 7).cyl("fabric", 0x3a2c24, 0, y + 0.06, 0.5, 0.09, 0.14, 8, 0.075, E); else { b.rod("fabric", 0x9a7048, 0, y + 0.02, 0.06, 0, y + 0.28, 0.32, 0.14, 8, 0.1).ball("fabric", 0xa87c52, 0, y + 0.34, 0.38, 0.1, 0.11, 0.17, 9, 6).ball("plain", 0x1c1410, 0, y + 0.3, 0.55, 0.04, 0.035, 0.03, 6, 4); both((s) => { b.rod("*plain", 0xe0d0a8, s * 0.06, y + 0.42, 0.32, s * 0.34, y + 0.74, 0.24, 0.022, 5).rod("*plain", 0xe0d0a8, s * 0.34, y + 0.74, 0.24, s * 0.3, y + 1.04, 0.3, 0.018, 5, 0.008).rod("*plain", 0xe0d0a8, s * 0.22, y + 0.6, 0.28, s * 0.14, y + 0.86, 0.36, 0.015, 4, 0.006).rod("*plain", 0xe0d0a8, s * 0.33, y + 0.78, 0.25, s * 0.5, y + 0.96, 0.3, 0.015, 4, 0.006); }); } both((s) => b.ball("fabric", o.boar ? 0x3a2c24 : 0x9a7048, s * 0.13, y + 0.42, 0.28, 0.05, 0.09, 0.03, 6, 4)); }, "wall"],
  pelt: [0, 0, 0, (b, o) => { b.soft("fabric", 0x4a3424, 0, 0, 0, 1.1, 0.05, 1.5, 0.03).ball("fabric", 0x4a3424, 0, 0.1, 0.9, 0.2, 0.13, 0.22, 9, 6); for (const [x, z, t] of [[-0.62, 0.5, 0.6], [0.62, 0.5, -0.6], [-0.6, -0.6, -0.5], [0.6, -0.6, 0.5]]) b.soft("fabric", 0x4a3424, x, 0, z, 0.34, 0.05, 0.6, 0.02, 0, t); }],
  camo: [0, 0, 0, (b, o) => b.on({ tall: true }, () => { const w = o.w || 3; times(round(w * 4), (i) => b.card("clump", pick([0x7a8a4a, 0x5a6a3a, 0x9a8a5a]), -w / 2 + (i + 0.5) / 4 + wob(0.2), 2.25 + wob(0.4), 0.18 + wob(0.2), 0.7, 0.7, wob(0.5), { roll: rand() * 6 })); }), "wall"],
  // A crossbow, knives and a scope behind glass.
  knives: [1.6, 0.6, 1, (b, o) => { b.box("grain", 0x5a3a24, 0, 0, 0, 1.6, 0.8, 0.56).box("fabric", 0x2f4a2c, 0, 0.8, 0, 1.52, 0.015, 0.5).pane(0xd8eef0, 0.14, [[-0.78, 0.98, 0.27], [0.78, 0.98, 0.27], [0.78, 0.98, -0.27], [-0.78, 0.98, -0.27]]).glass(0, 0.8, 0.27, 1.56, 0.18, 0, 0xd8eef0, 0.14); times(5, (i) => { const x = -0.6 + i * 0.2; b.box("*metal", 0xd0d8da, x, 0.82, -0.06, 0.03, 0.012, 0.26).box("grain", 0x4a2c1c, x, 0.82, 0.14, 0.035, 0.022, 0.13); }); b.cyl("*plain", 0x1c2022, 0.58, 0.83, 0, 0.045, 0.3, 9, 0.035, E); }],

  // ---------- the cinema and what one eats ----------
  popcorn: [1.1, 0.8, 1.9, (b, o, W) => { b.box("*plain", 0xc82c24, 0, 0.3, 0, 1.05, 0.55, 0.7).box("*plain", 0xf0e6d0, 0, 0.85, 0, 1.1, 0.05, 0.76).box("*plain", 0xc82c24, 0, 1.62, 0, 1.1, 0.2, 0.76); both((s) => { b.box("*metal", GOLD, s * 0.52, 0.9, 0.34, 0.04, 0.74, 0.04).box("*metal", GOLD, s * 0.52, 0.9, -0.34, 0.04, 0.74, 0.04); wheel(b, s * 0.56, 0.24, 0, 0.24, 0.05, GOLD); }); b.glass(0, 0.9, 0.36, 1, 0.72, 0, 0xf0f0e0, 0.16); times(16, (i) => b.box("plain", pick([0xf8f0d0, 0xf0e0a8]), wob(0.86), 0.9 + rand() * 0.16, wob(0.56), 0.14, 0.13, 0.14, rand() * 3, rand() * 3)); W.lit(...W.world(0, 0), () => { b.box("!plain", 0xffd070, 0, 1.58, 0, 0.8, 0.03, 0.5); write(b, "КИНО", { y: 1.65, z: 0.4, h: 0.13, d: 0.01, hex: 0xffe080 }); }); }],
  // Where food was sold: a counter, a board with pictures above it, a sign.
  eatery: [3, 0.9, 1.15, (b, o, W) => {
    const w = o.w || 3, c = o.hex ?? 0xc8402c, c2 = o.hex2 ?? 0xf0e0c0; b.box("*plain", c, 0, 0, 0, w, 0.95, 0.7); times(round(w / 0.5), (i) => b.box("*plain", i % 2 ? c2 : c, -w / 2 + 0.25 + i * 0.5, 0.1, 0.355, 0.49, 0.78, 0.01)); b.box("*metal", CHROME, 0, 0.95, 0.02, w + 0.06, 0.05, 0.84).glass(-w * 0.2, 1, 0.24, w * 0.5, 0.34, 0, 0xd8eef0, 0.2).soft("*plain", 0x3a4246, w * 0.32, 1, 0, 0.36, 0.2, 0.34, 0.03);
    times(4, (i) => b.cyl("*plain", pick([0xc8803a, 0xe0a860, 0x8a4a2a]), -w * 0.38 + i * 0.3, 1, 0.02, 0.1, 0.07, 8, 0.08)); both((s) => b.box("*metal", 0x3a4246, s * (w / 2 - 0.05), 1, -0.3, 0.06, 1.3, 0.06));
    b.on({ tall: true }, () => { b.box("*plain", c, 0, 2.05, -0.28, w + 0.1, 0.62, 0.12); neon(b, W, o.text, { y: 2.18, z: -0.2, h: 0.36, d: 0.04, hex: o.ink ?? 0xffe08a }); });
  }],
  // A table that is screwed to the floor, and four seats with it.
  diner: [1.7, 1.5, 0.76, (b, o) => { const c = o.hex ?? 0xc8402c; b.cyl("*metal", STEEL, 0, 0, 0, 0.05, 0.72, 7).soft("*plain", WHITE, 0, 0.71, 0, 1, 0.05, 0.76, 0.02); for (const x of [-1, 1]) for (const z of [-1, 1]) b.bar("*metal", STEEL, 0, 0.2, 0, x * 0.4, 0.4, z * 0.58, 0.04).cyl("*plain", c, x * 0.42, 0.4, z * 0.6, 0.19, 0.05, 10); if (o.set !== 0) b.box("*plain", 0xb88a5a, -0.2, 0.765, 0.05, 0.34, 0.015, 0.26, 0, wob(0.5)).cyl("*plain", 0xf0f0ea, 0.2, 0.765, -0.1, 0.045, 0.13, 7, 0.055).box("*plain", 0xd83a2c, 0.1, 0.765, 0.16, 0.12, 0.05, 0.12, 0, 0.6); }],
  bar8: [0.42, 0.42, 1, (b, o) => b.rod("*metal", GOLD, 0, 0, 0, 0, 0.95, 0, 0.03, 7).cyl("*metal", GOLD, 0, 0, 0, 0.17, 0.03, 12).ball("*metal", GOLD, 0, 0.98, 0, 0.05, 0.05, 0.05, 7, 5)],
  rope8: [0, 0, 0, (b, o) => { const l = o.l || 1.6; times(6, (i) => { const y = (t) => 0.86 - sin(t * P) * 0.22, a = i / 6, c = (i + 1) / 6; b.rod("fabric", 0xa82430, -l / 2 + l * a, y(a), 0, -l / 2 + l * c, y(c), 0, 0.032, 6); }); }],

  // ---------- behind the shops ----------
  forklift: [1.2, 2.9, 2.2, (b, o) => {
    const c = o.hex ?? 0xf0a820; b.soft("*plain", c, 0, 0.3, -0.45, 1.1, 0.62, 1.5, 0.06).soft("*plain", DARK, 0, 0.36, -1.24, 1.06, 0.7, 0.34, 0.06).soft("plain", 0x26282c, 0, 0.9, -0.5, 0.5, 0.1, 0.5, 0.04).soft("plain", 0x26282c, 0, 0.98, -0.74, 0.5, 0.5, 0.1, 0.04, -0.1);
    b.on({ tall: true }, () => { for (const [x, z] of [[-0.5, 0.24], [0.5, 0.24], [-0.5, -1.1], [0.5, -1.1]]) b.box("*metal", DARK, x, 0.9, z, 0.06, 1.25, 0.06); b.box("*metal", DARK, 0, 2.12, -0.43, 1.1, 0.05, 1.42); }); both((s) => b.box("*metal", STEEL, s * 0.3, 0.1, 0.44, 0.09, 2.05, 0.1).box("*metal", 0x8a9296, s * 0.3, 0.12, 1.0, 0.13, 0.05, 1.1)); for (const y of [0.4, 1.1, 1.8]) b.box("*metal", STEEL, 0, y, 0.44, 0.6, 0.07, 0.06);
    b.bar("*metal", DARK, 0, 0.9, 0.12, 0, 1.2, -0.12, 0.05).ring("plain", 0x15181a, 0, 1.22, -0.12, 0.15, 0.018, 0.7, 0, 0, 14, 5); both((s) => { wheel(b, s * 0.5, 0.26, 0.1, 0.26, 0.2, CHROME); wheel(b, s * 0.5, 0.22, -1.1, 0.22, 0.18, CHROME); }); if (o.load !== 0) b.box("wood", 0xc8a478, 0, 0.18, 1.02, 1.1, 0.1, 1).box("plain", 0xb58a5c, 0, 0.28, 1.02, 1, 0.62, 0.9).box("plain", 0xd8c090, 0, 0.9, 1.02, 0.1, 0.004, 0.9);
  }],
};
export { neon, floorword, both, times, noise };
