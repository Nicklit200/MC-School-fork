// The corner in which he puts bicycle, motorcycle and car together: a wall with his tools, a bench, a warm lamp with dust in its
// light, a window into the evening, and in the middle the round stage that turns under his finger. As long as there is no garage
// it is the same corner under the roof of the workshop, of raw boards. Everything stands around the middle of the stage, y 0 is
// the floor, the wall is at -z.
import * as T from "three";
import { M, ball, box, cone, cyl } from "./models.js";
import { apart, rand } from "./dice.js";
import { Shop } from "./rigkit.js";

const P = Math.PI, { sin, cos, max } = Math, wob = (n) => (rand() - 0.5) * n;
export const picture = (w, h, draw) => { const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t; };
export const LOOK = {
  shed: { wall: [0x9c8a6e, 0x8a795f, 0xaa987a], low: [0x857256, 0x77664c, 0x927e60], floor: "boards", rail: 0x5c4630 },
  garage: { wall: [0x9d8f74, 0x93866b, 0xa6987d], low: [0x3a5f54, 0x35584d, 0x40675b], floor: "stone", rail: 0x3f5a50, kind: "plain" },
  works: { wall: [0xc4cac8, 0xbac0be, 0xced4d2], low: [0x59707c, 0x526874, 0x617884], floor: "stone", rail: 0xd88a2c, kind: "plain" },
};

// ---------- pictures ----------
// The board his tools hang on: holes in rows, and around every hook the shape of what belongs there.
const pegs = () => picture(512, 288, (c, w, h) => {
  c.fillStyle = "#a9875a"; c.fillRect(0, 0, w, h);
  for (let i = 0; i < 900; i++) { c.fillStyle = rand() < 0.5 ? "rgba(255,240,210,.05)" : "rgba(60,36,16,.07)"; c.fillRect(rand() * w, rand() * h, 2 + rand() * 26, 1 + rand() * 2); }
  c.fillStyle = "rgba(40,24,12,.75)";
  for (let y = 12; y < h; y += 18) for (let x = 12; x < w; x += 18) { c.beginPath(); c.arc(x, y, 1.9, 0, 7); c.fill(); }
  const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, "rgba(255,220,160,.16)"); g.addColorStop(1, "rgba(20,10,4,.3)"); c.fillStyle = g; c.fillRect(0, 0, w, h);
});
// What one sees through the window: the last light behind the pines.
const evening = () => picture(256, 192, (c, w, h) => {
  const g = c.createLinearGradient(0, 0, 0, h); for (const [at, hue] of [[0, "#2c4a62"], [0.45, "#6f8f9c"], [0.7, "#e2b480"], [0.86, "#f08c4a"], [1, "#7a4a30"]]) g.addColorStop(at, hue); c.fillStyle = g; c.fillRect(0, 0, w, h);
  for (const [n, y, hue, big] of [[13, 0.96, "#3c5a5c", 0.8], [9, 1.04, "#1a2c2e", 1.25]]) for (let i = 0; i < n; i++) { const x = (i + 0.5 + wob(0.7)) * (w / n), t = h * (0.36 + rand() * 0.24) * big, s = 11 * big; c.fillStyle = hue; for (let k = 0; k < 5; k++) { const v = y * h - t + (k * t) / 5.6, r = s * (0.5 + k * 0.42); c.beginPath(); c.moveTo(x, v - s); c.lineTo(x + r, v + t / 4.4); c.lineTo(x - r, v + t / 4.4); c.fill(); } }
});
// Cast stone: grey, worn, with joints and a crack, and the marks of tyres.
const stone = () => picture(1024, 1024, (c, w, h) => {
  c.fillStyle = "#6a645c"; c.fillRect(0, 0, w, h);
  for (let i = 0; i < 260; i++) { const x = rand() * w, y = rand() * h, r = 20 + rand() * 90, g = c.createRadialGradient(x, y, 0, x, y, r), v = rand() < 0.5 ? "255,246,226" : "40,34,28"; g.addColorStop(0, "rgba(" + v + ",.055)"); g.addColorStop(1, "rgba(" + v + ",0)"); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); }
  for (let i = 0; i < 5200; i++) { c.fillStyle = rand() < 0.5 ? "rgba(255,250,236,.1)" : "rgba(38,32,26,.13)"; c.fillRect(rand() * w, rand() * h, 1 + rand() * 2, 1 + rand() * 2); }
  c.strokeStyle = "rgba(34,28,24,.62)"; c.lineWidth = 3; for (const u of [0.16, 0.42, 0.68, 0.94]) { c.beginPath(); c.moveTo(u * w, 0); c.lineTo(u * w, h); c.moveTo(0, u * h); c.lineTo(w, u * h); c.stroke(); }
  c.strokeStyle = "rgba(38,30,26,.5)"; c.lineWidth = 1.6; c.beginPath(); let x = w * 0.7, y = h * 0.1; c.moveTo(x, y); for (let i = 0; i < 26; i++) { x += wob(26) - 5; y += 10 + rand() * 12; c.lineTo(x, y); } c.stroke();
  for (const s of [0, 118]) { c.strokeStyle = "rgba(22,18,16,.13)"; c.lineWidth = 34; c.beginPath(); c.moveTo(w * 0.62 + s, h); c.quadraticCurveTo(w * 0.6 + s, h * 0.5, w * 0.74 + s, h * 0.2); c.stroke(); }
});
const stain = () => picture(128, 128, (c, n) => { for (let i = 0; i < 16; i++) { const x = n / 2 + wob(46), y = n / 2 + wob(40), r = 10 + rand() * 26, g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, "rgba(14,10,8,.36)"); g.addColorStop(0.7, "rgba(18,13,10,.2)"); g.addColorStop(1, "rgba(20,14,10,0)"); c.fillStyle = g; c.fillRect(0, 0, n, n); } });
export const halo = () => picture(128, 128, (c, n) => { const g = c.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2); for (const [at, hue] of [[0, "rgba(255,240,205,1)"], [0.12, "rgba(255,218,150,.75)"], [0.35, "rgba(255,180,96,.26)"], [0.7, "rgba(255,150,70,.06)"], [1, "rgba(255,140,60,0)"]]) g.addColorStop(at, hue); c.fillStyle = g; c.fillRect(0, 0, n, n); });
export const ray = () => picture(64, 128, (c, w, h) => { for (let y = 0; y < h; y++) { const g = c.createLinearGradient(0, 0, w, 0), a = 0.55 * (1 - y / h) ** 1.5; g.addColorStop(0, "rgba(255,214,150,0)"); g.addColorStop(0.5, "rgba(255,220,160," + a.toFixed(3) + ")"); g.addColorStop(1, "rgba(255,214,150,0)"); c.fillStyle = g; c.fillRect(0, y, w, 1); } });

// The shadow of something that hangs in the air: a soft dark spot, one metre wide. keep: what has to be thrown away later.
export const pane = (keep, map, o) => keep(new T.MeshBasicMaterial({ map: keep(map), fog: false, ...o }));
export const blot = (keep) => { const m = new T.Mesh(keep(new T.PlaneGeometry(1, 1).rotateX(-P / 2)), pane(keep, picture(64, 64, (c, n) => { const g = c.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2); for (const [at, a] of [[0, 0.95], [0.35, 0.7], [0.7, 0.22], [1, 0]]) g.addColorStop(at, "rgba(12,7,3," + a + ")"); c.fillStyle = g; c.fillRect(0, 0, n, n); }), { transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })); m.visible = false; m.renderOrder = 2; return m; };

// ---------- tools ----------
// Hanging on the wall, their upper end at the origin, flat against it.
const TOOLS = {
  spanner(b, x, y, z, l, hex = 0xc6cfd2) { b.add("chrome", box, hex, [x, y - l / 2, z], [0.026 + l * 0.02, l * 0.82, 0.012]); for (const [v, r] of [[0.02, 0.034], [l - 0.02, 0.029]]) b.lathe("chrome", hex, [[r * 0.45, -0.009], [r * (1 + l * 0.6), -0.009], [r * (1 + l * 0.6), 0.009], [r * 0.45, 0.009]], [x, y - v, z], [P / 2, 0, 0], 6); },
  hammer(b, x, y, z) { b.rod("wood", 0xe0b478, [x, y - 0.03, z], [x, y - 0.42, z], 0.017, { n: 10 }).rod("chrome", 0x8f999d, [x - 0.085, y - 0.035, z], [x + 0.06, y - 0.035, z], 0.024, { n: 12 }).rod("chrome", 0xc6cfd2, [x - 0.105, y - 0.035, z], [x - 0.08, y - 0.035, z], 0.03, { n: 14 }).add("chrome", cone, 0x8f999d, [x + 0.095, y - 0.035, z], [0.05, 0.09, 0.03], [0, 0, -P / 2]); },
  saw(b, x, y, z) { b.skinned("chrome", 0xd2d9db, [-0.003, 0.003].map((k) => [[x - 0.36, y - 0.04, z + k], [x + 0.1, y - 0.005, z + k], [x + 0.1, y - 0.15, z + k], [x - 0.36, y - 0.095, z + k]].reverse())); for (let i = 0; i < 26; i++) b.add("chrome", cone, 0xd2d9db, [x - 0.35 + i * 0.0172, y - 0.1 - i * 0.0021, z], [0.012, 0.014, 0.004], [0, 0, P]); b.skinned("wood", 0xd09a5c, [-0.013, 0.013].map((k) => [[x + 0.08, y + 0.01, z + k], [x + 0.19, y - 0.01, z + k], [x + 0.215, y - 0.09, z + k], [x + 0.18, y - 0.18, z + k], [x + 0.08, y - 0.165, z + k]].reverse())).add("plain", ball, 0x3a2415, [x + 0.14, y - 0.09, z + 0.004], [0.05, 0.085, 0.03]); },
  driver(b, x, y, z, hex) { b.rod("chrome", 0xc6cfd2, [x, y - 0.12, z], [x, y - 0.3, z], 0.0062, { n: 8 }).lathe("paint", hex, [[0, 0], [0.014, 0.002], [0.018, 0.02], [0.0185, 0.09], [0.013, 0.112], [0.01, 0.125], [0, 0.126]], [x, y, z], [P, 0, 0], 12); },
  pliers(b, x, y, z) { for (const s of [-1, 1]) b.tube("paint", 0xb8402c, [[x + s * 0.006, y - 0.09, z], [x + s * 0.034, y - 0.15, z], [x + s * 0.03, y - 0.27, z]], 0.0098, { n: 8, seg: 12 }).tube("chrome", 0xaab4b8, [[x, y - 0.09, z], [x + s * 0.016, y - 0.045, z], [x + s * 0.004, y, z]], 0.0098, { n: 8, seg: 8 }); b.lathe("chrome", 0xd8dfe1, [[0, 0.012], [0.017, 0.01], [0.017, -0.01], [0, -0.012]], [x, y - 0.088, z], [P / 2, 0, 0], 12); },
  coil(b, x, y, z) { for (let i = 0; i < 5; i++) b.add("plain", new T.TorusGeometry(0.085 + wob(0.012), 0.0095, 6, 28), i % 2 ? 0xc9a468 : 0xae8a50, [x + wob(0.012), y - 0.1 + wob(0.014), z + i * 0.008]); b.rod("plain", 0x8a6a3c, [x - 0.012, y - 0.02, z + 0.05], [x + 0.012, y + 0.005, z + 0.01], 0.018, { n: 7 }); },
};

// ---------- the corner ----------
// style: "shed" or "garage". far: how far behind the middle the wall stands. round: how wide the stage is, 0 without one.
// plate: a turntable of steel for something as heavy as a car.
export function room({ style = "garage", far = 1.95, round = 1.06, wide = 3.9, plate = false } = {}) {
  const look = LOOK[style], junk = [], keep = (v) => (junk.push(v), v), root = new T.Group(), stage = new T.Group(), z0 = -far, x0 = -wide * 0.72, x1 = wide;
  const like = (map, rough) => { const m = keep(M.metal.clone()); Object.assign(m, { map: keep(map), roughness: rough, metalness: 0 }); return m; };
  const flat = (map, o) => pane(keep, map, o);
  apart(6203, () => {
    const b = new Shop();
    // The floor: cast stone with its joints, or boards.
    if (look.floor === "stone") {
      const g = new T.PlaneGeometry(wide * 2.7, wide * 2.7).rotateX(-P / 2), m = new T.Mesh(g, like(stone(), 0.95));
      g.setAttribute("color", new T.Float32BufferAttribute(new Float32Array(12).fill(1), 3));
      m.position.set(0.5, 0, z0 + wide * 1.35 - 0.05);
      m.receiveShadow = true;
      root.add(m);
    }
    else { b.add("plain", box, 0x1c120a, [0.6, -0.05, 0.5], [wide * 2.6, 0.06, far * 5]); for (let j = 0; j < 22; j++) for (let i = -1; i < 3; i++) { const l = 2.3, x = i * l + (j % 3) * 0.7 - 0.6; b.add("wood", box, [0x74624a, 0x68573f, 0x806d52, 0x6e5d45][(i + j * 3 + 4) % 4], [x, -0.02 + wob(0.004), z0 + 0.12 + j * 0.232], [l - 0.012, 0.05, 0.222], [0, wob(0.004), 0]); } }
    // The wall: boards standing side by side, the lower half in another colour, a rail between them, a beam on top.
    const n = Math.round((x1 - x0) / 0.24);
    for (let i = 0; i < n; i++) { const x = x0 + (i + 0.5) * ((x1 - x0) / n), w = (x1 - x0) / n - 0.008; b.add(look.kind || "wood", box, look.low[(i * 7) % 3], [x, 0.52, z0 - 0.03 + wob(0.01)], [w, 1.06, 0.05], [0, 0, wob(0.004)]).add(look.kind || "wood", box, look.wall[(i * 5) % 3], [x, 2.0, z0 - 0.035 + wob(0.012)], [w, 1.95, 0.05], [0, 0, wob(0.004)]); }
    b.add("plain", box, 0x120c08, [0.4, 1.5, z0 - 0.09], [wide * 2.2, 3.2, 0.04]).add("wood", box, look.rail, [(x0 + x1) / 2, 1.075, z0 + 0.012], [x1 - x0, 0.075, 0.06]).add("wood", box, look.rail, [(x0 + x1) / 2, 0.06, z0 + 0.01], [x1 - x0, 0.12, 0.05]).add("wood", box, 0x5a4028, [(x0 + x1) / 2, 2.82, z0 + 0.06], [x1 - x0, 0.2, 0.18]);
    // The wall on the left, running towards him, with a post in the corner.
    const m = Math.round(wide * 3.4); for (let i = 0; i < m; i++) { const z = z0 + (i + 0.5) * 0.25; b.add(look.kind || "wood", box, look.low[(i * 7 + 1) % 3], [x0 - 0.03, 0.52, z], [0.05, 1.06, 0.242]).add(look.kind || "wood", box, look.wall[(i * 5 + 2) % 3], [x0 - 0.035, 2, z], [0.05, 1.95, 0.242]); }
    b.add("wood", box, look.rail, [x0 + 0.012, 1.075, z0 + m * 0.125], [0.06, 0.075, m * 0.25]).add("wood", box, 0x5a4028, [x0 + 0.06, 1.45, z0 + 0.06], [0.17, 2.9, 0.17]).add("wood", box, 0x5a4028, [x0 + 0.06, 2.82, z0 + m * 0.125], [0.18, 0.2, m * 0.25]);
    // The bench in the corner: a thick top on legs, a drawer, a vice, tins, a red box, an oil can.
    const X = x0 + 1.02, Z = z0 + 0.36;
    for (const x of [-0.82, 0.82]) for (const z of [-0.26, 0.26]) b.add("wood", box, 0x6e5030, [X + x, 0.4, Z + z], [0.09, 0.8, 0.09]);
    for (let i = 0; i < 3; i++) b.add("wood", box, [0xb8905c, 0xa88250, 0xc49c68][i], [X, 0.84, Z - 0.22 + i * 0.22], [1.86, 0.07, 0.212]);
    b.add("wood", box, 0x7c5c38, [X, 0.72, Z + 0.24], [1.7, 0.15, 0.04]).add("wood", box, 0x9a7446, [X - 0.35, 0.72, Z + 0.27], [0.56, 0.12, 0.03]).add("chrome", ball, 0xd8b45a, [X - 0.35, 0.72, Z + 0.295], [0.04, 0.03, 0.03]).add("wood", box, 0x6e5030, [X, 0.2, Z], [1.66, 0.05, 0.5]);
    b.add("paint", box, 0xb8342a, [X - 0.5, 0.965, Z - 0.06], [0.44, 0.17, 0.22]).add("paint", box, 0xc8463a, [X - 0.5, 1.062, Z - 0.06], [0.46, 0.03, 0.24]).add("chrome", box, 0xd8dfe1, [X - 0.5, 1.1, Z - 0.06], [0.2, 0.022, 0.022]).add("chrome", box, 0xe8c04a, [X - 0.5, 1.02, Z + 0.056], [0.05, 0.05, 0.012]);
    b.add("paint", box, 0x2f6f9a, [X + 0.62, 0.95, Z + 0.1], [0.16, 0.14, 0.22]).add("paint", box, 0x2f6f9a, [X + 0.62, 1.035, Z + 0.02], [0.18, 0.09, 0.05]).add("paint", box, 0x3a80ae, [X + 0.62, 1.035, Z + 0.17], [0.18, 0.09, 0.05]).rod("chrome", 0xd8dfe1, [X + 0.62, 0.95, Z + 0.18], [X + 0.62, 0.95, Z + 0.34], 0.017, { n: 10 }).rod("chrome", 0xd8dfe1, [X + 0.52, 0.95, Z + 0.33], [X + 0.72, 0.95, Z + 0.33], 0.008, { n: 7 });
    for (const [x, z, hex, h, r] of [[0.06, -0.14, 0xe0a02c, 0.15, 0.05], [0.2, -0.17, 0x5a8f54, 0.12, 0.055], [0.33, -0.12, 0xb9c4c8, 0.1, 0.045]]) b.lathe("paint", hex, [[r, 0], [r, h], [r * 0.92, h], [r * 0.92, h - 0.01], [0, h - 0.012]], [X + x, 0.876, Z + z], [0, 0, 0], 18).lathe("chrome", 0xd8dfe1, [[r * 1.03, h * 0.94], [r * 1.05, h * 0.97], [r * 1.03, h]], [X + x, 0.876, Z + z], [0, 0, 0], 18);
    b.lathe("paint", 0x3f6e63, [[0.045, 0], [0.05, 0.02], [0.05, 0.055], [0.036, 0.08], [0.012, 0.095], [0, 0.096]], [X - 0.12, 0.876, Z + 0.12], [0, 0, 0], 18).rod("chrome", 0xc9a24a, [X - 0.12, 0.965, Z + 0.12], [X - 0.02, 1.06, Z + 0.14], 0.0065, { r2: 0.003, n: 8 });
    b.add("canvas", box, 0xb0663e, [X + 0.3, 0.885, Z + 0.17], [0.24, 0.018, 0.17], [0, 0.4, 0]).add("canvas", box, 0x9a5634, [X + 0.36, 0.86, Z + 0.28], [0.16, 0.08, 0.02], [0.1, 0.1, 0.1]);
    // Under it a box of scrap and a can.
    b.add("wood", box, 0xb08a58, [X - 0.35, 0.34, Z], [0.5, 0.22, 0.36]).lathe("paint", 0xa8442c, [[0.12, 0], [0.12, 0.3], [0.03, 0.34], [0, 0.34]], [X + 0.32, 0.225, Z], [0, 0, 0], 18);
    // His tools on the board, from the smallest spanner to the largest, each on its hook.
    const U = x0 + 1.42, W = 1.7, t = z0 + 0.075, top = 2.02;
    for (let i = 0; i < 5; i++) TOOLS.spanner(b, U - W / 2 + 0.13 + i * 0.105, top, t, 0.22 + i * 0.05);
    TOOLS.hammer(b, U + 0.02, top, t); TOOLS.hammer(b, U + 0.02 + 0.24, top - 0.02, t); TOOLS.pliers(b, U + 0.45, top, t); TOOLS.pliers(b, U + 0.57, top - 0.01, t);
    for (const [i, hex] of [0xd8a02c, 0xb8402c, 0x2f6f9a, 0x4a8a54].entries()) TOOLS.driver(b, U + 0.38 + i * 0.075, top - 0.42, t, hex);
    TOOLS.saw(b, U - 0.3, top - 0.5, t); TOOLS.coil(b, U + 0.74, top - 0.06, t - 0.02);
    for (const x of [-1, 1]) for (const y of [-1, 1]) b.add("chrome", ball, 0xb8c0c2, [U + x * (W / 2 - 0.04), 1.65 + y * 0.44, z0 + 0.045], [0.022, 0.022, 0.014]);
    // A shelf on the right with what one keeps: jars of screws, a tin of paint, a lantern, a book.
    const S = x1 - 1.3 - wide * 0.08, sy = 1.2;
    b.add("wood", box, 0xa88250, [S, sy, z0 + 0.13], [1.24, 0.035, 0.24]); for (const x of [-0.5, 0.5]) b.add("wood", box, 0x6e5030, [S + x, sy - 0.1, z0 + 0.07], [0.035, 0.2, 0.05]).add("wood", box, 0x6e5030, [S + x, sy - 0.05, z0 + 0.13], [0.03, 0.03, 0.2], [0.7, 0, 0]);
    for (const [i, hex] of [0xb9c4c8, 0xc98a42, 0x8d979c].entries()) b.lathe("paint", 0xbfd2d4, [[0.044, 0], [0.046, 0.01], [0.046, 0.095], [0.036, 0.11], [0, 0.11]], [S - 0.5 + i * 0.115, sy + 0.018, z0 + 0.13], [0, 0, 0], 16).lathe("plain", hex, [[0.047, 0.012], [0.047, 0.066], [0, 0.066]], [S - 0.5 + i * 0.115, sy + 0.018, z0 + 0.13], [0, 0, 0], 12).lathe("paint", [0xb8342a, 0xe0a02c, 0x3f7a64][i], [[0.04, 0.108], [0.041, 0.132], [0, 0.133]], [S - 0.5 + i * 0.115, sy + 0.018, z0 + 0.13], [0, 0, 0], 16);
    b.lathe("paint", 0xe9e2d0, [[0.085, 0], [0.085, 0.16], [0.079, 0.16], [0.079, 0.15], [0, 0.15]], [S - 0.08, sy + 0.018, z0 + 0.13], [0, 0, 0], 22).add("paint", box, 0x3a9a80, [S - 0.08, sy + 0.1, z0 + 0.212], [0.1, 0.075, 0.012]);
    b.add("plain", box, 0x8a3a2c, [S + 0.12, sy + 0.1, z0 + 0.13], [0.035, 0.165, 0.13], [0, 0, -0.05]).add("plain", box, 0x3a5a78, [S + 0.16, sy + 0.095, z0 + 0.13], [0.03, 0.155, 0.13], [0, 0, -0.07]).add("plain", box, 0xb09048, [S + 0.2, sy + 0.1, z0 + 0.13], [0.036, 0.165, 0.13], [0, 0, -0.1]);
    b.lathe("paint", 0xb8342a, [[0.06, 0], [0.066, 0.012], [0.05, 0.05], [0.03, 0.06]], [S + 0.43, sy + 0.018, z0 + 0.13], [0, 0, 0], 18).lathe("glow", 0x8a6a34, [[0.036, 0.06], [0.046, 0.1], [0.036, 0.145]], [S + 0.43, sy + 0.018, z0 + 0.13], [0, 0, 0], 14).lathe("paint", 0xb8342a, [[0.04, 0.145], [0.05, 0.155], [0.022, 0.19], [0, 0.19]], [S + 0.43, sy + 0.018, z0 + 0.13], [0, 0, 0], 16).add("chrome", new T.TorusGeometry(0.07, 0.005, 5, 18, P), 0xc6cfd2, [S + 0.43, sy + 0.12, z0 + 0.13]);
    // The window: a frame with four panes, a sill.
    const wx = S - 0.02, wy = 1.83, ww = 0.98, wh = 0.62;
    for (const [x, y, w, h] of [[0, wh / 2, ww + 0.12, 0.07], [0, -wh / 2, ww + 0.12, 0.07], [-ww / 2, 0, 0.07, wh], [ww / 2, 0, 0.07, wh], [0, 0, 0.04, wh], [0, 0, ww, 0.035]]) b.add("wood", box, 0xc8b490, [wx + x, wy + y, z0 + 0.03], [w, h, 0.07]);
    b.add("wood", box, 0xb8a480, [wx, wy - wh / 2 - 0.045, z0 + 0.07], [ww + 0.2, 0.03, 0.16]);
    // On the floor: a crate with a rag over it, two tins, an old tyre against the wall.
    b.add("wood", box, 0xa88450, [x1 - 1.0, 0.19, z0 + 0.42], [0.56, 0.38, 0.42], [0, 0.2, 0]).add("wood", box, 0xc09a62, [x1 - 1.0, 0.39, z0 + 0.42], [0.6, 0.03, 0.46], [0, 0.2, 0]).add("canvas", box, 0x8a9a90, [x1 - 0.95, 0.415, z0 + 0.44], [0.34, 0.03, 0.3], [0, 0.5, 0]).lathe("paint", 0xd8a02c, [[0.1, 0], [0.1, 0.22], [0.092, 0.22], [0.092, 0.2], [0, 0.2]], [x1 - 1.62, 0, z0 + 0.36], [0, 0, 0], 22).lathe("chrome", 0x9aa4a8, [[0.075, 0], [0.075, 0.13], [0.069, 0.13], [0.069, 0.11], [0, 0.11]], [x1 - 1.86, 0, z0 + 0.5], [0, 0, 0], 20);
    // The lamp: a wire, a shade of green enamel, white inside.
    const L = plate ? [2.7, 1.98, z0 + 1.1] : [1.16, 1.66, z0 + 0.98];
    b.rod("plain", 0x14110e, [L[0], 3.6, L[2]], [L[0], L[1] + 0.14, L[2]], 0.006, { n: 6 }).lathe("paint", 0x2f6a56, [[0.03, 0.15], [0.05, 0.14], [0.06, 0.09], [0.11, 0.055], [0.24, -0.03], [0.25, -0.045], [0.245, -0.047]], L, [0, 0, 0], 36).lathe("glow", 0xffe2a8, [[0.243, -0.044], [0.1, 0.035], [0.05, 0.06], [0, 0.062]].reverse(), L, [0, 0, 0], 32).lathe("glow", 0xffffff, [[0, -0.05], [0.03, -0.04], [0.042, -0.01], [0.03, 0.02], [0.018, 0.05], [0, 0.05]], L, [0, 0, 0], 16);
    root.userData.lamp = L;
    root.add(b.mesh());
    // The stage: a round of boards with a hoop of iron, on a bearing.
    if (round) {
      const d = new Shop(), h = plate ? 0.05 : 0.075, n2 = plate ? 0 : Math.round((round * 2) / 0.19);
      if (plate) {
        d.lathe("cast", 0x6a7074, [[round - 0.16, h + 0.001], [0, h + 0.001]], [0, 0, 0], [0, 0, 0], 72);
        // Warning stripes around the edge, a cross of joints, and rows of small studs so that nobody slips.
        for (let i = 0; i < 72; i++) { const a = (i / 72) * 2 * P; d.add("plain", box, i % 2 ? 0xd8a02c : 0x1c1b1a, [sin(a) * (round - 0.085), h - 0.004, cos(a) * (round - 0.085)], [(round * 2 * P) / 72 + 0.012, 0.012, 0.165], [0, a, 0]); }
        for (const t of [0, P / 2]) d.add("plain", box, 0x26282a, [0, h + 0.0015, 0], [0.014, 0.002, (round - 0.17) * 2], [0, t, 0]);
        for (let x = -13; x < 14; x++) for (let z = -13; z < 14; z++) if (Math.hypot(x, z) * 0.2 < round - 0.24) d.add("cast", box, 0x8d9599, [x * 0.2, h + 0.003, z * 0.2], [0.075, 0.006, 0.02], [0, (x + z) % 2 ? P / 4 : -P / 4, 0]);
      }
      d.lathe("chrome", 0x6a7276, [[round * 0.94, 0.012], [round + 0.012, 0.012], [round + 0.016, 0.02], [round + 0.016, h - 0.012], [round + 0.008, h], [round - 0.012, h]], [0, 0, 0], [0, 0, 0], 64).add("plain", cyl, 0x0e0b09, [0, 0.012, 0], [round * 1.8, 0.02, round * 1.8]);
      for (let i = 0; i < n2; i++) { const x = -round + (i + 0.5) * ((round * 2) / n2), w = (round * 2) / n2 - 0.006, a = max(0.05, Math.sqrt(max(0, round * round - (Math.abs(x) + w / 2) ** 2))), c = Math.sqrt(max(0, round * round - max(0, Math.abs(x) - w / 2) ** 2)), s = Math.sign(x) || 1; d.skinned("wood", [0xd6b482, 0xc6a470, 0xe2c292, 0xbc9864][(i * 5) % 4], [h - 0.03, h].map((y) => [[x - (s * w) / 2, y, c * 0.988], [x + (s * w) / 2, y, a * 0.988], [x + (s * w) / 2, y, -a * 0.988], [x - (s * w) / 2, y, -c * 0.988]][s > 0 ? "slice" : "reverse"]())); }
      for (let i = 0; i < 20; i++) { const a = (i / 20) * P * 2; d.add("chrome", ball, 0xaab4b8, [sin(a) * (round + 0.016), h / 2, cos(a) * (round + 0.016)], [0.016, 0.022, 0.016]); }
      stage.add(d.mesh());
      stage.userData.high = h;
    } else stage.userData.high = 0;
    // Pictures that hang there.
    const board = new T.Mesh(new T.BoxGeometry(W, 0.96, 0.02), like(pegs(), 0.9));
    board.geometry.setAttribute("color", new T.Float32BufferAttribute(new Float32Array(board.geometry.attributes.position.count * 3).fill(1), 3));
    board.position.set(U, 1.65, z0 + 0.03);
    board.receiveShadow = true;
    const sky = new T.Mesh(new T.PlaneGeometry(ww, wh), flat(evening(), { color: 0xd8d8d8 }));
    sky.position.set(wx, wy, z0 + 0.004);
    const oil = new T.Mesh(new T.PlaneGeometry(2.6, 1.7).rotateX(-P / 2), flat(stain(), { transparent: true, opacity: 0.42, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    oil.position.set(round + 0.35, 0.004, 0.55);
    // Where the lamp falls on the floor it is brighter, softly to all sides.
    const pool = new T.Mesh(new T.PlaneGeometry(5.6, 4.2).rotateX(-P / 2), flat(halo(), { transparent: true, blending: T.AdditiveBlending, depthWrite: false, opacity: 0.16, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }));
    pool.position.set(0.3, 0.005, 0.1);
    root.add(board, sky, oil, pool);
    // The light one sees: around the bulb, and a cone of it with dust.
    const at = new T.Vector3(...L), sprite = (w, h, o) => { const q = new T.Sprite(keep(new T.SpriteMaterial({ map: root.userData.halo ??= keep(halo()), blending: T.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false, transparent: true, ...o }))); q.scale.set(w, h, 1); return q; };
    const bulb = sprite(1.5, 1.5, { opacity: 0.6 }), beam = new T.Mesh(new T.PlaneGeometry(2.5, 2.5), flat(ray(), { transparent: true, blending: T.AdditiveBlending, depthWrite: false, opacity: 0.34, side: T.DoubleSide, toneMapped: false }));
    bulb.position.copy(at).add(new T.Vector3(0, -0.03, 0.06)); bulb.renderOrder = 7;
    // A trapeze: narrow at the lamp, wide on the floor.
    const q = beam.geometry.attributes.position; for (let i = 0; i < q.count; i++) if (q.getY(i) > 0) q.setX(i, q.getX(i) * 0.2); else q.setX(i, q.getX(i) * 1.25);
    beam.scale.set(0.8, 0.66, 1); beam.position.set(L[0], L[1] - 0.86, L[2] - 0.1); beam.renderOrder = 6;
    root.add(bulb, beam);
    Object.assign(root.userData, { bulb, beam, sprite });
  });
  const shade = () => blot(keep);
  return { root, stage, style, shade, lamp: root.userData.lamp, bulb: root.userData.bulb, beam: root.userData.beam, sprite: root.userData.sprite, high: stage.userData.high, dispose() { for (const o of [root, stage]) { o.traverse((m) => m.isMesh && m.geometry.dispose()); o.removeFromParent(); } for (const j of junk) j.dispose(); } };
}
