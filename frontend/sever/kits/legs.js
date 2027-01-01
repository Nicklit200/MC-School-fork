// The cut of his trousers and his boots: the old ones he knows and the new ones that come out of them. The same corners and colours as on
// himself (tools/people/wear1.js), in millimetres, laid on the table and told for every state his hand brings them into. See tailor.js.
import { clamp, mix, row, soft, stitch, through, tube } from "../skin.js";
import { bolt, cage, finer, other, spot, stage } from "./tailor.js";

const { abs, cos, hypot, max, sin, sqrt, PI: P } = Math;

// ---------------------------------------------------------------- trousers
// On himself they are long and narrow. Here they lie a little shorter, so that one sees what is done at the knees.
const short = (y) => (y > 0.8 ? y : y > 0.54 ? 0.8 - (0.8 - y) * 0.84 : y > 0.4 ? 0.5816 - (0.54 - y) * 1.04 : 0.436 - (0.4 - y) * 0.76);
const PANTS = { k: 0.87, y: 0.604, z: 0.26, low: -0.13 }, lie = stage(PANTS);
export const onPants = (x, y, z, more = 0) => lie([x, short(y), z], more);
const DENIM = 0x6684ab, WORN = 0x93aecb, TURNUP = 0xa9bfd6, BROWN = 0x6b4a30, BRASS = 0xd2b364, FIELD = 0x666f52, SHADY = 0x4e5640, WEB = 0x2b2e2a, CLIP = 0x9aa09a;
const SEAT = cage(9, [0, 1003, 96, 45, 1003, 98, 92, 1003, 86, 131, 1003, 49, 145, 1003, 0, 133, 1003, -48, 88, 1003, -85, 35, 1003, -92, 0, 1003, -85, 0, 1002, 104, 46, 1002, 107, 99, 1002, 93, 141, 1002, 53, 156, 1002, 0, 144, 1002, -53, 96, 1002, -95, 38, 1002, -102, 0, 1002, -95, 0, 955, 105, 48, 955, 109, 103, 955, 94, 149, 955, 53, 166, 955, -3, 153, 955, -60, 102, 955, -107, 42, 955, -116, 0, 955, -107, 0, 912, 106, 49, 912, 110, 106, 912, 96, 155, 912, 54, 174, 912, -4, 160, 912, -65, 108, 912, -114, 46, 912, -125, 0, 912, -108, 0, 862, 105, 50, 862, 109, 109, 862, 97, 160, 862, 55, 180, 862, -4, 165, 862, -67, 111, 862, -116, 48, 862, -127, 0, 862, -106, 0, 816, 99, 54, 816, 103, 112, 816, 97, 163, 816, 59, 185, 816, -3, 166, 816, -67, 113, 816, -111, 55, 816, -121, 0, 816, -90]);
const FORK = [0, 816, -90, 1, 816, -40, 1, 816, 35, 0, 816, 99, 54, 816, 103, 112, 816, 97, 163, 816, 59, 185, 816, -3, 166, 816, -67, 113, 816, -111, 55, 816, -121, 32, 785, -90, 12, 785, -36, 12, 785, 34, 34, 785, 93, 68, 785, 99, 116, 785, 97, 164, 785, 61, 187, 785, -2, 166, 785, -66, 118, 785, -105, 71, 785, -112];
const JEANS = cage(11, [...FORK, 66, 710, -93, 20, 710, -40, 20, 710, 37, 66, 710, 92, 101, 710, 92, 135, 710, 92, 187, 710, 37, 187, 710, -1, 187, 710, -40, 135, 710, -93, 101, 710, -93, 70, 525, -65, 35, 525, -26, 35, 525, 32, 70, 525, 76, 96, 525, 76, 122, 525, 76, 160, 525, 32, 160, 525, 3, 160, 525, -26, 122, 525, -65, 96, 525, -65, 71, 465, -63, 36, 465, -26, 36, 465, 32, 71, 465, 75, 96, 465, 75, 121, 465, 75, 157, 465, 32, 157, 465, 3, 157, 465, -26, 121, 465, -63, 96, 465, -63, 71, 415, -76, 36, 415, -32, 36, 415, 26, 71, 415, 63, 96, 415, 63, 121, 415, 63, 157, 415, 26, 157, 415, -3, 157, 415, -32, 121, 415, -76, 96, 415, -76,
  70, 238, -82, 34, 229, -36, 34, 224, 23, 70, 227, 61, 96, 231, 61, 122, 235, 61, 160, 244, 23, 160, 247, -7, 160, 249, -36, 122, 247, -82, 96, 242, -82, 73, 195, -75, 41, 203, -33, 41, 207, 18, 73, 205, 50, 96, 201, 50, 119, 198, 50, 152, 190, 18, 152, 188, -8, 152, 186, -33, 119, 188, -75, 96, 191, -75, 70, 171, -74, 34, 159, -33, 34, 148, 25, 70, 146, 67, 96, 149, 67, 122, 153, 67, 159, 166, 25, 159, 171, -4, 159, 176, -33, 122, 178, -74, 96, 175, -74, 73, 129, -68, 41, 132, -30, 41, 136, 22, 73, 139, 57, 96, 139, 57, 119, 139, 57, 152, 136, 22, 152, 134, -4, 152, 132, -30, 119, 129, -68, 96, 129, -68, 69, 126, -76, 33, 130, -33, 33, 134, 25, 69, 137, 65, 96, 137, 65, 122, 137, 65, 160, 134, 25, 160, 132, -4, 160, 130, -33, 122, 126, -76, 96, 126, -76, 69, 84, -76, 32, 88, -33, 32, 92, 27, 69, 96, 67, 96, 96, 67, 122, 96, 67, 161, 92, 27, 161, 90, -3, 161, 88, -33, 122, 84, -76, 96, 84, -76, 72, 95, -60, 45, 96, -26, 45, 99, 20, 72, 102, 50, 96, 102, 50, 119, 102, 50, 148, 99, 20, 148, 97, -3, 148, 96, -26, 119, 95, -60, 96, 95, -60]);
const PADS = cage(11, [...FORK, 65, 710, -97, 18, 710, -41, 18, 710, 38, 65, 710, 95, 101, 710, 95, 137, 710, 95, 191, 710, 38, 191, 710, -2, 191, 710, -41, 137, 710, -97, 101, 710, -97, 69, 533, -70, 31, 533, -28, 31, 533, 34, 69, 533, 81, 97, 533, 81, 125, 533, 81, 166, 533, 34, 166, 533, 3, 166, 533, -28, 125, 533, -70, 97, 533, -70, 70, 465, -66, 34, 465, -27, 34, 465, 32, 70, 465, 77, 96, 465, 77, 122, 465, 77, 160, 465, 32, 160, 465, 3, 160, 465, -27, 122, 465, -66, 96, 465, -66, 70, 413, -73, 35, 413, -30, 35, 413, 28, 70, 413, 67, 96, 413, 67, 121, 413, 67, 158, 413, 28, 158, 413, -1, 158, 413, -30, 121, 413, -73, 96, 413, -73,
  70, 228, -83, 34, 231, -37, 34, 231, 23, 70, 228, 61, 96, 226, 61, 122, 224, 61, 160, 221, 23, 160, 221, -7, 160, 221, -37, 122, 224, -83, 96, 226, -83, 73, 182, -77, 41, 180, -34, 41, 180, 18, 73, 182, 49, 96, 184, 49, 119, 186, 49, 152, 188, 18, 152, 188, -8, 152, 188, -34, 119, 186, -77, 96, 184, -77, 71, 150, -75, 36, 156, -33, 36, 156, 24, 71, 150, 64, 96, 146, 64, 121, 142, 64, 157, 135, 24, 157, 135, -4, 157, 135, -33, 121, 142, -75, 96, 146, -75, 70, 93, -73, 35, 90, -31, 35, 90, 25, 70, 93, 64, 96, 95, 64, 121, 97, 64, 158, 100, 25, 158, 100, -3, 158, 100, -31, 121, 97, -73, 96, 95, -73, 73, 101, -58, 46, 99, -25, 46, 99, 20, 73, 101, 50, 96, 103, 50, 119, 105, 50, 148, 107, 20, 148, 107, -3, 148, 107, -25, 119, 105, -58, 96, 103, -58]);
// A belt around him between two heights, d metres above the cloth, and a frame of metal in front.
const WAIST = [[-97, -99], [-145, -56], [-158, -2], [-141, 52], [-98, 91], [-50, 104], [0, 104], [50, 104], [98, 91], [141, 52], [158, -2], [145, -56], [97, -99], [0, -106]].map(([x, z]) => [x / 1000, z / 1000]);
const girdle = (put, y0, y1, d, hex) => ["leather", hex, [[y1, 0], [y1, d], [y0, d + 0.001], [y0, 0]].map(([y, e]) => WAIST.map(([x, z]) => { const l = hypot(x, z), k = 1 - (y - 0.955) * 1.1 * clamp(abs(x) / 0.14); return put(x * k * (1 + e / l), y, z * (1 + e / l)); })), { ring: true, low: 0.3 }];
const frame = (put, y, w, h, hex, mid) => { const q = (k, l) => [[-w * k, y + h * k], [w * k, y + h * k], [w * k, y - h * k], [-w * k, y - h * k]].map(([x, v]) => put(x, v, 0.116, l)); return [["shiny", hex, [q(0.55, 0.002), q(0.62, 0.0055), q(1, 0.0055), q(1, 0)], { ring: true, low: 0.1, worn: 0.3 }], ["shiny", mid, [[h, -w], [-h, -w]].map(([v, x]) => [put(x * 0.56, y + v * 0.56, 0.116, 0.002), put(-x * 0.56, y + v * 0.56, 0.116, 0.002)]), { low: 0, fine: true }]]; };
// Two lines for the mouths of his pockets, the seam in the middle.
const pocket = (put, e) => through([[0.072, 0.965], [0.087, 0.926], [0.15, 0.9]], 7).map(([x, y]) => { const z = 0.102 - 0.7 * max(0, x - 0.1); return put(e * x, y, z, 0.0035); });

// What closes a leg at the bottom. Without it the lamp shines through, and the shadow of the trousers has holes.
const lid = (rows) => { const ring = rows[rows.length - 2], mid = [0, 1, 2, 3].map((i) => ring.reduce((a, p) => a + p[i], 0) / ring.length); return ["plain", 0x1d1f18, [ring, ring.map(() => mid)], { ring: true, low: 0, fine: true }]; };
// His jeans. swing: how far their legs swing to the side when he lays them down.
export function jeans({ swing = 0 }) {
  const list = [], put = (x, y, z, more = 0) => { const low = clamp((0.8 - y) / 0.7); return onPants(x + swing * low * 0.05, y, z, more); };
  for (const e of [-1, 1]) {
    const leg = JEANS.map((r) => r.map(([x, y, z]) => [x, y, z])), side = (rows) => (e > 0 ? rows : other(rows)), lay2 = (rows, n, m, ring) => finer(side(rows), n, m, { ring, fn: ([x, y, z]) => put(x, y, z) });
    const blue = (j, n) => (i, q) => { const r = spot(side(j), i / n, q % j[0].length, false), u = abs(r[0]) - 0.096, knee = Math.exp(-(((r[1] - 0.47) / 0.1) ** 2) - (u / 0.05) ** 2), thigh = 0.45 * Math.exp(-(((r[1] - 0.7) / 0.14) ** 2) - (u / 0.05) ** 2); return tone(DENIM, WORN, clamp(knee + thigh)); };
    list.push(["cloth", 0xffffff, lay2(SEAT, 1, 1, false), { low: 0.35, fade: 0, paint: blue(SEAT, 1) }], ["cloth", 0xffffff, lay2(leg.slice(0, 10), 2, 1, true), { low: 0.35, ring: true, fade: 0.1, paint: blue(leg, 2) }], ["cloth", TURNUP, lay2(leg.slice(9), 1, 1, true), { low: 0.3, ring: true, fade: 0 }], lid(lay2(leg.slice(9), 1, 1, true)));
    list.push(["plain", 0xe0b26a, stitch(pocket(put, e), 9, 0.0036, { flat: true, lift: 0.0006 }), { fine: true }]);
    list.push(["plain", 0xe0b26a, stitch(row(10, 0.77, 0.15).map((y) => put(e * (y > 0.71 ? 0.19 : mix(0.157, 0.187, clamp((y - 0.415) / 0.3))) * 0.9, y, mix(0.046, 0.058, clamp(y)), 0.001)), 26, 0.0034, { flat: true, lift: 0.0004 }), { fine: true }]);
  }
  list.push(["plain", 0x3c516e, tube([1, 0.93, 0.87, 0.82].map((y) => put(0, y, 0.108, 0.001)), 0.0022, 4), { ring: true, fine: true }]);
  return [...list, girdle(put, 0.957, 0.99, 0.0075, BROWN), ...frame(put, 0.9735, 0.024, 0.022, BRASS, 0x3a281a)];
}
// Two colours mixed, as a number again.
const tone = (a, b, u) => [16, 8, 0].reduce((s, k) => s + (Math.round(mix((a >> k) & 255, (b >> k) & 255, u)) << k), 0);
// What is black and polished: dark wherever it looks away from the lamp, and where it looks to it the lamp stands in it. wide: how easily.
const LAMP = [-0.8, -0.52, -0.3], mirror = (dark, grey, wide = 0) => (n) => { const v = n[0] * LAMP[0] + n[1] * LAMP[1] + n[2] * LAMP[2]; return tone(tone(dark, grey, soft(clamp((v - 0.62 + wide) / 0.2))), 0xdbe3e6, soft(clamp((v - 0.9 + wide) / 0.06))); };

// ---------- kevlar over them ----------
// run: how far the roll has run down over both legs: until then it lies at the waist. cut: how far the scissors have come, from below: above
// them both legs are still one skirt. Everything in heights of his body.
const TOP = 1.004, HEM = 0.088, CROTCH = 0.79;
// The middle of all of it on the paper.
const MIDDLE = (onPants(0, TOP, 0)[1] + onPants(0, HEM, 0)[1]) / 2;
export const slit = (u) => mix(HEM, CROTCH + 0.012, u);
const skirt = (x, y, z, cut) => {
  const e = x < 0 ? -1 : 1, q = abs(x), open = y > CROTCH ? 1 : soft(clamp((slit(cut) - y) / 0.05)), curl = open * (1 - open) * 4;
  if (q > 0.094 || open === 1) return [x, y, z, 0];
  const k = (1 - open) * clamp((0.094 - q) / 0.05), front = z > 0;
  return [e * mix(q, q < 0.05 ? 0 : 0.045, k), y, mix(z, front ? 0.07 : -0.06, k) + 0.05 * curl * clamp((0.07 - q) / 0.04), k];
};
export function kevlar({ run = 1, cut = 1, flat = 0 }) {
  const list = [], edge = mix(TOP, HEM - 0.01, run), R = run < 1 ? mix(0.05, 0.012, run) : 0.0001, down = flat * (MIDDLE - onPants(0, edge + 0.03, 0)[1]), sink = ([a, b, x, z]) => [a, b + down, x, z], put = ([x, y, z], more = 0) => { const q = max(y, edge), [a, b, c] = skirt(x, q, z, cut); return sink(onPants(a, b, y < edge ? mix(c, 0.1, 0.4) : c, more + 0.004 + 0.006 * clamp((y - 0.9) / 0.05))); };
  for (const e of [-1, 1]) {
    const side = (rows) => (e > 0 ? rows : other(rows)), leg = finer(side(PADS), 2, 1, { ring: true, fn: (p) => put(p) });
    list.push(["cloth", FIELD, finer(side(SEAT), 1, 1, { fn: (p) => put(p) }), { low: 0.35, fade: 0.05 }], ["cloth", FIELD, leg, { low: 0.35, ring: true, fade: 0.16 }], lid(leg));
    list.push(["plain", 0x3d4532, tube(pocket((x, y, z, m) => put([x, y, z], m), e), 0.0026, 4), { ring: true, fine: true }]);
  }
  list.push(...bolt({ w: 0.2, r: R, at: (x) => sink(onPants(x, edge, 0.115, R * 0.8)), turn: run * 11 }));
  return list;
}
// Its belt, and the pouches on both thighs.
export const waist = () => { const put = (x, y, z, more = 0) => onPants(x, y, z, more + 0.0125); return [girdle(put, 0.955, 0.991, 0.0075, WEB), ...frame(put, 0.973, 0.029, 0.0175, CLIP, 0x3a3e3b)]; };
export const pouches = () => [-1, 1].flatMap((e) => {
  const box = (y0, y1, z0, z1, d) => { const r = (y, k, o) => [[z1, 0], [z1, 1], [z0, 1], [z0, 0]].map(([z, u]) => [0.166 + 0.05 * (y - 0.6) + u * d * o - (u ? 0 : 0.012), y, z * (u ? 0.94 : 1) * k]); return [r(y1, 1, 0), r(y1 - 0.006, 1, 1), r(y0 + 0.006, 1, 1), r(y0, 1, 0)]; }, lay3 = (rows) => (e > 0 ? rows : other(rows)).map((q) => q.map(([x, y, z]) => onPants(x, y, z, 0.006)));
  return [["cloth", FIELD, lay3(box(0.598, 0.738, -0.05, 0.05, 0.026)), { low: 0.25 }], ["cloth", SHADY, lay3(box(0.694, 0.752, -0.056, 0.056, 0.034)), { low: 0.25 }]];
});

// ---------- what protects his knees ----------
const RIM = [[-36, 538, 76], [38, 538, 81], [62, 503, 54], [64, 438, 42], [38, 404, 66], [-38, 404, 64], [-62, 438, 42], [-62, 503, 49]], FACE = [[-24, 516, 93], [24, 516, 93], [36, 492, 96], [36, 448, 96], [22, 425, 93], [-22, 425, 93], [-36, 448, 96], [-36, 492, 96]];
const KNEE = 1.12, off = (d) => ([x, y, z]) => [x * KNEE / 1000, 0.47 + ((y - 470) * 1.06) / 1000, z / 1000 + d];
// The middle of both of them on the paper.
export const KNEES = [-1, 1].map((e) => onPants(e * 0.0955, 0.471, 0.09).slice(0, 2));
// One shell for each knee.
export function shells() {
  return [-1, 1].flatMap((e) => { const put = ([x, y, z]) => onPants(e * 0.0955 + x, y, z, 0.01), ring = (l, d, k = 1) => l.map(off(d)).map(([x, y, z]) => put([x * k, 0.47 + (y - 0.47) * k, z])), dark = ring(FACE, 0.012, 0.01);
    return [["shiny", 0xffffff, [dark, ring(FACE, 0.01, 0.9), ring(FACE, 0.006), ring(RIM, 0.012, 0.94), ring(RIM, 0.004), ring(RIM, -0.03, 1)], { ring: true, flip: true, low: 0.12, fade: 0, lit: mirror(0x22272a, 0x4a5357, -0.07) }]]; });
}
// The straps behind them. tight: 0 they lie there spread out.
export function straps({ tight = 1 }) {
  return [-1, 1].flatMap((e) => [[0.413, 0.064], [0.533, 0.078]].map(([y, z]) => { const pts = row(12, -1, 1).map((v) => { const a = v * 1.45, x = mix(v * (v * e > 0 ? 0.142 : 0.09), sin(a) * 0.072, tight), d = mix(0.02, z * 0.2 + cos(a) * z * 0.9, tight); return [x, d]; });
    return ["cloth", WEB, [0.013, -0.013].map((h) => pts.map(([x, d]) => onPants(e * 0.0965 + x, y + h, d, 0.009))), { thick: 0.007 }]; }));
}
// The lamp stands in them: two strokes of light on each, askew, and a spot at the lower edge.
export function gloss() {
  return [-1, 1].flatMap((e) => [[-0.017, 0.0062, 0.036, 0.03, 0xd5e0e6], [0.0, 0.0026, 0.034, 0.03, 0x9fb0b9], [0.026, 0.0034, -0.028, 0.041, 0x7f9099]].map(([x, w, up, low, hex]) => ["plain", hex, [up, (up - low) / 2, -low].map((y, i) => { const k = 0.34 * y; return [-w, w].map((d) => onPants(e * 0.0955 + x + k + d * (i === 1 ? 1 : 0.55), 0.472 + y, 0.109 - 0.45 * max(0, abs(y) - 0.026), 0.0114)); }), { fine: true }]));
}
// A bit of thread that the scissors take with them.
export const thread = () => [["plain", 0x3a4030, tube(through([[-0.012, 0.3], [0.006, 0.325], [-0.004, 0.345], [0.01, 0.37]], 9).map(([x, y]) => onPants(x, y, 0.07, 0.008)), 0.0024, 4), { ring: true, fine: true }]];
// The film over both of them, dull and blue. gone: how far it has been pulled off, from the left to the right: it rolls itself up.
const LEFT = -0.182, LONG = 0.364;
const peel = (u) => LEFT + 0.012 + u * (LONG + 0.02);
export function film({ off: u = 0, fly = 0 }) {
  const n = 40, f = u > 0 ? peel(u) : LEFT - 0.01, R = 0.011 + 0.014 * sqrt(u), bulge = (x, y) => { const q = abs(abs(x) - 0.0955) / 0.066, v = abs(y - 0.471) / 0.074; return 0.064 + 0.05 * soft(clamp((1.08 - max(q, v)) / 0.4)); };
  return [["shiny", 0x6fb6d6, row(6, 0.552, 0.39).map((y, j) => row(n, LEFT, LEFT + LONG).map((x, i) => {
    const d = f - x, z = bulge(d > 0 ? f : x, y), wave = 0.0022 * sin(i * 1.9 + j * 2.3);
    if (d <= 0) return onPants(x + fly * 0.5, y + (i < 1 ? (j - 3) * 0.006 : 0), z, 0.0115 + wave * 0.5);
    const a = d / R, r = R * (1 - 0.028 * a), p = onPants(f - sin(a) * r + fly * 0.62, y + fly * 0.12, z, 0.013 + R - cos(a) * r + wave + fly * 0.35);
    return [p[0], p[1], p[2], p[3] - (1 - cos(a)) * r];
  })), { fade: 0, both: true, thick: 0.0012 }]];
}

// ---------------------------------------------------------------- boots
// The pair stands there as in his bag, the toes to the left and to him.
const FEET = { k: 1.28, y: 0.122, z: 0.2, low: -0.2, yaw: -0.78, pitch: 0.42, x: -0.035 }, stand = stage(FEET);
export const BROWNED = 0x8a5c38;
const BLACK = 0x45413a, RUBBER = 0x3a342d, SOCK = 0xddd0ac, CORD = 0xcfc7a8, LACE = 0xeadcb4;
const LOW = cage(12, [78, 191, -52, 63, 191, -39, 55, 191, -16, 57, 191, 9, 67, 191, 26, 86, 191, 37, 112, 191, 34, 128, 191, 19, 134, 191, -1, 130, 191, -25, 117, 191, -45, 99, 191, -54, 74, 190, -62, 56, 190, -46, 45, 190, -18, 47, 190, 12, 61, 190, 35, 84, 190, 49, 117, 190, 45, 137, 190, 26, 144, 190, 1, 139, 190, -29, 122, 190, -54, 100, 190, -65, 76, 176, -57, 59, 176, -43, 49, 176, -17, 51, 176, 11, 63, 176, 32, 85, 176, 46, 115, 176, 42, 133, 176, 24, 140, 176, 0, 136, 176, -27, 120, 176, -50, 100, 176, -60, 77, 140, -55, 61, 139, -41, 52, 137, -17, 54, 135, 13, 67, 133, 39, 88, 132, 56, 115, 132, 52, 132, 133, 31, 138, 135, 3, 133, 137, -26, 118, 139, -48, 99, 140, -58, 73, 106, -71, 56, 106, -48, 58, 106, 7, 69, 100, 53, 83, 98, 92, 96, 100, 104, 126, 100, 98, 138, 98, 81, 141, 100, 43, 137, 106, -3, 127, 106, -56, 105, 106, -75,
  71, 78, -80, 55, 78, -57, 61, 84, 8, 73, 76, 99, 87, 70, 162, 105, 69, 178, 137, 69, 172, 152, 69, 150, 150, 75, 86, 135, 84, -1, 124, 78, -65, 105, 78, -84, 71, 55, -79, 56, 55, -57, 64, 55, 10, 66, 55, 108, 80, 53, 176, 106, 53, 204, 143, 53, 198, 164, 53, 162, 160, 55, 93, 137, 55, 1, 126, 55, -65, 106, 55, -83, 71, 26, -78, 56, 26, -56, 65, 26, 11, 66, 26, 107, 80, 26, 175, 106, 26, 203, 142, 26, 197, 163, 26, 161, 160, 26, 92, 137, 26, 2, 126, 26, -64, 106, 26, -82]);
const SOLE = cage(12, [72, 37, -74, 58, 37, -52, 67, 37, 14, 68, 37, 104, 81, 37, 171, 106, 37, 199, 141, 37, 193, 161, 37, 158, 156, 37, 90, 135, 37, 5, 126, 37, -60, 106, 37, -78, 69, 33, -87, 52, 33, -65, 57, 33, 5, 60, 33, 116, 77, 33, 186, 106, 33, 214, 146, 33, 207, 169, 33, 170, 168, 33, 99, 143, 33, -6, 129, 33, -74, 106, 33, -92, 70, 0, -84, 54, 0, -61, 60, 0, 7, 63, 0, 112, 79, 0, 181, 106, 0, 209, 144, 0, 203, 166, 0, 167, 164, 0, 96, 140, 0, -3, 127, 0, -70, 106, 0, -88]);
const CUFF = cage(12, [80, 213, -48, 66, 213, -36, 59, 213, -15, 60, 213, 7, 70, 213, 23, 87, 213, 32, 110, 213, 29, 125, 213, 16, 130, 213, -1, 127, 213, -23, 114, 213, -42, 98, 213, -50, 76, 210, -59, 58, 210, -44, 48, 210, -17, 50, 210, 11, 63, 210, 31, 85, 210, 44, 115, 210, 40, 134, 210, 23, 141, 210, 0, 137, 210, -28, 120, 210, -52, 100, 210, -62, 77, 180, -53, 61, 180, -40, 52, 180, -16, 54, 180, 10, 65, 180, 28, 86, 180, 40, 114, 180, 37, 131, 180, 20, 137, 180, -1, 133, 180, -26, 118, 180, -47, 99, 180, -56]);
// The shaft of a high boot, from its edge down over the ankle.
const SHAFT = cage(12, [75, 273, -63, 58, 273, -47, 48, 273, -19, 50, 273, 9, 62, 273, 27, 84, 273, 37, 114, 273, 34, 133, 273, 18, 141, 273, -2, 136, 273, -29, 120, 273, -54, 99, 273, -66, 71, 272, -75, 49, 272, -56, 36, 272, -21, 38, 272, 13, 54, 272, 36, 82, 272, 49, 120, 272, 44, 144, 272, 25, 153, 272, -1, 147, 272, -35, 127, 272, -65, 101, 272, -79, 72, 256, -71, 51, 256, -53, 39, 256, -20, 41, 256, 12, 56, 256, 33, 82, 256, 45, 118, 256, 41, 141, 256, 22, 150, 256, -1, 145, 256, -33, 125, 256, -62, 101, 256, -75, 76, 200, -58, 59, 200, -43, 50, 200, -17, 52, 200, 10, 64, 200, 30, 85, 200, 43, 114, 200, 39, 132, 200, 22, 139, 200, 0, 135, 200, -28, 119, 200, -51, 99, 200, -61, 78, 146, -56, 61, 145, -42, 51, 143, -16, 53, 141, 13, 66, 139, 39, 87, 138, 57, 115, 138, 53, 132, 139, 31, 139, 141, 3, 134, 143, -26, 118, 145, -49, 99, 146, -58, 73, 108, -72, 55, 108, -49, 57, 108, 8, 68, 102, 54, 82, 99, 93, 96, 101, 105, 127, 101, 99, 139, 99, 82, 142, 102, 44, 138, 108, -3, 128, 108, -57, 105, 108, -76]);
// Where it goes over the low boot it is cut short in front.
SHAFT[5] = SHAFT[5].map((p, i) => (i > 2 && i < 9 ? p.map((v, c) => mix(SHAFT[4][i][c], v, 0.42)) : p));
const turned = (e) => (rows) => (e > 0 ? rows : other(rows)), foot = (e, lift = 0) => ([x, y, z], more = 0) => stand([x, y + lift, z], more);
const steps = (l) => (Array.isArray(l) ? l : [l, l]);
// His low boots. lift: how high each of them still hangs, the one behind first.
export function low({ lift = 0 }) { const h = steps(lift); return [-1, 1].map((e, i) => ["leather", BLACK, turned(e)(LOW).map((r) => r.map((p) => foot(e, h[i])(p))), { ring: true, low: 0.35, fade: 0.1 }]); }
export function sole({ lift = 0 }) {
  const h = steps(lift);
  return [-1, 1].flatMap((e, i) => {
    const rows = turned(e)(SOLE).map((r) => r.map((p) => foot(e, h[i])(p, 0.002))), mid = foot(e, h[i])([e * 0.107, 0, 0.06]), seen = rows.map((r) => (e > 0 ? r.slice(3) : r.slice(0, 9)));
    return [["plain", RUBBER, rows, { ring: true, low: 0.25, fade: 0.1, lines: [seen[1], seen[2]] }], ["plain", 0x211d18, [rows[2], rows[2].map(() => mid)], { ring: true, low: 0, fine: true }]];
  });
}
// What he had in them: pale socks and short laces.
const bar = (e, [[x, y, z], [u, v, w]], put, r, hex) => ["plain", hex, tube(row(3).map((t) => put([e * mix(x, u, t), mix(y, v, t), mix(z, w, t) + 0.003 * sin(t * P)], 0.004)), r, 6), { ring: true }];
export function socks({ lift = 0 }) { const h = steps(lift); return [-1, 1].flatMap((e, i) => [["cloth", SOCK, turned(e)(CUFF).map((r) => r.map((p) => foot(e, h[i])(p))), { ring: true, low: 0.4 }], ...[[0.0925, 0.127], [0.12, 0.078], [0.152, 0.053]].map(([y, z], k) => bar(e, [[0.09 - k * 0.003, y, z], [0.131 - k * 0.003, y, z - 0.005]], foot(e, h[i]), 0.0068, LACE))]); }
// The lining out of kevlar: two sleeves that stand in the boots. up: how far above their place.
const inner = (k) => [1, 2, 3, 4, 4].map((n, i) => SHAFT[n].map(([x, y, z]) => [0.098 + (x - 0.098) * k, y - [0.014, 0, 0, 0, 0.034][i], -0.008 + (z + 0.008) * k]));
export function lining({ up = 0 }) {
  return [-1, 1].flatMap((e) => { const put = (p) => stand([p[0], p[1] + up, p[2]]); return [["cloth", 0xffffff, turned(e)(finer(inner(0.88), 2, 1, { ring: true })).map((r) => r.map(put)), { ring: true, low: 0.35, fade: 0.1, paint: (i, j) => ((i + j) % 2 ? 0xe9bf45 : 0xd4a42c) }], ["cloth", 0x3c382f, turned(e)(inner(0.84)).map((r) => r.map(put)), { ring: true, flip: true, low: 0.4 }]]; });
}
// The shafts: open in front until they are laced. laced: how many of the six crossings are done, for the boot in front and the one behind it.
export const HIGH = [0.09, 0.118, 0.148, 0.18, 0.212, 0.244];
const gape = (y, n) => 1 - soft(clamp(n - max(0, (y - 0.1) / 0.0345) + 0.25));
const flap = (r, n) => { const g = gape(r[5][1], n), m = r[5].map((v, c) => (v + r[6][c]) / 2), wide = 1 + 0.16 * g * clamp((r[5][1] - 0.13) / 0.12), at = (q, k) => m.map((v, c) => mix(v, q[c], g * k)), o = ([x, y, z]) => [0.098 + (x - 0.098) * wide, y, -0.008 + (z + 0.008) * wide]; return [at(r[7], 0.95), at(r[7], 1).map((v, c) => mix(r[6][c], v, g)), ...[7, 8, 9, 10, 11, 0, 1, 2, 3, 4].map((i) => r[i]), at(r[4], 1).map((v, c) => mix(r[5][c], v, g)), at(r[4], 0.95)].map(o); };
export function shafts({ laced = 6, up = 0 }) {
  const list = [], all = steps(laced);
  [-1, 1].forEach((e, i) => {
    const put = (p, more = 0) => stand([p[0], p[1] + up, p[2]], more + 0.002), rows = finer(SHAFT, 2, 1, { ring: true }), side = turned(e)(rows.map((r) => flap(r, all[i])));
    list.push(["leather", BLACK, side.map((r) => r.map((p) => put(p))), { low: 0.35, fade: 0.14 }], ["leather", 0x2b2823, turned(e)(rows.slice(1).map((r) => flap(r, all[i]).map(([x, y, z]) => [0.098 + (x - 0.098) * 0.93, y, -0.008 + (z + 0.008) * 0.93]))).map((r) => r.map((p) => put(p, -0.001))), { flip: true, low: 0.35, fine: true }]);
  });
  return list;
}
// Where a lace goes through: left and right of the middle in front.
const hole = (y, n) => { let i = 1; while (i < SHAFT.length - 2 && SHAFT[i + 1][5][1] > y) i++; const a = flap(SHAFT[i], n), b = flap(SHAFT[i + 1], n), t = clamp((SHAFT[i][5][1] - y) / (SHAFT[i][5][1] - SHAFT[i + 1][5][1])), at = (p, q) => p.map((v, c) => mix(v, q[c], t)), l = at(a[13], b[13]), m = at(a[12], b[12]), r = at(a[0], b[0]), s = at(a[1], b[1]); return [mix3(l, m, 0.75), mix3(r, s, 0.75)]; };
const mix3 = (a, b, u) => a.map((v, c) => mix(v, b[c], u));
const holes = (k, n) => (k < 2 ? [[[0.094, [0.0905, 0.121][k], [0.14, 0.086][k]], [0.131, [0.0905, 0.121][k], [0.135, 0.081][k]]]][0] : hole(HIGH[k], n));
export function laces({ laced = 6 }) {
  const list = [], all = steps(laced);
  [-1, 1].forEach((e, i) => { const n = all[i], put = (p, more = 0) => stand(p, more + 0.004); HIGH.forEach((_, k) => { const u = clamp(n - k), [l, r] = holes(k, n), a = e > 0 ? l : [-r[0], r[1], r[2]], b = e > 0 ? r : [-l[0], l[1], l[2]], to = mix3(a, b, max(0.001, u)); list.push(["plain", CORD, tube(row(3).map((t) => { const p = mix3(a, to, t); return put([p[0], p[1], p[2] + 0.004 * sin(t * P)], 0.003); }), u > 0.02 ? 0.0078 : 0.0001, 6), { ring: true }]); }); });
  return list;
}
// His needle goes up the boot in front, from crossing to crossing.
export const lacing = () => HIGH.map((_, k) => { const [l, r] = holes(k, 6); return stand(mix3(l, r, 0.5)).slice(0, 2); });
// The same leather once more, polished: a skin over all of it in which the lamp stands, sharp like in a mirror.
export const TIPS = [-1, 1].map((e) => stand([e * 0.096, 0.086, 0.15]).slice(0, 2));
export function polish() {
  return [-1, 1].flatMap((e) => [["leather", 0xffffff, turned(e)(LOW.slice(3)).map((r) => r.map((p) => foot(e)(p, 0.0012))), { ring: true, low: 0.16, fade: 0, fine: true, lit: mirror(0x37352f, 0x6d6f6c) }], ["leather", 0xffffff, turned(e)(finer(SHAFT, 2, 1, { ring: true }).map((r) => flap(r, 6))).map((r) => r.map((p) => stand(p, 0.0032))), { low: 0.16, fade: 0, fine: true, lit: mirror(0x37352f, 0x6d6f6c) }]]);
}
