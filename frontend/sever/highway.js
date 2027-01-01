// The roads of the car: old tarmac between two fields, a yellow double line in the middle of it, white ones at its edges. It is cracked and patched, its
// edges have crumbled away, and there is water on it. Drawn by the shader of the ground in fog.js, on top of what lies there anyway. half: half as wide
// as it is, in metres. roadside/wide.js keeps the grass away from it.
import { tileOf } from "./batch.js";

// The same hills and hollows as in the shader of the ground, reckoned with numbers as short as they are there: where water stands on the picture, water flies
// up when the car goes through it. x: to the right, y: along the road, both in metres, as the shader has them.
const { fround: r, floor } = Math, part = (v) => r(v - floor(v)), step = (a, b, v) => { const u = Math.max(0, Math.min(1, (v - a) / (b - a))); return u * u * (3 - 2 * u); };
function dots(x, y) { const a = part(r(x * r(0.1031))), b = part(r(y * r(0.1127))), d = r(r(a * r(b + r(33.33))) + r(b * r(a + r(33.33)))), p = r(a + d), q = r(b + d); return part(r(r(r(p + q) * q) * 17)); }
function soft(x, y) { const i = floor(x), j = floor(y), u = step(0, 1, x - i), v = step(0, 1, y - j), a = dots(i, j), b = dots(i, j + 1); return a + (dots(i + 1, j) - a) * u + (b + (dots(i + 1, j + 1) - b) * u - a - (dots(i + 1, j) - a) * u) * v; }
// From 0, dry, to 1. It is the same line as "water" below.
export const poolAt = (x, y) => step(0.66, 0.74, soft(x * 0.42 + 9, y * 0.15 + 9) + (soft(x * 2.3, y * 2.3) - 0.5) * 0.1);

export function tarmac({ tar: half, tone = [1, 1, 1] }) {
  const T = half.toFixed(2), layer = tileOf("asphalt").layer + ".";
  return {
    // Where it has given way there are cracks, thin ones in the sun and wide ones where water has got in.
    head: `
      float crack(vec2 p, float w) {
        vec2 q = p + (vec2(soft(p * 2.6), soft(p * 2.6 + 9.)) - .5) * .8 + (vec2(soft(p * 7.), soft(p * 7. + 4.)) - .5) * .16;
        float a = abs(soft(q * vec2(.5, .26) + 7.) - .5), b = abs(soft(q * vec2(2.1, 1.5) + 31.) - .5), c = abs(soft(q * vec2(3.3, 2.5) + 77.) - .5), k = smoothstep(.6, .8, soft(p * vec2(.17, .1) + 3.)), m = smoothstep(.5, .66, soft(p * vec2(.3, .12) + 17.));
        return max(smoothstep(w * .55, 0., a) * m * .8, max(smoothstep(w * 2.4, 0., b), smoothstep(w * 2., 0., c) * .7) * k);
      }`,
    // ax: how far from the middle line, tar: 1 on the tarmac, 0 beside it.
    paint: `
      float ax = abs(vG.x), te = ax + (soft(vG * vec2(1.1, .8) + 2.) - .5) * .9 + (soft(vG * 4.6) - .5) * .34, tar = 1. - smoothstep(${T} - .05, ${T} + .1, te), bank = (1. - smoothstep(${T} + .5, ${T} + 1.7, te)) * (1. - tar);
      col = mix(col, stones * (.62 + n2 * .3), bank * .85);
      if (tar > .001) {
        float old = soft(vG * vec2(.34, .07) + 21.), fine = soft(vG * 11.);
        vec3 top = mix(tileAt(${layer}, vG / 5.), tileAt(${layer}, vG / 11. + .37), .4) * vec3(${tone.map((v) => v.toFixed(3)).join(", ")}) * (.62 + .36 * old + .1 * fine);
        // Mended long ago: a darker piece with a seam of tar around it.
        vec2 cell = vec2(3.4, 9.), q = floor(vG / cell + vec2(.5, 0.)), in2 = abs(fract(vG / cell + vec2(.5, 0.)) - .5) * cell, room = cell * (.22 + .2 * vec2(dots(q + 3.), dots(q + 8.)));
        float piece = step(.72, dots(q)), rim = max(in2.x - room.x, in2.y - room.y);
        top *= 1. - piece * (.26 * smoothstep(.02, -.02, rim) + .42 * smoothstep(.05, .0, abs(rim)));
        // Where the wheels have run for years it is smooth and dark.
        float lane = abs(ax - ${T} * .5) - .82; top *= 1. - .17 * exp(-lane * lane * 9.);
        // The lines, as far as they have not been worn away.
        float worn = smoothstep(.2, .62, soft(vG * vec2(2.4, .5) + 5.) * .7 + fine * .34), yellow = smoothstep(.085, .06, abs(ax - .19)) * (.35 + .65 * worn), white = smoothstep(.085, .06, abs(ax - ${T} + .62)) * (.15 + .6 * worn);
        top = mix(top, vec3(.78, .5, .09) * (.72 + .36 * fine), yellow * .9);
        top = mix(top, vec3(.66, .65, .6) * (.72 + .36 * fine), white * .8);
        // Somebody has braked here.
        float where = floor(vG.y / 46.), skid = step(.52, dots(vec2(where, 4.))), sx = vG.x - (dots(vec2(where, 9.)) - .5) * 6. - (dots(vec2(where, 2.)) - .5) * 1.6 * sin(vG.y * .09), sy = fract(vG.y / 46.);
        top *= 1. - .44 * skid * smoothstep(.14, .07, abs(abs(sx) - .74)) * smoothstep(.2, .3, sy) * smoothstep(.72, .5, sy);
        top *= 1. - .68 * crack(vG, .016);
        float water = smoothstep(.66, .74, soft(vG * vec2(.42, .15) + 9.) + (soft(vG * 2.3) - .5) * .1);
        col = mix(col, top, tar);
        wet = mix(wet * (1. - bank), water, tar);
        tilt = mix(tilt, vec3((soft(vG * 9.) - .5) * .09, 1., (soft(vG * 9. + 40.) - .5) * .09), tar);
      }`,
  };
}
