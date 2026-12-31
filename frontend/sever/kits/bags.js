// What he sews out of cloth, rope and hide: see kits.js. Soft things change their form under his hand, see skin.js.
import { bend, clamp, corners, grid, hill, hull, knob, lay, mix, out, row, soft, stitch, strap, strips, through, tube, twine } from "../skin.js";

const { sin, cos, exp, hypot, max, min, abs, floor, asin, sqrt, PI: P } = Math, D = P / 180;

// ---------------------------------------------------------------- the cap
const RED = [0xa83b2a, 0xb24331, 0xb94836, 0xb24331, 0xa83b2a, 0xa83b2a], NAVY = 0x30415f, INK = 0x24314b, THREAD = 0xf0dfba, ROPE = 0xd9b878, HEMP = [0xb08c50, ROPE, 0xe8cd94], BRASS = 0xd0a044;
// It is seen from one side and from above: [right, up, forward] on a head becomes a point on the paper.
const YAW = 33 * D, PITCH = 25 * D, W = 0.19, L = 0.215, H = 0.212;
const see = ([r, u, f], pitch = PITCH) => { const d = f * cos(YAW) - r * sin(YAW); return [r * cos(YAW) + f * sin(YAW), d * sin(pitch) - u * cos(pitch), 0, -(u * sin(pitch) + d * cos(pitch))]; };
const high = (p, x) => { p[2] = -x; return p; };
// How far the visor hangs down at its sides, and the rim of the crown with it.
const bow = (r) => 0.092 * (r / W) ** 2;
// The crown: w around the head from the front to the right, t from the top to the rim, more: outside it. limp: nobody has worn it yet, its
// front has fallen in. Less than nothing: it is blown up.
function dome(w, t, { b = 1, limp = 0 }, more = 0, dip = 0) {
  const s = sin(w), c = cos(w), front = max(0, c), a = ((1 - t) * P) / 2, e = 2 / mix(2.1, 2.9, front), rim = 1 / hypot(s / W, c / L);
  let R = rim * cos(a) ** e - dip + more, u = H * sin(a) ** e + more * sin(a);
  if (limp) { R += limp * (0.014 * (1 - t) - 0.1 * hill((w + 0.2) / 0.5) * hill((t - 0.55) / 0.26) + 0.005 * sin(w * 7 + t * 9) * t); u *= 1 - limp * (0.12 + 0.05 * sin(w * 2 + 1)); }
  return [s * R, u - b * bow(s * R) * (1 - clamp(u / H)) ** 1.6, c * R - limp * 0.02 * (u / H)];
}
// The higher the nearer to his eyes, but pressed flat. What looks away from him lies lowest, or it would throw its shadow on the front.
const press = (p, more = 0) => high(p, 0.014 + (p[3] > -0.03 ? 0.05 : 0.33) * (-p[3] - 0.03) + more), onDome = (w, t, now, more, dip) => press(see(dome(w, t, now, more, dip)), more);
// A place on its front, measured in metres from the seam in the middle: to the right, and up from the rim.
const front = (x, y, now, more) => onDome(x / 0.205, 1 - (2 * asin(clamp(y / H, 0.001, 1) ** (2.9 / 2))) / P, now, more);
// The badge: a shield with the head of a wolf, laid on layer by layer.
const COAT = strips([[-1, 1], [-0.9, 1.03], [-0.5, 1], [0, 0.93], [0.35, 0.78], [0.62, 0.56], [0.82, 0.32], [0.95, 0.12], [1, 0.02]], 6);
const WOLF = [[0x8fa3bd, corners([[0.2, -0.36], [0.55, -0.86], [0.66, -0.2]])], [0x33435f, corners([[0.36, -0.34], [0.53, -0.66], [0.58, -0.24]])], [0x8fa3bd, strips([[-0.42, 0.06], [-0.38, 0.28], [-0.2, 0.68], [0.06, 0.78], [0.14, 0.58], [0.34, 0.6], [0.4, 0.38], [0.64, 0.22], [0.78, 0.03]], 4)], [0x4a5d7e, strips([[-0.42, 0.06], [-0.3, 0.17], [-0.05, 0.12], [0.2, 0.05]], 2)],
  [0xf3f0e6, strips([[0.0, 0.1], [0.04, 0.56], [0.16, 0.48], [0.36, 0.32], [0.6, 0.18], [0.76, 0.02]], 4)], [0x33435f, corners([[0.1, -0.02], [0.56, -0.26], [0.58, -0.12], [0.14, 0.12]])], [0xffb43a, corners([[0.2, 0.03], [0.48, -0.1], [0.42, 0.04]])], [INK, strips([[0.42, 0.13], [0.47, 0.14], [0.55, 0.06], [0.66, 0.02]])]];
function badge(now) {
  const at = (more, k = 1) => ([x, y]) => front(x * 0.058 * k, 0.098 - y * 0.062 * k, now, more), list = [["plain", ROPE, COAT.map((r) => r.map(at(0.006, 1.13))), { thick: 0.007 }], ["cloth", INK, COAT.map((r) => r.map(at(0.0095))), { thick: 0.005 }]];
  const rim = [...row(6, -1, 1).map((x) => [x, -1]), ...COAT.slice(1).map((r) => r.at(-1)), ...COAT.slice(1, -1).reverse().map((r) => r[0]), [-1, -1]];
  list.push(["plain", 0xb98f4c, stitch(rim.map(at(0.0105, 1.065)), 44, 0.0085, { share: 0.5, flat: true, lift: 0.0006 }), { fine: true }]);
  WOLF.forEach(([hex, rows], i) => { for (const side of rows[0].length === 2 && rows.some((r) => r[0][0] > 0.05) ? [1, -1] : [1]) list.push([hex === 0xffb43a ? "glow" : "plain", hex, rows.map((r) => (side > 0 ? r : [...r].reverse()).map(([x, y]) => at(0.0126 + i * 0.0009)([x * side, y]))), { fine: hex !== 0x8fa3bd, thin: true }]); });
  return list;
}
const worn = (c, a, b) => c.multiplyScalar(0.98 - 0.35 * b + 0.05 * sin(a * 31 + b * 17) * sin(b * 43 - a * 11));
function crown(now) {
  const list = [], seams = [-3, -2, -1, 0, 1, 2];
  for (const k of seams) list.push(["cloth", RED[k + 3], grid([0, 0.05, 0.16, 0.34, 0.5, 0.66, 0.84, 0.95, 1], [0, 0.05, 0.11, 0.18, 0.26, 0.35, 0.45, 0.55, 0.66, 0.77, 0.89, 1], (u, t) => onDome((k + u) * 60 * D, t, now, 0.008 * sin(u * P), 0.006 * hill(min(u, 1 - u) / 0.05) * min(1, t * 4))), { ink: worn }]);
  // Two rows of thread along every seam that can be seen, and one along the rim.
  for (const k of [-1, 0, 1]) for (const s of [-1, 1]) list.push(["plain", THREAD, stitch(row(16, 0.12, 0.96).map((t) => onDome(k * 60 * D + (s * 0.009) / (0.19 * sin((t * P) / 2) ** 0.8), t, now, 0.0025)), 10, 0.0054), { fine: true }]);
  list.push(["plain", THREAD, stitch(row(40, -118 * D, 62 * D).map((w) => onDome(w, 0.93, now, 0.008)), 23, 0.0054), { fine: true }]);
  // Small holes that let the air in, and the button on top.
  for (const w of [-88, -30, 30]) for (const [hex, r, k, more] of [[NAVY, 0.0125, 0.6, 0.0085], [0x14100f, 0.0072, 0, 0.0088]]) list.push(["plain", hex, grid(row(11, -P, P - P / 6), [k, 1], (v, q) => onDome(w * D + (sin(v) * r * q) / 0.125, 0.37 + (cos(v) * r * q) / 0.3, now, more)), { ring: true, thin: true, fine: !k }]);
  const top = onDome(0, 0, now);
  list.push(["cloth", NAVY, knob([top[0], top[1] + 0.004, top[2] - 0.016, top[3] - 0.01], 0.0235, 0.016, 12), { ring: true }]);
  return [...list, ...badge(now)];
}
// The visor: s from its left end to its right one, v from the crown to its edge. tip: it lies flat on the table, seen from straight above, until it is in.
const MID = [0, -0.03, 0.26];
function shade(s, v, { b = 1, tip = 1 }, more = 0) {
  const w = s * 78 * D, k = 0.96 / hypot(sin(w) / W, cos(w) / L), r = mix(sin(w) * k, 0.2 * sin((s * P) / 2), v), f = mix(cos(w) * k, 0.045 + 0.375 * max(0, cos((s * P) / 2)) ** 0.8, v), u = -0.006 - 0.2 * (f - 0.05) * v - b * bow(r) * (1 + 0.12 * v) + more, m = see(MID), q = see([r - MID[0], u - MID[1], f - MID[2]], mix(P / 2, PITCH, tip));
  return [q[0] + m[0], q[1] + m[1], -mix(0.012, mix(0.05, mix(0.056, 0.018, b), v) * mix(1, 0.4, abs(s) ** 3), tip) - more, q[3] + m[3]];
}
function visor(now) {
  const list = [["cloth", NAVY, grid(row(24, -1, 1), row(5), (s, v) => shade(s, v, now)), { thick: 0.012 }]];
  list.push(["plain", THREAD, tube(row(32, -1, 1).map((s) => shade(s, 1.015, now)), 0.0048), { ring: true, fine: true }]);
  for (let i = 1; i < 6; i++) list.push(["plain", 0x9db1d2, stitch(row(30, -0.94, 0.94).map((s) => shade(s, i / 6.2, now, 0.0066)), 17 + i, 0.0045, { flat: true }), { fine: true }]);
  return list;
}
// The rope along the seam between them, with a stud of brass at both ends. run: so much of it has found its way.
const joint = (s, now) => { const p = onDome(s * 75 * D, 1, now, 0.004); p[1] += 0.002; p[2] -= 0.007; return p; };
function braid(now) {
  const run = now.run ?? 1, end = (s, on) => { const p = joint(s, now); return [p[0], p[1], p[2] - 0.004, p[3] - 0.01, on]; };
  return [...twine(row(38, -1, 1).map((s) => joint(min(s, -1 + 2 * run), now)), 0.012, 5.5).map((rows, i) => ["plain", HEMP[i], rows, { ring: true, fine: i > 0 }]), ...[[-0.98, 1], [0.98, soft(clamp(run * 6 - 5))]].map(([s, on]) => ["shiny", BRASS, knob(end(s), 0.0135 * on, 0.011 * on), { ring: true, fine: true }])];
}
// The same rope as it lies there before.
const coil = () => twine(row(44).map((u) => { const w = u * 4.7 * P, k = 1 - 0.16 * sin(u * 9); return [0.09 + cos(w) * 0.062 * k + (u > 0.93 ? (u - 0.93) * 0.9 : 0), 0.05 + sin(w) * 0.043 * k, -0.014 - 0.02 * u - 0.006 * sin(w * 2)]; }), 0.0125, 11).map((rows, i) => ["plain", HEMP[i], rows, { ring: true, fine: i > 0 }]);

// The same cap on his head, in fewer corners: [colour, skin], y is up and he looks along z. See human() in models.js.
export function capOn(k = 0.64, y = 0.218, z = -0.004) {
  const at = ([r, u, f]) => [y + u * k, z + f * k, r * k], skin = (hex, rows, how) => [hex, hull(rows, how)], round = row(23, -P, P - P / 12);
  // How far up its front, as a place between top and rim, and a piece of the badge there.
  const up = (h) => 1 - (2 * asin(clamp(h / H, 0.001, 1) ** 1.45)) / P, shield = (list, more, size = 1) => list.map((r) => r.map(([a, b]) => at(dome((a * 0.062 * size) / 0.2, up(0.1 - b * 0.066 * size), {}, more)))), coat = strips([[-1, 1], [0, 0.95], [0.5, 0.68], [1, 0.08]], 2);
  const plan = (s, v) => { const w = s * 78 * D, q = 0.94 / hypot(sin(w) / W, cos(w) / L), r = mix(sin(w) * q, 0.2 * sin((s * P) / 2), v), f = mix(cos(w) * q, 0.045 + 0.36 * max(0, cos((s * P) / 2)) ** 0.8, v); return at([r, -0.004 - 0.09 * (f - 0.05) * v - bow(r) * (1 + 0.12 * v), f]); };
  return [skin(RED[2], grid(round, [0, 0.14, 0.32, 0.55, 0.8, 1], (w, t) => at(dome(w, t, {}))), { ring: true }), skin(NAVY, grid(row(12, -1, 1), [0, 0.5, 1], plan), { thick: 0.008 }),
    skin(ROPE, tube(row(14, -1, 1).map((s) => at(dome(s * 75 * D, 0.985, {}, 0.008))), 0.0075, 4), { ring: true }), skin(NAVY, grid(row(7, -P, P - P / 4), [0, 0.6, 1], (w, t) => at([sin(w) * 0.026 * sin((t * P) / 2), H - 0.004 + 0.018 * cos((t * P) / 2), cos(w) * 0.026 * sin((t * P) / 2)])), { ring: true }),
    skin(ROPE, shield(coat, 0.006, 1.15)), skin(INK, shield(coat, 0.01, 0.95)), skin(0xe6ebf2, shield(strips([[-0.55, 0.62], [0.05, 0.5], [0.62, 0.05]], 2), 0.014))];
}

// ---------------------------------------------------------------- the backpack
const OLIVE = 0x808355, DUSK = 0x676a43, LEATHER = 0xa0632f, STEEL = 0xc9d2d6;
// It stands there, its front turned a little to the left: [right, up, forward], up from its bottom.
const TURN = -24 * D, DOWN = 21 * D;
const stand = ([r, u, f], more = 0) => { const d = f * cos(TURN) - r * sin(TURN), q = u - 0.2, deep = q * sin(DOWN) + d * cos(DOWN); return [r * cos(TURN) + f * sin(TURN), d * sin(DOWN) - q * cos(DOWN), -(0.018 + (deep < 0 ? 0.05 : 0.3) * deep + more), -deep]; };
// full: how much air is in it, push: how hard his hand presses on it from above.
const sag = ([r, u, f], { full = 1, push = 0 }) => [r * mix(1.06, 1, full) * (1 + 0.06 * push), u * mix(0.74, 1, full) * (1 - 0.11 * push), f * mix(0.42, 1, full) * (1 + 0.09 * push)];
const onSack = (p, now, more) => stand(sag(p, now), more);
// The sack: w around it from the front to the right, t from the middle of its bottom to its mouth. drawn: how far its mouth is drawn together.
const NECK = 0.9;
function bag(w, t, { full = 1, drawn = 1 }, more = 0) {
  const neck = drawn * soft(clamp((t - 0.56) / (NECK - 0.56))), up = clamp((t - NECK) / (1 - NECK)), n = mix(2.9, 2, clamp(neck)), s = sin(w), c = cos(w), low = clamp(t / 0.2), empty = 1 - full;
  const k = (low < 1 ? sin((low * P) / 2) ** 0.6 : 1 + 0.05 * sin(clamp((t - 0.2) / 0.5) * P)) * mix(1, 0.25 + 0.17 * up * drawn, neck), fold = 0.17 * neck * (0.6 + 0.6 * up) * cos(w * 15 + 0.6 * sin(w * 3)) + (1 - clamp(neck)) * (0.012 + 0.02 * empty) * sin(w * 5 + t * 7) * t + 0.03 * empty * sin(w * 9 - t * 11) * t;
  const R = (k * (1 + fold)) / (abs(s / 0.172) ** n + abs(c / 0.112) ** n) ** (1 / n) + more;
  return [s * R, 0.4 * (low < 1 ? 0.1 * (1 - cos((low * P) / 2)) : 0.1 + (0.9 * (t - 0.2)) / 0.8) - 0.035 * neck + 0.024 * neck * up - empty * 0.05 * (0.6 + sin(w * 2 + 1)) * t * t, c * R];
}
const onBag = (w, t, now, more = 0) => onSack(bag(w, t, now, more), now);
// Spots as on everything of the army, and where it is rubbed it is lighter.
const camo = (c, a, b) => { const n = sin(a * 37 + 1.3 * sin(b * 29)) * cos(b * 41 - 1.7 * sin(a * 23)) + 0.5 * sin(a * 71 + b * 53), v = sin(a * 23 - b * 31 + 2) * cos(b * 27 + a * 11); if (n > 0.5) c.multiplyScalar(0.55); else if (v > 0.46) c.setRGB(c.r * 1.28, c.g * 0.84, c.b * 0.62); else if (n < -0.65) c.multiplyScalar(1.28); c.multiplyScalar(0.94 + 0.1 * sin(a * 9 + b * 13)); };
const BELT = 0.085, face = (r) => 0.1176 * (1 - min(1, abs(r / 0.18)) ** 2.9) ** (1 / 2.9);
// Leather with a row of thread along both its edges.
const hide = (list, pts, wide, n, end = pts.length) => { list.push(["leather", LEATHER, strap(pts, wide), { thick: 0.008 }]); for (const e of [-1, 1]) list.push(["plain", 0xe9cf9c, stitch(pts.map((p, i) => { const q = strap([pts[max(0, i - 1)], p, pts[min(pts.length - 1, i + 1)]], (typeof wide === "function" ? wide(i / (pts.length - 1)) : wide) * 0.7)[1][e + 1]; return [q[0], q[1], q[2] - 0.0045, q[3]]; }).slice(0, end), n, 0.003, { flat: true, lift: 0.0008 }), { fine: true }]); };
function sack(now) {
  const list = [], ws = row(63, -P, P - P / 32), on = (r, u, x, more) => onSack([r, u, face(r) + x], now, more), side = (e, a, v, x = 0) => { const f = -e * a * 0.082; return onSack([e * (0.1806 * (1 - abs(f / 0.1176) ** 2.9) ** (1 / 2.9) - 0.008 + (0.052 + x) * (1 - abs(a) ** 7) * (1 - abs(v * 2 - 1) ** 7) ** 0.8), mix(0.185, 0.022, v), f], now, x); }, wall = [-1, -0.95, -0.84, -0.6, 0, 0.6, 0.84, 0.95, 1];
  // What is on his back: one of the two straps can be seen, and the loop to carry it.
  const back = through([[-0.03, 0.31, -0.1], [0.05, 0.36, -0.11], [0.15, 0.375, -0.13], [0.232, 0.32, -0.15], [0.262, 0.22, -0.15], [0.245, 0.11, -0.14], [0.19, 0.03, -0.1]], 16).map((p) => onSack(p, now, -0.012)), wide = (u) => 0.044 - 0.012 * u;
  list.push(["cloth", DUSK, strap(back, wide), { thick: 0.012, ink: camo }]);
  for (const e of [0, 2]) list.push(["plain", THREAD, stitch(strap(back, (u) => wide(u) * 0.66).map((r) => [r[e][0], r[e][1], r[e][2] - 0.006, r[e][3]]), 13, 0.0038, { flat: true, lift: 0.001 }), { fine: true }]);
  list.push(["leather", LEATHER, strap(through([[-0.05, 0.31, -0.09], [-0.048, 0.42, -0.095], [0, 0.47, -0.1], [0.048, 0.42, -0.095], [0.05, 0.31, -0.09]], 12).map((p) => onSack(p, now, -0.01)), 0.017), { thick: 0.012 }]);
  list.push(["cloth", OLIVE, grid(ws, [1, 0.965, NECK, 0.84, 0.76, 0.68, 0.57, 0.46], (w, t) => onBag(w, t, now)), { ring: true, ink: camo }]);
  list.push(["cloth", OLIVE, grid(row(27, -P, P - P / 14), [0.48, 0.34, 0.22, 0.15, 0.08, 0], (w, t) => onBag(w, t, now)), { ring: true, ink: camo }]);
  list.push(["cloth", 0x3a3a26, grid(ws, [1, 0.94, 0.8], (w, t) => onBag(w, t, now, -0.004 - 0.03 * (1 - t))), { ring: true, flip: true }]);
  list.push(["plain", THREAD, stitch(row(60, -1.9, 1.5).map((w) => onBag(w, 0.965, now, 0.002)), 26, 0.0048, { flat: true, lift: 0.0015 }), { fine: true }]);
  // Pockets: one at each side, one in front, each with a flap and a tongue of leather.
  for (const e of [-1, 1]) {
    list.push(["cloth", OLIVE, grid(wall, [0, 0.04, 0.12, 0.5, 0.86, 0.96, 1], (a, v) => side(e, a, v)), { ink: camo }]);
    list.push(["cloth", DUSK, grid(wall, [0.03, 0.12, 0.3, 1], (a, v) => side(e, a * 0.985, v * (0.4 + 0.07 * (1 - a * a)), 0.008)), { thick: 0.008, front: true, ink: camo }]);
  }
  hide(list, row(5).map((v) => side(1, -0.12, 0.3 + v * 0.46, 0.016)), 0.022, 5);
  list.push(["cloth", OLIVE, grid(row(10, -1, 1), row(6), (a, v) => on(a * 0.125, mix(0.17, 0.028, v), 0.036 * (1 - abs(a) ** 5) * (1 - abs(v * 2 - 1) ** 5) + 0.001)), { ink: camo }]);
  list.push(["cloth", DUSK, grid(row(10, -1, 1), row(3), (a, v) => on(a * 0.129, mix(0.176, 0.112 + 0.012 * a * a, v), 0.012 + 0.032 * sin(v * P * 0.55) * (1 - a ** 6))), { thick: 0.008, front: true, ink: camo }]);
  list.push(["plain", THREAD, stitch(row(16, -0.92, 0.92).map((a) => on(a * 0.129, 0.121 + 0.012 * a * a, 0.012 + 0.032 * (1 - a ** 6), 0.0052)), 13, 0.0042, { flat: true, lift: 0.001 }), { fine: true }]);
  // The straps that come up from below, each with its buckle.
  for (const e of [-1, 1]) {
    const at = (u, x) => on(e * BELT, u, 0.038 * hill((u - 0.09) / 0.085) + 0.004 - 0.05 * clamp((0.036 - u) / 0.036) ** 2, x);
    hide(list, [0.17, 0.14, 0.11, 0.08, 0.05, 0.03, 0.014, 0.002].map((u) => at(u, 0.004)), 0.034, 6, 6);
    const mid = 0.172, ring = row(16).map((q) => { const w = q * 2 * P, k = 1 / (abs(cos(w)) ** 5 + abs(sin(w)) ** 5) ** 0.2, p = at(mid + sin(w) * k * 0.021, 0.02); return [p[0] - 0.006 + cos(w) * k * 0.0265, p[1], p[2], p[3]]; });
    list.push(["shiny", STEEL, tube(ring, 0.0048, 5), { ring: true }]);
    list.push(["shiny", STEEL, tube([[0.02, 0.021], [0, 0.024], [-0.018, 0.021]].map(([u, x]) => { const p = at(mid + u, x); p[0] -= 0.006; return p; }), 0.003, 4), { ring: true, fine: true }]);
  }
  return list;
}
// The rope around its neck, both its ends hang down in front. run: so much of it has found its way.
function cord(now) {
  const list = [], run = now.run ?? 1, long = mix(0.12, 0.3, now.drawn ?? 1);
  twine(row(40, -2.5, 2.5).map((w) => onBag(min(w, -2.5 + 5 * run), NECK, now, 0.007)), 0.0095, 7, 0, 4).forEach((rows, i) => list.push(["plain", HEMP[i], rows, { ring: true, fine: i > 0 }]));
  // They lie on the cloth below the knot.
  for (const e of [-1, 1]) twine(row(9).map((v) => { const k = v * run, p = onBag(e * (0.03 + 0.16 * sin(k * 2.2)), NECK - long * k, now, 0.009); return [p[0], p[1], p[2] - 0.006 * (1 - k), p[3]]; }), 0.0085, 2, 0, 4).forEach((rows, i) => list.push(["plain", HEMP[i], rows, { ring: true, fine: i > 0 }]));
  const mid = onBag(0, NECK, now, 0.012);
  list.push(["plain", ROPE, knob([mid[0], mid[1] + 0.004, mid[2] - 0.004, mid[3]], 0.0165 * run, 0.014 * run, 8), { ring: true, fine: true }]);
  return list;
}
// The lid: s across, v from its back edge over the top to its front edge and beyond. open: how far the full sack has thrown it up again, shut:
// how far he has pressed it down since.
const OVER = [[-0.085, 0.34], [-0.075, 0.392], [-0.025, 0.424], [0.04, 0.428], [0.098, 0.404], [0.138, 0.352], [0.156, 0.288], [0.162, 0.228], [0.16, 0.172], [0.152, 0.114]];
const over = (v) => { const i = min(8, floor(max(0, v))), u = v - i; return [mix(OVER[i][0], OVER[i + 1][0], u), mix(OVER[i][1], OVER[i + 1][1], u)]; };
const broad = (v) => 0.186 * mix(0.7, 1, soft(clamp(v / 4))) * (v > 5.4 ? 1 - 0.34 * ((v - 5.4) / 1.6) ** 3 : 1);
const gap = ({ open = 1, shut = 1 }) => open * (1 - shut);
function flap(r, v, now, more = 0, off = 0) {
  const [f, u] = over(v), [f1, u1] = over(v + 0.05), [f0, u0] = over(max(0, v - 0.05)), l = hypot(f1 - f0, u1 - u0), n = [(u0 - u1) / l, (f1 - f0) / l], bent = 0.32 * 0.186 * (1 - cos(clamp(abs(r) / 0.186, 0, 1.1) * 1.3)) * mix(1, 1.9, clamp((v - 5) / 2));
  // It turns around its back edge.
  const w = gap(now) * 27 * D, x = f + n[0] * (more + off - bent) + 0.085, y = u + n[1] * (more + off - bent) - 0.34;
  return onSack([r, 0.34 + x * sin(w) + y * cos(w), -0.085 + x * cos(w) - y * sin(w)], { push: now.push }, 0.004 + more);
}
function lid(now) {
  const list = [["cloth", OLIVE, grid(row(14, -1, 1), row(12, 0, 7), (s, v) => flap(s * broad(v), v, now)), { thick: 0.011, ink: camo }]];
  // Its edge is bound with leather.
  const edge = [...row(9, 0.2, 6.5).map((v) => [-1, v]), ...row(12, -0.94, 0.94).map((s) => [s, 7 - 0.12 * abs(s) ** 6]), ...row(9, 6.5, 0.2).map((v) => [1, v])], rim = (k, more) => edge.map(([s, v]) => flap(s * broad(v) * (abs(s) === 1 ? k : 1), abs(s) === 1 ? v : v - (1 - k) * 4, now, more));
  list.push(["leather", LEATHER, tube(rim(1, 0.001), 0.0095, 6), { ring: true, fine: true }]);
  list.push(["plain", THREAD, stitch(rim(0.9, 0.0065), 34, 0.005, { flat: true, lift: 0.0012 }), { fine: true }]);
  // Two straps with a tongue each, which jump into their buckles one after the other.
  [-1, 1].forEach((e, i) => { const { open = 1, shut = 1 } = now, q = (now.in ?? [1, 1])[i]; hide(list, row(9, 4.7, 9).map((v) => { const k = clamp((v - 7) / 2); return flap(e * BELT, min(v, 7) + k * mix(0.7, 2, max(q, 1 - open, 1 - shut)), now, 0.01 + (1 - q) * 0.03 * k + (e < 0 ? 0.012 * clamp((7 - v) / 1.5) : 0), (1 - q) * 0.03 * k - 0.012 * k * q); }), (u) => 0.034 * (u > 0.9 ? 0.62 : 1), 10); });
  return list;
}

// ---------------------------------------------------------------- the big backpack
const SAND = 0xd3c497, SHADOW = 0xb5a67c, HIDE = 0x64402a, WOOL = 0xa03c2e, CREAM = 0xeddfbe;
const faded = (c, a, b) => c.multiplyScalar(0.95 - 0.3 * b + 0.07 * sin(a * 23 + b * 11) * sin(b * 31 - a * 9)), wool = (c, a, b) => c.multiplyScalar(0.97 + 0.06 * sin(a * 47 + 2 * sin(b * 31)));
// The sack: the same words as for the small one. shut: something lies on its mouth.
const BIG = [0.205, 0.138, 0.46];
function big(w, t, { full = 1, shut = 1 }, more = 0) {
  const low = clamp(t / 0.16), up = soft(clamp((t - 0.72) / 0.28)), n = 2.7, s = sin(w), c = cos(w), empty = 1 - full;
  const k = (low < 1 ? sin((low * P) / 2) ** 0.55 : 1 + 0.06 * sin(clamp((t - 0.16) / 0.62) * P)) * (1 - 0.09 * up), fold = (0.008 + 0.022 * empty) * sin(w * 5 + t * 6) * t + 0.03 * empty * sin(w * 9 - t * 10) * t + (0.012 + 0.03 * shut) * up * cos(w * 13);
  const R = (k * (1 + fold)) / (abs(s / BIG[0]) ** n + abs(c / (BIG[1] * mix(1, 0.6, up * shut))) ** n) ** (1 / n) + more;
  return [s * R, BIG[2] * (low < 1 ? 0.09 * (1 - cos((low * P) / 2)) : 0.09 + (0.91 * (t - 0.16)) / 0.84) - empty * 0.07 * (0.5 + sin(w * 2 + 1)) * t * t, c * R];
}
const onBig = (w, t, now, more = 0) => onSack(big(w, t, now, more), now), belly = (r) => 0.1463 * (1 - min(1, abs(r / 0.2173)) ** 2.7) ** (1 / 2.7);
function bulk(now) {
  const list = [], on = (r, u, x, more) => onSack([r, u, belly(r) + x], now, more), side = (e, a, v, x = 0) => { const f = -e * a * 0.09; return onSack([e * (0.2173 * (1 - abs(f / 0.1463) ** 2.7) ** (1 / 2.7) - 0.008 + (0.05 + x) * (1 - abs(a) ** 7) * (1 - abs(v * 2 - 1) ** 7) ** 0.8), mix(0.27, 0.05, v), f], now, x); };
  // On his back: a strap of leather for his shoulder.
  const back = through([[0, 0.36, -0.12], [0.08, 0.42, -0.13], [0.19, 0.42, -0.15], [0.28, 0.35, -0.17], [0.31, 0.23, -0.17], [0.285, 0.11, -0.16], [0.21, 0.04, -0.12], [0.12, 0.05, -0.1]], 14).map((p) => onSack(p, now, -0.012)), wide = (u) => 0.05 - 0.014 * u;
  list.push(["leather", HIDE, strap(back, wide), { thick: 0.014 }]);
  for (const e of [0, 2]) list.push(["plain", CREAM, stitch(strap(back, (u) => wide(u) * 0.66).map((r) => [r[e][0], r[e][1], r[e][2] - 0.007, r[e][3]]), 9, 0.0048, { flat: true, lift: 0.001 }), { fine: true }]);
  const ring = (n) => row(n - 1, -P, P - (2 * P) / n);
  list.push(["cloth", SAND, grid(ring(40), [1, 0.96, 0.89, 0.8, 0.7, 0.58, 0.45, 0.32, 0.2], (w, t) => onBig(w, t, now)), { ring: true, ink: faded }]);
  list.push(["cloth", 0x4a4030, grid(ring(40), [1, 0.82], (w, t) => onBig(w, t, now, -0.004 - 0.03 * (1 - t))), { ring: true, flip: true }]);
  list.push(["plain", HIDE, stitch(row(50, -1.9, 1.5).map((w) => onBig(w, 0.965, now, 0.002)), 22, 0.0052, { flat: true, lift: 0.0015 }), { fine: true }]);
  // Its bottom is leather, sewn on and riveted.
  list.push(["leather", HIDE, grid(ring(28), [0.25, 0.2, 0.15, 0.09, 0], (w, t) => onBig(w, t, now, 0.004)), { ring: true }]);
  list.push(["plain", CREAM, stitch(row(40, -1.9, 1.5).map((w) => onBig(w, 0.225, now, 0.006)), 21, 0.005, { flat: true, lift: 0.0012 }), { fine: true }]);
  for (const e of [-1, 1]) {
    list.push(["cloth", SAND, grid([-1, -0.95, -0.84, -0.5, 0, 0.5, 0.84, 0.95, 1], [0, 0.04, 0.12, 0.5, 0.86, 0.96, 1], (a, v) => side(e, a, v)), { ink: faded }]);
    list.push(["leather", HIDE, grid([-1, -0.95, -0.84, -0.5, 0, 0.5, 0.84, 0.95, 1], [0.03, 0.12, 0.3, 1], (a, v) => side(e, a * 0.985, v * (0.36 + 0.07 * (1 - a * a)), 0.008)), { thick: 0.008, front: true }]);
  }
  list.push(["shiny", BRASS, knob(side(1, -0.1, 0.37, 0.018), 0.012, 0.009, 8), { ring: true, fine: true }]);
  // Two straps over its front, up to the mouth.
  for (const e of [-1, 1]) hide(list, [0.455, 0.4, 0.33, 0.25, 0.17, 0.1, 0.05, 0.02].map((u) => on(e * 0.168, u, 0.006 - 0.06 * clamp((0.06 - u) / 0.06) ** 2 - 0.02 * clamp((u - 0.36) / 0.1), 0.006)), 0.036, 10, 7);
  return list;
}
// His old backpack in fewer corners, laid down somewhere else: to(point). tuck: the strap for his shoulder and the loop have slipped behind it.
function old(now, to = (p) => p) {
  const list = [], a = {}, on = (r, u, x, more) => onSack([r, u, face(r) + x], a, more), put = (...q) => list.push([q[0], q[1], q[2].map((r) => r.map(to)), q[3]]), ring = (n) => row(n - 1, -P, P - (2 * P) / n), { tuck = 1 } = now;
  const back = through([[-0.03, 0.31, -0.1], [0.05, 0.36, -0.11], [0.15, 0.375, -0.13], [0.232, 0.32, -0.15], [0.262, 0.22, -0.15], [0.245, 0.11, -0.14], [0.19, 0.03, -0.1]], 11).map(([r, u, f]) => stand([r * mix(1, 0.25, tuck), mix(u, 0.2, tuck * 0.6), f], -0.012));
  put("cloth", DUSK, strap(back, (u) => 0.044 - 0.012 * u), { thick: 0.012, ink: camo });
  put("leather", LEATHER, strap(through([[-0.05, 0.31, -0.09], [-0.048, 0.42, -0.095], [0, 0.47, -0.1], [0.048, 0.42, -0.095], [0.05, 0.31, -0.09]], 8).map(([r, u, f]) => stand([r, mix(u, 0.2, tuck), f], -0.01)), 0.017), { thick: 0.012 });
  put("cloth", OLIVE, grid(ring(24), [0.8, 0.68, 0.56, 0.42, 0.26, 0.14, 0.06, 0], (w, t) => onBag(w, t, a)), { ring: true, ink: camo });
  for (const e of [-1, 1]) put("cloth", OLIVE, grid([-1, -0.92, -0.5, 0.5, 0.92, 1], [0, 0.08, 0.5, 0.92, 1], (q, v) => { const f = -e * q * 0.082; return stand([e * (0.1806 * (1 - abs(f / 0.1176) ** 2.9) ** (1 / 2.9) - 0.008 + 0.052 * (1 - tuck) * (1 - abs(q) ** 7) * (1 - abs(v * 2 - 1) ** 7) ** 0.8), mix(0.185, 0.022, v), f]); }), { ink: camo });
  put("cloth", DUSK, grid(row(6, -1, 1), row(4), (q, v) => on(q * 0.127, mix(0.175, 0.03, v), 0.04 * (1 - abs(q) ** 5) * (1 - abs(v * 2 - 1) ** 5) + 0.002)), { ink: camo });
  for (const e of [-1, 1]) put("leather", LEATHER, strap([0.16, 0.12, 0.08, 0.04, 0.012].map((u) => on(e * BELT, u, 0.04 * hill((u - 0.09) / 0.085) + 0.004 - 0.03 * clamp((0.036 - u) / 0.036), 0.004)), 0.034), { thick: 0.008, front: true });
  put("cloth", OLIVE, grid(row(8, -1, 1), row(8, 0, 7), (s, v) => flap(s * broad(v), v, a)), { thick: 0.011, front: true, ink: camo });
  const edge = [...row(6, 0.2, 6.4).map((v) => [-1, v]), ...row(7, -0.9, 0.9).map((s) => [s, 7 - 0.12 * abs(s) ** 6]), ...row(6, 6.4, 0.2).map((v) => [1, v])];
  put("leather", LEATHER, tube(edge.map(([s, v]) => flap(s * broad(v), v, a, 0.001)), 0.0105, 5), { ring: true, fine: true });
  put("plain", THREAD, stitch(edge.map(([s, v]) => flap(s * broad(v) * (abs(s) === 1 ? 0.89 : 1), abs(s) === 1 ? v : v - 0.45, a, 0.0065)), 24, 0.0062, { flat: true, lift: 0.0012 }), { fine: true });
  for (const e of [-1, 1]) {
    put("leather", LEATHER, strap(row(6, 4.7, 9).map((v) => flap(e * BELT, v, a, 0.012, -0.006 * clamp(v - 7))), 0.034), { thick: 0.008, front: true });
    put("shiny", STEEL, tube(row(12).map((q) => { const w = q * 2 * P, k = 1 / (abs(cos(w)) ** 5 + abs(sin(w)) ** 5) ** 0.2, p = on(e * BELT, 0.172 + sin(w) * k * 0.023, 0.018, 0.024); return [p[0] - 0.006 + cos(w) * k * 0.029, p[1], p[2], p[3]]; }), 0.0062, 4), { ring: true, fine: true });
  }
  return list;
}
// Where the old one lies on the big one: on: it is there, sewn: how far the thread has drawn it down.
const SIZE = 0.54;
function under(a, b) { let r = (a + 0.057) / cos(TURN), f = belly(r); r = (a - f * sin(TURN)) / cos(TURN); f = belly(r); const d = f * cos(TURN) - r * sin(TURN); return stand([r, 0.2 + (d * sin(DOWN) - b) / cos(DOWN), f])[2]; }
function lapped(p, { on = 1, sewn = 1 }) { const s = SIZE * (1 + 0.05 * sewn), a = -0.041 + (p[0] + 0.005) * s, b = 0.05 + (p[1] + 0.012) * s; return [a, b, mix(-0.045, under(a, b) - 0.006, on) + (p[2] + 0.006) * s * mix(1, 0.7, sewn), p[3] * s]; }
// The seam around three sides of it. It is drawn as far as the needle has come.
const seam = (now) => through([[-0.235, -0.12], [-0.238, 0.02], [-0.232, 0.16], [-0.14, 0.214], [0.02, 0.226], [0.145, 0.214], [0.206, 0.15], [0.21, 0.02], [0.206, -0.1]], 40).map(([u, v]) => { const [a, b, , z] = lapped([u, v, 0, -0.05], now); return [a, b, under(a, b) - 0.007, z]; });
function lap(now) {
  const n = 15, done = floor((now.sewn ?? 1) * n + 0.02), way = seam(now);
  return [...old(now, (p) => lapped(p, now)), ["plain", CREAM, stitch(way, n, 0.0115, { lift: 0.004, share: 0.62 }).map((r) => r.map((p, i) => (floor(i / 4) < done ? p : way[0]))), { fine: true }]];
}
// The blanket: s across, q along it from its upper edge. roll: how far it has rolled itself up, flat: it lies on the table. It goes over the
// rim of the sack and hangs into its mouth: there the roll drops in at the end.
const WAY = [[-0.08, 0.452], [-0.025, 0.442], [0.03, 0.436], [0.085, 0.455], [0.13, 0.462], [0.172, 0.415], [0.196, 0.34], [0.204, 0.255], [0.203, 0.17], [0.2, 0.085]], FAR = WAY.map((_, i) => WAY.slice(1, i + 1).reduce((a, p, j) => a + hypot(p[0] - WAY[j][0], p[1] - WAY[j][1]), 0)), LONG = FAR.at(-1), HALF = 0.262, REST = FAR[2] - 0.008, ROLL = [-0.012, -0.31];
function wayAt(l) { let i = 1; while (i < WAY.length - 1 && FAR[i] < l) i++; const u = (l - FAR[i - 1]) / (FAR[i] - FAR[i - 1]), q = (k) => WAY[max(0, min(WAY.length - 1, k))], c = (k) => { const [a, b, d, e] = [q(i - 2)[k], q(i - 1)[k], q(i)[k], q(i + 1)[k]]; return b + 0.5 * u * (d - a + u * (2 * a - 5 * b + 4 * d - e + u * (3 * (b - d) + e - a))); }; return [c(0), c(1)]; }
// How thick the roll is with so much of it rolled up.
const thick = (l) => sqrt(0.012 ** 2 + l * 0.0076);
function sheet(s, q, { roll = 1, flat = 0, hop = 0, lift = 0 }) {
  const at = q * LONG, end = mix(LONG - 0.012, REST, roll), r = s * HALF, R = thick(LONG - end), on = min(at, end), [f, u] = wayAt(on), [f1, u1] = wayAt(min(LONG, on + 0.004)), [f0, u0] = wayAt(max(0, on - 0.004)), l = hypot(f1 - f0, u1 - u0) || 1, T = [(f1 - f0) / l, (u1 - u0) / l], N = [-T[1], T[0]];
  let x = f, y = u;
  if (at > end) { const p = sqrt(mix(R * R, 0.012 ** 2, (at - end) / (LONG - end))), w = (2 * (LONG - end) * (R - p)) / (R * R - 0.012 ** 2 || 1), c = p * cos(w), d = p * sin(w); x += N[0] * (R - c) + T[0] * d; y += N[1] * (R - c) + T[1] * d; }
  // Its sides fall back around the sack, its lower edge is wavy.
  const low = clamp((on - 0.2) / (LONG - 0.2)), side = max(0, abs(s) - 0.55), p = onSack([r * (1 - 0.05 * low), y - 0.03 * s * s * (1 - low) - 0.045 * side * side * low + hop + 0.012 * sin(s * 7 + 0.6) * low ** 3 * (1 - roll), x - 0.5 * side ** 1.5 * low + 0.018 * sin(s * 8 + 1) * low * low], {}, 0.012 + 0.05 * soft(clamp((on - REST) / 0.1)));
  const a = sin(s * 9 + at * 21) + sin(at * 33);
  return flat ? p.map((c, i) => mix(c, [ROLL[0] + r * 0.88, ROLL[1] + (at - LONG / 2) * 0.62 + 0.006 * sin(s * 5), -0.045 - lift - 0.004 * a, -0.04 - 0.012 * a][i], flat)) : p;
}
const BANDS = [-1, -0.88, -0.77, -0.68, -0.46, -0.23, 0, 0.23, 0.46, 0.68, 0.77, 0.88, 1], PALE = [0, 2, 9, 11];
function blanket(now) {
  const n = 26, m = BANDS.length - 1, side = n * m * 6, round = [...row(m).map((j) => j), ...Array(n).fill(m), ...row(m - 1).reverse(), ...Array(n - 1).fill(0)];
  // Which of its stripes a corner belongs to, on both its sides and around its edge.
  const wool = (c, a, b, x, i) => { const j = min(m - 1, i < side * 2 ? floor(i / 6) % m : round[floor((i - side * 2) / 12)] ?? 0); if (PALE.includes(j)) c.setHex(CREAM).multiplyScalar(0.86); c.multiplyScalar(0.97 + 0.06 * sin(a * 47 + 2 * sin(b * 31))); };
  return [["cloth", WOOL, grid(BANDS, row(n).map((v) => 1 - (1 - v) ** 1.15), (s, q) => sheet(s, q, now)), { thick: 0.02, ink: wool }]];
}
// What holds the roll: a loop of leather at each side, a rope around its middle. tie: how far they have gone around it.
function ties(now) {
  const list = [], { tie = 1, hop = 0 } = now, R = thick(LONG - REST), [f, u] = wayAt(REST), on = (r, w, more) => onSack([r, u + R + hop - 0.03 * (r / HALF) ** 2 + sin(w) * (R + more), f + cos(w) * (R + more)], {}, 0.014 + more);
  for (const e of [-1, 1]) {
    hide(list, row(8).map((v) => on(e * 0.168, mix(-0.7, 2.1, v * tie), 0.01)), 0.036, 6);
    const k = clamp(tie * 4 - 3);
    list.push(["shiny", BRASS, tube(row(12).map((q) => { const w = q * 2 * P, m = k / (abs(cos(w)) ** 5 + abs(sin(w)) ** 5) ** 0.2, p = on(e * 0.168, 0.3 + sin(w) * m * 0.36, 0.022); return [p[0] + cos(w) * m * 0.027, p[1], p[2] - 0.004, p[3]]; }), 0.0055 * k, 4), { ring: true, fine: true }]);
  }
  for (const i of [0, 1, 2, 3]) { const v = clamp(tie * 4 - i); twine(row(8).map((q) => on(-0.038 + i * 0.025 + q * 0.008, mix(-0.75, 2.15, q * v), 0.007)), 0.0125, 1.4, i, 4).forEach((rows, j) => list.push(["plain", HEMP[j], v ? rows : rows.map((r) => r.map(() => rows[0][0])), { ring: true, fine: j > 0 }])); }
  // The knot, and what is left of the rope hangs down over the sack.
  const k = clamp(tie * 5 - 4), mid = on(0.002, -0.1, 0.024);
  list.push(["plain", ROPE, knob(mid, 0.021 * k, 0.018 * k, 8), { ring: true, fine: true }]);
  for (const e of [-1, 1]) twine(row(5).map((v) => [mid[0] + e * (0.01 + 0.03 * sin(v * 2.4)) * k, mid[1] + (0.012 + 0.085 * v) * k, mid[2] + 0.012 * v, mid[3]]), 0.0105 * k, 1.2, 0, 4).forEach((rows, j) => list.push(["plain", HEMP[j], rows, { ring: true, fine: true }]));
  return list;
}

export const KIT = {
  // ---------------------------------------------------------------- crown, visor, a rope between them, and his thumb
  cap: {
    where: "hand", scale: 465, at: [2, -4], show: "sway", left: "cloth",
    parts: [
      { id: "crown", name: "Верх", at: [-232, 58, 0], from: [0, -0.06], sound: "cloth", act: "settle", draw(o) { lay(o.own("all"), crown({})); } },
      { id: "visor", name: "Козырёк", at: [226, 8, 0], from: [0.06, 0.06], sound: "cloth", draw(o) { lay(o.own("all"), visor({})); }, act: { sec: 0.2, show(u, c) { bend(c.own("all"), visor, { tip: soft(u) }); } } },
      { id: "rope", name: "Верёвка", at: [158, 146, 0], from: [-0.05, 0.05], sound: "rope", draw(o) { lay(o.own("+rope"), braid({})); lay(o.own("_coil"), coil()); }, act: { sec: 0.3, sound: "desk-rope", show(u, c) { bend(c.own("+rope"), braid, { run: c.q.in ? u : 1 }); } } },
    ],
    // The visor resists under his thumb, and then it jumps: it swings beyond its bow and back, the front of the crown pops out, the whole cap hops.
    last: {
      do: "pull", text: "Согните козырёк", on: "visor", from: [0.12, 0.02], to: [0.12, 0.16], tool: "hand",
      show(u, c) {
        const [top, cord] = [c.part("crown"), c.part("rope")], set = (b, limp) => { bend(top.own("all"), crown, { b, limp }); bend(c.own("all"), visor, { b }); bend(cord.own("+rope"), braid, { b }); }, far = 0.6;
        if (u < 1) return set(far * u ** 1.15 + 0.01 * sin(u * 80) * u * u, 1);
        if (!c.live) return set(1, 0);
        c.play("desk-snap"); c.quake(0.7);
        for (const [a, b] of [[-0.06, 0.13], [0.06, 0.19], [0.2, 0.15]]) c.dust(a, b, 1, 0xe8dcc0);
        c.sparks(0.1, -0.06, 5, 0xffc860);
        let down = false;
        c.move(0.5, (v) => {
          if (v > 0.46 && !down) { down = true; for (const [a, b] of [[-0.17, 0.02], [0.02, 0.2], [0.22, 0.12]]) c.dust(a, b, 1, 0xe8dcc0); }
          const t = v * 0.5, k = max(0, t - 0.035), hop = t < 0.23 ? sin((t / 0.23) * P) * 0.065 : t < 0.33 ? sin(((t - 0.23) / 0.1) * P) * 0.009 : 0;
          set(1 - (1 - far) * exp(-t * 45) + (v < 1 ? 0.55 * exp(-t * 9) * sin(t * 33) : 0), v < 1 ? exp(-k * 38) - 0.6 * exp(-k * 8) * sin(k * 30) : 0);
          for (const q of [top, c, cord]) q.body.position.x = -hop;
        });
      },
    },
  },
  // ---------------------------------------------------------------- a sack, a rope through its hem, a lid
  pack: {
    where: "hand", scale: 415, at: [24, 0], show: "sway", left: "rope",
    parts: [
      { id: "sack", name: "Мешок", at: [-200, 60, 0], from: [0, 0.08], sound: "cloth", draw(o) { lay(o.own("all"), sack({})); }, act: { sec: 0.3, sound: ["desk-puff", 0.6], show(u, c) { bend(c.own("all"), sack, { full: u < 1 ? 0.12 + 0.88 * out(u) + 0.14 * sin(u * P) : 1 }); } } },
      {
        id: "cord", name: "Верёвка", at: [148, 152, 0], from: [-0.1, 0], sound: "rope",
        draw(o) { lay(o.own("+cord"), cord({})); lay(o.own("_bow"), twine(row(38).map((u) => [-0.03 + sin(u * 4 * P) * 0.08, -0.09 + sin(u * 8 * P) * 0.038, -0.02 - 0.014 * cos(u * 4 * P)]), 0.0112, 9, 0, 4).map((rows, i) => ["plain", HEMP[i], rows, { ring: true, fine: i > 0 }])); },
        act: { sec: 0.3, sound: "desk-rope", show(u, c) { bend(c.own("+cord"), cord, { run: c.q.in ? u : 1 }); } },
        // The wide mouth closes like an eye, and the last of the air goes out of it.
        then: {
          do: "pull", text: "Затяните верёвку", tool: "hand", from: [-0.05, -0.13], to: [-0.05, 0.04],
          show(u, c) {
            const set = (drawn) => { bend(c.own("+cord"), cord, { drawn }); bend(c.part("sack").own("all"), sack, { drawn }); };
            if (u < 1 || !c.live) return set(u);
            c.play("desk-puff"); c.dust(-0.05, -0.17, 1, 0xe8dcc0); c.dust(0.02, -0.18, 1, 0xe8dcc0); c.push(0, 60, 0.05);
            c.move(0.3, (v) => set(1 + (v < 1 ? 0.13 * exp(-v * 4) * sin(v * 11) : 0)));
          },
        },
      },
      { id: "lid", name: "Клапан", at: [236, -24, 0], from: [0, -0.12], sound: "leather", draw(o) { lay(o.own("all"), lid({})); }, act: { sec: 0.34, sound: ["desk-puff", 0.5], show(u, c) { const v = max(0, u - 0.18) / 0.82; bend(c.own("all"), lid, { open: u < 1 ? 1 - exp(-v * 6) * cos(v * 11) : 1 }); } } },
    ],
    // Under his hand the sack gives way, one strap after the other jumps into its buckle, and it springs back.
    last: {
      do: "hold", text: "Прижмите клапан", on: "lid", at: [-0.03, -0.07], sec: 0.85, tool: "hand",
      show(u, c) {
        const all = c.own("all"), old = all.userData.told ?? 0, jump = (a) => soft(clamp((u - a) / 0.1)), set = (push) => { bend(all, lid, { shut: min(1, u / 0.42), in: [jump(0.46), jump(0.78)], push }); bend(c.part("sack").own("all"), sack, { push }); bend(c.part("cord").own("+cord"), cord, { push }); };
        for (const a of [0.52, 0.84]) if (old < a && u >= a) { c.play("desk-click", 1.2); c.push(a < 0.6 ? -26 : 26, 30, 0.04); c.sparks(a < 0.6 ? -0.11 : 0.045, 0.04, 3, 0xe8f2ff); }
        all.userData.told = u;
        const push = soft(clamp(u / 0.4));
        if (u < 1) return set(push);
        if (!c.live) return set(0);
        c.play("desk-puff", 0.8); c.quake(0.4);
        for (const e of [-1, 1]) c.dust(0.02 + e * 0.23, 0.12, 1, 0xe8dcc0);
        c.move(0.45, (v) => set(v < 1 ? exp(-v * 5) * cos(v * 15) : 0));
      },
    },
  },
  // ---------------------------------------------------------------- a big sack, his old backpack on its belly, a blanket that rolls itself up
  bigpack: {
    where: "bench", scale: 335, at: [20, 6], show: "sway", left: "rope",
    parts: [
      { id: "sack", name: "Мешок", at: [-202, 68, 0], from: [0, 0.08], sound: "cloth", draw(o) { lay(o.own("all"), bulk({})); }, act: { sec: 0.32, sound: ["desk-puff", 0.7], show(u, c) { bend(c.own("all"), bulk, { full: u < 1 ? 0.12 + 0.88 * out(u) + 0.12 * sin(u * P) : 1 }); } } },
      {
        id: "pack", name: "Рюкзак", at: [246, 98, 0], from: [0.02, 0.1], sound: "cloth",
        draw(o) { lay(o.own("all"), lap({})); },
        act: { sec: 0.24, show(u, c) { bend(c.own("all"), lap, { tuck: u, on: c.q.in ? 1 : 0 }); } },
        then: { do: "sew", text: "Пришейте рюкзак", path: seam({}).filter((_, i) => i % 4 === 0).map(([a, b]) => [a, b + 0.012]), n: 15, r: 0.0001, show(u, c) { bend(c.own("all"), lap, { sewn: u }); } },
      },
      { id: "blanket", name: "Одеяло", at: [240, -62, 0], from: [0, -0.1], sound: "cloth", draw(o) { lay(o.own("all"), blanket({})); lay(o.own("+tie"), ties({})); }, act: { sec: 0.3, show(u, c) { bend(c.own("all"), blanket, { flat: 1 - soft(u), lift: c.q.in ? 0.09 : 0 }); } } },
    ],
    last: {
      do: "pull", text: "Скатайте одеяло", on: "blanket", from: [-0.06, 0.1], to: [-0.03, -0.24], tool: "hand",
      show(u, c) {
        const [all, tie, sack] = [c.own("all"), c.own("+tie"), c.part("sack").own("all")], set = (roll, hop, t, push) => { bend(all, blanket, { roll, hop }); bend(tie, ties, { tie: t, hop }); bend(sack, bulk, { shut: roll, push }); };
        if (u < 1) return set(u, 0, 0, 0);
        if (!c.live) return set(1, 0, 1, 0);
        // It drops into the mouth of the sack, that gives way, and leather and rope are around it in a moment.
        let far = 0;
        c.play("desk-dough", 0.7); c.play("desk-puff", 0.8); c.quake(0.6);
        for (const e of [-1, 1]) c.dust(-0.01 + e * 0.24, -0.2, 1, 0xe8dcc0);
        c.move(0.62, (v) => {
          const t = v * 0.62, tied = clamp((t - 0.16) / 0.34);
          set(1, v < 1 ? 0.045 * exp(-t * 9) * sin(t * 21 + 0.9) - 0.035 * exp(-t * 30) : 0, tied, v < 1 ? 0.8 * exp(-t * 7) * sin(t * 19) : 0);
          for (const k of [0.1, 0.4, 0.7]) if (far < k && tied >= k) c.play("desk-wind", 0.8, k);
          if (far < 1 && tied >= 1) { c.play("desk-click", 0.9); c.sparks(-0.15, -0.3, 3, 0xffd890); c.sparks(0.14, -0.28, 3, 0xffd890); c.push(0, 50, 0.04); }
          far = tied;
        });
      },
    },
  },
};
