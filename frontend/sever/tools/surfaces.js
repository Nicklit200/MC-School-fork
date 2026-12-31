// What the things on the pictures are made of, for tracer.js. Every surface is worked out from the place on the thing itself, so a cut
// through wood shows its rings and a scratch goes around the corner. Lengths: a whole thing is about 1 to 1.5 long.
import { clamp, fbm, lin, mix, noise, rnd, smooth } from "./tracer.js";

const { abs, floor, hypot, sin } = Math;
export const set = (S, c) => { S.r = c[0]; S.g = c[1]; S.b = c[2]; };
export const blend = (S, c, t) => { if (t <= 0) return; if (t > 1) t = 1; S.r += (c[0] - S.r) * t; S.g += (c[1] - S.g) * t; S.b += (c[2] - S.b) * t; };
const RUST = [lin(0x34180c), lin(0x8a4318), lin(0xc4702c)], DUST = lin(0x9a8f7c), SOOT = lin(0x100d0a);

// brush: how close the fine lines lie along each axis. cast: how rough the skin is, rust: how much of it is gone (0 to 1).
export function metal({ hex = 0xb4b9bd, rough = 0.28, shine = 0xf4f5f5, grime = 0x15120e, dirty = 0.8, worn = 0.55, smudge = 0.14, brush = [9, 70, 70], lines = 0.05, cast = 0, grain = 42, rust = 0, tint = null, coat = 0 } = {}) {
  const A = lin(hex), B = lin(shine), G = lin(grime), bump = cast ? (x, y, z) => fbm(x * grain, y * grain, z * grain, 3) : (x, y, z) => noise(x * brush[0], y * brush[1], z * brush[2]), amp = cast ? cast / grain : lines / Math.max(...brush);
  return { shade(S, x, y, z) {
    set(S, A); S.metal = 1; S.rough = rough; S.bump = bump; S.amp = amp; S.coat = coat;
    if (tint) tint(S, x, y, z);
    if (!S.first) return;
    const n = fbm(x * 4.3 + 3, y * 4.3, z * 4.3 + 8, 4), fine = noise(x * 27, y * 27, z * 27);
    S.rough = clamp(rough + n * smudge + fine * smudge * 0.4, 0.05, 0.95);
    if (cast) { const k = 1 + n * 0.35 + fine * 0.16; S.r *= k; S.g *= k; S.b *= k; }
    if (rust) {
      const r = n * 0.95 + fine * 0.28 + S.dirt * 0.26 - S.wear * 0.12;
      if (r > 0.5 - rust * 0.75 + rnd.next() * 0.09) { const t = clamp(0.5 + noise(x * 19, y * 19, z * 19) * 0.9 + fine * 0.5); set(S, RUST[0]); blend(S, RUST[1], t * 1.4); blend(S, RUST[2], (t - 0.55) * 1.6); S.metal = 0; S.rough = 0.92; S.amp = 0.5 / 60; S.bump = (a, b, c) => fbm(a * 60, b * 60, c * 60, 2); S.coat = 0; blend(S, SOOT, S.dirt * 0.5); return; }
    }
    if (S.wear && n > -0.4) { blend(S, B, worn); S.rough *= 0.75; }
    if (S.dirt) { blend(S, G, S.dirt * dirty * clamp(0.75 + n)); S.rough = mix(S.rough, 0.7, S.dirt * dirty * 0.6); }
  } };
}
// Sprayed sheet metal: where it was touched often the steel comes through.
export function paint({ hex, under = 0xb8bcbe, rough = 0.35, coat = 0.8, chips = 0.5, dirty = 0.8, fade = 0.18, grain = 0 }) {
  const A = lin(hex), U = lin(under), bump = (x, y, z) => fbm(x * 34, y * 34, z * 34, 2);
  return { shade(S, x, y, z) {
    set(S, A); S.rough = rough; S.coat = coat; S.bump = bump; S.amp = grain / 34;
    if (!S.first) return;
    const n = fbm(x * 5, y * 5 + 4, z * 5, 4), fine = fbm(x * 31, y * 31, z * 31, 2), k = 1 + n * fade + fine * 0.08;
    S.r *= k; S.g *= k; S.b *= k;
    if ((S.wear && n + fine * 0.8 > 0.3 - chips) || n + fine * 0.7 > 1.02 - chips * 0.55) { set(S, U); S.metal = 1; S.coat = 0; S.rough = 0.38 + fine * 0.1; if (fine > 0.12) { set(S, RUST[1]); S.metal = 0; S.rough = 0.9; } }
    blend(S, SOOT, S.dirt * dirty * clamp(0.7 + n));
    S.coat *= 1 - S.dirt * 0.7;
  } };
}
// Plastic, lacquer, china: one even colour with a shine on it.
export function smoothly({ hex, rough = 0.4, coat = 0.9, dirty = 0.55, fade = 0.08, wear = null, worn = 0.5, spots = 0 }) {
  const A = lin(hex), W = wear && lin(wear);
  return { shade(S, x, y, z) {
    set(S, A); S.rough = rough; S.coat = coat;
    if (!S.first) return;
    const n = fbm(x * 6, y * 6, z * 6 + 5, 3), k = 1 + n * fade;
    S.r *= k; S.g *= k; S.b *= k;
    if (W && S.wear) blend(S, W, worn);
    if (spots && n + noise(x * 40, y * 40, z * 40) * 0.5 > 0.62 - spots * 0.4) blend(S, SOOT, 0.55);
    blend(S, SOOT, S.dirt * dirty * clamp(0.75 + n));
    S.coat *= 1 - S.dirt * 0.5;
  } };
}
// Black rubber never is black: dust lies on it, and its edges are grey.
export function rubber({ hex = 0x1d1e20, dust = 0.13, rough = 0.5, coat = 0.25, grain = 0.12, pale = 0x6d6c69 } = {}) {
  const A = lin(hex), P = lin(pale), bump = (x, y, z) => fbm(x * 52, y * 52, z * 52, 2);
  return { shade(S, x, y, z) {
    set(S, A); S.rough = rough; S.coat = coat; S.bump = bump; S.amp = grain / 52;
    if (!S.first) return;
    const n = fbm(x * 6, y * 6, z * 6, 4);
    if (S.wear) blend(S, P, 0.4);
    const d = dust * clamp(0.5 + n * 1.3) * (0.35 + 0.65 * clamp(S.up));
    blend(S, DUST, d); S.coat *= 1 - clamp(d * 2.4);
    blend(S, SOOT, S.dirt * 0.8);
  } };
}
// Paper, cloth, leather: dull, with fibres.
export function dull({ hex, second = null, dirty = 0.6, fade = 0.2, grain = 0.3, close = 60, pale = null, rough = 0.95, coat = 0 }) {
  const A = lin(hex), B = second && lin(second), W = pale && lin(pale), bump = (x, y, z) => fbm(x * close, y * close, z * close, 2);
  return { shade(S, x, y, z) {
    set(S, A); S.rough = rough; S.coat = coat; S.bump = bump; S.amp = grain / close;
    const n = fbm(x * 7, y * 7, z * 7 + 3, 4), f = noise(x * 70, y * 70, z * 70), k = 1 + n * fade + f * fade * 0.5;
    if (B) blend(S, B, clamp(0.5 + n * 1.4));
    S.r *= k; S.g *= k; S.b *= k;
    if (!S.first) return;
    if (W && S.wear) blend(S, W, 0.55);
    blend(S, SOOT, S.dirt * dirty);
  } };
}
// The grain runs along z. pith: where the middle of the tree was, seen from the middle of the board; knots: [x, z, how large]; end: where
// it is sawn off, there the grain is smooth and one sees the rings.
export function wood({ light, dark, late = dark, rings = 15, pith = [0.1, -0.75], knots = [], fibre = 0.22, pores = 0, curl = 0, rough = 0.55, coat = 0.25, dirty = 0.75, pale = null, grain = 0.35, old = 0, end = 9 }) {
  const A = lin(light), B = lin(dark), L = lin(late), W = pale && lin(pale), K = lin(0x2c170b), bump = (x, y, z) => { const saw = abs(z) > end - 0.02; return saw ? 0.35 * noise(x * 30, y * 8, z) : noise(x * 46, y * 46, z * 3.2) + (pores ? 0.7 * noise(x * 90, y * 90, z * 5) : 0); };
  return { shade(S, x, y, z) {
    let px = x - pith[0], py = y - pith[1], knot = 0;
    for (const [kx, kz, r] of knots) { const d = hypot(x - kx, (z - kz) * 0.55) / r; if (d < 3.4) { const k = Math.exp(-d * d * 0.55); py += k * r * 1.5; if (d < 1) knot = 1 - d * d * d; } }
    const wob = fbm(x * 1.6, y * 1.6, z * 0.75, 3) * 0.16, t = (hypot(px, py) + wob) * rings, year = floor(t), f = t - year, tone = 0.5 + 0.5 * sin(year * 12.9898 + 4), late1 = smooth(0.35, 0.93, f) * (1 - smooth(0.95, 1, f));
    set(S, A);
    blend(S, B, late1 * (0.55 + tone * 0.45));
    const fine = noise(x * 58, y * 58, z * 2.6), broad = fbm(x * 3, y * 3, z * 0.7 + 6, 3);
    if (curl) { const c = sin(z * 34 + fbm(x * 3, y * 3, z * 2, 2) * 7) * 0.5 + 0.5; blend(S, L, c * c * curl); }
    let k = 1 + fine * fibre + broad * 0.28;
    // Dry ends split towards the middle.
    if (abs(z) > end - 0.02) { const a = Math.atan2(py, px); if (abs(noise(a * 2.6 + 9, hypot(px, py) * 2, 3)) < 0.03 + 0.02 * noise(a * 9, hypot(px, py) * 9, 1)) k *= 0.45; k *= 0.92 + 0.1 * fbm(x * 12, y * 12, z, 2); }
    if (pores && noise(x * 95, y * 95, z * 6) > 0.32) k *= 1 - pores;
    S.r *= k; S.g *= k; S.b *= k;
    if (knot) { const c = sin(knot * 26) * 0.5 + 0.5; blend(S, K, clamp(knot * 2) * (0.55 + 0.4 * c)); }
    S.rough = rough; S.coat = coat; S.bump = bump; S.amp = grain / 46;
    if (!S.first) return;
    if (old) blend(S, lin(0x6e675c), old * clamp(0.45 + broad * 1.6 + fine * 0.4));
    if (W && S.wear) blend(S, W, 0.5);
    blend(S, SOOT, S.dirt * dirty);
    S.coat *= 1 - S.dirt;
  } };
}
// Whatever a stone is: tell(S, x, y, z, n, c) gives it its colours. n: a slow noise, c: how near the next crack is.
export function stone({ tell, grain = 0.32, close = 13, dirty = 0.85, rough = 0.85 }) {
  const bump = (x, y, z) => fbm(x * close, y * close, z * close, 4);
  return { shade(S, x, y, z) {
    S.rough = rough; S.bump = bump; S.amp = grain / close;
    const n = fbm(x * 3.1, y * 3.1, z * 3.1, 4);
    tell(S, x, y, z, n);
    if (S.first) blend(S, SOOT, S.dirt * dirty);
  } };
}
export const glass = ({ hex = 0xffffff, haze = 0.08 } = {}) => { const A = lin(hex); return { clean: true, shade(S) { set(S, A); S.thin = 1 - haze; S.rough = 0.4; } }; };
export const light = (hex, power) => { const A = lin(hex); return { clean: true, shade(S) { set(S, A); S.glow = power; } }; };
// A crystal: clear inside, so light comes out of its depth again.
export function crystal({ hex, deep, glint = 0xffffff, rough = 0.12, glowing = 0.16 }) {
  const A = lin(hex), D = lin(deep), W = lin(glint);
  return { shade(S, x, y, z) {
    // Every side of it holds the light in its own way.
    const n = fbm(x * 7, y * 3.5, z * 7, 3), side = noise(S.nx * 2.3 + 5, S.ny * 2.3, S.nz * 2.3 + 9), k = clamp(0.42 + n * 0.8 + side * 1.1 + S.up * 0.2);
    set(S, D); blend(S, A, k);
    S.rough = rough; S.coat = 1;
    if (S.first) { if (S.wear) blend(S, W, 0.6); const f = noise(x * 13 + 4, y * 2.2, z * 13); if (f > 0.34) blend(S, W, (f - 0.34) * 1.3); else if (f < -0.36) blend(S, D, 0.4); blend(S, SOOT, S.dirt * 0.35); }
    if (rnd.next() < glowing) { S.glow = 1.5; S.coat = 0; }
  } };
}
