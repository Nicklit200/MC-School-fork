// Small things of the wood that more than one drawing needs: trunks that are snapped or burnt, young firs, mushrooms, stacks of
// logs, big rocks. Each is drawn where the Batch stands just now.
import { rand } from "./dice.js";
import { kit } from "./props.js";
import { rock } from "./roadside/quarry.js";
import { log } from "./roadside/depot.js";

const { pick, wob } = kit, { sin, cos, min, max } = Math;
const times = (n, draw) => { for (let i = 0; i < n; i++) draw(i, i / max(1, n - 1)); }, both = (draw) => { draw(-1); draw(1); };
export const BARK = 0xd8b89c, WOOD = 0xc8a888;
// A trunk that has been snapped off, high or low, with a crown of splinters.
export function snag(b, h = 1.6, r = 0.2, hex = BARK, inner = 0xf4d8a8) {
  b.shade(r * 4, r * 4, 0.45).lathe("bark", hex, [[r * 1.5, 0], [r * 1.05, 0.2], [r * 0.92, h]], 0, 0, 0, 9);
  times(7, (i) => { const a = i * 0.9, q = r * 0.6; b.rod("wood", inner, sin(a) * q, h - 0.1, cos(a) * q, sin(a) * q * 1.4 + wob(0.08), h + 0.12 + rand() * 0.5, cos(a) * q * 1.4 + wob(0.08), 0.05, 4, 0.008); });
}
// A tree without leaves: dead, or burnt when it is black.
export function bare(b, k = 1, hex = 0xd8ccc0, twigs = 0xe8e0d8) {
  const h = 2.5 * k, lean = wob(0.3);
  b.shade(1.1 * k, 1.1 * k, 0.4).rod("bark", hex, 0, 0, 0, lean, h, 0, 0.17 * k, 7, 0.08 * k).rod("bark", hex, lean, h - 0.02, 0, lean * 2 + wob(0.4), h * 1.75, wob(0.5), 0.08 * k, 6, 0.02);
  times(6, (i) => { const a = i * 1.1 + wob(0.4), y = h * (0.5 + i * 0.13), l = (1.05 - i * 0.1) * k, p = [lean * (y / h) + sin(a) * l, y + l * 0.75, cos(a) * l]; b.rod("bark", hex, lean * min(1, y / h), y, 0, ...p, 0.05 * k, 5, 0.018); if (twigs) b.card("twigs", twigs, p[0] * 0.8, p[1] - 0.5 * k, p[2] * 0.8, 1.2 * k, 1.15 * k, a, { up: 0.5, sway: 0.08, part: [0, 0.35, 1, 1] }); });
}
// Young firs that are too thin for an axe, and what else fills a wood without being in anybody's way.
export const sapling = (b, k, tone = 1) => {
  b.shade(k * 1.3, k * 1.3, 0.35).on({ vary: 0.14 }, () => {
    b.rod("bark", 0xc89c80, 0, 0, 0, 0, 2 * k, 0, 0.05 * k, 5, 0.012);
    times(5, (i) => { const u = i / 5, y = (0.12 + u * 1.5) * k, r = (0.82 - 0.66 * u) * k; times(6, (j) => { const a = j * 1.047 + i * 0.6; b.card("spruce", pick(tone ? [0xa8c898, 0x94b888, 0xb8d4a0] : [0x7f9c80, 0x6c8a70, 0x90a88c]), sin(a) * 0.04, y, cos(a) * 0.04, r * 0.95, r * 1.2, a, { lean: 1.7 - u * 0.45, up: 0.7, sway: 0.1 }); }); });
  });
};
export function mushrooms(b, hex = 0xb8402c) { times(4 + Math.floor(rand() * 4), () => { const x = wob(0.6), z = wob(0.6), h = 0.07 + rand() * 0.09; b.cyl("plain", 0xe8e0cc, x, 0, z, 0.022, h, 6, 0.017).lathe("plain", hex, [[0.075, 0], [0.066, 0.03], [0.03, 0.058], [0, 0.064]], x, h - 0.01, z, 8); }); }
// Logs, cut and stacked between two stakes. l: how long they are, n: how many lie in the lowest row.
export function stack(b, l = 4.4, n = 6, r = 0.19) {
  const w = n * r * 2;
  b.shade(w, l, 0.55);
  for (let j = 0; j < 4; j++) for (let i = 0; i < n - j; i++) log(b, (i - (n - 1 - j) / 2) * r * 2.04 + wob(0.02), r + j * r * 1.76, wob(0.3), l, r * (0.93 + rand() * 0.12));
  both((s) => { for (const z of [-l * 0.32, l * 0.32]) b.rod("bark", BARK, s * (w / 2 + 0.07), 0, z, s * (w / 2 + 0.12), 1.35, z, 0.055, 6); });
}
// A big rock, or several that lie together. tone: 0 grey under moss, 1 bright.
const GREY = [0xb4b0aa, 0xa29e98, 0xc0bcb4];
export function boulder(b, w, h, d, { hex = pick(GREY), moss = 0x8c9a5c, n = 16 } = {}) {
  b.shade(w * 0.95, d * 0.95, 0.55);
  rock(b, 0, 0, 0, w, h, d, { n, hex, top: moss });
}
