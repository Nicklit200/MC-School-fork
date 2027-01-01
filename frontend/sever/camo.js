// The spots of the army, as numbers only: which colour lies where. The pattern goes on for ever, it repeats itself at 1 in both directions.
// The cloth with it is in fabric.js.
const { floor } = Math;
// Soft hills on a grid of so many fields, no two alike.
function hills(w, h, seed) {
  const l = Float32Array.from({ length: w * h }, () => { seed = (seed * 16807 + 11) % 2147483647; return seed / 2147483647; });
  return (u, v) => {
    const x = u * w, y = v * h, i = floor(x), j = floor(y), p = x - i, q = y - j, a = p * p * (3 - 2 * p), b = q * q * (3 - 2 * q), i0 = ((i % w) + w) % w, j0 = (((j % h) + h) % h) * w, i1 = i0 + 1 === w ? 0 : i0 + 1, j1 = j0 + w === w * h ? 0 : j0 + w;
    return (l[j0 + i0] * (1 - a) + l[j0 + i1] * a) * (1 - b) + (l[j1 + i0] * (1 - a) + l[j1 + i1] * a) * b;
  };
}
const across = hills(7, 9, 41), down = hills(7, 9, 97), rough = hills(19, 23, 5), green = hills(7, 10, 1207), earth = hills(7, 11, 733), twig = hills(5, 12, 2221), bare = hills(7, 6, 409);
// Sand, green, earth and black, from the lightest to the darkest.
export const TONES = [0x9c986a, 0x4e6139, 0x644531, 0x20251c];
// What lies at this place: [with the first coat of paint: sand or green, when it is ready].
export function spot(u, v) {
  const r = rough(u, v) - 0.5, x = u + (across(u, v) - 0.5) * 0.15 + r * 0.03, y = v + (down(u, v) - 0.5) * 0.1 - r * 0.026, first = green(x, y) > 0.5 ? 1 : 0, t = twig(x, y);
  return [first, t > 0.46 && t < 0.57 && bare(x, y) > 0.52 ? 3 : earth(x, y) > 0.58 ? 2 : first];
}
