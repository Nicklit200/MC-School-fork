// What he sews out of cloth, rope and hide: see kits.js. Soft things change their form under his hand, see skin.js.
import { bend, clamp, corners, grid, happens, hill, hull, knob, lay, mix, out, row, soft, stitch, strap, strips, through, tube, twine } from "../skin.js";

const { sin, cos, exp, hypot, max, min, abs, floor, asin, PI: P } = Math, D = P / 180;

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
        if (!happens(c)) return set(1, 0);
        c.play("desk-snap"); c.quake(0.7);
        for (const [a, b] of [[-0.06, 0.13], [0.06, 0.19], [0.2, 0.15]]) c.dust(a, b, 1, 0xe8dcc0);
        c.sparks(0.1, -0.06, 5, 0xffc860);
        c.move(0.5, (v) => {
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
            if (u < 1 || !happens(c)) return set(u);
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
        if (!happens(c)) return set(0);
        c.play("desk-puff", 0.8); c.quake(0.4);
        for (const e of [-1, 1]) c.dust(0.02 + e * 0.23, 0.12, 1, 0xe8dcc0);
        c.move(0.45, (v) => set(v < 1 ? exp(-v * 5) * cos(v * 15) : 0));
      },
    },
  },
};
