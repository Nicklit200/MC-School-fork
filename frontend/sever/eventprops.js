// What has happened in a wood or a mine, as one sees it: a motorcycle against a tree, tents around a fire that still smokes, an
// aeroplane with its tail torn off, a goods train beside its rails, a column of the army, a caravan, the den of the wolves. Each is
// a small story without words, has something to gain and somebody who guards it. The rules are in events.js, the sheet in layout.js.
import { rand } from "./dice.js";
import { kit, tree } from "./props.js";
import { KINDS, ringOf } from "./events.js";
import { been } from "./posts.js";
import { LIE } from "./wheels.js";
import { block, motorcycle, wheel } from "./moto.js";
import { BARK, WOOD, bare, snag } from "./woodprops.js";
import { rock } from "./roadside/quarry.js";
import { bags, nest } from "./roadside/hospital.js";
import { lorry } from "./roadside/bunker.js";
import { outpost } from "./outpost.js";

const P = Math.PI, E2 = P / 2, { pick, wob } = kit, { sin, cos, hypot, abs, max, min, round } = Math;
const times = (n, draw) => { for (let i = 0; i < n; i++) draw(i, i / max(1, n - 1)); }, both = (draw) => { draw(-1); draw(1); };
const RED = 0xb8382c, CREAM = 0xf0ece0, STEEL = 0x9aa2a4, IRON = 0x5a6062, DARK = 0x16191b, GREEN = 0x5c6a48;

// ---------- small things ----------
// A bag as people carry it on their back. bare: somebody has emptied it.
export function rucksack(b, hex = 0x6a7a4c) {
  b.soft("canvas", hex, 0, 0, 0, 0.42, 0.52, 0.26, 0.1, -0.12).soft("canvas", hex, 0, 0.05, 0.15, 0.3, 0.24, 0.12, 0.05, -0.12).soft("canvas", 0x54603c, 0, 0.44, 0.02, 0.44, 0.12, 0.3, 0.05, -0.2).soft("fabric", 0x8a5a3c, 0, 0.56, -0.02, 0.5, 0.13, 0.15, 0.06);
  both((s) => b.bar("plain", 0x3a3026, s * 0.12, 0.12, 0.22, s * 0.12, 0.5, 0.12, 0.03, 0.012));
}
// Somebody who will not get up again. up: he lies on his face.
export function dead(b, { coat = 0x3c4048, legs = 0x2e3440, helmet = 0, skin = 0xa8a890, up = false, blood = 1 } = {}) {
  if (blood) b.mark("blood", 0xffffff, 0.1, -0.1, 1.5, 1.4, 1, 0.85, 0.014);
  b.soft("fabric", coat, 0, 0.03, 0, 0.48, 0.23, 0.66, 0.09).soft("fabric", coat, 0, 0.03, 0.4, 0.44, 0.19, 0.3, 0.07);
  if (helmet) b.ball("*plain", helmet, 0.03, 0.17, -0.52, 0.16, 0.16, 0.18, 13, 8).box("*plain", 0x101416, 0.03, 0.2, -0.67, 0.2, 0.1, 0.05, 0.6); else b.ball("plain", up ? 0x3a2c22 : skin, 0.02, 0.16, -0.5, 0.12, 0.13, 0.14, 11, 7);
  b.soft("fabric", legs, -0.13, 0.03, 0.86, 0.19, 0.17, 0.66, 0.06, 0, -0.1).soft("fabric", legs, 0.17, 0.03, 0.82, 0.19, 0.17, 0.62, 0.06, 0, 0.34).soft("plain", 0x1e1c1a, -0.17, 0.01, 1.24, 0.12, 0.2, 0.22, 0.04).soft("plain", 0x1e1c1a, 0.29, 0.01, 1.16, 0.12, 0.2, 0.22, 0.04);
  b.rod("fabric", coat, 0.22, 0.14, -0.24, 0.58, 0.07, -0.42, 0.072, 7).rod("fabric", coat, 0.58, 0.07, -0.42, 0.7, 0.06, -0.78, 0.06, 7).ball("plain", skin, 0.71, 0.05, -0.86, 0.05, 0.035, 0.06, 7, 5).rod("fabric", coat, -0.22, 0.14, -0.24, -0.5, 0.07, 0.1, 0.072, 7).ball("plain", skin, -0.52, 0.05, 0.2, 0.05, 0.035, 0.06, 7, 5);
}
// A tent with a ridge. open: one looks into it, down: it has fallen in on one side.
function tent(b, hex, { open = true, down = false, bed = 0x4a6a8a } = {}) {
  const h = down ? 0.62 : 1.18, w = 0.92, d = 1.2;
  b.shade(w * 2, d * 2, 0.5);
  b.frame(0, 0, 0, 0, 0, down ? 0.12 : 0, () => {
    for (const s of [-1, 1]) { const top = down && s > 0 ? h * 0.5 : h; b.face("canvas", hex, s > 0 ? [[w, 0, d], [w, 0, -d], [0, top, -d], [0, h, d]] : [[-w, 0, -d], [-w, 0, d], [0, h, d], [0, top, -d]], 2, 1).face("canvas", hex, s > 0 ? [[0, h, d], [0, top, -d], [w - 0.02, 0, -d], [w - 0.02, 0, d]] : [[0, top, -d], [0, h, d], [-w + 0.02, 0, d], [-w + 0.02, 0, -d]], 2, 1, 0.5); }
    b.face("canvas", hex, [[w, 0, -d], [-w, 0, -d], [0, down ? h * 0.5 : h, -d]], 0, 1, 0.9);
    // Whoever sits at the fire looks into it, and against its back.
    if (open) b.face("canvas", hex, [[-w, 0, 0.02 - d], [w, 0, 0.02 - d], [0, down ? h * 0.5 : h, 0.02 - d]], 0, 1, 0.5);
    if (open) { b.face("canvas", hex, [[-w, 0, d], [-w * 0.5, 0, d + 0.18], [0, h, d]], 0, 1).face("canvas", hex, [[w * 0.5, 0, d + 0.18], [w, 0, d], [0, h, d]], 0, 1); b.box("canvas", 0x54603c, 0, 0, 0, w * 1.7, 0.03, d * 1.9).soft("fabric", bed, -0.2, 0.03, -0.05, 0.6, 0.17, 1.8, 0.07).soft("fabric", 0xe0d8c4, -0.2, 0.13, -0.74, 0.42, 0.12, 0.28, 0.05); }
    else b.face("canvas", hex, [[-w, 0, d], [w, 0, d], [0, h, d]], 0, 1).box("plain", 0x2a2c2a, 0, 0, d + 0.01, 0.02, h * 0.9, 0.01);
    b.bar("canvas", hex, 0, h, d, 0, down ? h * 0.5 : h, -d, 0.05);
  });
  for (const [x, z] of [[-w - 0.45, d], [w + 0.45, d], [-w - 0.45, -d], [w + 0.45, -d]]) b.rod("plain", 0xe8e2d0, x, 0.02, z, Math.sign(x) * 0.03, h, Math.sign(z) * d, 0.007, 3).rod("bark", 0xb89c84, x, 0, z, x * 1.02, 0.16, z, 0.02, 4);
}
// A ring of stones, black wood, and what still glows in it: here he can roast his meat, see campfire.js. All but the soot is a small drawing of its own, for as
// long as he sits at it a larger one stands in its place. over: to that side he looks when he sits there.
function hearth(L, x, z, over) {
  const { b, W } = L, [X, Z] = L.to(x, z), rot = L.turn(0);
  // Among the planks of a bog they have heaped up some earth for it.
  const y = W.floors.some((f) => !f.l && hypot(max(0, f.box[0] - X, X - f.box[2]), max(0, f.box[1] - Z, Z - f.box[3])) < 0.8) ? 0.17 : 0;
  if (y) L.at(x, z).lathe("dirt", 0x86765f, [[0.84, 0], [0.76, 0.1], [0.67, y], [0, y]], 0, 0, 0, 16);
  L.at(x, z, 0, y).mark("soot", 0xffffff, 0, 0, y ? 1.3 : 1.7, y ? 1.3 : 1.7, 0, 0.9, 0.013);
  const g = W.own((b) => {
    times(9, (i) => { const a = i * 0.7; rock(b, sin(a) * 0.44, 0, cos(a) * 0.44, 0.26, 0.2, 0.24, { n: 6, hex: pick([0x9c968e, 0x84807a]), top: 0x8c867e }); });
    times(5, (i) => b.rod("bark", 0x2e2622, sin(i * 1.26) * 0.32, 0.03, cos(i * 1.26) * 0.32, -sin(i * 1.26) * 0.06, 0.2, 0, 0.04, 5)); times(6, () => b.box("!plain", pick([0xff5a18, 0xd83a10, 0xff8a28]), wob(0.36), 0.03, wob(0.36), 0.1, 0.03, 0.08, 0, wob(2)));
  }, X, y, Z, rot);
  // It burns only when he has sat down at it.
  const flame = W.flame(X, y, Z); flame.position.set(0, 0.06, 0); flame.visible = false; g.add(flame);
  W.hearth = { x: X, y, z: Z, rot, g, flame, sits: L.turn(over) + P, lamp: L.glow(x, 0.5 + y, z, 0xff7a30, 9, 6, 0.4) };
  L.round(x, z, 0.5, { h: 0.3 });
  // As far as the logs around it: what he sees there is right before his eyes.
  L.tread(x, z, 2.2);
}
const cartridges = (L, x, z, n = 14, q = 1.4) => times(n, () => L.at(x + wob(q * 2), z + wob(q * 2), rand() * 3).rod("*metal", 0xd0a848, 0, 0.02, 0, 0.07, 0.02, 0, 0.012, 5));

// ---------- a box with a door ----------
// A room that lies along the sheet, x0 to x1 and z0 to z1, with one door: a goods wagon, a caravan, the hull of an aeroplane.
// side: the side of the sheet the door is in: "+z", "-z", "+x", "-x". The world only knows north and south, so all of it is
// turned here. Returns { door, room }: where one stands before it, and which way it looks.
export function cabin(L, o) {
  const { W, m, q } = L, [X0, Z0, X1, Z1] = L.rect(o.x0, o.z0, o.x1, o.z1).map((v) => round(v * 100) / 100), h = {}, v = {};
  // A point on the edge of the box, in the world: on a line that runs along x ("h") or along z ("v").
  const cut = (side, u, type, wide, more) => {
    const [a, c] = side === "+z" ? [u, o.z1] : side === "-z" ? [u, o.z0] : side === "+x" ? [o.x1, u] : [o.x0, u], [X, Z] = L.to(a, c), along = (side[1] === "z") === (q % 2 === 0), line = along ? (abs(Z - Z0) < abs(Z - Z1) ? Z0 : Z1) : abs(X - X0) < abs(X - X1) ? X0 : X1;
    ((along ? h : v)[line] ||= []).push([type, along ? X : Z, wide, more]);
    const out = L.to(a + (side === "+x" ? 1 : side === "-x" ? -1 : 0), c + (side === "+z" ? 1 : side === "-z" ? -1 : 0));
    return { x: X, z: Z, turn: Math.atan2(out[0] - X, out[1] - Z) };
  };
  // Walls inside of it, at u along its length.
  const walls = (o.walls || []).map((u) => { const p = L.to(o.long === "z" ? 0 : u, o.long === "z" ? u : 0); return (o.long === "z") === (q % 2 === 0) ? round(p[1] * 100) / 100 : round(p[0] * 100) / 100; }), alongX = (o.long === "z") !== (q % 2 === 0), stops = [alongX ? X0 : Z0, ...walls, alongX ? X1 : Z1].sort((a, c) => a - c);
  const rooms = stops.slice(0, -1).map((a, i) => { const c = stops[i + 1], r = alongX ? [a, Z0, c, Z1] : [X0, a, X1, c], [cx, cz] = L.back((r[0] + r[2]) / 2, (r[1] + r[3]) / 2), u = o.long === "z" ? cz : cx; return { r, u, ...(typeof o.room === "function" ? o.room(u) : o.room) }; });
  for (const [u, type, wide, more] of o.inner || []) { const p = L.to(o.long === "z" ? (o.x0 + o.x1) / 2 : u, o.long === "z" ? u : (o.z0 + o.z1) / 2), at = alongX ? walls.reduce((a, c) => (abs(c - p[0]) < abs(a - p[0]) ? c : a)) : walls.reduce((a, c) => (abs(c - p[1]) < abs(a - p[1]) ? c : a)); ((alongX ? v : h)[at] ||= []).push([type, alongX ? p[1] : p[0], wide, more]); }
  const door = o.door ? cut(o.door[0], o.door[1], o.door[2], o.door[3], o.door[4]) : null;
  for (const [side, u, type, wide, more] of o.holes || []) cut(side, u, type, wide, more);
  const house = W.house({ id: o.id, at: [0, 0], rooms, h, v, skin: o.skin, trim: o.trim ?? 0x8a9294, base: o.base, plinth: o.plinth ?? 0, high: o.high, post: o.post, map: o.map || "#7c6a5c", roof: o.roof ? { draw: () => o.roof(L.b) } : null });
  o.inside?.((name, x, z, t = 0, more = {}) => L.put(name, x, z, t, more));
  return { door, house, room: { x0: X0, z0: Z0, x1: X1, z1: Z1 } };
}
// Which long side of it can be seen from where the camera stands: the door belongs there.
const seen = (L, long) => { const out = (x, z) => { const [a, c] = L.to(x, z); return a * 0.58 + c * 0.81; }; return long === "z" ? (out(1, 0) > 0 ? "+x" : "-x") : out(0, 1) > 0 ? "+z" : "-z"; };
const place = (L, kind, x, z, r) => { L.stage = { kind, at: [x, z], r }; const [X, Z] = L.to(x, z); L.W.stage = { kind, x: X, z: Z, r }; L.keep(x, z, r); };
// Room for something as wide as r: not at once in his eyes, but not at the end of the world.
function ground(L, r0, near = 11, far = 19) {
  for (const k of [1, 0.86, 0.72]) for (let i = 0; i < 260; i++) { const r = r0 * k, x = L.r(-L.E + r + 1.4, L.E - r - 1.4), z = L.r(-L.E + r + 1.4, L.E - r - 1.4), d = hypot(x - L.start[0], z - L.start[1]); if (d > near && d < far + (1 - k) * 60 && L.free(x, z, r) && L.clear(x, z, r * 0.45)) return [x, z]; }
  return [0, -4];
}
const ring = (w) => ringOf(w.zone);
const watch = (L, w, x, z, q) => L.guard(KINDS[w.event].guard[ring(w)], x, z, q);
// The best box of it. worth: how good it is when it comes to blueprints.
const chest = (L, name, x, z, t, title, loot, sure, more = {}) => L.prize(name, x, z, t, { title, loot, sure, n: 1, ...more });

export const STAGES = {
  // He came around the bend too fast. The tree is still there.
  moto(L, w) {
    const { b, W } = L, [x, z] = ground(L, 3.6), t = L.front + L.r(-0.7, 0.7), k = ring(w), back = [x + sin(t) * 1.9, z + cos(t) * 1.9];
    place(L, "moto", x, z, 3.4);
    // A tree that no axe has ever dared to touch, and what he left on its bark.
    const [X, Z] = L.to(x, z); b.on({}, () => tree(b, X, Z, { kind: "round", tone: { 1: "green", 11: "olive" }[w.zone] || "gold", k: 1.5, h: 3.1, r: 1.75 }));
    L.at(x, z).rod("bark", 0xc8a48c, 0, 0, 0, 0, 1.7, 0, 0.42, 9, 0.34); times(5, (i) => { const a = i * 1.25; b.rod("bark", 0xb8947c, sin(a) * 0.3, 0.3, cos(a) * 0.3, sin(a) * 0.95, -0.04, cos(a) * 0.95, 0.13, 6, 0.04); }); L.round(x, z, 0.52, { tall: true });
    L.at(x, z, t).box("grain", 0xf4dcb0, 0.05, 0.42, 0.36, 0.34, 0.5, 0.06, -0.1, 0.1);
    // Its front has folded, one wheel has rolled away.
    L.at(...back, t + P).shade(0.9, 2, 0.5); b.frame(0, 0.02, 0.35, 0.06, 0.12, 0.62, () => motorcycle(b, { hex: 0x8c3428, front: false, bent: 0.75, dirt: 0.6, load: false })); L.box(x + sin(t) * 1.79, z + cos(t) * 1.79, 0.5, 1.18, t);
    L.at(x + sin(t - 0.9) * 2.8, z + cos(t - 0.9) * 2.8, t).frame(0, 0.09, 0, 0, 0.4, E2 - 0.1, () => wheel(b));
    for (let i = 1; i < 6; i++) L.at(x + sin(t + 0.05 * i) * (2.6 + i * 1.3), z + cos(t + 0.05 * i) * (2.6 + i * 1.3), t).mark("tyres", 0x2a2018, 0, 0, 0.5, 1.7, 0, 0.8 - i * 0.1, 0.014);
    L.at(...back).mark("oil", 0xffffff, 0.3, 0.2, 1.9, 1.9, 1, 0.9, 0.013).mark("shards", 0xffffff, -0.5, -0.8, 1.4, 1.4, 2, 1, 0.014);
    if (w.sky !== "day") L.glow(x + sin(t) * 1.2, 0.8, z + cos(t) * 1.2, 0xfff0c8, 8, 6, 0.9);
    // Who rode it flew on over the bar. His bag is still on his back.
    const rx = x + sin(t + 1.35) * 2.5, rz = z + cos(t + 1.35) * 2.5; L.at(rx, rz, t + 2.2); dead(b, { coat: 0x26282c, legs: 0x3a4456, helmet: 0xc84028, up: true });
    chest(L, "bag", rx + 0.02, rz + 0.04, t + 2.2, "Рюкзак мотоциклиста", "suitcase", { bandage: 2, water: 1, ...(k > 1 ? { fuel: 1, med: 1, battery: 1 } : { gasket: 3, can: 1 }) }, { lift: 0.24 });
    // As long as he looks for parts of a motorcycle in this kind of place they lie here, see layout.js.
    const own = Object.keys(LIE).filter((v) => LIE[v].zone === w.zone); L.partSpots = own.map((_, i) => [x + sin(t - 1.2 - i * 1.1) * 2.7, z + cos(t - 1.2 - i * 1.1) * 2.7]);
    watch(L, w, rx, rz, 1.7);
  },
  // They were six, and they had thought of everything. Nobody has taken down the washing.
  camp(L, w) {
    const { b } = L, [x, z] = ground(L, 5.6), t = L.r(0, 6), k = ring(w), at = (a, d) => [x + sin(t + a) * d, z + cos(t + a) * d], face = (a) => t + a + P;
    place(L, "camp", x, z, 5.4);
    L.paint.blob(2, ...L.to(x, z), 3, 0.7);
    hearth(L, x, z, t); L.smoke(x, z, 0.6);
    // The tents look at the fire. One of them has been torn down.
    for (const [a, d, hex, o] of [[0, 3.7, 0xf0a058, {}], [1.2, 4.05, 0x7cc0d0, { bed: 0x9a4a3a }], [-1.14, 3.98, 0xc8d080, { down: true, open: false }]]) { const p = at(a, d); L.at(...p, face(a)); tent(b, hex, o); L.box(...p, 0.95, 1.2, face(a), { h: 1.1 }); }
    // Logs to sit on, a table that is still laid, the washing, a lantern, a board with a letter for whoever comes later.
    for (const a of [2.3, -2.2]) { const p = at(a, 1.7); L.at(...p, t + a + E2).shade(0.4, 1.7, 0.4).rod("bark", BARK, 0, 0.17, -0.8, 0, 0.17, 0.8, 0.17, 8); L.box(...p, 0.2, 0.8, t + a + E2, { h: 0.35 }); L.seat("log", ...p, t + a + P, { l: 1.6, y: 0.35 }); }
    const T = at(3.1, 4.1); L.put("picnic", ...T, t + 0.2, { loot: "table", sure: { can: 1, water: 1 } });
    const B = at(2.26, 4.8); L.at(...B, L.front).shade(1.3, 0.3, 0.4); both((s) => b.box("wood", WOOD, s * 0.55, 0, 0, 0.08, 1.55, 0.08)); b.box("wood", 0xd8b890, 0, 0.72, 0, 1.4, 0.86, 0.05).sign("tagAlive", 0, 1.16, 0.03, 1.2, 0.36, 0, { hex: 0xd8483a }).sign("note2", -0.4, 0.78, 0.032, 0.34, 0.34, 0, { roll: 0.06 }).sign("missing", 0.36, 0.76, 0.032, 0.3, 0.38, 0, { roll: -0.05 }); L.box(...B, 0.7, 0.08, L.front);
    const C = at(-2.3, 4.7); L.put("laundry", ...C, t + 0.7, { l: 3.4, solid: 0 });
    const M = at(0.72, 2.9); L.at(...M).rod("bark", BARK, 0, 0, 0, 0.05, 1.5, 0, 0.045, 6).bar("*metal", IRON, 0.04, 1.46, 0, 0.3, 1.46, 0, 0.02).frame(0.3, 1.18, 0, 0, 0, 0, () => L.W.draw("lantern", b)); L.glow(M[0] + 0.3, 1.4, M[1] + 0.2, 0xffb868, 11, 7.5, 0.3);
    times(3, (i) => { const p = at(-0.55 - i * 0.22, 2.5 + i * 0.3); L.at(...p, wob(3)); if (i < 2) b.lathe("*metal", [0x8a9294, 0xb8483a][i], [[0.05, 0], [0.05, 0.12], [0, 0.12]], 0, 0, 0, 8); else { b.soft("fabric", 0x9a4a3a, 0, 0, 0, 0.7, 0.1, 1.5, 0.04); L.tread(...p, 0.9); } });
    L.at(...at(1, 1.9), 1).mark("blood", 0xffffff, 0, 0, 1.7, 1.5, 0, 0.8, 0.014); L.at(...at(-0.9, 2.4), 2).mark("smear", 0xffffff, 0, 0, 0.8, 2.2, 0, 0.8, 0.014);
    // What they had.
    chest(L, "crates", ...at(0.62, 4.6), face(0.62), "Припасы лагеря", k > 1 ? "aid" : "box", { can: k > 1 ? 3 : 2, crackers: 4, bandage: 2, ...(k > 1 ? { med: 1 } : { bulb: 2 }) }, { print: 1 });
    chest(L, "bag", ...at(-0.37, 3.25), t + 1, "Чей-то рюкзак", "suitcase", { cloth: 2, rope: 1, [k > 2 ? "kit" : "tape"]: 1 });
    watch(L, w, x, z, 2.7);
  },
  // A transport of the red cross. It has come through the trees like a plough. See swath in grounds.js.
  plane(L, w) {
    const { b, W, E } = L, S = L.site, k = ring(w), zc = -3.4, x = S.at(zc), z1 = zc + 5.2, z0 = zc - 3.2, zn = z0 - 2.4, hw = 1.5, H = 2, skin = ["metal", 0xf4f6f4];
    place(L, "plane", x, zc + 1, 11); L.stage.r = 9;
    // The hull: torn open behind, a door to the cockpit in front.
    const roof = (from, to, holes) => {
      const arc = (z, s = 1) => Array.from({ length: 9 }, (_, i) => { const a = (i / 8) * P; return [x + cos(a) * (hw + 0.13) * s, H + sin(a) * 0.98 * s, z]; }), n = round((to - from) / 0.7), rows = Array.from({ length: n + 1 }, (_, i) => arc(from + ((to - from) * i) / n));
      const put = (list, hex, tile = "metal") => { const w2 = list.map((r) => r.map(([X, Y, Z]) => { const [a, c] = L.to(X, Z); return [a, Y, c]; })); b.at(0, 0).loft(tile, hex, L.m > 0 ? w2 : w2.map((r) => [...r].reverse()), { closed: false, caps: false, crease: 0.4 }); };
      for (let i = 0; i < n; i++) { if (holes.includes(i)) { L.at(0, 0); const r = arc(from + ((to - from) * (i + 0.5)) / n, 0.97); for (let j = 1; j < r.length; j++) { const [p, c] = [L.to(r[j - 1][0], r[j - 1][2]), L.to(r[j][0], r[j][2])]; b.at(0, 0).rod("*metal", 0x8a9698, p[0], r[j - 1][1], p[1], c[0], r[j][1], c[1], 0.035, 5); } continue; } put([rows[i], rows[i + 1]], i % 5 === 2 ? 0xd8dedc : 0xf0f2f0); }
      // A red stripe, and the cross on her back.
      for (let i = 0; i < n; i++) if (!holes.includes(i)) for (const [j, l] of [[1, 2], [6, 7]]) put([[rows[i][j], rows[i][l]].map(([X, Y, Z]) => [x + (X - x) * 1.012, H + (Y - H) * 1.012, Z]), [rows[i + 1][j], rows[i + 1][l]].map(([X, Y, Z]) => [x + (X - x) * 1.012, H + (Y - H) * 1.012, Z])], RED, "*plain");
      return 1;
    };
    const wins = Array.from({ length: 5 }, (_, i) => z0 + 1 + i * 1.5).flatMap((z) => ["+x", "-x"].map((s) => [s, z, "high", 0.44, { sill: 1.02, top: 1.46, metal: true, glass: rand() < 0.3 ? null : 0xa8c8d0, broken: rand() < 0.3, bars: 1 }]));
    cabin(L, {
      id: "plane", x0: x - hw, x1: x + hw, z0: zn, z1, long: "z", walls: [z0], high: H, skin, trim: 0xb8c0c0, post: ["metal", 0xd8dcda, 0.26], map: "#c8d0d0",
      room: (u) => (u > z0 ? { name: "Салон", floor: ["metal", 0x8a9698], wall: ["plain", 0xd8dcd4], skirt: 0x8a9698 } : { name: "Кабина", floor: ["metal", 0x5a6466], wall: ["plain", 0x7c8886], skirt: 0x5a6466 }),
      holes: [["+z", x, "arch", 2.3, { top: 1.96, metal: true }], ...wins, ["+x", zn + 1.2, "window", 1.3, { sill: 1, top: 1.7, metal: true, broken: true, bars: 2 }], ["-x", zn + 1.2, "window", 1.3, { sill: 1, top: 1.7, metal: true, broken: true, bars: 2 }]],
      inner: [[z0, "door", 1, { leaf: "metal", hex: 0x9aa6a4, metal: true, mat: 0, step: 0, ...(k > 1 ? { lock: "bar" } : {}) }]],
      roof: () => roof(zn, z1, [round((z1 - zn) / 0.7) - 1, round((z1 - zn) / 0.7) - 2, 5]),
      inside: (put) => {
        // Seats along the sides, stretchers, and the cargo in front.
        times(3, (i) => { const z = z1 - [0.58, 2.56, 4.2][i]; for (const s of [-1, 1]) if (!(i === 1 && s > 0)) put("busseat", x + s * 1.04, z, i === 2 && s < 0 ? 2.5 : P, { hex: 0x3f6a8a }); });
        put("fieldbed", x + 0.98, z1 - 3.4, 0.06, { hex: 0xb8c4bc });
        chest(L, "crates", x - 0.98, z0 + 0.59, E2, "Медицинский груз", "aid", { med: k, bandage: 3, ...(k > 1 ? { kit: 1 } : {}) }, { n: 2 });
        chest(L, "crates", x + 1, z0 + 0.62, -E2, "Груз борта", k > 2 ? "army" : "crate", { plastic: 3, bolts: 4, ...(k > 1 ? { steel: 2, chip: 1 } : { tape: 2 }) });
        put("sitter", x - 0.62, zn + 1.15, P, {}); put("office", x + 0.7, zn + 0.9, P + 0.7, { solid: 0 }); put("console7", x, zn + 0.36, 0, { w: 2.6 });
        chest(L, "bag", x + 1.14, z0 - 0.4, 0.4, "Сумка пилота", "desk", { choco: 2, [k > 1 ? "powder" : "bandage"]: k > 1 ? 4 : 1, ...(k > 2 ? { kevlar: 1 } : {}) }, { print: 2 });
      },
    });
    W.lamp(...((p) => [p[0], 1.7, p[1]])(L.to(x, z1 - 2)), 0xc8e4ff, 9, 6, 0.8);
    // The nose has dug itself in, earth piles up before it.
    L.at(x, zn, P); b.loft("metal", 0xf0f2f0, [[0, hw + 0.12, 2.98, 0], [0.8, hw * 0.94, 2.7, 0], [1.6, hw * 0.72, 2.2, 0], [2.2, hw * 0.4, 1.5, 0.1], [2.45, 0.1, 0.9, 0.5]].map(([z, r, top, low]) => Array.from({ length: 14 }, (_, i) => { const a = (i / 14) * 2 * P; return [-cos(a) * r, (top + low) / 2 + sin(a) * (top - low) / 2, z]; })), { closed: true, caps: false, crease: 0.4 });
    for (const [u, y, a] of [[-0.62, 1.95, 0.35], [0.62, 1.95, -0.35], [0, 2.02, 0]]) b.box("*plain", 0x18262e, u, y - 0.22, 1.32 - abs(u) * 0.35, 0.58, 0.42, 0.06, -0.75, -a); L.box(x, zn - 1.1, 1.35, 1.2, 0, { tall: true, h: 2 });
    b.at(0, 0); times(7, (i) => { const [X, Z] = L.to(x + (i - 3) * 0.8, zn - 2.6 + abs(i - 3) * 0.42); b.at(X, Z, rand() * 6); b.lathe("dirt", 0x94806a, [[1, 0], [0.7, 0.34], [0.25, 0.62], [0, 0.66]], 0, 0, 0, 9); }); L.box(x, zn - 2.7, 2.4, 0.7, 0, { h: 0.6 });
    // One wing still hangs on her, the other one stayed behind between the trees.
    const wing = (L2) => { b.loft("metal", 0xe8ecea, [[0, 1.45, 0.3], [3.4, 1.15, 0.24], [6.6, 0.8, 0.16], [7.4, 0.5, 0.06]].map(([u, c, h]) => [[u, h * 0.5, c], [u, h, c * 0.3], [u, h * 0.6, -c], [u, -h * 0.3, -c], [u, -h * 0.4, c * 0.4]]), { closed: true, caps: true, crease: 0.7 }); b.box("*plain", RED, 6.5, 0.1, 0, 0.5, 0.12, 1.4); times(5, (i) => b.box("metal", 0xc8d0ce, 0.7 + i * 1.2, 0.18, -0.98 + i * 0.08, 1.1, 0.05, 0.3)); };
    const s = L.r() < 0.5 ? -1 : 1, wz = zc + 1.4; L.at(x + s * (hw + 0.1), wz, s > 0 ? 0 : P).shade(1, 1, 0.01); b.frame(0, 1.15, 0, 0, 0, -0.12, () => wing()); L.box(x + s * (hw + 3.9), wz, 3.7, 1.15, 0, { h: 1 });
    // Its engine burns.
    const ex = x + s * (hw + 3), ez = wz - 1.9; const engine = () => { b.cyl("*metal", 0xc8d0ce, 0, 0.2, 0, 0.52, 1.7, 16, 0.46, P / 2).cyl("*metal", 0x3a4042, 0, 0.36, 0.92, 0.3, 0.2, 12, 0.18, P / 2); times(3, (i) => b.frame(0, 0.72, 0.98, 0, 0, i * 2.09 + 0.4, () => b.soft("*metal", 0x2c3032, 0, 0.1, 0, 0.17, i ? 1 : 0.5, 0.05, 0.02, 0.1, 0, i ? 0 : 0.6))); };
    L.at(ex, ez, P).shade(1.2, 2, 0.6); engine(); b.mark("soot", 0xffffff, 0, 0, 4, 4, 0, 0.95, 0.014); L.at(ex, ez); W.fire(b, 0.1, 0.62, 0.2); W.fire(b, -0.5, 0.2, 0.7); L.box(ex, ez, 0.6, 1.1); L.smoke(ex, ez, 1.5, true, 1);
    const fx = x - s * 6.4, fz = zc + 7.4; L.at(fx, fz, s > 0 ? 0.9 : P - 0.9).shade(7, 2.4, 0.4); b.frame(-3.4, 0.16, 0, 0, 0, 0.05, () => wing()); L.box(fx, fz, 3.7, 1.1, s > 0 ? 0.9 : P - 0.9, { h: 0.5 }); L.keep(fx, fz, 3.2);
    L.at(fx + s * 2.6, fz + 2.8, 0.7).shade(1.1, 1.8, 0.5); engine(); L.box(fx + s * 2.6, fz + 2.8, 0.55, 1, 0.7);
    // The tail stands where it broke off: the first thing he sees.
    const tz = E - 8.8, tx = S.at(tz) + s * 2.9, tt = P + s * 0.5; L.at(tx, tz, tt).shade(2.2, 5, 0.5).on({ tall: true }, () => b.frame(0, 0.1, 0, 0.09, 0, s * 0.14, () => {
      const ringOf2 = (z, r, y) => Array.from({ length: 14 }, (_, i) => { const a = (i / 14) * 2 * P; return [-cos(a) * r, y + sin(a) * r, z]; }), rows = [[-1.9, 1.4, 1.4], [-1.4, 1.38, 1.42], [0.6, 1.05, 1.5], [2.6, 0.5, 1.75], [3.3, 0.14, 1.9]].map((v) => ringOf2(...v));
      b.loft("metal", 0xf0f2f0, rows, { closed: true, caps: false, crease: 0.4 }).loft("metal", 0x5a6466, rows.slice(0, 3).map((r) => [...r].reverse().map(([X, Y, Z]) => [X * 0.97, 1.42 + (Y - 1.42) * 0.97, Z])), { closed: true, caps: false, crease: 0.4 }).loft("*plain", RED, [ringOf2(-0.6, 1.3, 1.44), ringOf2(-0.1, 1.2, 1.46)], { closed: true, caps: false, crease: 0.4 });
      const fin = [[0.9, 2.3], [3.2, 2], [3.7, 4.5], [2.7, 4.6]]; both((q) => b.face("metal", 0xf0f2f0, (q > 0 ? fin : [...fin].reverse()).map(([z, y]) => [q * 0.07, y, z]), 2, 1)); b.bar("*metal", RED, 0, 2.3, 0.9, 0, 4.6, 2.7, 0.16, 0.1).bar("*metal", RED, 0, 4.55, 2.7, 0, 4.5, 3.7, 0.16, 0.16); both((q) => b.sign("redcross", q * 0.09, 2.95, 2.75, 0.95, 0.95, q * E2));
      both((q) => b.loft("metal", 0xe4e8e6, [[q * 0.2, 0.85], [q * 2.5, 0.5]].map(([u, c]) => [[u, 1.95, 2.6 + c], [u, 2.02, 2.6 - c], [u, 1.88, 2.6 - c]].slice(0)), { closed: true, caps: true, crease: 0.9 }).loft("metal", 0xe4e8e6, [[q * 2.5, 0.5], [q * 0.2, 0.85]].map(([u, c]) => [[u, 1.95, 2.6 + c], [u, 2.02, 2.6 - c], [u, 1.88, 2.6 - c]].slice(0)), { closed: true, caps: true, crease: 0.9 }));
      times(9, (i) => { const a = i * 0.7; b.bar("*metal", 0x9aa6a4, cos(a) * 1.36, 1.4 + sin(a) * 1.36, -1.85, cos(a) * (1.3 + wob(0.4)), 1.4 + sin(a) * (1.3 + wob(0.4)), -2.2 - rand() * 0.5, 0.07, 0.02); });
    }));
    L.box(tx, tz, 1.3, 2.2, tt, { tall: true, h: 2.4 }); L.keep(tx, tz, 3);
    // Everything that fell out on the way: seats, bags, papers, those who sat there.
    const strew = (n, fn) => times(n, (i) => { for (let j = 0; j < 14; j++) { const z = L.r(z1 + 0.6, tz + 1), q = S.at(z) + wob(7.5); if (!L.free(q, z, 0.75) || hypot(q - L.start[0], z - L.start[1]) < 2.6) continue; fn(q, z, i); return; } });
    strew(4, (q, z, i) => { L.at(q, z, rand() * 6).frame(0, 0.2, 0, i % 2 ? 1.2 : -1.3, 0, wob(0.4), () => L.W.draw("busseat", b, { hex: 0x3f6a8a })); L.box(q, z, 0.42, 0.42); L.keep(q, z, 0.7); });
    strew(4, (q, z, i) => { L.put("suitcase", q, z, rand() * 6, { hex: pick([0x7a4a30, 0x3f5a6a, 0xa83c30, 0x4a5a3a]) }); L.keep(q, z, 0.7); });
    strew(7, (q, z) => L.at(q, z, rand() * 6).mark(pick(["papers", "shards", "papers"]), 0xffffff, 0, 0, 1.7, 1.7, 0, 1, 0.016)); strew(6, (q, z) => L.at(q, z, rand() * 6).box("metal", 0xdce2e0, 0, 0.02, 0, 0.5 + rand() * 0.9, 0.03, 0.4 + rand() * 0.5, wob(0.3), 0, wob(0.4)));
    strew(2, (q, z, i) => { L.at(q, z, rand() * 6); dead(b, { coat: i ? 0xe4e8e4 : 0x3f5a7a, legs: 0x3f4a58 }); });
    watch(L, w, x, z1 + 3.4, 3.6);
  },
  // The engine lies on its side, and what it pulled stands and lies behind it.
  train(L, w) {
    const { b, E } = L, S = L.site, k = ring(w), z0 = S.z, c = S.cross, d = c > 0 ? -1 : 1, at = (u) => c + d * u;
    place(L, "train", at(4), z0 - 0.6, 12); L.stage.r = 9;
    // Two wagons with doors: the first one has seen a crowbar before, the second one is shut from inside.
    const one = wagon(L, at(3.6), at(9.6), z0, { id: "wagon1", hex: 0xa85a40, lock: "bar", first: true, k }), two = wagon(L, at(11), at(17), z0 + (d > 0 ? 0.5 : -0.4), { id: "wagon2", hex: 0x5a7a72, lock: "bar", k });
    // The one somebody knocks in comes first: that is the one a search for a wagon finds.
    (L.W.marks ||= []).push({ t: "wagon", ...two.spot }, { t: "wagon", ...one.spot, first: true });
    // One that was torn open. Ore and boxes have run out of it.
    const gx = at(-7), gz = z0 - 5.4, gt = d * 0.38; L.at(gx, gz, gt + E2).shade(2.8, 6.4, 0.6); b.frame(0, -0.2, 0, 0.05, 0, 0.2, () => gondola(b, 0x7c8a94)); L.box(gx, gz, 3.2, 1.35, gt, { h: 1.7, tall: true }); L.keep(gx, gz, 3.6);
    const oz = gz + 2.6, ox = gx + d * 0.6; L.at(ox, oz).shade(3, 2.4, 0.4); b.lathe("gravel", k > 1 ? 0xc8b860 : 0xb88458, [[1.7, 0], [1.2, 0.35], [0.5, 0.75], [0, 0.85]], 0, 0, 0, 14, 0, 0, 0, 1.3); times(16, () => { const a = rand() * 6.3, q = 1.3 + rand() * 1.4; L.at(ox + cos(a) * q * 1.2, oz + sin(a) * q); rock(b, 0, 0, 0, 0.3 + rand() * 0.3, 0.24, 0.28, { n: 6, hex: k > 1 ? 0xc8b860 : 0xb07848, top: k > 1 ? 0xd8c870 : 0xc08858 }); }); L.round(ox, oz, 1.5, { h: 0.7 });
    chest(L, "crates", gx - d * 4.3, gz + 2.3, wob(1), "Ящик из вагона", k > 1 ? "depot7" : "crate", { [k > 1 ? "steel" : "iron"]: 3, bolts: 4, tape: 1, bearing: 2 }, { n: 2 });
    // The engine: it was the first to go.
    const ex = at(-6.4) - d * 1.4, ez = z0 + 2.7, et = d * -0.16; L.at(ex, ez, et + (d > 0 ? -E2 : E2)).shade(3.6, 9, 0.65); b.frame(-0.3, 1.32, 0, 0, 0, 1.36, () => b.frame(0, -1.7, 0, 0, 0, 0, () => engine(b))); L.box(ex, ez, 4.4, 1.75, et, { tall: true, h: 2.6 }); L.keep(ex, ez, 4.8);
    L.smoke(ex - d * 1.5, ez, 1, true, 1.8); L.glow(ex + d * 4.6, 0.9, ez + 0.4, 0xfff0c8, 12, 8, 0.7); L.at(ex, ez).mark("oil", 0xffffff, d * 2.4, 1.6, 3, 2.4, 0, 0.9, 0.013).mark("soot", 0xffffff, -d * 1.6, 0, 5, 4, 0, 0.6, 0.012);
    // Rails that were bent like wire, sleepers thrown about, earth.
    times(5, (i) => L.at(at(-1.5 - i * 1.7) + wob(1), z0 + wob(3), wob(1.5)).box("wood", 0xa89280, 0, 0.06, 0, 0.24, 0.12, 2.3, wob(0.12))); let p = [at(-2), 0.3, z0 + 0.7]; times(6, (i) => { const q = [at(-2.6 - i * 0.9), 0.3 + sin(i * 0.7) * 0.8, z0 + 0.7 + i * 0.42], A = L.to(p[0], p[2]), B = L.to(q[0], q[2]); b.at(0, 0).bar("*metal", 0x9c7a62, A[0], p[1], A[1], B[0], q[1], B[1], 0.07, 0.12); p = q; });
    times(6, () => L.at(at(-6 + wob(9)), z0 + wob(6), rand() * 6).mark("sand", 0x7a6652, 0, 0, 3.4, 2.8, 0, 0.7, 0.012));
    L.at(at(-1.6), z0 - 2.4, 1); dead(b, { coat: 0x3a4a6a, legs: 0x2a3444 });
    watch(L, w, at(1.4), z0 - 1.8, 2.8);
  },
  // They had stopped to hold something up. It has gone past them.
  convoy(L, w, s) {
    const { b, W, E } = L, S = L.site, k = ring(w), canyon = !!S.at, n = KINDS.convoy.dead[k];
    // Along the road: u metres on it, v to its side. In the canyon it lies along the wall, in the wood along the sheet.
    const base = canyon ? S.along : null, a0 = canyon ? null : S.turn, at = canyon ? (u, v) => S.at(u, S.road + 0.3 + v) : (u, v) => [S.x + sin(a0) * u + cos(a0) * v, S.z + cos(a0) * u - sin(a0) * v];
    const p0 = at(0, 0), p1 = at(1, 0), t = Math.atan2(p1[0] - p0[0], p1[1] - p0[1]), side = canyon ? 1 : -S.side || 1, box = (p, hw, hd, r = 0, o = {}) => L.box(...p, hw, hd, t + r, o);
    place(L, "convoy", ...at(0.5, 0), 9.4); L.stage.r = 8;
    // The first lorry has its load, the second one has burnt out, the jeep stands across the road.
    const A = at(-4.4, -0.5 * side); L.prize("truck", ...A, t + 0.06, { army: true, cover: 0xb0b88c, title: "Армейский грузовик", loot: "army", sure: { powder: 4 + k, lead: 4, ...(k > 2 ? { kevlar: 2, kit: 1 } : { steel: 2, bandage: 3 }) }, print: 2 });
    const B = at(4.15, 0.7 * side); L.raw(lorry, ...B, t + 0.22); box(B, 1.2, 3.15, 0.22, { tall: true, h: 2.2 }); L.smoke(...at(5.4, 0.7 * side), 0.9, true, 0.9);
    const C = at(-10.2, 0.6 * side); L.at(...C, t + 1).shade(1.8, 3.4, 0.55); jeep(b); box(C, 0.95, 1.7, 1, { h: 1.1 });
    // Bags of sand towards what they were afraid of, a gun behind them, boxes.
    const wall = (u1, v1, u2, v2, rows) => { const [q, r] = [at(u1, v1), at(u2, v2)], [X1, Z1] = L.to(...q), [X2, Z2] = L.to(...r); bags(b, X1, -Z1, X2, -Z2, rows); L.box((q[0] + r[0]) / 2, (q[1] + r[1]) / 2, hypot(q[0] - r[0], q[1] - r[1]) / 2 + 0.1, 0.28, Math.atan2(q[1] - r[1], r[0] - q[0]), { h: 0.9 }); };
    wall(9.2, -2.6 * side, 9.6, 0.4 * side, 5); wall(8.9, 3.45 * side, 5.7, 4.55 * side, 4); wall(0.6, 4 * side, -2.8, 4.2 * side, 5);
    const G = at(8.58, -1.2 * side); L.at(...G, t).shade(0.9, 1.2, 0.4); times(3, (i) => b.rod("*metal", IRON, 0, 0.72, 0, sin(i * 2.1) * 0.46, 0, cos(i * 2.1) * 0.46, 0.022, 5)); b.soft("*metal", 0x3a4038, 0, 0.72, -0.15, 0.14, 0.2, 0.62, 0.03).rod("*metal", 0x2c302c, 0, 0.84, 0.1, 0, 0.88, 1.1, 0.03, 7).box("*plain", 0x5c6a44, 0.2, 0.7, -0.1, 0.18, 0.22, 0.28); box(G, 0.4, 0.5); cartridges(L, ...at(7.8, -1.2 * side), 26, 0.9);
    times(3, (i) => { const p = at(-0.9 - i * 0.95, 3.2 * side); L.put("rocketbox", ...p, t + wob(0.3) + (i === 1 ? 0.5 : 0), i === 2 ? { lift: 0 } : {}); });
    chest(L, "crates", ...at(2.4, 3.9 * side), t + 0.3, "Ящик с пайками", "aid", { stew: 2 + k, water: 2, crackers: 4 }, { n: 2 });
    chest(L, "bag", ...at(-7, 2.9 * side), 1.2, "Вещмешок", "barracks", { bandage: 2, [k > 2 ? "helmet" : "powder"]: k > 2 ? 1 : 3, plug: 2 });
    L.at(...at(6.8, -3 * side), t).mark("soot", 0xffffff, 0, 0, 4, 4, 1, 0.8, 0.013).mark("rubble", 0xffffff, 0, 0, 2, 2, 0, 0.9, 0.015); L.put("barrier", ...at(11.3, 1.7 * side), t + 0.3);
    // One of them has stayed at his post behind the jeep and looks at whoever comes along the road. Only for those who have met his kind before, see posts.js.
    if (s && been(s)) { const q = canyon ? 1 : side; wall(-8.8, -2.15 * q, -8.7, -4.15 * q, 5); L.foe("sentry", ...at(-7.95, -3.1 * q), { guard: true, keeps: { dir: L.turn(t + P) } }); L.keep(...at(-7.95, -3.1 * q), 0.9); cartridges(L, ...at(-7.9, -3.1 * q), 16, 0.7); }
    // Some of them only look dead.
    const lies = [[7, 1.4], [3.2, -2.2], [-1.6, 2.4], [-6.6, -2.4], [8.4, 3.6], [-3.4, -2.6]]; lies.forEach(([u, v], i) => { const p = at(u, v * side); if (i < n) L.foe("soldier", ...p, { dormant: true, guard: true }); else { L.at(...p, i * 1.3); dead(b, { coat: GREEN, legs: 0x4c5638, helmet: i % 2 ? 0x4a5a3c : 0 }); } L.keep(...p, 0.8); }); cartridges(L, ...at(-1, 3.1 * side), 18, 1.6);
    L.glow(...((p) => [p[0], 1, p[1]])(at(-10.6, 0.2 * side)), 0xffe8b8, 10, 7, 0.8);
    watch(L, w, ...at(2, 0.4), 4.4);
  },
  // Somebody has held this post until he died, and still does: see outpost.js.
  post: (L, w) => outpost(L, w, { place, prize: chest, dead, brass: cartridges, men: KINDS.post.guard[ring(w)].length }),
  // Somebody had it nice here: a chair, a grill, a view. The door is shut.
  trailer(L, w) {
    const { b, W } = L, [x, z] = ground(L, 4.4), k = ring(w), long = L.r() < 0.5 ? "x" : "z", door = seen(L, long), s = door[0] === "+" ? 1 : -1, l = 2.35, h = 1.15, X = long === "x" ? l : h, Z = long === "x" ? h : l;
    place(L, "trailer", x, z, 4.4);
    L.paint.blob(2, ...L.to(x + (long === "z" ? s * 2.4 : 0), z + (long === "x" ? s * 2.4 : 0)), 2.4, 0.6);
    const u0 = long === "x" ? x : z, tone = pick([0xd8a850, 0x7ab0b0, 0xc8685a]), side = (u, v) => (long === "x" ? [x + u, z + s * v] : [x + s * v, z + u]), out = long === "x" ? (s > 0 ? 0 : P) : s * E2;
    const box = cabin(L, {
      id: "trailer", x0: x - X, x1: x + X, z0: z - Z, z1: z + Z, long, high: 2.05, skin: ["plain", 0xf0ece0], trim: 0xb8bcb8, post: ["plain", 0xe4e0d4, 0.3], map: "#d8c8a0",
      room: { name: "Трейлер", floor: ["floor", 0xc8a888], wall: ["plank", 0xe0d0b0] },
      door: [door, u0 - 1.1, "door", 0.84, { lock: "bar", leaf: "metal", hex: tone, metal: true, step: 0, mat: 0, right: s < 0 }],
      holes: [[door, u0 + 0.75, "window", 1.3, { sill: 1, top: 1.66, metal: true, curtain: tone, bars: 1 }], [door[1] === "x" ? (s > 0 ? "-x" : "+x") : s > 0 ? "-z" : "+z", u0 + 0.2, "window", 1.1, { sill: 1, top: 1.66, metal: true, bars: 1 }]],
      roof: () => { const n = 9, rows = [-1, 1].map((e) => Array.from({ length: n + 1 }, (_, i) => { const a = (i / n) * P, u = cos(a) * (h + 0.1), v = 2.03 + sin(a) * 0.34, p = long === "x" ? [x + e * (l + 0.1), z + u] : [x + u, z + e * (l + 0.1)], [A, C] = L.to(...p); return [A, v, C]; })); b.at(0, 0); for (const r of [rows, rows.map((q) => [...q].reverse())]) b.loft("plain", 0xe8e4d8, r, { closed: false, caps: false, crease: 0.3 }); for (const e of [0, 1]) b.face("plain", 0xe0dcd0, e ? rows[1] : [...rows[1]].reverse(), long === "x" === (L.q % 2 === 0) ? 2 : 0, 1).face("plain", 0xe0dcd0, e ? rows[0] : [...rows[0]].reverse(), long === "x" === (L.q % 2 === 0) ? 2 : 0, 1); const [A, C] = L.to(...side(0.4, 0)); b.at(A, C).cyl("*metal", 0xb8c0c0, 0, 2.3, 0, 0.09, 0.4, 9).box("plain", 0xc8c8c0, 0.5, 2.3, 0.2, 0.5, 0.12, 0.5); return 0.5; },
      inside: (put) => { const v = (u, q) => side(u, q), t = out; put("mattress", ...v(1.21, -0.5), t + E2, {}); put("lantern", ...v(0.35, 0.2), 0, { lift: 0.1 }); chest(L, "boxes", ...v(-0.21, -0.72), t, "Коробки жильца", "aid", { can: 2, water: 2, crackers: 3 }); chest(L, "bag", ...v(-0.9, -0.74), t + 1, "Рюкзак жильца", "suitcase", { bandage: 2, [k > 1 ? "powder" : "tape"]: k > 1 ? 3 : 1, ...(k > 2 ? { med: 1, kevlar: 1 } : {}) }); W.lamp(...((p) => [p[0], 1.2, p[1]])(L.to(...v(0.35, -0.3))), 0xffb060, 9, 5, 0.3); },
    });
    // A stripe around it, wheels, the bar in front, two steps, the awning on its poles.
    for (const q of [-1, 1]) { const p = side(0, q * (h + 0.13)); L.at(...p, out + (q < 0 ? P : 0)); if (q < 0) b.box("*plain", tone, 0, 0.62, 0, l * 2, 0.2, 0.02); b.cyl("plain", 0x1c1d1f, 0.2, 0.14, 0.02, 0.32, 0.16, 14, 0.32, E2).cyl("*metal", 0xb8c0c0, 0.2, 0.16, 0.05, 0.17, 0.14, 10, 0.17, E2); }
    { const p = side(l + 0.7, 0); L.at(...p, long === "x" ? E2 : 0); both((q) => b.bar("*metal", IRON, q * 0.7, 0.34, -0.7, 0, 0.34, 0.5, 0.08)); b.cyl("*metal", IRON, 0, 0, 0.4, 0.06, 0.5, 8).cyl("*plain", 0xb8483a, 0.3, 0.38, -0.4, 0.15, 0.42, 11); L.box(...p, long === "x" ? 0.7 : 0.6, long === "x" ? 0.6 : 0.7, 0, { h: 0.6 }); }
    { const p = side(-1.1, h + 0.42); L.at(...p, out).box("*metal", 0x9aa2a4, 0, 0, 0, 0.8, 0.14, 0.4); }
    { const p = side(0.85, h + 1.15); L.at(...p, out).on({ tall: true }, () => { b.box("canvas", tone, 0, 2, 0, 2.5, 0.03, 2.1, 0.13); times(5, (i) => b.box("canvas", CREAM, -1 + i * 0.5, 2.012, 0, 0.24, 0.03, 2.1, 0.13)); }); both((q) => b.rod("*metal", STEEL, q * 1.15, 0, 0.95, q * 1.15, 1.9, 0.95, 0.025, 5)); }
    // The chair, a table with a radio, the grill: what lay on it is coal by now.
    { const p = side(1.02, h + 1.83); L.at(...p, out + 0.3).shade(0.8, 1.4, 0.4); both((q) => b.bar("wood", WOOD, q * 0.32, 0.06, 0.6, q * 0.32, 0.9, -0.62, 0.05).bar("wood", WOOD, q * 0.32, 0.06, -0.5, q * 0.32, 0.5, 0.5, 0.05)); b.face("fabric", tone, [[-0.3, 0.36, 0.52], [0.3, 0.36, 0.52], [0.3, 0.28, 0], [-0.3, 0.28, 0]], 0, 2).face("fabric", tone, [[-0.3, 0.28, 0], [0.3, 0.28, 0], [0.3, 0.92, -0.62], [-0.3, 0.92, -0.62]], 0, 1); L.box(...p, 0.4, 0.6, out + 0.3, { h: 0.7 }); L.seat("deck", ...p, out + 0.3); }
    { const p = side(0.2, h + 1.6); L.at(...p, out).shade(0.7, 0.7, 0.4).cyl("wood", 0xd0b08c, 0, 0.5, 0, 0.36, 0.04, 14).cyl("*metal", IRON, 0, 0, 0, 0.03, 0.5, 6).box("*metal", 0x4a4e50, 0, 0.54, 0, 0.34, 0.2, 0.12).rod("*metal", STEEL, 0.14, 0.74, 0, 0.26, 1.16, 0, 0.007, 4).lathe("*metal", 0x5a8a6a, [[0.035, 0], [0.035, 0.2], [0.014, 0.28], [0, 0.28]], -0.24, 0.54, 0.1, 8); L.round(...p, 0.36, { h: 0.6 }); }
    { const p = side(-1.5, h + 2.6); L.at(...p).shade(0.8, 0.8, 0.5); times(3, (i) => b.rod("*metal", IRON, 0, 0.6, 0, sin(i * 2.1) * 0.34, 0, cos(i * 2.1) * 0.34, 0.018, 5)); b.lathe("*metal", 0x2c3032, [[0.12, 0.56], [0.36, 0.72], [0.38, 0.8], [0.34, 0.8], [0, 0.68]], 0, 0, 0, 16).cyl("*metal", 0x7a8284, 0, 0.79, 0, 0.33, 0.012, 14); times(4, (i) => b.soft("plain", 0x2a1c14, -0.12 + (i % 2) * 0.24, 0.8, -0.1 + (i > 1 ? 0.2 : 0), 0.13, 0.05, 0.16, 0.02)); L.round(...p, 0.42, { h: 0.8 }); L.smoke(...p, 0.35, false, 0.8); }
    const [mx, mz] = L.to(x, z); (W.marks ||= []).push({ t: "trailer", x: mx, z: mz, door: box.door, room: box.room });
    watch(L, w, ...side(0, h + 2.4), 2);
  },
  // Under the roots of a tree that fell long ago.
  den(L, w) {
    const { b } = L, [x, z] = ground(L, 4.2), k = ring(w), t = seen(L, "x") === "+z" ? 0 : P, at = (u, v) => [x + (t ? -u : u), z + (t ? -v : v)];
    place(L, "den", x, z, 4);
    L.paint.blob(2, ...L.to(...at(0, 1.2)), 2.6, 0.8);
    // A bank of earth, the hole in it, and the roots that hold it.
    L.at(x, z, t).shade(5, 3.4, 0.6).on({ tall: true }, () => {
      b.loft("dirt", 0x8c7a64, [[-2.7, 0.1, 0.3], [-2, 1, 1.1], [-0.9, 1.6, 1.4], [0.5, 1.7, 1.4], [1.7, 1.2, 1.1], [2.6, 0.1, 0.3]].map(([u, y, d]) => [[u, 0, 0.35 + d * 0.35], [u, y * 0.75, 0.3 + d * 0.1], [u, y, -0.3], [u, y * 0.7, -0.9 - d * 0.5], [u, 0, -1.2 - d]]), { closed: false, caps: false, crease: 0.4 });
      b.ball("plain", 0x050404, -0.1, 0.42, 0.42, 0.72, 0.56, 0.34, 14, 9);
      times(11, (i) => { const u = -1.15 + i * 0.21, a = (i - 5) * 0.16; b.rod("bark", 0xb0947c, u * 0.7, 1.5 + wob(0.2), 0.05, u + a * 0.4, 0.85 + abs(i - 5) * -0.06, 0.72, 0.09, 6, 0.06).rod("bark", 0xa08670, u + a * 0.4, 0.85 + abs(i - 5) * -0.06, 0.72, u * 1.5 + wob(0.2), 0, 0.95 + rand() * 0.3, 0.06, 5, 0.02); });
      b.rod("bark", BARK, 0.1, 1.6, -0.2, 0.5, 2, -4.6, 0.42, 10, 0.26); times(5, (i) => b.rod("bark", 0xb89c84, 0.2 + i * 0.05, 1.8, -1.4 - i * 0.6, 0.2 + (i % 2 ? 1 : -1) * 0.9, 2.5 + rand() * 0.4, -1.7 - i * 0.6, 0.06, 5, 0.015));
    });
    times(12, () => L.at(...at(wob(4.4), -0.6 + wob(1.6))).plant(pick(["fern", "grass", "hay"]), 0xc8d4ac, 0, 0, 0.7, 0.5, rand() * 3, 2, 0.4, 0.9)); L.box(...at(0, -0.55), 2.35, 1.15, 0, { tall: true, h: 1.6 }); L.box(...at(0.3, -3.4), 0.5, 1.7, 0, { h: 2 }); L.keep(...at(0.3, -3.6), 2);
    // Bones, and a bag they have dragged here with whoever wore it.
    times(16, (i) => { const [u, v] = at(wob(4.4), 1.7 + rand() * 2); L.at(u, v, rand() * 6).rod("plain", pick([0xe8e0c8, 0xd4ccb4]), -0.16, 0.04, 0, 0.16, 0.05, 0.03, 0.022, 5); both((s) => b.ball("plain", 0xe8e0c8, s * 0.17, 0.05, 0.01, 0.038, 0.034, 0.036, 6, 4)); });
    for (const [u, v] of [[-1.5, 2.2], [1.7, 2.9]]) { L.at(...at(u, v), rand() * 6).ball("plain", 0xe4dcc4, 0, 0.12, 0, 0.11, 0.11, 0.14, 10, 7).box("plain", 0xe4dcc4, 0, 0.02, 0.14, 0.12, 0.09, 0.16); both((s) => b.ball("plain", 0x14100c, s * 0.05, 0.13, 0.12, 0.03, 0.03, 0.03, 6, 4).rod("plain", 0xc8bca0, s * 0.07, 0.2, -0.02, s * 0.22, 0.42, -0.06, 0.018, 5, 0.006)); }
    times(5, (i) => b.at(...L.to(...at(0.5 + i * 0.13, 2.6)), t).ring("plain", 0xe0d8c0, 0, 0.02, 0, 0.17, 0.016, E2, 0.2, 0, 10, 4)); L.at(...at(0.6, 1.5), 0.6).mark("blood", 0xffffff, 0, 0, 1.8, 1.6, 0, 0.75, 0.014).mark("smear", 0xffffff, -0.9, 0.9, 0.7, 2, 0.8, 0.7, 0.014);
    chest(L, "bag", ...at(-0.95, 1.9), t + 0.4, "Рюкзак грибника", "suitcase", { choco: 1, bandage: 1, hide: 1, [k > 1 ? "med" : "rope"]: 1, ...(k > 2 ? { kit: 1 } : {}) });
    // The mother, her young ones, and the pack.
    const mother = { name: "Волчица", hp: [0, 74, 130, 210][k], hit: [0, 11, 19, 28][k], size: 1.34, xp: 40, delay: 1.1, loot: { meat: [2, 3, 1], hide: [1, 2, 1] } }, cub = { name: "Волчонок", hp: 12, hit: 2, speed: 3, size: 0.55, xp: 4, sight: 5, timid: true, loot: { meat: [1, 1, 0.6] } };
    L.foe("wolf", ...at(0.5, 2.1), { guard: true, as: mother }); times(3, (i) => L.foe("wolf", ...at(-1.7 + i * 1.6, 3 + (i % 2) * 0.6), { guard: true, as: cub })); watch(L, w, ...at(0, 2.6), 2.8);
  },
};

// ---------- wheels and rails ----------
// A goods wagon, shut. x0, x1: along the rails, z: the middle of the track.
function wagon(L, xa, xb, z, { id, hex, lock, first, k }) {
  const { b, W } = L, x0 = min(xa, xb), x1 = max(xa, xb), x = (x0 + x1) / 2, h = 1.3, door = seen(L, "x"), s = door === "+z" ? 1 : -1, H = 2.3, l = (x1 - x0) / 2;
  const box = cabin(L, {
    id, x0, x1, z0: z - h, z1: z + h, long: "x", high: H, skin: ["plank", hex], trim: 0x6a5a50, post: ["metal", 0x7c6c60, 0.2], map: "#8a5a48", base: ["metal", 0x5a5048],
    room: { name: first ? "Вагон" : "Закрытый вагон", floor: ["wood", 0xb8a088], wall: ["plank", 0xc8b498] },
    door: [door, x, "door", 1.5, { lock, leaf: "plank", hex: pick([hex, 0xb86a4c]), step: 0, mat: 0, metal: true }],
    roof: () => { const n = 7, arc = (u) => Array.from({ length: n + 1 }, (_, i) => { const a = (i / n) * P, [X, Z] = L.to(u, z + cos(a) * (h + 0.16)); return [X, H - 0.02 + sin(a) * 0.42, Z]; }), rows = [x0 - 0.12, x, x1 + 0.12].map(arc); b.at(0, 0); for (const r of [rows, rows.map((q) => [...q].reverse())]) b.loft("metal", 0xa8a49c, r, { closed: false, caps: false, crease: 0.4 }); for (const e of [0, 2]) for (const f of [rows[e], [...rows[e]].reverse()]) b.face("plank", hex, f, L.q % 2 ? 0 : 2, 1); times(4, (i) => { const r = arc(x0 + ((i + 0.5) * (x1 - x0)) / 4).map(([X, Y, Z]) => [X, Y + 0.02, Z]); for (let j = 1; j < r.length; j++) b.bar("metal", 0x8a847c, ...r[j - 1], ...r[j], 0.05, 0.03); }); return 0.5; },
    inside: (put) => {
      const v = (u, q) => [x + u, z - s * q];
      if (first) { chest(L, "crates", ...v(-2.36, 0.72), 0.1, "Груз вагона", k > 1 ? "depot7" : "crate", { plastic: 3, nails: 8, [k > 1 ? "steel" : "ingot"]: 2 }, { print: 1, n: 2 }); chest(L, "crates", ...v(2.4, 0.75), 0, "Ящик проводника", "box", { can: 2, tape: 2 }); put("sacks", ...v(1.42, 0.74), 0.2, { loot: 0 }); put("barrel", ...v(-1.55, 0.86), 0, { hex: 0x4f7480 }); }
      else { put("mattress", ...v(1.8, 0.58), E2, {}); put("lantern", ...v(0.7, 0.8), 0, { lift: 0.1 }); chest(L, "boxes", ...v(-2.4, 0.76), 0.1, "Запасы из вагона", "aid", { can: 2, water: 2, bandage: 1 }); chest(L, "bag", ...v(-0.78, 0.87), 0.4, "Узел с вещами", "suitcase", { cloth: 2, bandage: 1, [k > 1 ? "med" : "rope"]: 1 }); put("crates", ...v(-1.44, 0.76), 0, { loot: 0 }); W.lamp(...((p) => [p[0], 1.1, p[1]])(L.to(...v(0.7, 0.6))), 0xffb060, 9, 5, 0.35); }
    },
  });
  // What it stands on: axles and wheels, one of them deep in the stones. Beams on the walls, a ladder at its end.
  for (const q of [-1, 1]) {
    L.at(x, z + q * (h + 0.16), q > 0 ? 0 : P).box("metal", 0x5a5048, 0, 0.1, 0, l * 2 + 0.2, 0.22, 0.16); for (const u of [-l + 0.9, -l + 1.9, l - 1.9, l - 0.9]) b.cyl("*metal", 0x8a7868, u, 0.12, 0.06, 0.4, 0.12, 14, 0.4, E2).cyl("*metal", 0x5a5048, u, 0.34, 0.14, 0.11, 0.1, 9, 0.11, E2);
    times(6, (i, t) => { const u = -l + 0.1 + t * (l * 2 - 0.2); if (q === s && abs(u) < 0.95) return; b.box("metal", 0x7c6c60, u, 0.3, -0.02, 0.1, H - 0.35, 0.05); });
    L.at(x + q * (l + 0.3), z, q * E2).box("*metal", 0x5a5048, 0, 0.5, 0, 0.3, 0.3, 0.5).cyl("*metal", 0x7a7066, 0, 0.5, 0.3, 0.16, 0.1, 10, 0.16, E2); times(5, (i) => b.box("*metal", 0xb8b0a4, 0.9, 0.5 + i * 0.4, -0.14, 0.4, 0.035, 0.035));
  }
  const [X, Z] = L.to(x, z);
  return { ...box, spot: { x: X, z: Z, door: box.door, room: box.room } };
}
// An open one, torn on one side. Along z, its middle at 0.
function gondola(b, hex) {
  b.box("metal", hex, 0, 0.5, 0, 2.5, 0.2, 6.2).box("metal", 0x5a5048, 0, 0.3, 0, 1, 0.26, 5.8); both((s) => { for (const z of [-2.4, -1.5, 1.5, 2.4]) b.cyl("*metal", 0x8a7868, s * 1, -0.02, z, 0.4, 0.12, 13, 0.4, 0, 0, E2); b.box("metal", hex, 0, 0.6, s * 3.1, 2.5, 1.2, 0.08); });
  b.box("metal", hex, -1.24, 0.6, 0, 0.08, 1.2, 6.2).box("metal", hex, 1.24, 0.6, -2.1, 0.08, 1.2, 2).box("metal", hex, 1.5, 0.55, 1.2, 0.08, 1.1, 2.6, 0, 0.12, -1.1); for (let i = 0; i < 6; i++) both((s) => (s > 0 && i > 2 ? 0 : b.box("metal", 0x64727c, s * 1.3, 0.6, -2.8 + i * 1.12, 0.09, 1.25, 0.12)));
  b.lathe("gravel", 0xb09070, [[1.15, 0], [0.7, 0.4], [0, 0.6]], 0, 0.7, -1.4, 12, 0, 0, 0, 1, 1.4);
}
// A shunting engine: a long bonnet, the cab, six wheels. Along z, its nose at +z, it stands on y 0.
function engine(b) {
  const C = 0x3f7a5c, D = 0x2c5642, Y = 0xe0b040;
  b.box("*metal", 0x3a3e40, 0, 0.9, 0, 2.6, 0.3, 8.6).box("*metal", 0x2a2e30, 0, 0.45, 0, 1.4, 0.5, 6.4); both((s) => { for (const z of [-3.1, -2.1, -1.1, 1.1, 2.1, 3.1]) b.cyl("*metal", 0x8a8078, s * 0.86, 0.35, z, 0.48, 0.14, 14, 0.48, 0, 0, E2); b.box("*metal", 0x4a4e50, s * 1.02, 0.36, -2.1, 0.14, 0.3, 2.9).box("*metal", 0x4a4e50, s * 1.02, 0.36, 2.1, 0.14, 0.3, 2.9); });
  // The bonnet with its slits, the cab with its panes, stripes on both ends.
  b.soft("*plain", C, 0, 1.2, 1.5, 1.7, 1.6, 5, 0.1).box("*plain", Y, 0, 1.62, 1.5, 1.72, 0.12, 5.02).soft("*plain", C, 0, 1.2, -2.2, 2.6, 2.3, 2.2, 0.1).soft("*plain", D, 0, 3.45, -2.2, 2.7, 0.16, 2.5, 0.06).soft("*plain", C, 0, 1.2, -3.8, 1.7, 1.2, 1, 0.1); both((s) => { times(9, (i) => b.box("plain", 0x1c3a2c, s * 0.855, 1.95, -0.4 + i * 0.42, 0.012, 0.6, 0.26)); b.box("*plain", 0x18262c, s * 1.31, 2.3, -2.2, 0.02, 0.75, 1.3).box("*plain", 0x18262c, s * 0.68, 2.3, -1.08, 0.8, 0.7, 0.02).box("*plain", 0x18262c, s * 0.68, 2.3, -3.32, 0.8, 0.7, 0.02); times(6, (i) => b.rod("*metal", Y, s * 1.24, 1.2, -0.6 + i * 0.9, s * 1.24, 2.1, -0.6 + i * 0.9, 0.018, 4)); b.rod("*metal", Y, s * 1.24, 2.1, -0.6, s * 1.24, 2.1, 3.9, 0.022, 5); });
  for (const e of [-1, 1]) { times(6, (i) => b.box("*plain", i % 2 ? 0x1c1e20 : Y, -1.08 + i * 0.43, 0.66, e * 4.32, 0.43, 0.5, 0.06)); both((s) => b.cyl("*metal", 0x6a6e70, s * 0.8, 0.8, e * 4.5, 0.2, 0.3, 12, 0.2, E2)); }
  b.cyl("!plain", 0xfff0c0, 0, 2.3, 4.02, 0.2, 0.05, 14, 0.2, E2); both((s) => b.cyl("!plain", 0xd8481c, s * 0.6, 1.4, 4.02, 0.1, 0.05, 10, 0.1, E2)); b.cyl("*metal", 0x2a2e30, 0.3, 2.8, 1.6, 0.16, 0.5, 11).smear("star5", 0xe8dcc0, 0, 1.75, 4.03, 0.5, 0.5, 0, 0.9);
}
// A small open car of the army.
function jeep(b) {
  const C = 0x66744c, D = 0x4c5638;
  b.box("*metal", 0x2c302a, 0, 0.36, 0, 1.2, 0.16, 3.1).soft("*plain", C, 0, 0.5, 0.95, 1.5, 0.5, 1.15, 0.08).soft("*plain", C, 0, 0.46, -0.75, 1.6, 0.46, 1.7, 0.06).box("plain", 0x1c1e1a, 0, 0.76, -0.55, 1.3, 0.18, 1.3); both((s) => { b.soft("*plain", D, s * 0.7, 0.78, 1.1, 0.4, 0.08, 0.9, 0.03).cyl("!plain", 0xf0e8c0, s * 0.46, 0.68, 1.53, 0.1, 0.05, 11, 0.1, E2).soft("fabric", 0x54503c, s * 0.36, 0.7, -0.35, 0.5, 0.18, 0.46, 0.05).soft("fabric", 0x54503c, s * 0.36, 0.8, -0.6, 0.5, 0.5, 0.12, 0.04, -0.15); for (const z of [1, -1.05]) b.cyl("plain", 0x1c1d1f, s * 0.78, 0.09, z, 0.35, 0.22, 14, 0.35, 0, 0, E2).cyl("*metal", 0x5c6844, s * 0.88, 0.2, z, 0.17, 0.06, 9, 0.17, 0, 0, E2); b.rod("*metal", D, s * 0.7, 0.92, 0.4, s * 0.68, 1.42, 0.3, 0.03, 5); });
  b.box("*plain", 0x9ab4b8, 0, 0.98, 0.36, 1.36, 0.42, 0.02, -0.2).box("*metal", D, 0, 1.4, 0.28, 1.44, 0.05, 0.05).ring("plain", 0x16181a, 0.36, 1.02, 0.12, 0.18, 0.016, 1.1, 0, 0, 14, 5).box("*metal", D, 0, 0.42, 1.62, 1.6, 0.14, 0.1).cyl("plain", 0x1c1d1f, 0.2, 0.5, -1.72, 0.33, 0.2, 14, 0.33, E2).smear("star5", 0xd83a2a, 0, 1.01, 0.9, 0.5, 0.5, 0, 0.9);
}
export { bare, block, nest, snag, tent };
