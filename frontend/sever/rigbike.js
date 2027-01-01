// The bicycle as it leans against the wall before him, see lean.js: every thing he has found or made, drawn for somebody who looks at it
// closely. The same measures and colours as the one in the yard, see mounts.js: the nose looks along +z, the chain runs on the right side,
// which is -x, and that is the side he sees. So every place is on this side, or so far up that he looks down on it. Each piece knows where
// it belongs, from where the hand brings it, and how it is looked at best.
import * as T from "three";
import { box, ball } from "./models.js";
import { Shop, V, skin } from "./rigkit.js";
import { HEAD, NECK } from "./lean.js";

const P = Math.PI, { sin, cos, max, min, hypot, atan2, acos } = Math;
const PAINT = 0x3a9a80, CREAM = 0xf0e2bc, GOLD = 0xe8c04a, STEEL = 0xe4e9ea, IRON = 0x9aa4a8, BLACK = 0x25282b, RUBBER = 0x1d1e20, TAN = 0xb48a58, LEATHER = 0x6a3d22, GRIP = 0x55301f, RUST = 0x8a4a2a, WOOD = 0xc9a878;
export const PEDAL = [0, 0.42, -0.05], REAR = [0, 0.4, -0.62], FORE = [0, 0.4, 0.64], ARM = 0.165;
// Where the two legs turn that fold up behind the pedals.
const LEGS = [0, 0.368, -0.14];
const R = 0.362, SEAT = [0, 0.88, -0.226];
const mix = (a, b, u) => a.map((v, i) => v + (b[i] - v) * u), sides = (fn) => { fn(-1); fn(1); };

// ---------- a wheel ----------
// Around the origin, its axle from left to right.
function wheel(b) {
  b.hoop("plain", RUBBER, [0, 0, 0], R, 0.039, { n: 56, k: 12 });
  sides((s) => b.hoop("plain", TAN, [s * 0.0245, 0, 0], R - 0.011, 0.0205, { n: 56, k: 7 }));
  // The tread: short bars across, in two rows.
  for (let i = 0; i < 64; i++) { const a = (i / 64) * 2 * P; b.add("plain", box, 0x2b2c2f, [(i % 2 ? 1 : -1) * 0.011, sin(a) * (R + 0.0375), cos(a) * (R + 0.0375)], [0.024, 0.006, 0.02], [-a + P / 2, (i % 2 ? 1 : -1) * 0.5, 0]); }
  // The rim with its two edges and a stripe of paint.
  b.turned("chrome", STEEL, [[0.327, -0.017], [0.333, -0.019], [0.333, -0.0145], [0.318, -0.012], [0.306, -0.006], [0.306, 0.006], [0.318, 0.012], [0.333, 0.0145], [0.333, 0.019], [0.327, 0.017], [0.311, 0.015], [0.3, 0.008], [0.3, -0.008], [0.311, -0.015], [0.327, -0.017]].reverse(), [0, 0, 0], 64);
  b.hoop("paint", PAINT, [0, 0, 0], 0.3005, 0.0055, { n: 56, k: 6 });
  b.turned("chrome", IRON, [[0, -0.052], [0.013, -0.052], [0.013, -0.036], [0.03, -0.035], [0.03, -0.029], [0.017, -0.024], [0.015, 0], [0.017, 0.024], [0.03, 0.029], [0.03, 0.035], [0.013, 0.036], [0.013, 0.052], [0, 0.052]].reverse(), [0, 0, 0], 20);
  b.turned("chrome", 0x7d878b, [[0, -0.092], [0.0065, -0.092], [0.0065, 0.092], [0, 0.092]].reverse(), [0, 0, 0], 8);
  // Thirty two spokes, each of them leaning to its neighbour, as they are laced.
  for (let i = 0; i < 32; i++) { const s = i % 2 ? 1 : -1, a = (i / 32) * 2 * P, t = a + (i % 4 < 2 ? 0.95 : -0.95); b.rod("chrome", STEEL, [s * 0.032, sin(t) * 0.026, cos(t) * 0.026], [s * 0.004, sin(a) * 0.302, cos(a) * 0.302], 0.0026, { n: 5 }); }
  // Two of them carry a reflector, and there is the valve.
  for (const a of [0.8, 0.8 + P]) b.add("paint", box, 0xe87a1c, [0.012, sin(a) * 0.2, cos(a) * 0.2], [0.008, 0.075, 0.03], [-a, 0, 0]);
  b.rod("chrome", GOLD, [0, 0.3, 0], [0, 0.262, 0], 0.0045, { n: 7 });
}
// What the sun draws of the spokes on the wall behind them. So thin a thing would get lost there, so for the sun they are thicker.
function shade(b) { for (let i = 0; i < 32; i++) { const s = i % 2 ? 1 : -1, a = (i / 32) * 2 * P, t = a + (i % 4 < 2 ? 0.95 : -0.95); b.rod("plain", 0, [s * 0.02, sin(t) * 0.026, cos(t) * 0.026], [s * 0.004, sin(a) * 0.31, cos(a) * 0.31], 0.0052, { n: 4 }); } }

// ---------- the frame ----------
function lug(b, a, c, r, long = 0.05) { const d = V(c).sub(V(a)).normalize().multiplyScalar(long), e = V(a).add(d).toArray(); b.rod("paint", PAINT, a, e, r * 1.24, { r2: r * 1.12, n: 14 }).rod("paint", CREAM, mix(a, e, 0.94), V(e).add(d.multiplyScalar(0.07)).toArray(), r * 1.16, { n: 14 }); }
function frame(b) {
  const down = [0, 0.8, 0.49], top = [0, 0.895, 0.451];
  b.rod("paint", PAINT, PEDAL, down, 0.024, { n: 16 }).rod("paint", PAINT, PEDAL, SEAT, 0.021, { n: 16 }).rod("paint", PAINT, mix(PEDAL, SEAT, 0.95), top, 0.0205, { n: 16 });
  b.rod("paint", PAINT, NECK, HEAD, 0.031, { n: 18 }).rod("chrome", STEEL, mix(NECK, HEAD, -0.03), mix(NECK, HEAD, 0.06), 0.036, { n: 18 }).rod("chrome", STEEL, mix(NECK, HEAD, 0.94), mix(NECK, HEAD, 1.05), 0.036, { n: 18 });
  lug(b, down, PEDAL, 0.026); lug(b, PEDAL, down, 0.026, 0.06); lug(b, PEDAL, SEAT, 0.023, 0.06); lug(b, mix(PEDAL, SEAT, 0.95), top, 0.022); lug(b, top, mix(PEDAL, SEAT, 0.95), 0.022); lug(b, SEAT, PEDAL, 0.023, 0.055);
  sides((s) => {
    const end = [s * 0.066, REAR[1], REAR[2]], knee = [s * 0.05, 0.408, -0.4];
    b.tube("paint", PAINT, [[s * 0.03, 0.418, -0.075], [s * 0.046, 0.414, -0.2], knee, end], 0.0115, { n: 9, seg: 14 }).tube("paint", PAINT, [[s * 0.022, 0.845, -0.222], [s * 0.044, 0.77, -0.285], [s * 0.062, 0.56, -0.478], end], 0.0098, { n: 9, seg: 14 });
    // Where the axle sits: a plate with a slot, open to the back.
    b.add("chrome", box, IRON, [s * 0.066, REAR[1] + 0.012, REAR[2] + 0.006], [0.008, 0.036, 0.052], [0.1, 0, 0]).add("chrome", box, IRON, [s * 0.066, REAR[1] - 0.016, REAR[2] + 0.004], [0.008, 0.013, 0.05]);
  });
  b.rod("paint", PAINT, [-0.03, 0.415, -0.24], [0.03, 0.415, -0.24], 0.008, { n: 8 }).rod("paint", PAINT, [-0.04, 0.755, -0.3], [0.04, 0.755, -0.3], 0.008, { n: 8 });
  b.turned("paint", PAINT, [[0, -0.041], [0.031, -0.041], [0.033, -0.036], [0.033, 0.036], [0.031, 0.041], [0, 0.041]].reverse(), PEDAL, 20).turned("chrome", IRON, [[0, -0.045], [0.022, -0.045], [0.022, 0.045], [0, 0.045]].reverse(), PEDAL, 16);
  b.rod("chrome", IRON, [-0.05, 0.755, -0.3], [-0.036, 0.755, -0.3], 0.0095, { n: 8 });
  // The clamp for the saddle: open, as long as nobody has drawn it tight.
  b.rod("chrome", IRON, mix(PEDAL, SEAT, 0.965), mix(PEDAL, SEAT, 1.02), 0.026, { n: 16 }).add("chrome", box, IRON, [0, 0.878, -0.257], [0.034, 0.026, 0.02], [0.35, 0, 0]);
  // The head carries a small shield, the lower tube a stripe of cream, and rust has eaten where the paint is gone.
  b.add("chrome", ball, GOLD, [0, 0.852, 0.503], [0.032, 0.05, 0.012], [-0.39, 0, 0]);
  sides((s) => b.rod("paint", CREAM, [s * 0.0195, ...mix(PEDAL, down, 0.3).slice(1)], [s * 0.0195, ...mix(PEDAL, down, 0.78).slice(1)], 0.0068, { n: 8 }));
  for (const [a, c, u, r, w] of [[PEDAL, down, 0.16, 0.0245, 0.03], [PEDAL, SEAT, 0.42, 0.0215, 0.022], [mix(PEDAL, SEAT, 0.95), top, 0.3, 0.021, 0.018], [mix(PEDAL, SEAT, 0.95), top, 0.82, 0.021, 0.026]]) { const o = mix(a, c, u), e = mix(a, c, u + w); b.rod("plain", RUST, o, e, r * 1.03, { n: 9 }).rod("plain", 0x6e3820, mix(o, e, 0.2), mix(o, e, 1.35), r * 1.018, { n: 7 }); }
}

// The fork goes with the handlebar: a crown, two blades with a swing forward, and at its head a ring under which it turns.
function fork(b) {
  b.add("paint", box, PAINT, [0, 0.752, 0.51], [0.128, 0.032, 0.046], [-0.39, 0, 0]).rod("chrome", STEEL, [-0.066, 0.754, 0.51], [0.066, 0.754, 0.51], 0.012, { n: 10 });
  sides((s) => {
    b.tube("paint", PAINT, [[s * 0.056, 0.755, 0.51], [s * 0.06, 0.62, 0.563], [s * 0.062, 0.48, 0.61], [s * 0.063, 0.405, 0.655]], 0.0135, { n: 10, seg: 18 }).tube("chrome", STEEL, [[s * 0.0625, 0.47, 0.614], [s * 0.063, 0.43, 0.633], [s * 0.063, 0.404, 0.655]], 0.0142, { n: 10, seg: 8 });
    b.add("chrome", box, IRON, [s * 0.063, 0.399, 0.644], [0.009, 0.034, 0.034]);
  });
}

// ---------- the chain ----------
// It runs around the big ring at the pedals and the small one at the rear wheel. on(u): where a link is, how it is turned.
export const RINGS = { x: -0.061, big: 0.094, small: 0.041 };
const LOOP = (() => {
  const [, fy, fz] = PEDAL, [, by, bz] = REAR, dz = fz - bz, dy = fy - by, D = hypot(dz, dy), t = atan2(dy, dz), k = acos((RINGS.big - RINGS.small) / D), l = Math.sqrt(D * D - (RINGS.big - RINGS.small) ** 2), a = 2 * (P - k) * RINGS.big, c = 2 * k * RINGS.small;
  return { long: a + c + 2 * l, at(u) {
    let q = (((u % 1) + 1) % 1) * this.long;
    const ring = (y, z, r, w) => ({ y: y + sin(w) * r, z: z + cos(w) * r, a: w - P / 2 });
    // Along the top to the back, around the small ring, along the bottom to the front, around the big one.
    if (q < l) { const o = ring(fy, fz, RINGS.big, t + k), e = ring(by, bz, RINGS.small, t + k), v = q / l; return { y: o.y + (e.y - o.y) * v, z: o.z + (e.z - o.z) * v, a: atan2(e.y - o.y, e.z - o.z) }; }
    if ((q -= l) < c) { const o = ring(by, bz, RINGS.small, t + k + q / RINGS.small); return { ...o, a: o.a + P }; }
    if ((q -= c) < l) { const o = ring(by, bz, RINGS.small, t - k), e = ring(fy, fz, RINGS.big, t - k), v = q / l; return { y: o.y + (e.y - o.y) * v - 0.012 * sin(v * P), z: o.z + (e.z - o.z) * v, a: atan2(e.y - o.y, e.z - o.z) }; }
    const o = ring(fy, fz, RINGS.big, t - k + (q - l) / RINGS.big);
    return { ...o, a: o.a + P };
  } };
})();
export const LINKS = 2 * Math.round(LOOP.long / 0.0254 / 2);
// A wheel with teeth, [radius, teeth, holes].
function sprocket(b, r, teeth, holes, x = 0) {
  b.turned("paint", 0xc8d0d2, [[r * (holes ? 0.7 : 0.3), x - 0.0022], [r - 0.004, x - 0.0022], [r - 0.004, x + 0.0022], [r * (holes ? 0.7 : 0.3), x + 0.0022], [r * (holes ? 0.7 : 0.3), x - 0.0022]].reverse(), [0, 0, 0], 36);
  for (let i = 0; i < teeth; i++) { const a = (i / teeth) * 2 * P; b.add("paint", box, 0xbcc5c8, [x, sin(a) * (r - 0.001), cos(a) * (r - 0.001)], [0.0036, 0.011, 0.0075], [P / 2 - a, 0, 0]); }
  for (let i = 0; i < holes; i++) { const a = (i / holes) * 2 * P + 0.3; b.rod("paint", 0xc8d0d2, [x, sin(a) * r * 0.2, cos(a) * r * 0.2], [x, sin(a) * r * 0.74, cos(a) * r * 0.74], 0.0085, { r2: 0.0065, n: 8 }); }
  b.turned("paint", 0x8d979b, [[0, x - 0.007], [r * 0.3, x - 0.005], [r * 0.3, x + 0.005], [0, x + 0.007]].reverse(), [0, 0, 0], 16);
}
// Links that can run: two kinds of them in turn, narrow ones and wide ones.
export function links(mat = skin().paint) {
  const kinds = [0, 1].map((wide) => {
    const b = new Shop(), h = 0.0127, x = wide ? 0.0056 : 0.0036, hex = wide ? 0x9fa9ae : 0xd8e0e2;
    sides((s) => { b.add("paint", box, hex, [s * x, 0, 0], [0.0016, 0.0098, h * 2]); for (const z of [-h, h]) b.turned("paint", hex, [[0, -0.0009], [0.0076, -0.0009], [0.0076, 0.0009], [0, 0.0009]].reverse(), [s * x, 0, z], 9); });
    if (wide) for (const z of [-h, h]) b.turned("paint", 0xf2f5f5, [[0, -0.0078], [0.0034, -0.0078], [0.0034, 0.0078], [0, 0.0078]].reverse(), [0, 0, z], 7);
    const m = b.mesh(), geo = m.children[0].geometry, o = new T.InstancedMesh(geo, mat, LINKS / 2);
    o.frustumCulled = false;
    o.castShadow = false;
    return o;
  });
  const m = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), one = new T.Vector3(1, 1, 1), at = new T.Vector3(), g = new T.Group();
  g.add(...kinds);
  // far: so many links it has gone on.
  g.userData.run = (far) => { for (let i = 0; i < LINKS; i++) { const o = LOOP.at((i + far) / LINKS); kinds[i % 2].setMatrixAt(i >> 1, m.compose(at.set(RINGS.x, o.y, o.z), q.setFromEuler(e.set(-o.a, 0, 0)), one)); } for (const k of kinds) k.instanceMatrix.needsUpdate = true; };
  g.userData.run(0);
  return g;
}

// ---------- the rest ----------
function handlebar(b) {
  const top = [0, 1.075, 0.38], front = [0, 1.098, 0.418];
  b.rod("chrome", STEEL, mix(HEAD, NECK, -0.02), top, 0.0165, { n: 14 }).tube("chrome", STEEL, [mix(HEAD, top, 0.86), top, front], 0.017, { n: 12, seg: 10 }).rod("chrome", IRON, [-0.03, ...front.slice(1)], [0.03, ...front.slice(1)], 0.021, { n: 16 }).add("chrome", ball, STEEL, [0, 1.094, 0.372], [0.026, 0.02, 0.026]);
  sides((s) => {
    b.tube("chrome", STEEL, [[0, ...front.slice(1)], [s * 0.09, 1.108, 0.41], [s * 0.185, 1.138, 0.36], [s * 0.255, 1.136, 0.27], [s * 0.3, 1.122, 0.185]], 0.0118, { n: 11, seg: 34 });
    // Grips with ridges for the fingers.
    const a = [s * 0.262, 1.1345, 0.257], e = [s * 0.312, 1.1185, 0.163];
    b.rod("plain", GRIP, a, e, 0.0185, { n: 14 }).rod("plain", 0x3a2015, mix(a, e, -0.05), mix(a, e, 0.05), 0.0235, { n: 14 }).rod("plain", 0x3a2015, mix(a, e, 0.94), mix(a, e, 1.05), 0.0225, { n: 14 });
    for (let i = 0; i < 6; i++) b.rod("plain", 0x6a402a, mix(a, e, 0.16 + i * 0.125), mix(a, e, 0.2 + i * 0.125), 0.0202, { n: 14 });
    // The levers of the brakes, and their wires in a bow down to the fork.
    b.tube("chrome", STEEL, [[s * 0.226, 1.13, 0.318], [s * 0.262, 1.108, 0.31], [s * 0.318, 1.09, 0.226]], 0.0055, { n: 7, seg: 12 }).rod("chrome", IRON, [s * 0.212, 1.139, 0.32], [s * 0.226, 1.139, 0.302], 0.0175, { n: 12 });
  });
  b.tube("plain", 0x1c1d20, [[-0.214, 1.132, 0.324], [-0.16, 1.13, 0.47], [-0.06, 1.02, 0.545], [-0.012, 0.87, 0.55], [-0.006, 0.79, 0.545]], 0.0042, { n: 6, seg: 30 });
  b.tube("plain", 0x1c1d20, [[0.214, 1.132, 0.324], [0.17, 1.15, 0.45], [0.075, 1.05, 0.52], [0.036, 0.93, 0.47], [0.026, 0.89, 0.38]], 0.0042, { n: 6, seg: 30 });
  // The bell with its small lever.
  b.lathe("chrome", GOLD, [[0, 0.03], [0.012, 0.0295], [0.024, 0.024], [0.0315, 0.013], [0.033, 0], [0, 0]], [0.125, 1.142, 0.398], [0.1, 0, -0.2], 24).lathe("chrome", IRON, [[0, 0.004], [0.034, 0.004], [0.034, -0.004], [0.02, -0.014], [0, -0.014]], [0.125, 1.138, 0.398], [0.1, 0, -0.2], 20).add("chrome", ball, STEEL, [0.1255, 1.172, 0.4], [0.009, 0.007, 0.009]).tube("chrome", STEEL, [[0.14, 1.136, 0.375], [0.158, 1.14, 0.352], [0.166, 1.142, 0.33]], 0.004, { n: 6, seg: 8 });
}
// Leather over a shape that is wide at the back and narrow in front, on two springs.
function saddle(b) {
  b.rod("chrome", STEEL, mix(PEDAL, SEAT, 0.9), [0, 0.972, -0.255], 0.0128, { n: 14 });
  const N = 20, rings = [], low = [], wide = (u) => 0.021 + 0.018 * min(1, u * 3) + 0.07 * max(0, (u - 0.36) / 0.64) ** 1.5 * (u > 0.93 ? 1 - (u - 0.93) * 2.4 : 1);
  for (let i = 0; i <= 18; i++) {
    const u = i / 18, z = -0.05 - u * 0.29, w = wide(u) * (i ? 1 : 0.55), y = 1.002 - 0.016 * sin(u * P) + 0.018 * u * u + (i ? 0 : -0.012), h = 0.03 + 0.016 * u, ring = [];
    for (let j = 0; j < N; j++) { const a = (j / N) * 2 * P, c = cos(a), q = sin(a); ring.push([Math.sign(c) * Math.abs(c) ** 0.8 * w, y + (q > 0 ? q ** 0.9 * h * 0.62 : q * h * (0.9 + 0.3 * sin(u * P))), z]); }
    rings.push(ring);
    low.push([w, y - 0.004, z]);
  }
  b.skinned("leather", LEATHER, rings);
  // A seam along the edge, copper rivets at both ends.
  sides((s) => b.tube("plain", 0x3a2013, low.filter((_, i) => i % 2 === 0).map(([w, y, z]) => [s * w * 1.012, y, z]), 0.0032, { n: 5, seg: 30 }));
  for (const [x, z, y] of [[-0.066, -0.318, 1.03], [-0.034, -0.326, 1.037], [0, -0.328, 1.04], [0.034, -0.326, 1.037], [0.066, -0.318, 1.03], [-0.012, -0.066, 1.019], [0.012, -0.066, 1.019]]) b.add("chrome", ball, 0xd08a50, [x, y, z], [0.012, 0.007, 0.012]);
  sides((s) => {
    // Coils under the wide part, a rail to the front.
    const coil = Array.from({ length: 61 }, (_, i) => { const a = (i / 60) * 2 * P * 5; return [s * 0.052 + cos(a) * 0.0155, 0.945 + (i / 60) * 0.052, -0.298 + sin(a) * 0.0155]; });
    b.tube("chrome", STEEL, coil, 0.0034, { n: 6, seg: 110 }).tube("chrome", IRON, [[s * 0.052, 0.944, -0.3], [s * 0.034, 0.944, -0.25], [s * 0.02, 0.958, -0.16], [s * 0.012, 0.984, -0.07]], 0.005, { n: 7, seg: 20 });
  });
  b.rod("chrome", IRON, [-0.055, 0.944, -0.255], [0.055, 0.944, -0.255], 0.008, { n: 8 }).add("chrome", box, IRON, [0, 0.955, -0.253], [0.036, 0.03, 0.036]);
}
// Around the axle at the origin: one crank up, one down, each with its pedal. They come from both sides, so each is drawn alone.
function crank(b, s) {
  b.turned("chrome", IRON, [[0, 0], [0.011, 0], [0.011, 0.1], [0, 0.1]].map(([r, x]) => [r, s * x]).sort((v, w) => w[1] - v[1]), [0, 0, 0], 12);
  {
    const x = s * 0.092, y = -s * ARM;
    b.rod("chrome", STEEL, [x, 0, 0], [s * 0.1, y, 0], 0.0135, { r2: 0.01, n: 12 }).turned("chrome", STEEL, [[0, -0.013], [0.021, -0.012], [0.021, 0.012], [0, 0.013]].reverse(), [x, 0, 0], 18).turned("chrome", STEEL, [[0, -0.009], [0.0155, -0.008], [0.0155, 0.008], [0, 0.009]].reverse(), [s * 0.1, y, 0], 14).turned("chrome", GOLD, [[0, -0.004], [0.009, -0.003], [0.009, 0.003], [0, 0.004]].reverse(), [x + s * 0.0135, 0, 0], 10);
    b.turned("chrome", IRON, [[0, -0.05], [0.0065, -0.05], [0.0065, 0.05], [0, 0.05]].reverse(), [s * 0.155, y, 0], 8);
    for (const z of [-0.036, 0.036]) b.add("plain", box, 0x222426, [s * 0.162, y, z], [0.098, 0.026, 0.024]).add("plain", box, 0x33363a, [s * 0.162, y + 0.0135, z], [0.086, 0.004, 0.016]).add("plain", box, 0x33363a, [s * 0.162, y - 0.0135, z], [0.086, 0.004, 0.016]);
    for (const u of [0.115, 0.209]) b.add("chrome", box, STEEL, [s * u, y, 0], [0.005, 0.021, 0.098]);
    for (const z of [-0.0505, 0.0505]) b.add("paint", box, 0xe8831c, [s * 0.162, y, z], [0.05, 0.013, 0.005]);
  }
}
// The rack with its box of boards, a strap over it, and a bag on each side.
function carrier(b) {
  const at = [0, 0.82, -0.72];
  sides((s) => { b.rod("chrome", 0x4d565a, [s * 0.07, REAR[1] + 0.02, REAR[2] - 0.006], [s * 0.165, 0.79, -0.7], 0.0075, { n: 8 }).rod("chrome", 0x4d565a, [s * 0.07, REAR[1] + 0.02, REAR[2] - 0.006], [s * 0.165, 0.79, -0.88], 0.0075, { n: 8 }).rod("chrome", 0x4d565a, [s * 0.165, 0.795, -0.46], [s * 0.165, 0.795, -0.97], 0.0085, { n: 8 }).tube("chrome", 0x4d565a, [[s * 0.165, 0.795, -0.47], [s * 0.1, 0.795, -0.41], [s * 0.026, 0.8, -0.285]], 0.0075, { n: 8, seg: 12 }); });
  for (const z of [-0.5, -0.72, -0.94]) b.rod("chrome", 0x4d565a, [-0.165, 0.795, z], [0.165, 0.795, z], 0.0075, { n: 8 });
  // Three boards to each side, not one like the other.
  const tone = [0xf4d29c, 0xe6c088, 0xffdcaa, 0xeac892];
  for (let i = 0; i < 3; i++) { const y = 0.865 + i * 0.107; for (const z of [-1, 1]) b.add("wood", box, tone[(i + (z > 0 ? 1 : 0)) % 4], [0, y, at[2] + z * 0.238], [0.548, 0.099, 0.02], [0, 0, (i - 1) * 0.004]); for (const x of [-1, 1]) b.add("wood", box, tone[(i + (x > 0 ? 2 : 3)) % 4], [x * 0.272, y, at[2]], [0.02, 0.099, 0.46], [0, 0, 0]); }
  b.add("wood", box, 0x8a6a44, [0, 0.818, at[2]], [0.54, 0.016, 0.46]);
  for (let i = 0; i < 4; i++) b.add("wood", box, tone[(i * 3 + 1) % 4], [0, 1.193, at[2] - 0.197 + i * 0.131], [0.6, 0.026, 0.125], [0, (i - 1.5) * 0.004, 0]);
  // Iron at the corners, nails, two straps with their buckles.
  for (const x of [-1, 1]) for (const z of [-1, 1]) { b.add("chrome", box, 0x5a6468, [x * 0.2815, 0.99, at[2] + z * 0.2], [0.006, 0.33, 0.07]).add("chrome", box, 0x5a6468, [x * 0.247, 0.99, at[2] + z * 0.248], [0.07, 0.33, 0.006]); for (let i = 0; i < 3; i++) b.add("chrome", ball, 0xb8c0c2, [x * 0.247, 0.875 + i * 0.107, at[2] + z * 0.252], [0.013, 0.013, 0.006]).add("chrome", ball, 0xb8c0c2, [x * 0.283, 0.875 + i * 0.107, at[2] + z * 0.2], [0.006, 0.013, 0.013]); }
  for (const x of [-0.13, 0.13]) { b.add("plain", box, 0x5a3324, [x, 1.21, at[2]], [0.042, 0.007, 0.51]); for (const z of [-1, 1]) b.add("plain", box, 0x5a3324, [x, 1.1, at[2] + z * 0.2515], [0.042, 0.225, 0.007]); b.add("chrome", box, GOLD, [x, 1.09, at[2] - 0.257], [0.058, 0.042, 0.006]).add("plain", box, 0x5a3324, [x, 1.09, at[2] - 0.26], [0.034, 0.02, 0.006]); }
  // A red eye at the back.
  b.lathe("chrome", STEEL, [[0, 0], [0.034, 0], [0.034, 0.012], [0, 0.012]], [0, 0.9, -0.978], [-P / 2, 0, 0], 20).lathe("paint", 0xe03a20, [[0.03, 0.01], [0.026, 0.02], [0.012, 0.026], [0, 0.027]], [0, 0.9, -0.978], [-P / 2, 0, 0], 20);
  // The bags of canvas, each with a flap.
  sides((s) => {
    const x = s * 0.238;
    b.add("canvas", box, 0xc8c894, [x, 0.6, -0.72], [0.115, 0.31, 0.37]).add("canvas", box, 0xdedca8, [x + s * 0.008, 0.71, -0.72], [0.125, 0.12, 0.39]);
    for (const z of [-0.82, -0.62]) b.add("plain", box, 0x5a3324, [x + s * 0.074, 0.655, z], [0.006, 0.2, 0.03]).add("chrome", box, GOLD, [x + s * 0.078, 0.625, z], [0.005, 0.03, 0.042]);
  });
}
// A sheet over a wheel, curved to both sides. from, to: which part of it, 0 looks forward, a quarter up.
function guard(b, [x, y, z], from, to, hex = PAINT) {
  const n = 26, r = R + 0.058, rings = [], line = [];
  for (let i = 0; i <= n; i++) { const a = from + ((to - from) * i) / n, w = 0.043 * (i === 0 || i === n ? 0.7 : 1), ring = []; for (let j = 0; j <= 6; j++) { const u = (j / 6) * 2 - 1, q = r - 0.02 * u * u; ring.push([x + u * w, y + sin(a) * q, z + cos(a) * q]); } for (let j = 6; j >= 0; j--) { const u = (j / 6) * 2 - 1, q = r - 0.004 - 0.02 * u * u; ring.push([x + u * w * 0.94, y + sin(a) * q, z + cos(a) * q]); } rings.push(ring); if (i % 2 === 0) line.push([x, y + sin(a) * (r + 0.0004), z + cos(a) * (r + 0.0004)]); }
  b.skinned("paint", hex, rings).tube("paint", CREAM, line, 0.0045, { n: 5, seg: 40 });
}
const stay = (b, [x, y, z], a) => sides((s) => b.rod("chrome", IRON, [s * 0.068, y, z], [s * 0.042, y + sin(a) * (R + 0.046), z + cos(a) * (R + 0.046)], 0.0032, { n: 5 }));
const metal = [
  (b) => { guard(b, REAR, 0.5, 2.95); stay(b, REAR, 2.6); stay(b, REAR, 1.85); },
  (b) => { guard(b, FORE, 0.42, 2.45); stay(b, FORE, 0.75); stay(b, FORE, 2.2); },
  // The case over the chain.
  (b) => { const x = RINGS.x - 0.02; b.skinned("paint", PAINT, [0, 1].map((k) => { const out = []; for (let i = 0; i <= 12; i++) { const a = P * 0.42 + (i / 12) * P * 0.62; out.push([x - k * 0.012, REAR[1] + sin(a) * 0.066, REAR[2] + cos(a) * 0.066]); } for (let i = 0; i <= 14; i++) { const a = -P * 0.1 + P * 0.55 * (i / 14); out.unshift([x - k * 0.012, PEDAL[1] + sin(a) * 0.122, PEDAL[2] + cos(a) * 0.122]); } return k ? out : out; })); b.tube("paint", CREAM, [[x - 0.013, 0.502, -0.09], [x - 0.013, 0.488, -0.33], [x - 0.013, 0.452, -0.6]], 0.0055, { n: 6, seg: 16 }); },
  // Two legs to stand on, for wherever there is no wall. They are folded up under the stays, drawn around the axle on which they turn.
  (b) => {
    b.add("chrome", box, IRON, [0, 0.012, 0.002], [0.088, 0.01, 0.062]).turned("chrome", 0x7d878b, [[0, -0.05], [0.0085, -0.05], [0.0085, 0.05], [0, 0.05]].reverse(), [0, 0, 0], 12);
    sides((s) => b.tube("chrome", STEEL, [[s * 0.046, 0, 0], [s * 0.066, -0.012, -0.05], [s * 0.084, -0.034, -0.2], [s * 0.112, -0.036, -0.335]], 0.0092, { n: 9, seg: 20 }).rod("plain", 0x26282a, [s * 0.108, -0.036, -0.315], [s * 0.118, -0.036, -0.362], 0.0135, { n: 10 }));
    // The spring that holds them up there.
    b.tube("chrome", 0xc8b070, Array.from({ length: 41 }, (_, i) => { const a = (i / 40) * 2 * P * 8; return [-0.034 + cos(a) * 0.006, -0.008 - (i / 40) * 0.012 + sin(a) * 0.006, -0.012 - (i / 40) * 0.085]; }), 0.0016, { n: 4, seg: 90 });
  },
  // The lamp in front.
  (b) => { const c = [0, 0.985, 0.525]; b.lathe("chrome", STEEL, [[0, -0.052], [0.018, -0.05], [0.036, -0.034], [0.05, -0.004], [0.054, 0.018], [0.054, 0.026], [0.05, 0.03], [0.05, 0.026], [0.045, 0.02]], c, [P / 2, 0, 0], 32).lathe("lens", 0xfff0c8, [[0.049, 0.026], [0.04, 0.034], [0.02, 0.04], [0, 0.041]], c, [P / 2, 0, 0], 28).tube("chrome", IRON, [[0, 0.95, 0.52], [0, 0.93, 0.5], [0, 0.915, 0.462]], 0.009, { n: 8, seg: 10 }); },
];
// Where the nuts go, all of them from his side: the rear axle, the front one, the crown of the fork and the bridge between the stays, then the
// clamp of the saddle: see SPOTS in rig.js. The last numbers: from where one sees it best, see below.
const nuts = [[-0.094, ...REAR.slice(1), 8, 0.14], [-0.09, ...FORE.slice(1), 20, 0.12, true], [-0.079, 0.754, 0.51, 24, 0.26, true], [-0.062, 0.755, -0.3, -12, 0.34], [-0.03, 0.878, -0.262, -16, 0.36]];
// Around the tubes of the frame first, and around the grips as soon as there is a handlebar, see AFTER in rig.js.
const grip = (s) => [[s * 0.268, 1.1335, 0.246], [s * 0.306, 1.1205, 0.174], 0.0205], strut = (s) => { const a = [s * 0.044, 0.77, -0.285], c = [s * 0.062, 0.56, -0.478]; return [mix(a, c, 0.3), mix(a, c, 0.62), 0.0112]; };
const LOWER = [0, 0.8, 0.49], UPPER = [mix(PEDAL, SEAT, 0.95), [0, 0.895, 0.451]], BLADE = [[-0.0595, 0.64, 0.556], [-0.0622, 0.5, 0.604]];
// Where the tape goes and from where one sees it best: eight times around the worn tubes, then around both grips. The last of the eight goes
// around the fork, and turns with it.
const tapes = [
  [mix(PEDAL, LOWER, 0.42), mix(PEDAL, LOWER, 0.6), 0.0245, 16], [mix(PEDAL, SEAT, 0.6), mix(PEDAL, SEAT, 0.76), 0.0215, -6], [mix(...UPPER, 0.4), mix(...UPPER, 0.56), 0.0215, 14], [mix(PEDAL, LOWER, 0.24), mix(PEDAL, LOWER, 0.37), 0.0245, 12],
  [mix(PEDAL, SEAT, 0.26), mix(PEDAL, SEAT, 0.42), 0.0215, -4], [mix(...UPPER, 0.72), mix(...UPPER, 0.86), 0.0215, 20], [...strut(-1), -16], [...BLADE, 0.0142, 24, true], [...grip(-1), 30, true], [...grip(1), 16, true],
];

// ---------- the pieces ----------
// k: which thing, at: what it turns around, and where one looks at it, see: [from where his eye looks at it: 0 straight on, then to the side on
// which the front wheel is, and to the other one below zero, how high one looks down, how much closer], from: from where it comes, how: what
// his thumb does: push it in, or turn it until it is tight. local: it is drawn around its own middle, all the others where they are on the
// finished bicycle. turns: it goes with the front wheel. fork: what of it does. wind: what the tape goes around, from here to there, and how
// thick that is. big: how long it is, for his hand.
const D = P / 180, side = (n) => n * D;
// It stands on the ground itself. The middle of the picture is a little above its own: one wants to see what hangs over it.
export const LIFT = 0, MID = [0, 0.68, 0];
export const BIKE = {
  leans: true, lift: LIFT, mid: MID, wide: 1.0, high: 1.46,
  pieces: [
    { k: "bikeframe", big: 1.2, at: [0, 0.66, 0.02], see: [side(18), 0.16, 1.06], from: [0, 0.5, 0], how: "push", way: [0, 1], sound: "frame", draw: frame, fork },
    { k: "wheel", big: 0.8, at: REAR, see: [side(-4), 0.14, 1.28], from: [0, -0.32, -0.1], how: "push", way: [0, -1], sound: "wheel", spin: true, local: true, draw: wheel, shade },
    { k: "wheel", big: 0.8, at: FORE, see: [side(26), 0.14, 1.28], from: [0, -0.32, 0.06], how: "push", way: [0, -1], sound: "wheel", spin: true, local: true, turns: true, draw: wheel, shade },
    { k: "chain", big: 0.86, at: [RINGS.x, 0.41, -0.33], see: [side(4), 0.1, 1.7], from: [-0.26, 0.1, 0], how: "hold", sound: "chain", chain: true },
    { k: "bikebar", big: 0.66, at: [0, 1.07, 0.38], see: [side(34), 0.34, 1.5], from: [0, 0.3, -0.12], how: "push", way: [0, 1], sound: "bar", turns: true, draw: handlebar },
    { k: "bikeseat", big: 0.34, at: [0, 0.97, -0.2], see: [side(-18), 0.36, 1.6], from: [0, 0.28, -0.1], how: "push", way: [0, 1], sound: "seat", draw: saddle },
    { k: "pedals", big: 0.44, at: PEDAL, see: [side(10), 0.12, 1.7], from: [-0.3, 0, 0], how: "hold", sound: "pedal", crank: true, halves: [(b) => crank(b, -1), (b) => crank(b, 1)] },
    { k: "carrier", big: 0.66, at: [0, 0.9, -0.71], see: [side(-32), 0.32, 1.25], from: [-0.06, 0.5, -0.1], how: "push", way: [0, 1], sound: "wood", draw: carrier },
    ...nuts.map(([x, y, z, from, down, turns]) => ({ k: "bolts", at: [x, y, z], see: [side(from), down, 2.5], from: [-0.24, 0, 0], sound: "nut", nut: -1, small: true, local: true, big: 0.06, turns, draw: (b) => b.nut([0, 0, 0], -1) })),
    ...tapes.map(([a, c, r, from, turns], i) => ({ k: "tape", at: mix(a, c, 0.5), see: [side(from), i > 7 ? 0.42 : 0.16, 1.9], from: [-0.06, 0.2, 0.06], sound: "tape", wind: [a, c, r], small: true, local: true, big: 0.12, turns, draw: (b) => b.wound(a.map((v, j) => v - mix(a, c, 0.5)[j]), c.map((v, j) => v - mix(a, c, 0.5)[j]), r) })),
    ...metal.map((draw, i) => ({ k: "ingot", at: [[0, 0.72, -0.72], [0, 0.72, 0.66], [RINGS.x, 0.47, -0.33], LEGS, [0, 0.98, 0.53]][i], see: [side([-14, 26, 2, -10, 44][i]), [0.24, 0.2, 0.1, 0.02, 0.14][i], [1.3, 1.3, 1.6, 1.8, 2][i]], from: [[0, 0.3, -0.16], [0, 0.3, 0.16], [-0.3, 0, 0], [-0.16, -0.14, -0.04], [0, 0.06, 0.34]][i], sound: "iron", turns: i === 1 || i === 4, local: i === 3, legs: i === 3, lamp: i === 4, big: [0.72, 0.72, 0.66, 0.36, 0.14][i], draw, whole: true })),
  ],
};
// The chain with the two rings it runs over: { g, front, back, links }. front turns with the pedals, back with the wheel.
export function chainset() {
  const g = new T.Group(), ring = (r, teeth, holes, at) => { const b = new Shop(), h = new T.Group(); sprocket(b, r, teeth, holes); b.mesh(h, { cast: false }); h.position.set(RINGS.x, at[1], at[2]); g.add(h); return h; };
  const front = ring(RINGS.big, 30, 5, PEDAL), back = ring(RINGS.small, 13, 0, REAR), run = links();
  g.add(run);
  return { g, front, back, run: run.userData.run };
}
