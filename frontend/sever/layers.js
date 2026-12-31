// Everything that is built of many pieces of one kind, and everything that is one piece with nails, screws or bolts in it: boards
// overhead and under his feet, stones, tiles, slabs, sheets of iron, pales, stairs, rails, glass. A surface may be a wall, the
// ground or the slope of a roof. More chores for scripts.js, made of the gestures in deeds.js.
import * as T from "three";
import { Batch } from "./batch.js";
import { apart, rand } from "./dice.js";
import { kit, stone } from "./props.js";
import { Hand, Puppet, V, against, around } from "./palms.js";
import { carry, clamp, draw, ease, over, past, press, strike, taps, turning, wait } from "./deeds.js";
import { assemble, wallAt } from "./worksite.js";
import { topOfHouse } from "./wings.js";

const P = Math.PI, E = P / 2, { sin, cos, max, min, abs, exp } = Math, UP = V(0, 1, 0), I = new T.Quaternion(), pick = (a) => a[Math.floor(rand() * a.length)], wob = (v) => (rand() - 0.5) * v;
const FRESH = [0xf2cf98, 0xe8bf84, 0xf6daa8, 0xe2b478, 0xeec68c], CLAY = [0xc4745a, 0xb4644c, 0xd08a6c, 0xa65a46, 0xbc6c54, 0xc87e64], STONE = [0xd0c8bc, 0xbab2a6, 0xdcd4c8, 0xaea69a, 0xc6beb0], IRON = 0x3b444a, STEEL = 0xb9c3c8, OAK = 0x4e3424;
export const mesh = (draw2) => { const b = new Batch(); b.on({ name: "thing" }, () => { b.at(0, 0, 0, 5); draw2(b); }); const g = b.mesh(); g.traverse((m) => { if (m.isMesh) m.geometry.translate(0, -5, 0); }); return g; };
export const EU = (x, y, z) => new T.Quaternion().setFromEuler(new T.Euler(x, y, z, "YXZ"));

// ---------- a surface ----------
// on: [x, z, turn, y]: a point of it and where it looks. tilt: 0 a wall, -90 the ground, 90 a ceiling, between them a slope over
// his head. at(right, up, out): a point on it; on the ground up is away from him. item: on this thing instead.
// roof: [x, z]: up there on the ridge of the house, he stands on the slope before it.
// Several places on walls may be told, [[x, z, turn], ...]: the first one without a window or a door is taken.
const free = (k, [x, z, turn = 0], w) => { const h = abs(cos(turn)) > 0.5; return !k.site.gaps.some((q) => (q.dir === "h") === h && abs((h ? q.z : q.x) - (h ? z : x)) < 0.4 && abs((h ? q.x : q.z) - (h ? x : z)) < (q.w + w) / 2 + 0.12); };
export function frame(k, o) {
  if (Array.isArray(o.on?.[0])) o = { ...o, on: o.on.find((q) => free(k, q, o.span || (o.grid ? o.grid[0] * o.grid[2] : o.size?.[0] ?? 0.4))) || o.on[0] };
  if (Array.isArray(o.roof)) { const top = topOfHouse(k.site.st.house || 0); o = { ...o, on: [...o.roof, 0, top], free: true, ground: top - 0.45, roof: null }; }
  const it = o.item ? k.site.items.filter((q) => q.name === o.item)[o.n || 0] : null, [x, z, turn = 0, y] = it ? [it.home.x, it.home.z, it.turn, it.home.y] : o.on, t = ((o.tilt || 0) * P) / 180, h = V(sin(turn), 0, cos(turn)), u = V(cos(turn), 0, -sin(turn));
  const n = V().copy(h).multiplyScalar(cos(t)).addScaledVector(UP, -sin(t)), v = V().copy(UP).multiplyScalar(cos(t)).addScaledVector(h, sin(t)), base = y ?? k.site.W.floorAt(x, z, o.l || 0), thick = o.thick ?? (t || it || o.free ? 0 : 0.004 + wallAt(k.site.W, x, z, turn)), q = new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(u, v, n)), org = V(x, base, z).addScaledVector(n, thick), back = q.clone().invert();
  const F = { it, n, u, v, h, q, org, base, tilt: t, at: (a, b, c = 0) => V().copy(org).addScaledVector(u, a).addScaledVector(v, b).addScaledVector(n, c), local: (p) => V().copy(p).sub(org).applyQuaternion(back), turned: (r) => back.clone().multiply(r), group() { const g = new T.Group(); g.position.copy(org); g.quaternion.copy(q); k.scene.add(g); return g; } };
  // Where he stands and where he looks. eye: how high his eyes are over the ground, far: how far away from it, side, look: [a, b].
  F.view = (w = {}) => {
    const [a, b] = w.look || [0, 0], s = w.side || 0, aim = F.at(a, b, w.c || 0), eye = base2(k, o, base) + (w.eye ?? (t < -0.5 ? 1.28 : 1.6)), far = w.far ?? (t < -0.5 ? 0.62 : t > 0.5 ? 0.5 : 0.86), p = V().copy(aim).addScaledVector(h, far).addScaledVector(u, s);
    p.y = eye;
    return { p, at: V().copy(aim).addScaledVector(UP, w.up || 0), n: h };
  };
  return F;
}
const base2 = (k, o, base) => (o.ground ?? (o.free && o.on?.[3] > 1.5 ? o.on[3] - 0.45 : null) ?? (o.tilt ? k.site.W.floorAt(o.on?.[0] ?? 0, o.on?.[1] ?? 0, 0) : base));

// ---------- how pieces look ----------
// Drawn around their own middle: x to the right, y up on the surface, z out of it. w, h: how large, i: which one.
export const DRAW = {
  plank: (b, w, h, o, i) => { b.box(o.old ? "wood" : "grain", o.hex ?? FRESH[(i * 3 + 1) % 5], 0, -h / 2 + 0.003, 0, w, h - 0.006, o.thick2 || 0.028); if (!o.mine) for (const x of o.heads || [-w * 0.42, 0, w * 0.42]) b.cyl("*metal", 0x8c979c, x, -0.0015, 0.0145, 0.0062, 0.003, 8, 0.0062, E); },
  beam: (b, w, h, o) => b.box("grain", o.hex ?? 0x8a5c3a, 0, -h / 2, 0, w, h, o.thick2 || h),
  brick: (b, w, h, o, i) => b.soft("concrete", (o.tones || CLAY)[(i * 5 + (i >> 2)) % 6], 0, -h / 2 + 0.006, 0, w - 0.012, h - 0.012, o.thick2 || 0.1, 0.007),
  stone: (b, w, h, o, i) => b.soft("rock", STONE[(i * 3) % 5], 0, -h / 2 + 0.008, 0, w - 0.016 - (i % 3) * 0.012, h - 0.016 - (i % 2) * 0.012, (o.thick2 || 0.26) - (i % 4) * 0.014, 0.045, 0.02 * ((i % 3) - 1), 0, 0.022 * ((i % 5) - 2)),
  tile: (b, w, h, o, i) => b.soft("*plain", (o.tones || [0xf2ecdc, 0xe8e2d2, 0xf6f0e2, 0x3f8a80])[i % 7 === 3 ? 3 : i % 3], 0, -h / 2 + 0.002, 0, w - 0.005, h - 0.005, 0.014, 0.004),
  slab: (b, w, h, o, i) => b.soft("concrete", [0xd8ccb8, 0xc4b8a4, 0xe2d6c2, 0xb8ac9a, 0xcfc2ae][(i * 3) % 5], 0, -h / 2 + 0.006, 0, w - 0.014, h - 0.014, 0.07, 0.012),
  sheet: (b, w, h, o, i) => { b.box("*plain", o.hex ?? [0x93a2a9, 0x86959d, 0x9dabb1][i % 3], 0, -h / 2, 0, w, h, 0.008); const m = Math.round(w / 0.075); for (let j = 0; j <= m; j++) b.rod("*plain", o.hex ?? [0xa8b5ba, 0x99a7ad][j % 2], -w / 2 + (j * w) / m, -h / 2, 0.004, -w / 2 + (j * w) / m, h / 2, 0.004, 0.0125, 5); },
  pale: (b, w, h, o, i) => b.lathe("bark", [0xe8b890, 0xd8a47c, 0xf0c8a0, 0xc8966e][i % 4], [[0, -h / 2], [w * 0.47, -h / 2], [w * 0.44, h / 2 - 0.24]], 0, 0, 0, 9).lathe("wood", 0xf6d8a4, [[w * 0.44, h / 2 - 0.24], [0, h / 2]], 0, 0, 0, 9),
  bar: (b, w, h) => b.box("*metal", 0x3b464c, 0, -h / 2, 0, w, h, w).lathe("*metal", 0xd8a848, [[w * 1.05, 0], [w * 0.55, 0.05], [0, 0.14]], 0, h / 2, 0, 4),
  tread: (b, w, h, o, i) => b.box("grain", [0xc4925e, 0xb98654][i % 2], 0, -h / 2, 0, w, h, o.thick2 || 0.3).box("grain", 0x6a4630, 0, h / 2 - 0.004, (o.thick2 || 0.3) / 2 - 0.02, w - 0.02, 0.008, 0.035),
  sleeper: (b, w, h, o, i) => b.box("wood", [0xb8906a, 0xa88060][i % 2], 0, -h / 2, 0, w, h, 0.1),
  shelfboard: (b, w, h, o, i) => b.box("grain", o.hex ?? FRESH[i % 5], 0, -h / 2, 0, w, h, o.thick2 || 0.28),
  duct: (b, w, h) => { b.cyl("*plain", 0xa9b6bd, 0, -h / 2, 0, w / 2, h, 18); for (const e of [-1, 1]) b.ring("*plain", 0xc6d0d5, 0, e * (h / 2 - 0.012), 0, w / 2 + 0.004, 0.011, 0, 0, 0, 16, 5); },
  jar: (b, w, h, o, i) => { b.lathe("*plain", [0xc8482e, 0xd89a34, 0x7a9a44, 0x8a3a5a][i % 4], [[w * 0.44, 0], [w * 0.48, h * 0.1], [w * 0.48, h * 0.7], [w * 0.36, h * 0.8], [0, h * 0.8]], 0, -h / 2, 0, 12).cyl("*metal", 0xe0c070, 0, h * 0.28, 0, w * 0.4, h * 0.13, 12); },
  crate: (b, w, h) => { b.box("grain", 0xe0b880, 0, -h / 2, 0, w, h, w * 0.8); for (const y of [-h / 2 + 0.01, h / 2 - 0.06]) b.box("grain", 0xb98a54, 0, y, 0, w * 1.03, 0.05, w * 0.84); },
  // Things that come one by one.
  // As they are in mast() in wings.js: the horns to both sides, the lattice in three lengths, the dish.
  horn: (b) => b.lathe("*plain", 0xd8402c, [[0.07, -0.26], [0.1, -0.1], [0.3, 0.26], [0.27, 0.26], [0, -0.05]], 0, 0, 0, 18, 0, 0, -E),
  antenna: (b, w0, h0, o, i) => {
    const w = 0.26, H4 = 4.4, y = (u) => -0.3 + (H4 + 0.3) * u, [from, to] = [[0, 3], [3, 6], [6, 8]][i], mid = (y(from / 8) + y(to / 8)) / 2;
    for (let e = 0; e < 3; e++) {
      const A = (e * 2 * P) / 3, B = A + (2 * P) / 3, x = sin(A) * w, z = cos(A) * w, X = sin(B) * w, Z = cos(B) * w, k0 = 1 - (from / 8) * 0.7, k1 = 1 - (to / 8) * 0.7;
      b.bar("*metal", 0xd8402c, x * k0, y(from / 8) - mid, z * k0, x * k1, y(to / 8) - mid, z * k1, 0.05);
      for (let k = from; k < to; k++) { const p = 1 - (k / 8) * 0.7, q = 1 - ((k + 1) / 8) * 0.7; b.bar("*metal", k % 2 ? 0xf0ece4 : 0xd8402c, x * p, y(k / 8) - mid, z * p, X * q, y((k + 1) / 8) - mid, Z * q, 0.028); }
    }
    for (const [v, r] of [[H4 * 0.62, 0.9], [H4 * 0.76, 0.7], [H4 * 0.9, 0.5]]) if (v > y(from / 8) && v < y(to / 8)) b.box("*metal", 0xc2cbd0, 0, v - mid, 0, r * 2, 0.03, 0.03).box("*metal", 0xc2cbd0, 0, v - mid, 0, 0.03, 0.03, r * 1.3);
    if (i > 1) b.ball("!plain", 0xe02818, 0, H4 + 0.1 - mid, 0, 0.09, 0.11, 0.09, 8, 6);
  },
  dish: (b) => b.frame(0, 0, 0, E * 0.7, 0.5, 0, () => b.lathe("*plain", 0xe8ece8, [[0, 0], [0.28, 0.06], [0.42, 0.19], [0.4, 0.2], [0.26, 0.09], [0, 0.04]], 0, 0, 0, 20).rod("*metal", IRON, 0, 0, 0, 0, 0.34, 0, 0.016, 6)),
  lantern: (b) => b.cyl("*metal", 0x4a4038, 0, -0.17, 0, 0.085, 0.045, 11).cyl("!plain", 0xffc870, 0, -0.125, 0, 0.052, 0.15, 10).cyl("*metal", 0x4a4038, 0, 0.025, 0, 0.078, 0.055, 11, 0.03).ring("*metal", 0x4a4038, 0, 0.13, 0, 0.06, 0.006, E, 0, 0, 14, 5),
  // A post with an arm and a lantern on it, for places without a wall.
  lamppost: (b, w, h) => { b.box("grain", 0xb98a5c, 0, -h / 2, 0, 0.09, h, 0.09).bar("grain", 0xa87a4e, 0, h / 2 - 0.09, 0, 0.36, h / 2 - 0.05, 0, 0.05).bar("grain", 0xa87a4e, 0, h / 2 - 0.36, 0, 0.24, h / 2 - 0.08, 0, 0.04); b.frame(0.31, h / 2 - 0.29, 0, 0, 0, 0, () => DRAW.lantern(b)); },
  streetlamp: (b, w, h, o) => { if (o.cap) b.box("concrete", 0xd8d0c4, 0, -0.39, 0, 0.6, 0.1, 0.6).box("concrete", 0xc8c0b4, 0, -0.29, 0, 0.32, 0.09, 0.32); b.box("*metal", IRON, 0, -0.2, 0, 0.2, 0.05, 0.2).box("!plain", 0xf0a848, 0, -0.15, 0, 0.17, 0.24, 0.17).lathe("*metal", IRON, [[0.2, 0], [0.03, 0.13], [0, 0.13]], 0, 0.09, 0, 4, 0, P / 4).box("*metal", IRON, 0, 0.21, 0, 0.03, 0.05, 0.03); },
  blade: (b) => { b.cyl("*plain", 0xc4ced3, 0, -0.006, 0, 0.3, 0.012, 40, 0.3, E); for (let i = 0; i < 26; i++) { const a = (i / 26) * 2 * P; b.box("*plain", 0xc4ced3, cos(a) * 0.306, sin(a) * 0.306 - 0.012, 0, 0.042, 0.024, 0.011, 0, 0, a + 0.7); } b.cyl("*plain", 0xb8342a, 0, -0.009, 0.004, 0.1, 0.018, 20, 0.1, E); },
  wheel: (b) => { b.ring("*metal", 0x59646b, 0, 0, 0, 0.28, 0.026, E, 0, 0, 30, 7); for (let i = 0; i < 6; i++) b.rod("*metal", 0x8c979c, 0, 0, 0, cos((i * P) / 3) * 0.28, sin((i * P) / 3) * 0.28, 0, 0.011, 6); b.cyl("*metal", 0xd0a040, 0, -0.04, 0, 0.045, 0.08, 12, 0.045, E); },
  sign: (b, w, h, o) => { b.box("grain", 0x6a4630, 0, -h / 2 - 0.03, -0.008, w + 0.06, h + 0.06, 0.03).sign(o.art || "garage", 0, -h / 2, 0.01, w, h); },
  board: (b, w, h) => b.box("grain", 0xb98a5c, 0, -h / 2, 0, w, h, 0.02),
  pot: (b, w, h, o, i) => { const c = [0xb8703c, 0x8c979c, 0x3f6f6a][i % 3], r = w / 2; b.lathe("*metal", c, [[r * 0.86, -h / 2], [r, -h / 2 + 0.02], [r, h * 0.3], [r * 1.05, h * 0.34], [r * 0.94, h * 0.32], [0, -h / 2 + 0.03]], 0, 0, 0, 16).rod("*metal", IRON, 0, h * 0.24, 0, 0, h * 0.24 + 0.2, 0, 0.0085, 6).ring("*metal", IRON, 0, h * 0.24 + 0.215, 0, 0.018, 0.005, E, 0, 0, 10, 4); },
  herbs: (b, w, h, o, i) => { for (let j = 0; j < 5; j++) b.card(i % 2 ? "hay" : "fern", [0x9ab868, 0xc8b070, 0x88a858][j % 3], wob(0.05), -h / 2, wob(0.05), w, h, j * 0.7, { roll: P, up: 0.2 }); b.cyl("plain", 0xb88a50, 0, h / 2 - 0.09, 0, 0.018, 0.05, 8); },
  hatchlamp: (b) => b.cyl("*metal", IRON, 0, -0.03, 0, 0.1, 0.05, 14).ball("!plain", 0xffd890, 0, -0.07, 0, 0.075, 0.06, 0.075, 12, 7).ring("*metal", IRON, 0, -0.05, 0, 0.08, 0.008, 0, 0, 0, 14, 5),
  log: (b, w, h) => { b.rod("bark", 0xe0b088, -w / 2, 0, 0, w / 2, 0, 0, h / 2, 14); for (const s of [-1, 1]) b.cyl("plain", 0xf4d8a4, s * (w / 2 + 0.002), -0.004, 0, h / 2 - 0.018, 0.008, 14, h / 2 - 0.018, 0, 0, E).cyl("plain", 0xd8a868, s * (w / 2 + 0.005), -0.004, 0, h / 4, 0.008, 12, h / 4, 0, 0, E); },
  ladle: (b) => b.lathe("*metal", 0x4a4340, [[0, -0.25], [0.2, -0.25], [0.29, 0.22], [0.31, 0.24], [0.26, 0.23], [0.19, -0.16], [0, -0.16]], 0, 0, 0, 20).ring("*metal", IRON, 0, 0.17, 0, 0.292, 0.02, 0, 0, 0, 24, 6).rod("*metal", IRON, -0.3, 0.1, 0, -0.26, 0.42, 0, 0.012, 7).rod("*metal", IRON, 0.3, 0.1, 0, 0.26, 0.42, 0, 0.012, 7).rod("*metal", IRON, -0.27, 0.42, 0, 0.27, 0.42, 0, 0.015, 7),
  bracket: (b) => b.box("*plain", 0xe07a2a, 0, -0.14, 0, 0.28, 0.28, 0.02).box("*plain", 0xb85a1e, 0, -0.02, 0.03, 0.2, 0.05, 0.06),
  // A pot of clay with a young plant in it.
  seedling: (b, w, h, o, i) => { b.lathe("plain", [0xc06a44, 0xb45e3c, 0xcc7850][i % 3], [[w * 0.32, 0], [w * 0.44, h * 0.44], [w * 0.5, h * 0.45], [w * 0.5, h * 0.54], [w * 0.42, h * 0.54], [0, h * 0.5]], 0, -h / 2, 0, 14).cyl("dirt", 0x5a4232, 0, h * 0.01, 0, w * 0.42, 0.006, 12); for (let j = 0; j < 5; j++) { const a = j * 1.26 + i, r = w * (0.2 + (j % 2) * 0.16); b.rod("plain", 0x6a9a3c, 0, h * 0.02, 0, cos(a) * r * 0.6, h * (0.26 + (j % 3) * 0.08), sin(a) * r * 0.6, 0.004, 5).ball("plain", [0x7fc04a, 0x5fa83c, 0x93cf5c][j % 3], cos(a) * r, h * (0.3 + (j % 3) * 0.08), sin(a) * r, 0.034, 0.01, 0.022, 7, 4); } },
  gateleaf: (b, w, h, o, i = 0) => {
    // Plates of steel with bands and rivets, as at the strong wall.
    if (o.steel) { b.box("*metal", 0x4a565d, 0, -h / 2, 0, w, h, 0.07); for (const y of [-h / 2 + 0.08, -0.04, h / 2 - 0.2]) { b.box("*metal", 0x323b40, 0, y, 0, w, 0.12, 0.11); for (let i = 0; i < 4; i++) b.ball("*metal", 0xc8a058, ((i + 0.5) / 4 - 0.5) * w, y + 0.06, 0.06, 0.028, 0.028, 0.016, 7, 5); } b.box("*metal", 0xd8a848, w * (i % 2 ? -0.4 : 0.4), -0.12, 0.06, 0.04, 0.26, 0.05); return; } b.box("plank", 0xc85a28, 0, -h / 2, 0, w, h, 0.05); for (const y of [-h / 2 + 0.03, -0.06, h / 2 - 0.15]) b.box("*metal", 0x4a5258, 0, y, 0.02, w, 0.12, 0.06); for (const x of [-w / 2 + 0.05, w / 2 - 0.05]) b.box("*metal", 0x4a5258, x, -h / 2, 0.02, 0.1, h, 0.06); },
  switchbox: (b) => b.box("*metal", 0x6b777e, 0, -0.16, 0.03, 0.22, 0.32, 0.06).box("*metal", 0x4a5459, 0, -0.13, 0.062, 0.16, 0.26, 0.008).box("*plain", 0xf0b82c, 0, 0.1, 0.067, 0.12, 0.024, 0.004),
};

// ---------- how he holds them ----------
// under: the lower edge from below, sides: left and right, top: from above, one: with the left hand only, his tool stays in the right.
export function grasp(k, how, F, p, q, w, h, d = 0.05) {
  const { n, u, v } = F, flat = F.tilt < -0.5, over2 = F.tilt > 0.5;
  if (how === "under") { for (const e of [k.right, k.left]) { const at = V(e.side * min(w * 0.36, 0.32), -h / 2, 0).applyQuaternion(q).add(p), out = over2 ? F.h : n; k.busy(e); e.stiff = 26; e.aim(at.addScaledVector(out, 0.034).addScaledVector(UP, -0.02), Hand.turn(V().copy(out).negate().addScaledVector(UP, 0.12), V(0, -1, 0).addScaledVector(out, 0.1)), "board"); } return; }
  // Overhead he presses it up with both palms.
  if (how === "push") { for (const e of [k.right, k.left]) { const at = V(e.side * min(w * 0.32, 0.3), -h * 0.1, d / 2).applyQuaternion(q).add(p); k.busy(e); e.stiff = 26; e.aim(...against(at, n, V().copy(F.h).negate().addScaledVector(u, e.side * 0.3).addScaledVector(n, -0.2), 0.022), "flat"); } return; }
  const ends = how === "one" ? [k.left] : [k.right, k.left];
  for (const e of ends) {
    k.busy(e); e.stiff = 26;
    if (how === "one") { const at = V(0, flat ? 0 : h / 2, d / 2).applyQuaternion(q).add(p); e.aim(at.addScaledVector(flat ? n : v, 0.012).addScaledVector(flat ? V().copy(v).negate() : n, 0.03), Hand.turn(V().copy(flat ? v : n).multiplyScalar(flat ? 1 : -1).addScaledVector(u, 0.45), V().copy(flat ? n : v).addScaledVector(flat ? V().copy(v).negate() : n, 0.3)), "claw"); continue; }
    const s = V(1, 0, 0).applyQuaternion(q), at = V(e.side * (w / 2), 0, how === "top" ? d / 2 : 0).applyQuaternion(q).add(p), f = flat ? V().copy(v).multiplyScalar(0.7).addScaledVector(n, -0.6).addScaledVector(s, e.side * -0.3) : V().copy(n).negate().addScaledVector(UP, 0.25).addScaledVector(s, e.side * -0.2);
    e.aim(at.addScaledVector(s, e.side * 0.022).addScaledVector(n, flat ? 0.02 : 0), Hand.turn(f, V().copy(s).multiplyScalar(e.side).addScaledVector(UP, 0.35)), "claw");
  }
}
const nail = (b) => b.rod("*metal", STEEL, 0, 0, 0, 0, 0, -0.07, 0.0028, 6).cyl("*metal", 0xdfe6e9, 0, -0.0015, 0, 0.0072, 0.003, 10, 0.0072, E);
const screw = (b) => { b.cyl("*metal", 0xe0c070, 0, -0.002, 0, 0.0085, 0.004, 12, 0.0085, E).box("*metal", 0x6a5a30, 0, -0.0012, 0.0021, 0.013, 0.0024, 0.0006).rod("*metal", 0xc8b070, 0, 0, 0, 0, 0, -0.05, 0.0036, 7); for (let i = 0; i < 6; i++) b.ring("*metal", 0xe0c888, 0, 0, -0.012 - i * 0.006, 0.0036, 0.0011, E, 0, 0, 8, 3); };
const bolt = (b) => b.cyl("*metal", 0xd8dee1, 0, -0.006, 0, 0.017, 0.012, 6, 0.017, E).cyl("*metal", 0x8c979c, 0, -0.012, 0, 0.0085, 0.024, 9, 0.0085, E).cyl("*metal", 0xa8b2b6, 0, -0.001, -0.007, 0.025, 0.002, 14, 0.025, E);

// ---------- what holds it ----------
// by: nail, screw, bolt, or knock (a mallet or the sledge, move(deep) lets the thing sink). at: a point on the surface.
export function* fasten(k, F, by, [a, b, c = 0], o = {}) {
  const wall = abs(F.tilt) < 0.5, head = F.tilt > 0.5, inn = V().copy(F.n).negate(), axis = o.axis || (wall ? V().copy(UP).addScaledVector(F.u, 0.3) : head ? V().copy(F.u).multiplyScalar(-1).addScaledVector(F.v, 0.25) : V().copy(F.v).addScaledVector(F.u, -0.25));
  const hold = () => { if (!o.both) { const p = F.at(a - 0.2, b + (o.steady ?? 0), c); k.busy(k.left); k.left.stiff = 12; k.left.aim(...against(p, F.n, V().copy(F.v).multiplyScalar(head ? (F.tilt > 1.3 ? -0.4 : 0.9) : 1).addScaledVector(F.u, 0.35), 0.021), "flat"); } };
  if (by === "nail") {
    const m = mesh(nail), show = (deep, bent) => { m.position.copy(F.at(a, b, c + 0.052 * (1 - deep))); m.quaternion.copy(F.q).multiply(EU(bent * 0.5, bent, 0)); };
    k.scene.add(m); show(0, 0); hold();
    yield* strike(k, { at: (deep) => F.at(a, b, c + 0.054 * (1 - deep)), axis, front: inn, show, bend: V().copy(F.u).multiplyScalar(0.05), blow: () => k.chips(F.at(a, b, c + 0.02), F.n, 2, 0.6) });
  } else if (by === "knock") {
    if (!o.both) hold();
    yield* strike(k, { tool: o.tool || "mallet", at: (deep) => F.at(a, b, c - (o.sink || 0) * deep), axis, front: inn, show: (deep) => o.move?.(deep), blows: o.blows || 2, both: o.both, sound: o.sound || "hand-wood", last: o.last || o.sound || "hand-wood", dull: true, spark: o.spark || "wood", force: o.force || 1, swing: o.swing, back: o.back, beat: o.beat, blow: () => { if (o.dust !== 0) k.puff(F.at(a, b, c), F.n, 3, 0.7); o.blow?.(); } });
  } else if (by === "screw") {
    const m = mesh(screw), t = k.tool("brace"), knob = k.tool("knob"), p = V(), g = V(), r = 0.092, turn = new T.Quaternion();
    let ang = 0, notch = 0;
    k.scene.add(m);
    const pose = (u) => {
      const out = 0.044 * (1 - u);
      m.position.copy(F.at(a, b, c + out)); m.quaternion.copy(F.q).multiply(EU(0, 0, -ang));
      p.copy(F.at(a, b, c + out + 0.236));
      turn.copy(F.q).multiply(EU(0, 0, -ang));
      g.set(r, 0, 0).applyQuaternion(turn).add(p);
      const [hp, hq] = around(g, V().copy(inn), k.right.elbow, 1, 0.032, 0.03);
      k.busy(k.right); k.right.stiff = 30; k.right.aim(hp, hq, "fist");
      k.show(t, k.right, p, turn); k.show(knob, k.left, p, F.q);
      const e = F.at(a, b, c + out + 0.236 + 0.186);
      k.busy(k.left); k.left.stiff = 24; k.left.aim(V().copy(e).addScaledVector(F.n, 0.018), Hand.turn(V().copy(F.v).multiplyScalar(wall ? 0.7 : 1).addScaledVector(F.u, 0.5).addScaledVector(inn, 0.3), F.n), "claw");
    };
    pose(0);
    yield* press(k, { at: () => F.at(a, b, c + 0.02), sec: o.sec || 1.05, step(u, dt, down) { if (down) { ang += dt * 9.5; if (Math.floor(ang / 2.1) > notch) { notch = Math.floor(ang / 2.1); k.play("hand-turn", 0.8, u); k.buzz(4); if (notch % 2) k.chips(F.at(a, b, c + 0.01), F.n, 1, 0.3); } } pose(u); } });
    k.play("hand-tight", 0.7); k.jolt(0.25, F.n); k.buzz(10); k.burst(F.at(a, b, c), F.n, 3);
  } else if (by === "bolt") {
    const m = mesh(bolt), p = F.at(a, b, c), turn = V();
    m.quaternion.copy(F.q); k.scene.add(m); m.position.copy(p);
    if (o.steady !== null) hold();
    yield* turning(k, { at: p, rounds: o.rounds || 0.95, r: 50, step(u) {
      const ang = u * (o.rounds || 0.95) * 2 * P, w = (ang % 1.3) / 1.3, an = (o.lean ?? 0.75) - w * 1.3;
      m.quaternion.copy(F.q).multiply(EU(0, 0, -ang)); m.position.copy(p).addScaledVector(F.n, 0.016 * (1 - u));
      turn.set(sin(an), cos(an), 0).applyQuaternion(F.q);
      k.wield(k.right, "wrench", V().copy(m.position).addScaledVector(turn, -0.185).addScaledVector(F.n, 0.004), turn, V(cos(an), -sin(an), 0).applyQuaternion(F.q)); k.right.stiff = 26;
    } });
    k.burst(p, F.n, 4);
  }
}
// Mortar or glue is drawn over a few spots with the trowel. n: how the ground of it looks, along: the way of the trowel. Returns the
// lumps, so that what is laid on them can press them flat.
export function* spread(k, { spots, n, along, face, wide = 0.05, high = 0.012, hex = 0xe0d8ca, reach = 0.055, sound = "hand-trowel", blade }) {
  const q = new T.Quaternion().setFromUnitVectors(UP, n), N = spots.length, doll = apart(61, () => new Puppet(Array.from({ length: N }, () => { const a = wob(0.03), e = rand(); return (b) => b.ball("concrete", hex, 0, 0, 0, wide * (0.8 + e * 0.3), high, wide * 0.92, 9, 5).ball("concrete", 0xeae4d6, a, high * 0.4, wob(0.03), 0.015, high, 0.02, 7, 4); })));
  k.scene.add(doll.mesh); k.drops.push(() => doll.dispose());
  for (let i = 0; i < N; i++) doll.hide(i);
  let lean = 0;
  yield* draw(k, { spots, n, reach, rest: V().copy(spots[0]).addScaledVector(n, 0.04).addScaledVector(along, -0.05), sound, every: 0.13, path: spots.length > 3 ? [spots[0], spots[Math.floor(N / 2)], spots[N - 1]] : undefined,
    touch: (i) => { doll.put(i, spots[i], q); if (!past.on) k.puff(spots[i], n, 1, 0.22, [0.9, 0.88, 0.82]); },
    move: (p, u, down) => { lean += ((down ? 1 : 0) - lean) * 0.2; const a = V().copy(blade || along).negate().addScaledVector(face, -0.5 + lean * 0.3).normalize(), at = V().copy(p).addScaledVector(a, -0.2).addScaledVector(n, 0.055 + (down ? 0 : 0.03)); k.wield(k.right, "trowel", at, a, V().copy(n).negate()); k.right.stiff = 24; } });
  return { doll, q, flat: (i, s = 0.35) => doll.put(i, V().copy(spots[i]).addScaledVector(n, -high * 0.5), q, V(1.1, s, 1.2)) };
}

// ---------- places of many pieces ----------
// grid: [columns, rows, width of one, height of one], odd: every other row is shifted by half, at: [a, b] of the middle of the lowest
// row. places: told one by one: [a, b, c, turned]. Returns them in the order in which they are laid.
function places(o) {
  if (o.places) return o.places.map(([a, b, c = 0, r = 0, w, h]) => ({ a, b, c, r, w: w ?? o.size[0], h: h ?? o.size[1] }));
  const [nx, ny, w, h] = o.grid, [a0, b0] = o.at || [0, h / 2], list = [];
  for (let j = 0; j < ny; j++) {
    const shift = o.odd && j % 2;
    for (let i = shift ? -1 : 0; i < nx; i++) { const lo = max(0, i + (shift ? 0.5 : 0)), hi = min(nx, i + 1 + (shift ? 0.5 : 0)); if (hi - lo > 0.2) list.push({ a: a0 + ((lo + hi) / 2 - nx / 2) * w, b: b0 + j * h * (o.down ? -1 : 1), c: 0, r: 0, w: (hi - lo) * w, h, j }); }
  }
  return list;
}
// What stands behind them until they cover it.
const BACKS = {
  laths(b, x0, y0, x1, y1) { const w = x1 - x0, h = y1 - y0; b.box("plain", 0x4a4440, (x0 + x1) / 2, y0, 0.006, w, h, 0.012); for (let i = 0; i <= Math.round(w / 0.46); i++) b.box("grain", 0xd8b078, x0 + 0.04 + (i * (w - 0.08)) / Math.round(w / 0.46), y0, 0.026, 0.055, h, 0.036); },
  // For what lies across: beams in the ground.
  joists(b, x0, y0, x1, y1) { const w = x1 - x0, h = y1 - y0; b.box("dirt", 0x6a5a4c, (x0 + x1) / 2, y0, 0.004, w, h, 0.008); for (let i = 0; i <= Math.round(w / 0.5); i++) b.box("grain", 0x9a7048, x0 + 0.05 + (i * (w - 0.1)) / Math.round(w / 0.5), y0, 0.022, 0.07, h, 0.04); },
  // The same on posts: a floor above the floor.
  deck(b, x0, y0, x1, y1) { const w = x1 - x0, h = y1 - y0, deep = 1.24; for (let i = 0; i <= Math.round(w / 0.5); i++) b.box("grain", 0x9a7048, x0 + 0.05 + (i * (w - 0.1)) / Math.round(w / 0.5), y0, -0.03, 0.07, h, 0.12); for (const y of [y0 + 0.02, y1 - 0.12]) b.box("*metal", 0x4f7a86, (x0 + x1) / 2, y, -0.15, w, 0.1, 0.12); for (const x of [x0 + 0.06, x1 - 0.06]) for (const y of [y0 + 0.07, y1 - 0.07]) b.box("*metal", 0x4f7a86, x, y - 0.05, -0.15 - deep / 2, 0.1, 0.1, deep); },
  plaster(b, x0, y0, x1, y1) { b.box("plaster", 0xd8d0c0, (x0 + x1) / 2, y0, 0.008, x1 - x0, y1 - y0, 0.014); },
  sand(b, x0, y0, x1, y1) { b.box("dirt", 0xe8cfa4, (x0 + x1) / 2, y0, 0.006, x1 - x0, y1 - y0, 0.02); },
  rafters(b, x0, y0, x1, y1) { const w = x1 - x0, h = y1 - y0; for (let i = 0; i <= Math.round(w / 0.62); i++) b.box("grain", 0xb8885a, x0 + 0.04 + (i * (w - 0.08)) / Math.round(w / 0.62), y0 - 0.1, 0.035, 0.07, h + 0.2, 0.07); },
  // The hole in a roof: nothing but the sky.
  sky(b, x0, y0, x1, y1) { const w = x1 - x0, h = y1 - y0; b.box("!plain", 0x64808e, (x0 + x1) / 2, y0, 0.012, w, h, 0.004); for (let i = 0; i <= Math.round(w / 0.62); i++) b.box("grain", 0x8a6444, x0 + 0.04 + (i * (w - 0.08)) / Math.round(w / 0.62), y0 - 0.12, 0.05, 0.075, h + 0.24, 0.075); },
  frame(b, x0, y0, x1, y1) { const w = x1 - x0, h = y1 - y0; for (const y of [y0, (y0 + y1) / 2, y1 - 0.04]) b.box("*metal", 0x4a555b, (x0 + x1) / 2, y, 0.02, w, 0.05, 0.04); for (const x of [x0 + 0.02, x1 - 0.02]) b.box("*metal", 0x4a555b, x, y0, 0.02, 0.05, h, 0.04); },
  // Bare iron of the gate, a stone foot.
  foot(b, x0, y0, x1) { b.box("rock", 0xc8c0b4, (x0 + x1) / 2, y0 - 0.06, 0.03, x1 - x0 + 0.1, 0.1, 0.34); },
};
const HOW = {
  plank: { sound: "hand-board", tool: "hammer", back: "laths", out: 0.06, hold: "under", d: 0.028 }, brick: { sound: "hand-brick", tool: "trowel", out: 0.05, hold: "one", d: 0.1, prep: true, knock: true, stone: true }, stone: { sound: "hand-stone", tool: "trowel", out: 0.12, hold: "sides", d: 0.26, prep: true, stone: true, weight: 0.9 },
  tile: { sound: "hand-tile", tool: "trowel", back: "plaster", out: 0.03, hold: "one", d: 0.014, prep: true, knock: true, stone: true, weight: 0.25 }, slab: { sound: "hand-stone", tool: "mallet", back: "sand", out: 0.045, hold: "top", d: 0.07, stone: true, weight: 0.9 }, sheet: { sound: "hand-sheet", tool: "hammer", back: "frame", out: 0.05, hold: "sides", d: 0.02 },
  pale: { sound: "hand-heavy", tool: "sledge", out: 0, hold: "sides", d: 0.15, weight: 1 }, bar: { sound: "hand-tight", tool: "hammer", out: 0, hold: "sides", d: 0.04 }, tread: { sound: "hand-wood", tool: "hammer", out: 0, hold: "sides", d: 0.3 }, sleeper: { sound: "hand-wood", tool: "sledge", out: 0.05, hold: "top", d: 0.1 }, shelfboard: { sound: "hand-wood", tool: "hammer", out: 0, hold: "under", d: 0.28 },
  antenna: { sound: "hand-sheet", tool: "wrench", out: 0, hold: "sides", d: 0.3, weight: 1 }, duct: { sound: "hand-sheet", tool: "wrench", out: 0, hold: "sides", d: 0.2 }, jar: { sound: "hand-glass", tool: null, out: 0, hold: "one", d: 0.12, weight: 0.15 }, crate: { sound: "hand-wood", tool: null, out: 0, hold: "sides", d: 0.3 }, pot: { sound: "hand-hook", tool: null, out: 0, hold: "sides", d: 0.2, weight: 0.3 }, herbs: { sound: "hand-hook", tool: null, out: 0, hold: "one", d: 0.1, weight: 0.15 }, beam: { sound: "hand-heavy", tool: "mallet", out: 0.05, hold: "under", d: 0.12, weight: 1 },
};
export const LAYERS = {
  // Many of one kind: some lie there already (done), some he lays himself (own), the rest comes while the hours fly. fix: { by, at: [[a,
  // b], ...] }: what holds each of his own, told from its middle. All the rest may be told and need not.
  series(k, o) {
    const F = frame(k, o), H = { sound: "hand-hook", tool: null, out: 0, hold: "sides", d: 0.1, ...HOW[o.what], ...o }, L = places(o), done = o.done ?? 0, own = o.own ?? 2, g = F.group(), mine = L.map((_, i) => i).slice(done, done + own), solid = !["herbs"].includes(o.what), place = (i) => V(L[i].a, L[i].b, L[i].c + H.out), qs = L.map((v) => EU(0, o.ry || 0, v.r)), lumps = [];
    const lo = [min(...L.map((v) => v.a - v.w / 2)), min(...L.map((v) => v.b - v.h / 2))], hi = [max(...L.map((v) => v.a + v.w / 2)), max(...L.map((v) => v.b + v.h / 2))], BG = o.back === undefined ? H.back : o.back;
    let doll = null, singles = null;
    if (BG) g.add(mesh((b) => BACKS[BG](b, lo[0], lo[1], hi[0], hi[1])));
    const draws = L.map((v, i) => (b) => DRAW[o.what](b, v.w, v.h, { ...o.look2, thick2: o.thick2, hex: o.hex, tones: o.tones, mine: mine.includes(i) && o.fix, heads: o.heads }, i));
    apart(83 + (o.i || 0) * 7, () => { if (solid) { doll = new Puppet(draws); g.add(doll.mesh); } else singles = draws.map((d) => { const m = mesh(d); m.visible = false; g.add(m); return m; }); });
    // What carries them: the sides of the stairs, brackets for a shelf, a rail with hooks, the two rails of a fence of bars.
    if (o.stringers) g.add(mesh((b) => { const a = L[0], z = L[L.length - 1], q = 0.52; for (const e of [-1, 1]) b.bar("grain", 0x7a5236, a.a + 0.12, a.b - 0.2, e * q, z.a - 0.04, z.b - 0.12, e * q, 0.045, 0.24); }));
    if (o.brackets) g.add(mesh((b) => { for (const v of L) for (const e of [-1, 1]) b.bar("*metal", IRON, v.a + e * v.w * 0.36, v.b - 0.2, 0.012, v.a + e * v.w * 0.36, v.b - 0.022, 0.24, 0.022).box("*metal", IRON, v.a + e * v.w * 0.36, v.b - 0.24, 0.008, 0.03, 0.24, 0.014).box("*metal", IRON, v.a + e * v.w * 0.36, v.b - 0.026, 0.13, 0.03, 0.012, 0.25); }));
    // sill: [how high, how deep]: a board under all of them on two brackets.
    if (o.sill) g.add(mesh((b) => { const [y, deep] = o.sill, x0 = lo[0] - 0.1, x1 = hi[0] + 0.1; b.box("grain", 0xe8c890, (x0 + x1) / 2, y - 0.035, L[0].c, x1 - x0, 0.035, deep); for (const e of [x0 + 0.14, x1 - 0.14]) b.bar("*metal", 0xe8ece4, e, y - 0.2, 0.01, e, y - 0.04, L[0].c + deep * 0.3, 0.02).box("*metal", 0xe8ece4, e, y - 0.24, 0.006, 0.028, 0.22, 0.014); }));
    if (o.rail) g.add(mesh((b) => { b.rod("*metal", 0xb8703c, lo[0] - 0.14, o.rail, L[0].c, hi[0] + 0.14, o.rail, L[0].c, 0.011, 9); for (const x of [lo[0] - 0.06, hi[0] + 0.06]) b.bar("*metal", IRON, x, o.rail, 0, x, o.rail, L[0].c + 0.01, 0.018); }));
    if (o.rails) g.add(mesh((b) => { for (const y of [L[0].b - L[0].h * 0.36, L[0].b + L[0].h * 0.34]) b.box("*metal", 0x3b464c, (lo[0] + hi[0]) / 2, y, 0, hi[0] - lo[0] + 0.3, 0.05, 0.03); b.box("concrete", 0xd0c8bc, (lo[0] + hi[0]) / 2, lo[1] - 0.12, 0, hi[0] - lo[0] + 0.4, 0.12, 0.34).box("brick", 0xdcc0b2, (lo[0] + hi[0]) / 2, -0.05, 0, hi[0] - lo[0] + 0.36, max(0.05, lo[1] - 0.07), 0.26); }));
    // Light falls through the hole in the roof, less with every board.
    const shaft = o.shaft ? sunshaft(k, F, lo, hi) : null, cover = () => shaft?.(1 - L.filter((_, i) => !hid[i]).length / L.length), hid = L.map(() => false);
    // Mortar between the rows: it grows with them.
    const joint = H.prep && o.what !== "tile" && !F.tilt ? mesh((b) => b.box("concrete", 0xd4ccbe, (lo[0] + hi[0]) / 2, 0, H.out - H.d * 0.12, hi[0] - lo[0] - 0.02, 1, H.d * 0.7)) : null, level = (y) => { if (joint) { joint.position.y = lo[1]; joint.scale.y = max(0.001, y - lo[1] - 0.01); } };
    if (joint) g.add(joint);
    const put = (i, p, q) => { if (hid[i]) { hid[i] = false; cover(); } if (doll) doll.put(i, p, q); else { singles[i].visible = true; singles[i].position.copy(p); singles[i].quaternion.copy(q); } }, hide = (i) => { hid[i] = true; if (doll) doll.hide(i); };
    L.forEach((_, i) => (i < done ? put(i, place(i), qs[i]) : hide(i)));
    cover();
    level(done ? L[done - 1].b + L[done - 1].h / 2 : lo[1]);
    const pile = o.pile ? apart(31 + (o.i || 0), () => mesh((b) => { const [w, h] = [L[0].w, L[0].h]; for (let r = 0; r < (o.heap || 4); r++) b.frame(wob(0.05), r * (H.d + 0.006) + H.d / 2, wob(0.05), -E, wob(0.12), 0, () => DRAW[o.what](b, w, h, { mine: 1, thick2: o.thick2, hex: o.hex, tones: o.tones }, r * 3)); })) : null;
    if (pile) { const [a, c, t = 0.4] = o.pile; pile.position.copy(F.at(a, 0, 0)).addScaledVector(F.h, c).setY(o.ground ?? k.site.W.floorAt(F.org.x, F.org.z, 0)); pile.rotation.y = (o.on?.[2] ?? F.it?.turn ?? 0) + t; k.scene.add(pile); }
    const first = L[mine[0]] || L[0], last = L[mine[mine.length - 1]] || first, mid = [(first.a + last.a) / 2, (first.b + last.b) / 2], sz = (v) => [v.w, v.h], ghost = own ? halo2(k, (b) => b.box("plain", 0xffffff, 0, -first.h / 2, -H.d / 2, first.w, first.h, H.d), g) : null;
    const view = (v = first) => F.view({ look: [v.a, v.b], ...o.view }), steps2 = own * (1 + (o.fix?.at.length || 0) + (H.prep ? 0.5 : 0));
    let doneSteps = 0;
    const step = (n) => { doneSteps += n; k.share(doneSteps / steps2); };
    return {
      weight: o.weight2 ?? max(0.8, own * 0.7 + (o.fix ? own * o.fix.at.length * 0.35 : 0)), view: () => view(o.view?.look ? { a: o.view.look[0], b: o.view.look[1] } : { a: mid[0], b: mid[1] }),
      *own() {
        for (const [j, i] of mine.entries()) {
          const v = L[i], to = place(i), [w, h] = sz(v), [fa, fb, fc] = o.from || (F.tilt < -0.5 ? [0.1, -0.34, 0.3] : F.tilt > 0.5 ? [0, -0.1, 0.42] : [0.1, -0.26, 0.24]), q0 = F.q.clone().multiply(qs[i]);
          if (!o.still) { const w2 = view(v); k.stand(w2.p, w2.at); }
          let bed = null;
          if (H.prep) {
            k.line(o.glue || (o.what === "tile" ? "Нанесите клей" : "Нанесите раствор"));
            const N = o.what === "tile" ? 6 : 6, wallish = o.what === "tile", spots = Array.from({ length: N }, (_, e) => (wallish ? F.at(v.a + ((e % 2 ? 1 : -1) * w) / 5, v.b + h * (0.3 - Math.floor(e / 2) * 0.3), 0.024) : F.at(v.a - w / 2 + ((e + 0.5) * w) / N, v.b - h / 2 + 0.004, H.out)));
            bed = yield* spread(k, { spots, n: wallish ? F.n : UP, along: wallish ? V().copy(F.v).negate() : F.u, face: F.h, wide: wallish ? w * 0.26 : (w / N) * 0.8, high: wallish ? 0.006 : 0.012, reach: wallish ? h * 0.36 : 0.06, blade: wallish ? V().copy(F.u).addScaledVector(F.v, -0.4) : undefined });
            lumps.push(bed.doll);
            step(0.5);
            k.line(o.say || { brick: "Уложите кирпич", stone: "Положите камень", tile: "Приклейте плитку" }[o.what]);
          }
          ghost.position.copy(to); ghost.quaternion.copy(qs[i]); ghost.scale.set(w / first.w, h / first.h, 1);
          yield* carry(k, { from: { p: F.at(v.a + fa, v.b + fb, v.c + H.out + fc), q: q0.clone().multiply(EU(-0.22, 0.12, 0.04)) }, to: { p: F.at(to.x, to.y, to.z), q: q0 }, n: F.n, ghost, near: o.near || clamp(max(w, h) * 0.32, 0.12, 0.2), lift: 0.08, high: 0.04, weight: H.weight ?? 0.6, sound: H.sound, above: o.above ?? 18,
            put: (p, q) => put(i, F.local(p), F.turned(q)), hold: (p, q) => { grasp(k, F.tilt > 0.5 ? "push" : H.hold, F, p, q, w, h, H.d); if (H.hold === "one" && H.tool === "trowel") k.wield(k.right, "trowel", V().copy(p).addScaledVector(F.u, 0.28).addScaledVector(F.h, 0.08).addScaledVector(UP, 0.02), V().copy(F.u).multiplyScalar(-0.5).addScaledVector(UP, 0.8), V().copy(F.h).negate()); },
            seat: (p) => { if (bed) for (let e = 0; e < 6; e++) bed.flat(e); k.puff(p, F.n, 3, 0.6); if (H.stone && !past.on) k.chips(p, F.n, 2, 0.4, true); } });
          step(1);
          // Two knocks with the handle of the trowel.
          if (H.knock && !past.on) for (let e = 0; e < 2; e++) { const at = F.at(v.a + (e - 0.5) * w * 0.4, v.b + (o.what === "tile" ? 0 : h / 2), H.out + (o.what === "tile" ? H.d : 0)), up = o.what === "tile" ? F.n : UP, knock = (s) => k.wield(k.right, "trowel", V().copy(at).addScaledVector(up, 0.076 + 0.07 * s), V().copy(up).addScaledVector(F.h, o.what === "tile" ? 0 : 0.2 + s * 0.5).addScaledVector(UP, o.what === "tile" ? 0.3 : 0), V().copy(F.h).negate().addScaledVector(UP, o.what === "tile" ? 1 : 0)); k.right.stiff = 34; yield* over(0.09, (t) => knock(1 - (1 - t) ** 3)); yield* over(0.055, (t) => knock(1 - t * t)); k.play("hand-tap", 0.8); k.jolt(0.18, up); k.buzz(5); }
          k.right.stiff = 14;
          for (const at of o.fix?.at || []) {
            const [a, b] = at, s = V(a, b, 0).applyQuaternion(qs[i]), c = H.out + H.d / 2;
            if (o.fix.say && !(j + o.fix.at.indexOf(at))) k.line(o.fix.say);
            if (!o.still) { const w2 = view(v); k.stand(V().copy(w2.p).addScaledVector(F.u, a * 0.5), V().copy(w2.at).addScaledVector(F.u, a * 0.7)); }
            const top = o.fix.top ? { frame: { ...F, n: UP, v: V().copy(F.h).negate(), tilt: -E, q: new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(F.u, V().copy(F.h).negate(), UP)), at: (x, y, z) => F.at(v.a + a + x, v.b + h / 2 + z, H.out + v.c + (o.fix.out || 0) - y) } } : null;
            if (top) yield* fasten(k, top.frame, o.fix.by, [0, 0, 0], { ...o.fix, move: (deep) => put(i, V(to.x, to.y - (o.fix.sink || 0) * deep, to.z), qs[i]) }); else yield* fasten(k, F, o.fix.by, [v.a + s.x, v.b + s.y, v.c + c], { ...o.fix, move: (deep) => put(i, V(to.x, to.y, to.z - (o.fix.sink || 0) * deep), qs[i]) });
            if (top) L[i].sunk = o.fix.sink || 0;
            step(1);
          }
          k.rest(9);
        }
      },
      rest: own + done >= L.length ? undefined : function* () {
        const list = L.map((v, i) => i).filter((i) => i >= done + own).map((i) => { const v = L[i], to = place(i), from = V(v.a * 0.4 + (i % 2 ? 0.4 : -0.4), F.tilt < -0.5 ? -0.5 : lo[1] + 0.1, H.out + (H.tool ? 0.6 : 0.3)), p = V(), q = new T.Quaternion(), q1 = EU(-0.9, 0.5, 0.2); if (o.fix?.top) to.y -= o.fix.sink || 0; return { at: F.at(to.x, to.y, to.z), go: (u) => { if (u <= 0) return; p.lerpVectors(from, to, u); p.z += 0.16 * sin(u * P); q.slerpQuaternions(q1, qs[i], min(1, u * 1.3)); put(i, p, q); if (u > 0.5) level(max(joint ? joint.scale.y + lo[1] : 0, v.b)); } }; });
        list.stone = H.stone;
        const w = F.view({ look: [(lo[0] + hi[0]) / 2 + (o.view?.side || 0) * 0.3, (lo[1] + hi[1]) / 2], ...o.view, ...(o.wide || {}) });
        yield* k.lapse(list, { sec: o.sec || 3.2, view: { p: w.p.addScaledVector(F.h, o.wide?.far ? 0 : 0.42), at: w.at }, tool: o.with === undefined ? H.tool || undefined : o.with, front: F.tilt < -0.5 ? UP : F.tilt > 0.5 ? F.h : F.n, also: k.spare() });
        level(hi[1]);
        for (const d of lumps) d.mesh.visible = false;
      },
      last() { if (pile) pile.visible = false; },
    };
  },
  // A large thing that comes together under his hands: every nail brings more of it, and the rest grows while the hours fly. start: how
  // much of it stands when he comes, to: how much when his part is done, fix: { by, at: [[right, up, out], ...] } in its own space.
  build(k, o) {
    const F = frame(k, { free: true, ...o }), it = F.it, set = it && assemble(it.g), from = o.start ?? 0.2, to = o.to ?? 0.5, at = o.fix.at, n = at.length, spot = (i) => V(it.mid.x + (((i * 7) % 10) / 9 - 0.5) * it.size.x * 0.8, it.box.min.y + (0.15 + (0.75 * i) / 14) * it.size.y, it.mid.z + (((i * 3) % 10) / 9 - 0.5) * it.size.z * 0.8);
    if (!set) throw new Error("Nothing to build: " + o.item);
    it.used = true; k.keep.push(it); set(from);
    let top = from;
    const grow = (u) => { top = max(top, u); set(top); };
    return {
      weight: 0.8 + n * 0.45, view: () => F.view({ look: at[0], c: at[0][2], ...o.view }),
      *own() {
        for (const [j, p] of at.entries()) {
          const w = F.view({ look: p, c: p[2], ...o.view });
          k.stand(w.p, w.at);
          k.play(o.sound || "hand-board"); k.jolt(0.3, UP);
          yield* over(0.5, (u) => grow(from + ((to - from) * (j + u)) / n));
          yield* fasten(k, F, o.fix.by, p, o.fix);
          k.share((j + 1) / n); k.rest(9);
        }
      },
      *rest() {
        const w = F.view({ look: [at[0][0] * 0.4, at[0][1]], ...o.view, ...o.wide }), N = 14;
        yield* k.lapse(Array.from({ length: N }, (_, i) => ({ at: spot(i), go: (u) => { if (u > 0) grow(to + ((1 - to) * (i + u)) / N); } })), { sec: o.sec || 3.2, view: w, tool: o.with || "hammer", front: F.h, also: k.spare() });
        grow(1);
      },
    };
  },
  // One thing at its place: what: how it is drawn (size: [w, h]), or item: one of the real things of the room. at: [right, up, out,
  // turned around the upright, turned on the surface], from: from where he brings it. fix: what holds it then. then: what happens
  // when it sits: lamp (a lamp of the room goes on), glow (it gives light itself), spin (it turns), more: other places of the same.
  // thing: the name of something of this room, at the very place where it belongs.
  fit(k, o) {
    const real = o.thing ? k.site.items.filter((q) => q.name === o.thing)[o.n || 0] : null;
    if (o.thing && !real) throw new Error("Nothing called " + o.thing);
    if (real) { real.used = true; const F0 = frame(k, { on: [real.home.x, real.home.z, o.yaw ?? real.turn, 0], free: true, ...o, item: undefined }), l = F0.local(real.home); o = { on: [real.home.x, real.home.z, o.yaw ?? real.turn, 0], free: true, size: [real.size.x, real.size.y], deep: real.size.z, ...o, at: [l.x, l.y, l.z] }; }
    const F = frame(k, o), [a, b, c = 0, ry = 0, rz = 0] = o.at, [w, h] = o.size || [0.4, 0.3], d = o.deep || 0.1, turn = real ? F.q.clone().invert().multiply(real.g.quaternion) : EU(0, ry, rz), g = real ? real.g : mesh((q) => DRAW[o.what](q, w, h, { ...o.look2, art: o.art, hex: o.hex, thick2: o.thick2 }, o.k || 0)), q1 = F.q.clone().multiply(turn), to = F.at(a, b, c), ghost = real ? halo2(k, real.g.clone()) : halo2(k, (q) => DRAW[o.what](q, w, h, { ...o.look2, thick2: o.thick2, art: o.art }, 0)), [fa, fb, fc] = o.from || [0.12, -0.26, 0.24], n2 = 1 + (o.fix?.at.length || 0), glow = o.glow || o.then?.glow ? lightOf(k, g, o.glow || {}) : null;
    k.scene.add(g); g.visible = false;
    ghost.position.copy(to); ghost.quaternion.copy(q1);
    // grow: [a large thing, how much of it stands already]: what he has put up is its beginning, and the rest of it grows.
    const big = o.grow ? k.site.items.find((q) => q.name === o.grow[0]) : null, set = big && assemble(big.g);
    if (big) { big.used = true; k.keep.push(big); set?.(o.grow[1]); }
    const put = (p, q) => { g.position.copy(p); g.quaternion.copy(q); };
    return {
      weight: o.weight2 ?? 0.8 + (o.fix?.at.length || 0) * 0.45, view: () => F.view({ look: [a * 0.8, b], c: max(0, c - 0.12), ...o.view }),
      *own() {
        g.visible = true;
        yield* carry(k, { from: { p: F.at(a + fa, b + fb, c + fc), q: q1.clone().multiply(EU(-0.2, 0.2, 0.06)) }, to: { p: to, q: q1 }, n: o.plane === "up" ? UP : F.n, ghost, near: o.near || clamp(max(w, h) * 0.3, 0.13, 0.22), lift: 0.08, high: o.hop === "up" ? 0.1 : 0.04, hop: o.hop === "up" ? UP : null, weight: o.heavy ?? 0.6, sound: o.sound || "hand-hook", above: o.above ?? 18, stiff: 0.7,
          put, hold: (p, q) => grasp(k, F.tilt > 0.5 ? "push" : o.hold || "sides", F, p, q, o.grip || w, h, d), seat: (p) => k.puff(p, F.n, 4, 0.7) });
        k.share(1 / n2);
        for (const [j, at] of (o.fix?.at || []).entries()) { if (!j && o.fix.say) k.line(o.fix.say); if (o.fix.view) { const w2 = F.view({ look: at, ...o.fix.view }); k.stand(w2.p, w2.at); } yield* fasten(k, F, o.fix.by, at, { ...o.fix, move: (deep) => put(V().copy(to).addScaledVector(F.n, -(o.fix.sink || 0) * deep), q1) }); k.share((2 + j) / n2); k.rest(9); }
        k.rest(9);
        const t = o.then || {};
        if (t.swing) yield* over(0.8, (u, s) => g.quaternion.copy(q1).multiply(EU(0, 0, t.swing * exp(-s * 3.6) * cos(s * 10))));
        if (t.spin) (k.alive ??= []).push((s) => g.quaternion.copy(q1).multiply(EU(0, 0, s * t.spin)));
        if (glow) { glow(1); k.play("hand-lamp", 0.8); real?.parent?.shine?.forEach((m) => { m.visible = true; }); }
        if (t.lamp !== undefined) k.kindle(t.lamp);
        if (t.sound) { k.play(t.sound); k.buzz(16); }
        if (t.puff) k.puff(to, UP, 8, 1.4);
        yield* wait(t.wait ?? 0.35);
      },
      rest: set ? function* () {
        const w = F.view({ look: [a * 0.3, b], ...o.view, ...o.wide }), N = 16, u0 = o.grow[1], high = min(2.2, big.size.y);
        yield* k.lapse(Array.from({ length: N }, (_, i) => ({ at: F.at(a + (((i * 7) % 10) / 9 - 0.5) * 1.5, 0.3 + ((high - 0.4) * i) / N, c + 0.1), go: (u) => { if (u > 0) set(max(u0 + ((1 - u0) * (i + u)) / N, 0)); } })), { sec: o.sec || 3.4, view: w, tool: o.with || "hammer", front: F.h, also: k.spare() });
        set(1);
      } : o.more ? function* () {
        const extra = o.more.map(([x, y, z = 0, r1 = 0, r2 = 0], i) => { const m = mesh((q) => DRAW[o.what](q, w, h, { ...o.look2, art: o.art, hex: o.hex, thick2: o.thick2 }, i + 1)); m.visible = false; k.scene.add(m); const e = F.at(x, y, z), from = F.at(x * 0.5, y - 0.6, z + 0.7), qq = F.q.clone().multiply(EU(0, r1, r2)), l = glow ? lightOf(k, m, { power: 0 }) : null; return { at: e, go: (u) => { if (u <= 0) return; m.visible = true; m.position.lerpVectors(from, e, u); m.position.addScaledVector(F.n, 0.1 * sin(u * P)); m.quaternion.copy(qq); if (u >= 1) l?.(1); } }; });
        const w2 = F.view({ look: [a * 0.5, b], ...o.view, ...(o.wide || {}) });
        yield* k.lapse(extra, { sec: o.sec || 2.4, view: { p: w2.p.addScaledVector(F.h, o.wide?.far ? 0 : 0.4), at: w2.at }, tool: o.with || undefined, front: F.n, also: k.spare() });
      } : undefined,
      g,
    };
  },
};
// Sheets of light from a hole over his head down to the floor. set(u): how much of it is still open.
function sunshaft(k, F, lo, hi) {
  const n = 9, pos = [], at = [], idx = [], way = V(0.12, -1, 0).addScaledVector(F.h, 0.5).normalize(), m = new T.Mesh(new T.BufferGeometry(), new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, fog: false, toneMapped: false, uniforms: { k: { value: 0.1 } }, vertexShader: "attribute vec2 at; varying vec2 a; void main() { a = at; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }", fragmentShader: "uniform float k; varying vec2 a; void main() { float s = smoothstep(0., .2, a.y) * smoothstep(1., .8, a.y), l = smoothstep(1., .25, a.x) * smoothstep(0., .04, a.x); gl_FragColor = vec4(vec3(1., .82, .56) * k * s * l, 1.); }" })), spot = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ color: 0xffd49a, transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false })), light = { p: V(), hex: 0xffd8a0, power: 9, far: 6, u: 1 };
  for (let i = 0; i < n; i++) { const x = lo[0] + ((i + 0.5) / n) * (hi[0] - lo[0]), a = F.at(x, lo[1], 0.02), b = F.at(x, hi[1], 0.02); for (const [p, l, s] of [[a, 0, 0], [b, 0, 1], [b, 1, 1], [a, 1, 0]]) { const e = V().copy(p); if (l) e.addScaledVector(way, (p.y - 0.12) / -way.y); pos.push(e.x, e.y, e.z); at.push(l, s); } idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3); }
  m.geometry.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); m.geometry.setAttribute("at", new T.Float32BufferAttribute(at, 2)); m.geometry.setIndex(idx);
  m.frustumCulled = false; m.renderOrder = 7; m.userData.own = spot.userData.own = true; k.scene.add(m);
  const mid = F.at((lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, 0), foot = V().copy(mid).addScaledVector(way, (mid.y - 0.12) / -way.y);
  spot.position.copy(foot); spot.rotation.x = -E; spot.scale.set(hi[0] - lo[0], hi[1] - lo[1], 1); k.scene.add(spot);
  light.p.copy(foot).setY(0.7); k.glows.push(light);
  return (u) => { m.material.uniforms.k.value = 0.11 * u; spot.material.opacity = 0.22 * u; light.u = u; m.visible = spot.visible = u > 0.02; };
}
// A thing that can shine: dark until set(1). Gives a real light of its own.
export function lightOf(k, g, o = {}) {
  const list = [], light = { p: V(), hex: o.hex ?? 0xffb860, power: o.power ?? 9, far: o.far ?? 6, u: 0 };
  g.traverse((m) => { const t = m.isMesh && m.geometry.attributes.tint; if (!t) return; for (let i = 0; i < t.count; i++) if (t.array[i * 4 + 3] >= 64) list.push([t, i * 4, t.array[i * 4], t.array[i * 4 + 1], t.array[i * 4 + 2]]); });
  const set = (u) => { for (const [t, i, r, gg, b] of list) { const v = 0.16 + 0.84 * u; t.array[i] = r * v; t.array[i + 1] = gg * v; t.array[i + 2] = b * v; t.needsUpdate = true; } light.u = u; g.getWorldPosition(light.p); if (o.up) light.p.y += o.up; };
  set(0);
  if (light.power) (k.glows ??= []).push(light);
  return set;
}
// The glowing place, as in chores.js: one material for all of them.
export function halo2(k, draw2, parent = k.scene) {
  k.gold ??= new T.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, toneMapped: false, blending: T.AdditiveBlending, uniforms: { t: { value: 0 } }, vertexShader: "varying vec3 n, v; void main() { vec4 q = modelViewMatrix * vec4(position, 1.); n = normalMatrix * normal; v = -q.xyz; gl_Position = projectionMatrix * q; }", fragmentShader: "uniform float t; varying vec3 n, v; void main() { float f = pow(1. - abs(dot(normalize(n), normalize(v))), 1.4); gl_FragColor = vec4(vec3(1., .74, .3) * (.17 + .6 * f) * (.62 + .38 * sin(t * 4.2)), 1.); }" });
  if (!k.junk.includes(k.gold)) { k.junk.push(k.gold); (k.alive ??= []).push((t) => { k.gold.uniforms.t.value = t; }); }
  const g = draw2.isObject3D ? draw2 : mesh(draw2);
  g.traverse((m) => { if (m.isMesh) { m.onBeforeRender = () => {}; m.customDepthMaterial = undefined; m.material = k.gold; m.castShadow = m.receiveShadow = false; m.renderOrder = 6; } });
  g.visible = false;
  parent.add(g);
  return g;
}
void I; void OAK; void ease; void taps; void kit;
