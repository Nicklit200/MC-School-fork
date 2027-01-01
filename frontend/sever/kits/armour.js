// The cut of what protects him: bulletproof vest, helmet, heavy armour. The same corners and colours as on himself (tools/people/wear2.js),
// laid on the table and told for every state his hand brings them into. See tailor.js and wear.js.
import { clamp, knob, mix, row, soft, stitch, through, tube } from "../skin.js";
import { below, bolt, both, cage, finer, lid, part, plate, spot, stage } from "./tailor.js";

const { abs, cos, hypot, max, min, sin, sqrt, PI: P } = Math, D = P / 180;
const INK = 0x23292c, TAPE = 0x2f6fb0;

// ---------------------------------------------------------------- the bulletproof vest
const SAND = 0xc4b98f, PALE = 0xe2d8b2, EARTH = 0x8f8562, LID = 0xa99d76, WEB = 0xaca07a, LINING = 0x55503c, IRON = 0x8b979e, THREAD = 0xf0e6c4;
// So large, and what lies in its middle.
const VEST = { k: 1.2, y: 1.302, z: 0.25, low: -0.155 };
const V = stage(VEST);
// The front as he wears it: rows from above downwards, [to the side, to the front].
const FRONT = [both(1.43, [[0.07, 0.14], [0.1, 0.12]]), both(1.386, [[0.082, 0.16], [0.124, 0.134]]), both(1.302, [[0.088, 0.173], [0.146, 0.133]]), both(1.112, [[0.082, 0.146], [0.136, 0.12]]), both(1.08, [[0.07, 0.139], [0.108, 0.127]])];
const BACK = [both(1.478, [[0.05, -0.085], [0.07, -0.085]]), both(1.442, [[0.07, -0.092], [0.128, -0.082]]), both(1.36, [[0.08, -0.1], [0.132, -0.08]]), both(1.29, [[0.085, -0.1], [0.15, -0.075]]), both(1.118, [[0.08, -0.095], [0.142, -0.07]]), both(1.084, [[0.07, -0.09], [0.112, -0.075]])];
// A strap: shut it goes over his shoulder down to its buckle, open it lies aside. e: the side, open: how far.
const SHUT = [[1.41, -0.095], [1.47, -0.098], [1.518, -0.062], [1.534, -0.006], [1.514, 0.056], [1.462, 0.106], [1.404, 0.15]], ASIDE = [[0.102, 1.41], [0.104, 1.478], [0.124, 1.535], [0.168, 1.566], [0.22, 1.56], [0.258, 1.524], [0.276, 1.47]];
function strapped(put, e, open) {
  const n = 16, shut = through(SHUT, n), side = through(ASIDE, n), w = 0.028;
  const rows = shut.map(([y, z], i) => {
    const a = side[max(0, i - 1)], b = side[min(n, i + 1)], l = hypot(b[0] - a[0], b[1] - a[1]), nx = (b[1] - a[1]) / l, ny = -(b[0] - a[0]) / l, v = i / n, lift = sin(open * P) * 0.16 * v;
    return [-1, 0, 1].map((s) => [e * (mix(0.102, side[i][0], open) + s * w * mix(1, nx, open)), mix(y, side[i][1] + s * w * ny, open), mix(z, -0.085, open) + lift]);
  });
  return (e > 0 ? rows : rows.map((r) => [...r].reverse())).map((r) => r.map((p) => put(p, 0.002)));
}
// A band at his side: shut it runs in below the front, open it lies there like a wing.
function wing(put, e, open) {
  const shut = through([[0.128, -0.08], [0.166, -0.06], [0.188, -0.008], [0.178, 0.05], [0.148, 0.092], [0.118, 0.11]], 10), wide = through([[0.128, -0.08], [0.158, -0.085], [0.188, -0.09], [0.216, -0.09], [0.24, -0.09], [0.262, -0.09]], 10), at = (y) => shut.map(([x, z], i) => [e * mix(x, wide[i][0], open), y + 0.012 * open * (i / 10) * (y > 1.15 ? -1 : 1), mix(z, wide[i][1], open)]), rows = [1.206, 1.15, 1.096].map(at);
  return (e > 0 ? rows : rows.map((r) => [...r].reverse())).map((r) => r.map((p) => put(p)));
}
// The back of it with everything that hangs on it. left, right: how far this strap lies open, wings: the bands at the sides.
export function vestBack({ left = 0, right = 0, wings = 0 }, put = V) {
  const list = [], rows = plate(BACK, { rim: 0.014, back: 0.055, drop: -0.006, wide: 0.002 }).map((r) => r.map((p) => put(p))), R = rows.length - 1, C = rows[0].length - 1;
  list.push(["cloth", 0xffffff, rows, { low: 0.35, paint: (i, j) => [LINING, SAND, WEB][part(i, j, R, C)] }], below(rows));
  for (const e of [-1, 1]) {
    list.push(["cloth", EARTH, wing(put, e, wings), { thick: 0.012 }]);
    for (const q of [0, 2]) list.push(["plain", THREAD, stitch(wing(put, e, wings)[q].map(([a, b, x, z]) => [a, b + (q ? -0.012 : 0.012), x - 0.0075, z]), 7, 0.0045, { flat: true, lift: 0.0008 }), { fine: true }]);
    const s = strapped(put, e, e < 0 ? left : right);
    list.push(["cloth", WEB, s, { thick: 0.014 }]);
    for (const q of [0, 2]) list.push(["plain", THREAD, stitch(s.slice(4).map((r) => { const a = r[1], b = r[q]; return [mix(a[0], b[0], 0.68), mix(a[1], b[1], 0.68), min(a[2], b[2]) - 0.0088, mix(a[3], b[3], 0.68)]; }), 9, 0.004, { flat: true, lift: 0.0008 }), { fine: true }]);
  }
  return list;
}
// Five plates of iron. fly: how far each of them has come from the pile to its place, shake: how each of them rattles, t: the clock for it.
const PLATES = [[-0.063, 1.338, 0.116, 0.134], [0.063, 1.338, 0.116, 0.134], [-0.09, 1.18, 0.084, 0.158], [0, 1.18, 0.084, 0.158], [0.09, 1.18, 0.084, 0.158]];
const block = (w, h, c = 0.014) => [[h, w - c], [h - c, w], [0, w], [c - h, w], [-h, w - c]].map(([y, x]) => both(y, [[x * 0.5, 0.008], [x, 0]]));
const CALM = [0, 0, 0, 0, 0], THERE = [1, 1, 1, 1, 1];
export function plates({ fly = THERE, shake = CALM, t = 0 }, put = V) {
  const list = [];
  PLATES.forEach(([x, y, w, h], n) => {
    const u = fly[n], k = n - 2, q0 = shake[n], a = (1 - u) * (k * 0.26 + 0.12) + q0 * 0.045 * sin(t * 47 + n * 2.1), px = mix(k * 0.034, x, u) + q0 * 0.0022 * sin(t * 61 + n * 1.7), py = mix(1.262 - 0.012 * k, y, u) + q0 * 0.0022 * sin(t * 53 + n * 2.9), z = 0.012 * (n > 1 ? 0 : 1) + (1 - u) * (0.018 * n) + sin(u * P) * 0.3;
    const rows = plate(block(w / 2, h / 2).map((r) => r.map(([p, q, d]) => [p, q, d])), { rim: 0.006, back: 0.02, drop: 0.004, wide: 0.001 }).map((r) => r.map(([p, q, d]) => put([px + p * cos(a) - q * sin(a), py + p * sin(a) + q * cos(a), z + d]))), R = rows.length - 1, C = rows[0].length - 1;
    list.push(["shiny", 0xffffff, rows, { low: 0.15, paint: (i, j) => [IRON, 0x59646b, 0xc3ced4][part(i, j, R, C)] }], below(rows));
    for (const s of [-1, 1]) { const q = h / 2 - 0.02; list.push(["shiny", 0x4a545a, knob(put([px - s * q * sin(a), py + s * q * cos(a), z + 0.009]), 0.0085, 0.004, 8), { ring: true, fine: true }]); }
  });
  return list;
}
// Two strips of tape that hold all of them. one, two: how far each of them has run, the first from the left, the second back from the right.
export const ROWS = [1.266, 1.176], HALF = 0.148;
export function strips({ one = 1, two = 1 }, put = V) {
  return [one, two].map((run, k) => ["shiny", TAPE, [0.021, 0.0205, -0.0205, -0.021].map((h, j) => row(18, -1, 1).map((u) => { const s = k ? -1 : 1, x = s * mix(-HALF, HALF, min((s * u + 1) / 2, run)), top = 0.01 + 0.012 * max(over(x, ROWS[k] - 0.022), over(x, ROWS[k] + 0.022)); return put([x, ROWS[k] + h * (run > 0.001 ? 1 : 0), 0.006 + top - (j % 3 ? 0 : 0.006)], 0.004); })), { low: 0.5, fade: 0, worn: 0.25 }]);
}
// The roll they come from, lying flat, where it lies before.
export const ROLL = [0.15, 0.165];
export function tapeRoll() {
  const ring = (r, x) => row(21, 0, 2 * P - (2 * P) / 22).map((w) => [ROLL[0] + cos(w) * r, ROLL[1] + sin(w) * r, x]), low = -0.03, top = -0.078;
  return [["shiny", TAPE, [ring(0.07, low), ring(0.07, top + 0.004), ring(0.066, top), ring(0.046, top), ring(0.044, top + 0.003)], { ring: true, fade: 0 }], ["plain", 0xcaa976, [ring(0.0445, top + 0.002), ring(0.0365, top + 0.002), ring(0.0355, low)], { ring: true, fade: 0 }], ...[0.052, 0.059].map((r) => ["shiny", 0x245488, [ring(r + 0.0016, top - 0.0006), ring(r, top - 0.0006)], { ring: true, fade: 0, fine: true }])];
}
// The front: a plate in its cover, three pouches. slack: how loose it still lies, so the iron below shows through.
const over = (x, y) => max(...PLATES.map(([a, b, w, h]) => soft(clamp((w / 2 - abs(x - a)) / 0.012)) * soft(clamp((h / 2 - abs(y - b)) / 0.012))));
const hang = ([x, y, z], s) => [x * (1 + 0.05 * s), y - s * (0.016 * clamp((y - 1.3) / 0.12) * (1 + 2 * abs(x)) + 0.004 * sin(x * 40)), z - s * (0.05 - 0.016 * over(x, y) - 0.007 * sin(x * 31 + y * 24) - 0.006 * sin(y * 47 - x * 13))];
export function vestFront({ slack = 0 }, put = V) {
  const list = [], all = plate(FRONT, { rim: 0.008, back: 0.05, n: 4, m: 5 }).map((r) => r.map((p) => put(hang(p, slack)))), R = all.length - 1, C = all[0].length - 1;
  // As long as it is slack it is soft, drawn tight it has the big clean faces of his clothes.
  list.push(["cloth", 0xffffff, all, { low: mix(0.28, 0.95, clamp(slack * 1.4)), fade: 0.2, paint: (i, j) => [SAND, EARTH, PALE][part(i, j, R, C)] }], below(all));
  const edge = [[0.1, 0.18], [0.1, 1.5], [0.1, 2.82], [1, 2.9], [2, 2.9], [3, 2.9], [3.85, 2.8], [3.85, 1.5], [3.85, 0.2], [3, 0.1], [2, 0.1], [1, 0.1], [0.1, 0.18]].map(([v, u]) => { const p = put(hang(spot(FRONT, v, u), slack), 0.0015); return p; });
  list.push(["plain", THREAD, stitch(edge, 44, 0.0046, { flat: true, lift: 0.001 }), { fine: true }]);
  for (const [x, a, z] of [[-0.086, -0.42, 0.134], [0, 0, 0.142], [0.086, 0.42, 0.134]]) {
    const c = cos(a), s = sin(a), w = 0.034, h = 0.1, d = 0.034, at = (u, v, o) => put(hang([x + u * c + o * s, 1.074 + v, z + o * c - u * s], slack), 0.002 + 0.011 * slack), box = pouch([x, 1.074, z], a, [w, h, d]).map((r) => r.map((p) => put(hang(p, slack), 0.002 + 0.011 * slack)));
    list.push(["cloth", 0xffffff, box, { low: 0.25, paint: (i) => (i < 3 ? LID : EARTH) }], below(box));
    list.push(["plain", THREAD, stitch([at(-w * 0.9, h * 0.63, d + 0.0075), at(w * 0.9, h * 0.63, d + 0.0075)], 5, 0.004, { flat: true, lift: 0.001 }), { fine: true }]);
    list.push(["shiny", INK, knob(at(0, h * 0.66, d + 0.0085), 0.0062, 0.005, 8), { ring: true, fine: true }]);
  }
  return list;
}
// A small box with its corners cut: middle, half of its size, leaning.
const chest = ([x, y, z], [w, h, d], a = 0) => { const c = cos(a), s = sin(a), at = (u, v, o) => [x + u * c + v * s, y + v * c - u * s, z + o]; return [[1, 0.7, 0], [1, 0.84, 0.7], [0.9, 1, 1], [-0.9, 1, 1], [-1, 0.84, 0.7], [-1, 0.7, 0]].map(([v, k, o]) => [at(-w * k, h * v, 0), at(-w * k * 0.86, h * v, d * o), at(w * k * 0.86, h * v, d * o), at(w * k, h * v, 0)]); };
// The buckles on both straps. e: which one.
export const PLACE = (x, y, z) => V([x, y, z]).slice(0, 2);
export const buckle = (e, put = V) => [["shiny", INK, chest([e * 0.102, 1.414, 0.15], [0.034, 0.0125, 0.014]).map((r) => r.map((p) => put(p, 0.004))), { low: 0.2 }], ["shiny", 0x56616a, chest([e * 0.102, 1.414, 0.163], [0.02, 0.006, 0.006]).map((r) => r.map((p) => put(p, 0.004))), { low: 0.2, fine: true }]];
// His radio: body, aerial, a field with holes, a knob.
export const radio = (put = V) => [["plain", INK, chest([0.1, 1.468, 0.125], [0.025, 0.043, 0.034], 0.1).map((r) => r.map((p) => put(p, 0.006))), { low: 0.2 }], ["plain", 0x14181a, tube([[0.113, 1.5, 0.14], [0.114, 1.53, 0.14], [0.116, 1.578, 0.14]].map((p) => put(p, 0.004)), (i) => [0.0062, 0.005, 0.0042][i], 6), { ring: true }],
  ...[0, 1, 2].map((i) => ["plain", 0x59656b, [-1, 1].map((s) => [-1, 1].map((q) => put([0.1 + q * 0.013 + (1.456 - 1.468) * 0.1, 1.462 - i * 0.0095 - s * 0.002, 0.16], 0.008))), { fine: true }]), ["shiny", 0x7d8a90, knob(put([0.089, 1.507, 0.15], 0.006), 0.0055, 0.006, 8), { ring: true, fine: true }]];
export const lamp = (put = V) => [["glow", 0x9dff8a, knob(put([0.111, 1.486, 0.162], 0.009), 0.0058, 0.004, 8), { ring: true, fine: true }]];

// ---------------------------------------------------------------- the helmet
const GREEN = 0x6f7f63, BRIM = 0x55634f, BAND = 0xb0a67a, STRAP = 0x43382a, STEEL = 0xa4b3be, RING = Array.from({ length: 12 }, (_, i) => (i * 30 - 180) * D);
// It is seen as in his bag: turned a little to the left and from above.
const HEAD = { k: 1.9, y: 1.712, z: 0.17, low: -0.19, yaw: -0.62, pitch: 0.36 };
const seen = (spin = 0, tip = 1, more = 0) => stage({ ...HEAD, yaw: HEAD.yaw + spin, pitch: mix(P / 2, HEAD.pitch, tip) + more });
// From its crown down to the inside of its brim: how high in front and behind, how wide, how far to the front and to the back.
const SHELL = [[1.833, 1.833, 0.0006, 0.0006, 0.0006], [1.822, 1.82, 0.055, 0.062, 0.072], [1.79, 1.784, 0.094, 0.11, 0.12], [1.746, 1.734, 0.111, 0.133, 0.142], [1.708, 1.694, 0.112, 0.136, 0.144], [1.708, 1.694, 0.112, 0.136, 0.144], [1.688, 1.67, 0.126, 0.152, 0.16], [1.682, 1.664, 0.122, 0.146, 0.154], [1.692, 1.678, 0.1, 0.122, 0.13]];
// more: so much outside of it, but not at the crown, or there would be a hole.
const loop = ([f, b, x, a, c], w, out = 0) => { const more = out * min(1, x / 0.03); return [sin(w) * (x + more), mix(f, b, (1 - cos(w)) / 2), cos(w) * ((cos(w) > 0 ? a : c) + more)]; }, around = (t, w, more) => { const i = min(SHELL.length - 2, Math.floor(t)); return loop(SHELL[i].map((v, c) => mix(v, SHELL[i + 1][c], t - i)), w, more); };
// What swells up: every point of the helmet as it was when all of it was a flat round sheet. q: how far from its middle.
const swollen = ([x, y, z], q, w, s) => { const r = 0.0008 + 0.1262 * q, high = s ** 1.5, wide = soft(min(1, s * 1.1)); return [mix(sin(w) * r, x, wide), mix(1.672 + 0.007 * (1 - q * q), y, high), mix(cos(w) * r - 0.004, z, wide)]; };
// The sheet of steel. swell: from a flat round of it to the whole dome, tip: seen from straight above as long as it lies there alone.
const TURN = row(35, -P, P - P / 18), DEEP = [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 5.4, 6, 7];
export function dome({ swell = 1, tip = 1, spin = 0, rock = 0 }) {
  const put = seen(spin, tip, rock), rows = DEEP.map((t, i) => TURN.map((w) => put(swollen(around(t, w, -0.002), i / (DEEP.length - 1), w, swell))));
  return [["shiny", STEEL, rows, { ring: true, fade: 0, ink: (c, a, b, x, i) => { const j = Math.floor(i / 6) % 36, q = Math.floor(i / 216); c.multiplyScalar((0.86 + 0.2 * cos(j * 0.52 + 0.6) + 0.1 * cos(j * 1.05 + 2)) * (q % 2 ? 0.96 : 1.03) * (q > 8 ? 1.25 : 1)); } }], lid(rows.at(-1))];
}
// Its cover of cloth. on: how far it has slid down over the steel: 0 a limp thing that lies on top. flat: it lies there by itself, on the table or
// on the sheet that has not swollen yet.
const COVER = SHELL.map((s) => RING.map((w) => loop(s, w, 0.003)));
export function cover({ on = 1, flat = 0, spin = 0 }) {
  const put = seen(spin), list = [], edge = mix(1.845, 1.664, on), limp = 1 - on, lie = ([x, y, z], v, w) => {
    const fold = sin(w * 7 + v) * 0.5 + 0.5 * sin(w * 4 - v * 2), r = hypot(x, z) || 1e-6;
    // What has not slid down yet hangs around the rim of it in folds.
    if (y < edge && limp) { const t = clamp((edge - y) / 0.17), [a, , c] = over3(edge, w), k = 1 + (0.014 + 0.022 * fold * t + 0.03 * t) * limp / (hypot(a, c) || 1); [x, y, z] = [mix(x, a * k, limp), edge - 0.03 * t * limp - 0.01 * fold * limp, mix(z, c * k, limp)]; }
    if (flat) { const k = (1 + 0.05 * fold * clamp(v / 4)) * 0.94; x = mix(x, x * k, flat); y = mix(y, 1.7 + (y - 1.664) * 0.34 + 0.012 * fold * clamp(v / 3), flat); z = mix(z, z * k, flat); }
    return put([x, y, z], 0.014 * flat);
  };
  const rows = finer(COVER, 2, 2, { ring: true, fn: (p, v, u) => lie(p, v, (u * 30 - 180) * D) });
  list.push(["cloth", 0xffffff, rows, { ring: true, low: 0.3, fade: 0.22, paint: (i) => (i < 9 ? GREEN : i < 11 ? BRIM : 0x6b7962) }]);
  for (const a of [-135, -45, 45, 135]) list.push(["plain", 0xa9b595, stitch(row(8, 0.5, 3.1).map((v) => { const p = lie(loop(SHELL[0].map((_, c) => mix(SHELL[Math.floor(v)][c], SHELL[Math.floor(v) + 1][c], v % 1)), a * D, 0.0036), v, a * D); return [p[0], p[1], p[2] - 0.002, p[3]]; }), 9, 0.0052, { flat: true, lift: 0.001 }), { fine: true }]);
  return list;
}
// Where the steel is at a height, in this direction.
const over3 = (y, w) => { let i = 0; while (i < 3 && mix(SHELL[i + 1][0], SHELL[i + 1][1], 0.5) > y) i++; const a = mix(SHELL[i][0], SHELL[i][1], 0.5), b = mix(SHELL[i + 1][0], SHELL[i + 1][1], 0.5), t = clamp((a - y) / (a - b || 1)); return loop(SHELL[i].map((v, c) => mix(v, SHELL[i + 1][c], t)), w); };
// The band around it: so much of it has been wound on while the helmet turns. Every turn lies over the one before. It comes from the right,
// from its roll. TAKES: the place of the helmet that took hold of it first. lead: how far its end has come over from the roll, see coil().
const LACE = [[1.711, 1.698, 0.108, 0.132, 0.14], [1.712, 1.699, 0.118, 0.1425, 0.1505], [1.7385, 1.7265, 0.117, 0.141, 0.149], [1.74, 1.728, 0.108, 0.13, 0.14]], SIDE = 1.62, TAKES = SIDE - HEAD.yaw, TURNS = 2;
// Where the roll lies: below the brim, as he lays it down, and on the right, from where it is wound on.
const COIL = [[0, 0.236], [0.37, 0.06]], coilAt = (way) => [0, 1].map((i) => mix(COIL[0][i], COIL[1][i], way));
export function belt({ run = 1, lead = 1, more = 0 }) {
  const put = seen(spun(run) + more), n = 24, far = run * TURNS * 2 * P, list = [];
  for (let k = 0; k < TURNS; k++) { const from = k * 2 * P, rows = [3, 2, 1, 0].map((q) => row(n).map((v) => { const w = TAKES + min(max(far, from), from + v * 2 * P); return put(loop(LACE[q], w, k * 0.002 - (far <= from ? 0.03 : 0))); })); list.push(["cloth", BAND, rows, { low: 0.3, fade: 0.1, fine: k > 0 }]); }
  // What is still on its way from the roll to the helmet, and the pin that holds it at the end.
  const ends = [2, 1].map((q) => put(loop(LACE[q], TAKES + far, 0.003))), off = clamp(run * 12 - 11), [a, b] = coilAt(lead), rim = [0.032, -0.03].map((h) => [a - 0.035, b - h, -0.05, -0.05]), mixed = (p, q, v) => p.map((c, i) => mix(c, q[i], v));
  list.push(["cloth", BAND, [0, 1].map((i) => row(6).map((v) => { const p = mixed(mixed(rim[i], ends[i], soft(lead)), mixed(rim[i], ends[i], off), v); p[1] += 0.02 * sin(v * P) * (1 - off) * lead; return p; })), { thick: 0.005, fine: true }]);
  const k = clamp(run * 20 - 19), at = put(loop(LACE[1].map((v, c) => mix(v, LACE[2][c], 0.5)), TAKES - 1.05, 0.006));
  list.push(["shiny", 0xcdb366, knob(at, 0.0125 * k + 1e-5, 0.007 * k, 10), { ring: true, fine: true }]);
  return list;
}
// How far the helmet has turned by then.
export const spun = (run) => (run < 1 ? -run * TURNS * 2 * P : 0);
// The strap below his chin. hang: 0 it lies there by itself, swing: to the side.
const CHIN = [[0.1, 1.694, 0.02], [0.094, 1.64, 0.028], [0.084, 1.59, 0.036], [0.064, 1.55, 0.05], [0.034, 1.53, 0.062], [0, 1.526, 0.068]];
export function chin({ swing = 0, spin = 0 }) {
  const put = seen(spin), line = [...CHIN, ...CHIN.slice(0, -1).reverse().map(([x, y, z]) => [-x, y, z])], way = through(line, 24).map(([x, y, z], i) => { const low = clamp((1.694 - y) / 0.17); return put([x + swing * low * 0.05, y + abs(swing) * low * 0.01, z + swing * low * 0.03], 0.004); });
  const wide = way.map((p, i) => { const a = way[max(0, i - 1)], b = way[min(24, i + 1)], l = hypot(b[0] - a[0], b[1] - a[1]) || 1, w = 0.0125; return [-1, 1].map((s) => [p[0] + ((b[1] - a[1]) / l) * s * w, p[1] - ((b[0] - a[0]) / l) * s * w, p[2], p[3]]); });
  const list = [["leather", STRAP, wide, { thick: 0.009 }]], m = way[9], q = way[10], a = Math.atan2(q[1] - m[1], q[0] - m[0]), ring = row(12).map((v) => { const w = v * 2 * P, k = 1 / (abs(cos(w)) ** 5 + abs(sin(w)) ** 5) ** 0.2, x = cos(w) * k * 0.016, y = sin(w) * k * 0.019; return [m[0] + x * cos(a) - y * sin(a), m[1] + x * sin(a) + y * cos(a), m[2] - 0.008, m[3]]; });
  list.push(["shiny", 0xb9a365, tube(ring, 0.0042, 5), { ring: true, fine: true }]);
  return list;
}
// The band as it lies there, rolled up like a snail, its end stands off. left: how much of it is still there, turn: how far it has turned. way:
// how far it has rolled over to the right.
export function coil({ left = 1, turn = 0, way = 0 }) {
  const [a0, b0] = coilAt(way), n = 54, R = 0.026 + 0.05 * sqrt(max(0, left)), pts = row(n).map((v) => { const w = -v * 9 * P - turn - P / 2, r = mix(0.014, R, v) * (1 + 0.5 * (1 - way) * max(0, v - 0.94) / 0.06); return [a0 + cos(w) * r, b0 - sin(w) * r]; }), skin = (x, z) => pts.map(([a, b]) => [a, b, x, z]);
  return [["cloth", BAND, [skin(-0.056, -0.056), skin(-0.008, -0.008)], { thick: 0.0062, fine: true }], ["plain", 0x2e2a20, [[1, 0.9], [0.06, 0.05]].map(([r, h]) => row(15, 0, 2 * P).map((w) => [a0 + cos(w) * R * 0.93 * r, b0 - sin(w) * R * 0.93 * r, -0.02 * h - 0.008, -0.02])), { fine: true }]];
}

// ---------------------------------------------------------------- the heavy armour
const DUSK = 0x56625a, WAISTY = 0x66735f, PLATE = 0x8b9a87, GLEAM = 0xb9c6b2, SIDE2 = 0x59655a, BLACK = 0x343c40, CLASP = 0xc2b98c, BAG = 0x9b9370, BAGLID = 0xb2a983;
const ARMOR = { k: 0.8, y: 1.158, z: 0.24, low: -0.14 };
const W = stage(ARMOR);
// The vest he has made himself lies below it, pressed flat, so that nothing of it looks through.
export const under = stage({ ...ARMOR, z: 0.14, low: -0.125 });
// Rows of one half of him, from the back over the side to the front.
const around2 = (h) => [...h.map(([x, y, z]) => [-x / 1000, y / 1000, z / 1000]), ...[...h].reverse().map(([x, y, z]) => [x / 1000, y / 1000, z / 1000])];
const SUIT = [[[27, 1508, -69], [47, 1504, -45], [54, 1498, -12], [47, 1492, 17], [27, 1488, 38]], [[78, 1472, -98], [136, 1472, -60], [163, 1472, -5], [126, 1472, 62], [64, 1472, 83]], [[96, 1436, -120], [166, 1436, -72], [193, 1436, -5], [158, 1436, 79], [86, 1436, 113]], [[103, 1300, -128], [172, 1300, -75], [185, 1300, -5], [166, 1300, 83], [108, 1300, 144]], [[96, 1190, -119], [164, 1190, -71], [180, 1190, -5], [158, 1190, 79], [94, 1190, 125]], [[86, 1008, -108], [149, 1008, -65], [170, 1008, -5], [143, 1008, 71], [85, 1008, 111]], [[84, 952, -106], [144, 952, -62], [163, 952, -5], [134, 952, 66], [78, 952, 102]]].map(around2);
const ARM = cage(8, [120, 1477, 0, 120, 1477, 0, 120, 1477, 0, 120, 1477, 0, 120, 1477, 0, 120, 1477, 0, 120, 1477, 0, 120, 1477, 0, 156, 1450, -53, 125, 1450, -23, 125, 1450, 20, 156, 1450, 50, 198, 1450, 50, 228, 1450, 20, 228, 1450, -23, 198, 1450, -53, 177, 1404, -68, 139, 1404, -28, 139, 1404, 29, 177, 1404, 69, 231, 1404, 69, 269, 1404, 29, 269, 1404, -28, 231, 1404, -68, 187, 1340, -71, 151, 1340, -29, 151, 1340, 30, 187, 1340, 72, 241, 1340, 72, 282, 1340, 30, 282, 1340, -29, 241, 1340, -71, 194, 1120, -54, 168, 1120, -22, 168, 1120, 20, 194, 1120, 50, 232, 1120, 50, 260, 1120, 20, 260, 1120, -22, 232, 1120, -54, 192, 1088, -58, 164, 1088, -24, 164, 1088, 22, 192, 1088, 55, 235, 1088, 55, 267, 1088, 22, 267, 1088, -24, 235, 1088, -58, 193, 1050, -57, 166, 1050, -23, 166, 1050, 23, 193, 1050, 54, 235, 1050, 54, 266, 1050, 23, 266, 1050, -23, 235, 1050, -57, 201, 830, -26, 185, 830, -6, 185, 830, 21, 201, 830, 41, 224, 830, 41, 240, 830, 21, 240, 830, -6, 224, 830, -26, 205, 842, -15, 195, 842, -2, 195, 842, 17, 205, 842, 30, 219, 842, 30, 230, 842, 17, 230, 842, -2, 219, 842, -15]);
const COLLAR = cage(12, [0, 1500, -78, -35, 1498, -69, -61, 1493, -45, -70, 1485, -12, -61, 1478, 21, -35, 1472, 45, 0, 1470, 54, 35, 1472, 45, 61, 1478, 21, 70, 1485, -12, 61, 1493, -45, 35, 1498, -69, 0, 1573, -104, -49, 1572, -98, -84, 1568, -63, -92, 1564, -7, -81, 1547, 57, -46, 1502, 94, 0, 1484, 98, 46, 1502, 94, 81, 1547, 57, 92, 1564, -7, 84, 1568, -63, 49, 1572, -98, 0, 1571, -118, -56, 1570, -110, -96, 1566, -70, -106, 1562, -6, -92, 1545, 66, -52, 1500, 107, 0, 1482, 112, 52, 1500, 107, 92, 1545, 66, 106, 1562, -6, 96, 1566, -70, 56, 1570, -110, 0, 1452, -130, -60, 1458, -122, -106, 1476, -75, -122, 1488, 0, -108, 1474, 78, -66, 1448, 120, 0, 1440, 128, 66, 1448, 120, 108, 1474, 78, 122, 1488, 0, 106, 1476, -75, 60, 1458, -122]);
// The dark suit: run: how far its roll has come down from his shoulders to the hem, arms: how far the two small ones have run down his sleeves.
const HIGH = 1.5, HEM = 0.95, WRIST = 0.83;
export function suit({ run = 1, arms = 1, flat = 0, high = 0, held = 0, rock = 0 }) {
  const list = [], edge = run >= 1 ? 0 : mix(HIGH, HEM, run), R = run < 1 ? mix(0.056, 0.016, run) : 0.0001, down = flat * -W([0, edge, 0])[1], sink = ([a, b, x, z]) => [a, b + down + rock * 0.02, x - high * 0.09, z], put = (p, more = 0) => sink(W([p[0], max(p[1], edge), p[2]], more)), tail = mix(1.47, WRIST - 0.01, arms), thin = clamp(arms * 9), sleeve = ([x, y, z], more = 0) => sink(W([mix(0.13 * (x < 0 ? -1 : 1), x, thin), max(y, tail), z * thin], more));
  list.push(["cloth", 0xffffff, finer(SUIT, 2, 1, { ring: true, fn: (p) => put(p) }), { ring: true, low: 0.35, fade: 0.1, paint: (i) => (i < 9 ? DUSK : WAISTY) }]);
  list.push(["cloth", 0xffffff, COLLAR.map((r) => r.map((p) => put(p, 0.002))), { ring: true, low: 0.2, paint: (i) => [0x353d38, GLEAM, GLEAM, PLATE][i] }]);
  for (const e of [-1, 1]) {
    const side = (rows) => (e > 0 ? rows : rows.map((r) => [...r].reverse().map(([x, ...p]) => [-x, ...p])));
    list.push(["cloth", DUSK, side(finer(ARM, 2, 1, { ring: true })).map((r) => r.map((p) => sleeve(p))), { ring: true, low: 0.35, fade: 0.12 }]);
    const r = arms < 1 && arms > 0 ? mix(0.03, 0.012, arms) : 0.0001, x = mix(0.2, 0.2125, arms);
    list.push(...bolt({ w: 0.05, r, at: (q) => sink(W([e * x + q / ARMOR.k, tail, 0.06], r)), turn: arms * 9 }));
  }
  list.push(...bolt({ w: 0.172, r: R, at: (x) => sink(W([x / ARMOR.k, edge || HEM, 0.13], R * 0.9)), turn: run * 12 + rock * 0.5, tape: held }));
  return list;
}
// Shells for shoulders and forearms, each of them one piece that goes around the arm. far: how far they have flown to their places.
const SHOULDER = cage(4, [135, 1492, 61, 151, 1513, 29, 151, 1513, -29, 135, 1492, -61, 215, 1438, 87, 271, 1448, 41, 271, 1448, -41, 215, 1438, -87, 226, 1372, 98, 300, 1372, 46, 300, 1372, -46, 226, 1372, -98, 225, 1286, 87, 293, 1265, 41, 293, 1265, -41, 225, 1286, -87]), BRACER = cage(4, [222, 1032, 73, 277, 1044, 35, 277, 1044, -35, 222, 1032, -73, 222, 975, 72, 277, 975, 34, 277, 975, -34, 222, 975, -72, 219, 872, 53, 256, 872, 25, 256, 872, -25, 219, 872, -53]);
const shade = (rows) => { const R = rows.length - 1, C = rows[0].length - 1; return (i, j) => [PLATE, SIDE2, GLEAM][part(i, j, R, C)]; };
export function shells({ far = 1 }) {
  const list = [], u = [far].flat();
  [-1, 1].forEach((e, i) => [SHOULDER, BRACER].forEach((c, k) => {
    const v = u[i + k * 2] ?? u[0], mid = k ? [0.25, 0.958, 0] : [0.226, 1.39, 0], goal = k ? [0.052, 1.17] : [0.204, 1.172], rows = plate(c, { rim: 0.008, back: 0.016, drop: 0.004, wide: 0 }).map((r) => r.map(([x, y, z]) => {
      // As long as they lie there they show their outside.
      const turn = (1 - v) * (k ? 0.9 : 0.78), a = x - mid[0], q = [a * cos(turn) - z * sin(turn), y - mid[1], z * cos(turn) + a * sin(turn)]; return W([e * (mix(goal[0], mid[0], v) + q[0]), mix(goal[1], mid[1], v) + q[1], q[2] + sin(v * P) * 0.25], 0.004);
    }));
    const side = e > 0 ? rows : rows.map((r) => [...r].reverse());
    list.push(["shiny", 0xffffff, side, { low: 0.15, fade: 0.05, paint: shade(rows) }], below(side));
  }));
  return list;
}
// The plate before his chest. high: how far it still stands off, in metres of the table, tilt: askew, bolts: how far each of its four has gone in.
const CHEST = [both(1.446, [[0.07, 0.152], [0.106, 0.128]]), both(1.4, [[0.086, 0.18], [0.144, 0.138]]), both(1.318, [[0.096, 0.203], [0.164, 0.146]]), both(1.19, [[0.092, 0.17], [0.148, 0.132]]), both(1.15, [[0.074, 0.158], [0.116, 0.138]])];
export const BOLTS = [[-0.096, 1.418, 0.143], [0.096, 1.418, 0.143], [-0.132, 1.212, 0.143], [0.132, 1.212, 0.143]], FIRM = [1, 1, 1, 1], chestAt = (x, y) => W([x, y, 0.15]).slice(0, 2);
export function chestplate({ high = 0, tilt = 0, bolts = FIRM }) {
  const c = cos(tilt * 0.1), s = sin(tilt * 0.1), at = ([x, y, z], more) => { const q = y - 1.3; return W([x * c - q * s, 1.3 + x * s + q * c, z], more + high + tilt * x * 0.1); }, rows = plate(CHEST, { rim: 0.0095, back: 0.055, drop: 0.005, wide: 0.005 }).map((r) => r.map((p) => at(p, 0.006)));
  return [["shiny", 0xffffff, rows, { low: 0.15, fade: 0.08, paint: shade(rows) }], below(rows), ...BOLTS.flatMap((p, i) => { const m = at(p, 0.008 + 0.022 * (1 - bolts[i])), six = (r, up) => row(5, 0, (5 * P) / 3).map((w) => [m[0] + sin(w + bolts[i] * 4) * r, m[1] + cos(w + bolts[i] * 4) * r, m[2] - up, m[3] - up * 2]); return [["shiny", 0xb9c6b4, [six(0.0005, 0.0075), six(0.0085, 0.0072), six(0.0108, 0.0045), six(0.0112, 0)], { ring: true, low: 0.2, fade: 0, fine: true }]]; })];
}
// His belt: two pouches, two plates before his hips with a tongue of cloth between them. swing: how they still swing.
const ROUND2 = [[[93, 1006, -116], [154, 1006, -67], [176, 1006, -5], [153, 1006, 76], [98, 1006, 129]], [[104, 941, -129], [166, 941, -72], [187, 941, -5], [156, 941, 78], [99, 941, 131]]].map(around2), HANG = cage(3, [7, 950, 108, 74, 950, 104, 110, 950, 88, 7, 884, 152, 76, 884, 147, 116, 884, 128, 7, 776, 156, 72, 776, 152, 108, 776, 137, 7, 742, 150, 58, 742, 148, 90, 742, 137]);
export function girdle({ swing = 0, open = 0 }) {
  const list = [], put = (p, more = 0) => W([p[0] * (1 + open * 0.12), p[1], p[2] * (1 - open * 0.3)], 0.006 + more), sway = ([x, y, z], e) => { const d = clamp((0.95 - y) / 0.2); return [x + swing * 0.05 * d, y + 0.01 * Math.abs(swing) * d * e, z + 0.03 * Math.abs(swing) * d]; };
  list.push(["leather", BLACK, [ROUND2[0].map(([x, y, z]) => [x * 0.95, y + 0.001, z * 0.94]), ...ROUND2, ROUND2[1].map(([x, y, z]) => [x * 0.95, y - 0.001, z * 0.94])].map((r) => r.map((p) => put(p, 0.002))), { ring: true, low: 0.3, fade: 0 }]);
  list.push(["cloth", 0x4b554c, [[0.95, 0.056, 0.102], [0.786, 0.058, 0.13], [0.756, 0.046, 0.128]].map(([y, w, z]) => [-w, w].map((x) => put(sway([x, y, z], 0)))), { thick: 0.007 }]);
  for (const e of [-1, 1]) {
    list.push(["leather", BLACK, [1.07, 0.99].map((y) => [-0.013, 0.013].map((x) => put([e * 0.088 + x, y, 0.13], 0.0035))), { thick: 0.005, fine: true }]);
    const rows = plate(HANG, { rim: 0.008, back: 0.02, drop: 0.004, wide: 0.002 }).map((r) => r.map(([x, y, z]) => put(sway([e * x, y, z], e), 0.003))), side = e > 0 ? rows : rows.map((r) => [...r].reverse());
    list.push(["shiny", 0xffffff, side, { low: 0.15, fade: 0.06, paint: shade(rows) }], below(side));
    list.push(["cloth", 0xffffff, pouch([e * 0.09, 1.056, 0.132], e * 0.4, [0.04, 0.09, 0.04]).map((r) => r.map((p) => put(p, 0.006))), { low: 0.22, paint: (i) => (i < 3 ? BAGLID : BAG) }]);
  }
  list.push(["shiny", CLASP, chest([0, 0.973, 0.128], [0.033, 0.024, 0.016]).map((r) => r.map((p) => put(p, 0.004))), { low: 0.1, worn: 0.3 }], ["shiny", 0x857d5c, chest([0, 0.973, 0.144], [0.019, 0.012, 0.004]).map((r) => r.map((p) => put(p, 0.004))), { low: 0.1, fine: true }]);
  return list;
}
// A pouch with its lid: the middle of its back below, turned outwards by a, [half as wide, high, deep].
const pouch = ([x, y, z], a, [w, h, d]) => { const c = cos(a), s = sin(a), at = (u, v, o) => [x + u * c + o * s, y + v, z + o * c - u * s]; return [[h, 0, 1.04], [h * 0.97, d + 0.004, 1.08], [h * 0.56, d + 0.007, 1.08], [h * 0.575, d, 1], [0.008, d - 0.004, 1], [0.004, 0, 1]].map(([v, o, k]) => [at(-w * k, v, 0), at(-w * k, v, o), at(w * k, v, o), at(w * k, v, 0)]); };
