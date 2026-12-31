// What he sews out of cloth, rope and hide: see kits.js.
import { hull } from "../brushes.js";

const P = Math.PI, D = P / 180, { sin, cos, exp, hypot, max, min, abs, floor, asin } = Math;
const clamp = (v, a = 0, b = 1) => max(a, min(b, v)), mix = (a, b, u) => a + (b - a) * u, soft = (u) => u * u * (3 - 2 * u), out = (u) => 1 - (1 - u) ** 3, hill = (v) => exp(-v * v);
const row = (n, a = 0, b = 1) => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n), grid = (us, vs, fn) => vs.map((v) => us.map((u) => fn(u, v)));

// ---------- soft things ----------
// Cloth, leather and rope change their form under his hand. Such a thing is told as a list of skins for every state it can be in: [kind,
// colour, rows, more], see hull() in brushes.js. It is drawn as it is at the very end. A point is [along, down, x, how deep in truth].
const lay = (o, list) => { for (const [kind, hex, rows, more] of list) o.skin(kind, hex, rows, more); };
// The same skins once more for another state: only the corners move. now: every step knows no more than its own number of the state.
function bend(group, skins, more) {
  const now = Object.assign((group.userData.now ??= {}), more), kinds = new Map();
  for (const [kind, , rows, how] of skins(now)) { const k = ["wood", "bark", "rock", "canvas"].includes(kind) ? "atlas" : kind; if (!kinds.has(k)) kinds.set(k, []); kinds.get(k).push(hull(rows, how)); }
  [...kinds.values()].forEach((list, i) => { const m = group.children[0].children[i], { position: p, normal: n } = m.geometry.attributes; let k = 0; for (const { pos, nor } of list) { p.array.set(pos, k); n.array.set(nor, k); k += pos.length; } p.needsUpdate = n.needsUpdate = true; m.frustumCulled = false; });
}
// Only while it really happens, not when a saved game is laid out again: chips are asked for, and none come.
const happens = (c) => { let on = false; c.chip(0, 0, 0, 0, { get far() { on = true; return 0; } }); return on; };
// A row of n stitches along points: one long skin that shrinks to nothing between two of them.
function stitch(pts, n, wide, lift = 0.002, share = 0.64) {
  const far = [0]; for (let i = 1; i < pts.length; i++) far.push(far[i - 1] + hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const all = far.at(-1), at = (d) => { let i = 1; while (i < pts.length - 1 && far[i] < d) i++; const u = clamp((d - far[i - 1]) / (far[i] - far[i - 1] || 1)), a = pts[i - 1], b = pts[i], w = Math.atan2(b[1] - a[1], b[0] - a[0]); return [...[0, 1, 2, 3].map((c) => mix(a[c], b[c], u)), w]; }, rows = [[], [], []];
  for (let i = 0; i < n; i++) for (const [u, s] of [[0.5 - share / 2, 0], [0.5 - share * 0.36, 1], [0.5 + share * 0.36, 1], [0.5 + share / 2, 0]]) { const [a, b, x, z, w] = at(((i + u) / n) * all); [-1, 0, 1].forEach((e, k) => rows[k].push([a - sin(w) * e * s * wide * 0.5, b + cos(w) * e * s * wide * 0.5, x - lift * (e ? 0.5 : 1), z - (e ? 0 : s * wide * 0.3)])); }
  return rows;
}
// A round cord along points.
const tube = (pts, r, n = 5) => pts.map((p, i) => { const a = pts[max(0, i - 1)], b = pts[min(pts.length - 1, i + 1)], w = Math.atan2(b[1] - a[1], b[0] - a[0]), k = typeof r === "function" ? r(i) : r; return Array.from({ length: n }, (_, j) => { const v = (j / n) * 2 * P, o = cos(v) * k, u = sin(v) * k; return [p[0] - sin(w) * o, p[1] + cos(w) * o, p[2] - u, (p[3] ?? p[2]) - u]; }); });
// Three strands around each other. run: only so much of it is there.
function twine(pts, r, turns, turn = 0) { return [0, 1, 2].map((s) => tube(pts.map((p, i) => { const a = pts[max(0, i - 1)], b = pts[min(pts.length - 1, i + 1)], w = Math.atan2(b[1] - a[1], b[0] - a[0]), v = (i / (pts.length - 1)) * turns * 2 * P + turn + (s * 2 * P) / 3, o = cos(v) * r * 0.5, u = sin(v) * r * 0.5; return [p[0] - sin(w) * o, p[1] + cos(w) * o, p[2] - u, (p[3] ?? p[2]) - u]; }), r * 0.58)); }

// ---------------------------------------------------------------- the cap
const RED = 0xb5402f, NAVY = 0x25324a, THREAD = 0xf0dfba, ROPE = 0xd9b878;
// It is seen from one side and from above: [right, up, forward] on a head becomes a point on the paper.
const YAW = 38 * D, PITCH = 26 * D, W = 0.185, L = 0.215, H = 0.23;
const see = ([r, u, f], pitch = PITCH) => { const d = f * cos(YAW) - r * sin(YAW); return [r * cos(YAW) + f * sin(YAW), d * sin(pitch) - u * cos(pitch), 0, -(u * sin(pitch) + d * cos(pitch))]; };
const high = (p, x) => { p[2] = -x; return p; };
// How far the visor hangs down at its sides, and the rim of the crown with it.
const bow = (r) => 0.078 * (r / W) ** 2;
// The crown: w around the head from the front to the right, t from the top to the rim, more: outside it. limp: nobody has worn it yet, its front has fallen in.
function dome(w, t, { b = 1, limp = 0 }, more = 0, dip = 0) {
  const s = sin(w), c = cos(w), front = max(0, c), a = ((1 - t) * P) / 2, e = 2 / mix(2.1, 2.9, front), rim = 1 / hypot(s / W, c / L);
  let R = rim * cos(a) ** e - dip + more, u = H * sin(a) ** e + more * sin(a);
  if (limp) { R += limp * (0.012 * (1 - t) - 0.085 * hill((w + 0.34) / 0.52) * hill((t - 0.56) / 0.27) + 0.005 * sin(w * 7 + t * 9) * t); u *= 1 - limp * (0.13 + 0.05 * sin(w * 2 + 1)); }
  return [s * R, u - b * bow(s * R) * (1 - clamp(u / H)) ** 1.6, c * R - limp * 0.02 * (u / H)];
}
const onDome = (w, t, now, more, dip) => { const p = see(dome(w, t, now, more, dip)); return high(p, 0.012 + 0.33 * max(0, -p[3] - 0.03) + (more || 0)); };
const SEAMS = [-3, -2, -1, 0, 1, 2];
function crown(now) {
  const list = [];
  for (const k of SEAMS) list.push(["cloth", [0xa93a2b, 0xb0402f, 0xb84332, 0xb5402f, 0xa93a2b, 0xa93a2b][k + 3], grid([0, 0.05, 0.16, 0.34, 0.5, 0.66, 0.84, 0.95, 1], [0, 0.06, 0.14, 0.24, 0.36, 0.5, 0.64, 0.78, 0.9, 1], (u, t) => onDome((k + u) * 60 * D, t, now, 0.007 * sin(u * P), 0.006 * hill(min(u, 1 - u) / 0.05) * min(1, t * 4)))]);
  // Two rows of thread along every seam that can be seen, and one along the rim.
  for (const k of [-1, 0, 1]) for (const s of [-1, 1]) list.push(["plain", THREAD, stitch(row(16, 0.1, 0.96).map((t) => onDome(k * 60 * D + (s * 0.009) / (0.19 * sin((t * P) / 2) ** 0.8), t, now, 0.002)), 11, 0.0052), { fine: true }]);
  list.push(["plain", THREAD, stitch(row(40, -118 * D, 62 * D).map((w) => onDome(w, 0.93, now, 0.007)), 24, 0.0052), { fine: true }]);
  // The button, and the small holes that let the air in.
  list.push(["cloth", NAVY, grid(row(13, -P, P - P / 7), [0, 0.4, 0.75, 1], (w, t) => { const r = 0.026 * sin((t * P) / 2), v = 0.018 * cos((t * P) / 2), top = dome(0, 0, now), p = see([sin(w) * r + top[0], top[1] - 0.004 + v, cos(w) * r + top[2]]); return high(p, 0.012 + 0.33 * max(0, -p[3] - 0.03) + 0.004); }), { ring: true }]);
  return list;
}
// The visor: s from its left end to its right one, v from the crown to its edge. tip: it lies flat on the table, seen from straight above, until it is in.
const MID = [0, -0.03, 0.25];
function shade(s, v, { b = 1, tip = 1 }, more = 0) {
  const w = s * 76 * D, a = [sin(w) / hypot(sin(w) / W, cos(w) / L), cos(w) / hypot(sin(w) / W, cos(w) / L)], z = [0.182 * sin((s * P) / 2), 0.05 + 0.345 * max(0, cos((s * P) / 2)) ** 0.8], r = mix(a[0] * 0.96, z[0], v), f = mix(a[1] * 0.96, z[1], v), u = -0.006 - 0.24 * (f - 0.05) * v - b * bow(r) * (1 + 0.15 * v) + more, pitch = mix(P / 2, PITCH, tip), m = see(MID), q = see([r - MID[0], u - MID[1], f - MID[2]], pitch);
  return [q[0] + m[0], q[1] + m[1], -mix(0.012, mix(0.05, mix(0.05, 0.018, b), v) * mix(1, 0.4, abs(s) ** 3), tip) - more, q[3] + m[3]];
}
function visor(now) {
  const list = [["cloth", NAVY, grid(row(24, -1, 1), row(5), (s, v) => shade(s, v, now)), { thick: 0.012 }]];
  list.push(["plain", THREAD, tube(row(32, -1, 1).map((s) => shade(s, 1.015, now)), 0.0045), { ring: true, fine: true }]);
  for (let i = 1; i < 6; i++) list.push(["plain", 0x93a7c8, stitch(row(30, -0.94, 0.94).map((s) => shade(s, i / 6.2, now, 0.0062)), 18 + i, 0.0042), { fine: true }]);
  return list;
}
// The rope along the seam between them. run: so much of it has found its way.
const joint = (s, now) => { const p = onDome(s * 74 * D, 1, now, 0.004); p[1] += 0.002; p[2] -= 0.006; return p; };
const braid = (now) => { const pts = row(38, -1, 1).map((s) => joint(min(s, -1 + 2 * (now.run ?? 1)), now)); return twine(pts, 0.0115, 5.5).map((rows, i) => ["plain", [0xb99655, ROPE, 0xe3c68c][i], rows, { ring: true }]); };

// ---------------------------------------------------------------- the backpack
const OLIVE = 0x6d7046, LEATHER = 0x9a5f34, STEEL = 0xc3ccd0;
// It stands there, its front turned a little to the left: [right, up, forward], up from its bottom.
const TURN = -24 * D, DOWN = 22 * D;
const stand = ([r, u, f], more = 0) => { const d = f * cos(TURN) - r * sin(TURN), q = u - 0.2, deep = q * sin(DOWN) + d * cos(DOWN); return [r * cos(TURN) + f * sin(TURN), d * sin(DOWN) - q * cos(DOWN), -(0.016 + (deep < 0 ? 0.05 : 0.3) * deep + more), -deep]; };
// The sack: w around it from the front to the right, t from the middle of its bottom to its mouth. full: how much air is in it, drawn: how far its mouth is drawn together.
const NECK = 0.9;
function bag(w, t, { full = 1, drawn = 1 }, more = 0) {
  const neck = drawn * soft(clamp((t - 0.58) / (NECK - 0.58))), up = clamp((t - NECK) / (1 - NECK)), n = mix(2.9, 2, neck), s = sin(w), c = cos(w), wide = 0.172, deep = mix(0.05, 0.112, full), low = clamp(t / 0.2), k = (low < 1 ? sin((low * P) / 2) ** 0.6 : 1 + 0.05 * sin(clamp((t - 0.2) / 0.5) * P)) * mix(1, 0.27 + 0.16 * up * drawn, neck) * (1 + 0.03 * (1 - full));
  const fold = (0.17 * neck * (0.6 + 0.6 * up) + 0.012 * (1 - full)) * cos(w * 15 + 0.6 * sin(w * 3)) + (1 - neck) * 0.012 * sin(w * 5 + t * 7) * t, R = (k * (1 + fold)) / (abs(s / wide) ** n + abs(c / deep) ** n) ** (1 / n) + more;
  return [s * R, mix(0.3, 0.4, full) * (low < 1 ? 0.1 * (1 - cos((low * P) / 2)) : 0.1 + (0.9 * (t - 0.2)) / 0.8) - 0.035 * neck + 0.02 * neck * up - (1 - full) * 0.02 * sin(w * 3) * t, c * R];
}
const onBag = (w, t, now, more = 0) => stand(bag(w, t, now, more));
// Spots as on everything of the army.
const camo = (c, a, b) => { const n = sin(a * 37 + 1.3 * sin(b * 29)) * cos(b * 41 - 1.7 * sin(a * 23)) + 0.5 * sin(a * 71 + b * 53), v = sin(a * 23 - b * 31 + 2) * cos(b * 27 + a * 11); if (n > 0.55) c.multiplyScalar(0.62); else if (v > 0.5) c.setRGB(c.r * 1.12, c.g * 0.86, c.b * 0.7); c.multiplyScalar(0.94 + 0.1 * sin(a * 9 + b * 13)); };
function sack(now) {
  const list = [], ws = row(63, -P, P - P / 32), front = (r, u) => { const f = 0.112 * (1 - abs(r / 0.172) ** 2.9) ** (1 / 2.9) * 1.05; return f; };
  list.push(["cloth", OLIVE, grid(ws, [1, 0.965, NECK, 0.84, 0.76, 0.68, 0.58, 0.46, 0.34, 0.22, 0.15, 0.08, 0], (w, t) => onBag(w, t, now)), { ring: true, ink: camo }]);
  list.push(["cloth", 0x3a3a26, grid(ws, [1, 0.94, 0.8], (w, t) => onBag(w, t, now, -0.004 - 0.03 * (1 - t))), { ring: true, flip: true, ink: (c, a, b, x) => c.multiplyScalar(0.8) }]);
  list.push(["plain", THREAD, stitch(row(60, -1.9, 1.5).map((w) => onBag(w, 0.965, now, 0.002)), 26, 0.0045), { fine: true }]);
  // A pocket in front, with a flap of its own.
  const on = (r, u, x) => { const k = clamp(now.full ?? 1); return stand([r, u * mix(0.78, 1, k), front(r, u) * mix(0.45, 1, k) + x]); };
  list.push(["cloth", OLIVE, grid(row(8, -1, 1), row(5), (a, v) => on(a * 0.112, mix(0.165, 0.03, v), 0.036 * (1 - abs(a) ** 4) * (1 - abs(v * 2 - 1) ** 5) + 0.001)), { ink: camo }]);
  list.push(["cloth", 0x7a7c50, grid(row(8, -1, 1), row(3), (a, v) => on(a * 0.117, mix(0.17, 0.115 + 0.008 * a * a, v), 0.02 + 0.024 * sin(v * P * 0.6) * (1 - a ** 6))), { thick: 0.007, ink: camo }]);
  // The straps that come up from below, each with its buckle.
  for (const e of [-1, 1]) {
    list.push(["leather", LEATHER, grid([-1, 1], row(7), (a, v) => on(e * 0.085 + a * 0.016, mix(0.19, 0.012, v), 0.045 * hill((v - 0.45) / 0.45) + 0.006)), { thick: 0.007 }]);
    const mid = [e * 0.085, 0.168], ring = row(15).slice(0, 15).map((u) => { const w = u * 2 * P, q = 1 / max(abs(cos(w)), abs(sin(w))) ** 0.8; return on(mid[0] + cos(w) * q * 0.024, mid[1] + sin(w) * q * 0.018, 0.062); });
    list.push(["shiny", STEEL, tube([...ring, ring[0]], 0.0042, 5), { ring: true }]);
  }
  return list;
}
// The rope around its neck, both its ends hang down in front. run: so much of it has found its way.
function cord(now) {
  const list = [], hues = [0xb08c50, ROPE, 0xe6ca90], at = (w) => { const p = onBag(w, NECK, now, 0.007); return p; }, run = now.run ?? 1, long = mix(0.05, 0.16, now.drawn ?? 1);
  twine(row(40, -2.5, 2.5).map((w) => at(min(w, -2.5 + 5 * run))), 0.0095, 7).forEach((rows, i) => list.push(["plain", hues[i], rows, { ring: true }]));
  for (const e of [-1, 1]) twine(row(9).map((v) => { const p = at(0), k = v * run; return [p[0] + e * (0.006 + 0.03 * sin(k * 2.4)), p[1] + long * k, p[2] - 0.012 - 0.01 * sin(k * P), p[3] - 0.03]; }), 0.0085, 2).forEach((rows, i) => list.push(["plain", hues[i], rows, { ring: true }]));
  return list;
}
// The lid: s across, v from its back edge over the top to its front edge. shut: how far it is pressed down.
const OVER = [[-0.08, 0.345], [-0.062, 0.392], [-0.01, 0.418], [0.05, 0.416], [0.1, 0.388], [0.128, 0.335], [0.138, 0.27], [0.142, 0.215], [0.143, 0.16], [0.143, 0.1]];
const along = (v) => { const i = clamp(v, 0, 8.999), k = floor(i), u = i - k; return [mix(OVER[k][0], OVER[k + 1][0], u), mix(OVER[k][1], OVER[k + 1][1], u)]; };
function flap(s, v, { shut = 1, flat = 0 }, more = 0) {
  const w = 0.186 * (v > 5.2 ? (1 - 0.3 * ((v - 5.2) / 1.8) ** 3) : 1), [f, u] = along(v), up = (1 - shut) * soft(clamp((v - 2) / 5)), q = stand([s * w, u + 0.05 * up - 0.05 * abs(s) ** 3 * (v > 6 ? 0.5 : 1), f + 0.055 * up - 0.03 * abs(s) ** 4], more);
  const l = [s * w, (v - 3.5) * 0.05, -0.02 - more, -0.02];
  return flat ? q.map((c, i) => mix(c, l[i], flat)) : q;
}
function lid(now) {
  const list = [["cloth", OLIVE, grid(row(14, -1, 1), row(10, 0, 7), (s, v) => flap(s, v, now)), { thick: 0.01, ink: camo }]];
  const edge = [...row(8, 1.5, 6.6).map((v) => [-0.93, v]), ...row(10, -0.86, 0.86).map((s) => [s, 6.72]), ...row(8, 6.6, 1.5).map((v) => [0.93, v])];
  list.push(["plain", THREAD, stitch(edge.map(([s, v]) => flap(s, v, now, 0.006)), 32, 0.005), { fine: true }]);
  for (const e of [-1, 1]) list.push(["leather", LEATHER, grid([-1, 1], row(8, 5.2, 9), (a, v) => { const m = flap((e * 0.085) / 0.186, min(v, 7), now, 0.009), [f, u] = along(v), q = v > 7 ? stand([e * 0.085, u, f + 0.012], 0.009) : m, k = (v - 7) * (1 - (now.shut ?? 1)); if (v > 7) { q[0] = mix(m[0], q[0], now.shut ?? 1); q[1] = mix(m[1] + (v - 7) * 0.05, q[1], now.shut ?? 1); q[2] = mix(m[2] - 0.012 * k, q[2], now.shut ?? 1); } return [q[0] + a * 0.0165 * cos(TURN), q[1], q[2], q[3]]; }), { thick: 0.007 }]);
  return list;
}

export const KIT = {
  // ---------------------------------------------------------------- crown, visor, a rope between them, and his thumb
  cap: {
    where: "hand", scale: 430, at: [0, 0], show: "sway", left: "cloth",
    parts: [
      { id: "crown", name: "Верх", at: [-226, 62, 0], from: [0, -0.06], sound: "cloth", act: "settle", draw(o) { lay(o.own("all"), crown({})); } },
      { id: "visor", name: "Козырёк", at: [222, 78, 4], from: [0.06, 0.06], sound: "cloth", draw(o) { lay(o.own("all"), visor({})); }, act: { sec: 0.2, show(u, c) { bend(c.own("all"), visor, { tip: soft(u) }); } } },
      { id: "rope", name: "Верёвка", at: [150, 150, 0], from: [-0.05, 0.05], sound: "rope", draw(o) { lay(o.own("+rope"), braid({})); lay(o.own("_coil"), twine(row(60).map((u) => [0.09 + cos(u * 5 * P) * (0.05 + 0.02 * sin(u * 15)), 0.05 + sin(u * 5 * P) * 0.036, -0.02 - u * 0.03]), 0.0115, 12).map((rows, i) => ["plain", [0xb99655, ROPE, 0xe3c68c][i], rows, { ring: true }])); }, act: { sec: 0.3, sound: "desk-rope", show(u, c) { bend(c.own("+rope"), braid, { run: u }); } } },
    ],
    last: {
      do: "pull", text: "Согните козырёк", on: "visor", from: [0.13, 0.03], to: [0.13, 0.17], tool: "hand",
      show(u, c) {
        const set = (b, limp) => { bend(c.part("crown").own("all"), crown, { b, limp }); bend(c.own("all"), visor, { b }); bend(c.part("rope").own("+rope"), braid, { b }); }, tight = 0.6;
        if (u < 1) return set(tight * u, 1);
        if (!happens(c)) return set(1, 0);
        c.quake(0.6); c.play("desk-click"); c.play("desk-cloth");
        c.move(0.55, (v) => set(1 - (1 - tight) * exp(-v * 7) * cos(v * 17), exp(-v * 8) * cos(v * 15)));
      },
    },
  },
  // ---------------------------------------------------------------- a sack, a rope through its hem, a lid
  pack: {
    where: "hand", scale: 430, at: [10, 0], show: "sway", left: "rope",
    parts: [
      { id: "sack", name: "Мешок", at: [-224, 66, 0], from: [0, 0.08], sound: "cloth", draw(o) { lay(o.own("all"), sack({})); }, act: { sec: 0.3, show(u, c) { bend(c.own("all"), sack, { full: u < 1 ? 0.2 + 0.8 * out(u) + 0.12 * sin(u * P) : 1 }); } } },
      {
        id: "cord", name: "Верёвка", at: [128, 152, 0], from: [-0.1, 0], sound: "rope",
        draw(o) { lay(o.own("+cord"), cord({})); lay(o.own("_bow"), twine(row(44).map((u) => [0.02 + sin(u * 4 * P) * 0.075, -0.09 + sin(u * 8 * P) * 0.036, -0.02 - 0.014 * cos(u * 4 * P)]), 0.0105, 9).map((rows, i) => ["plain", [0xb08c50, ROPE, 0xe6ca90][i], rows, { ring: true }])); },
        act: { sec: 0.32, sound: "desk-rope", show(u, c) { bend(c.own("+cord"), cord, { run: u }); } },
        then: { do: "pull", text: "Затяните верёвку", tool: "hand", from: [-0.04, -0.1], to: [-0.04, 0.07], show(u, c) { bend(c.own("+cord"), cord, { drawn: u }); bend(c.part("sack").own("all"), sack, { drawn: u }); } },
      },
      { id: "lid", name: "Клапан", at: [238, -28, 0], from: [0, -0.12], sound: "leather", draw(o) { lay(o.own("all"), lid({})); }, act: { sec: 0.26, show(u, c) { bend(c.own("all"), lid, { flat: 1 - soft(u) }); } } },
    ],
    last: { do: "hold", text: "Прижмите клапан", on: "lid", at: [-0.02, -0.06], sec: 0.9, tool: "hand", show(u, c) { bend(c.own("all"), lid, { shut: u }); } },
  },
};
