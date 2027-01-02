// Tools and bottles as they are painted for the windows, see pictures.js: whatever he looks at all day, on his buttons and in every box.
import { E, PI, T, abs, ball, block, box, cos, curve, dice, drum, fbm, hex, hoop, hypot, lathe, max, min, noise, pipe, sin, skin, slab, thread, torus } from "./forms.js";
import { blend, dull, glass, metal, paint, rubber, set, smoothly, wood } from "./surfaces.js";
import { clamp, lin, mix, rnd, smooth } from "./tracer.js";
import { BRASS, BRIGHT, DARK, STEEL } from "./smallthings.js";

const water = (hexa, deep, light = 0.3) => ({ shade(S, x, y, z) { const n = fbm(x * 3, y * 3, z * 3, 3); set(S, lin(hexa)); blend(S, lin(deep), clamp(0.35 - y * 0.5 + n * 0.8)); S.coat = 1; S.rough = 0.25; if (rnd.next() < light) { S.glow = 0.9; S.coat = 0; } } });
export const GEAR = {
  // A long blade, dark from the forge and bright where it was ground, a wooden grip with rivets.
  machete: { turn: [0.16, 0.22, -0.78], draw(s) {
    // The back is straight, the edge has a belly and runs up to the point.
    const back = (t) => -0.095 + 0.012 * sin(t * PI), edge = (t) => mix(0.1 + 0.095 * sin(min(1, t * 1.1) * PI * 0.6) ** 1.5, back(t) + 0.012, smooth(0.8, 1, t) ** 1.6), BLADE = { shade(S, x, y, z) {
      const t = clamp((y + 0.1) / 1.34), k = (x + 0.02 - back(t)) / max(0.02, edge(t) - back(t)), n = fbm(x * 7, y * 5, z * 7, 4), line = noise(x * 90, y * 5, 1);
      set(S, lin(0x757c82)); S.metal = 1; S.rough = 0.42 + n * 0.16; const g = 1 + n * 0.5 + line * 0.14; S.r *= g; S.g *= g; S.b *= g;
      if (k > 0.7) { set(S, lin(0xe4e9ec)); S.rough = 0.16 + abs(line) * 0.1; }
      S.bump = (a, b, c) => noise(a * 80, b * 5, c * 80); S.amp = 0.0009; if (S.first) { if (S.wear) blend(S, lin(0xf6f8f8), 0.7); if (n > 0.34 && k < 0.7) { blend(S, lin(0x7a4320), 0.7); S.metal = 0.25; S.rough = 0.85; } blend(S, lin(0x0c0a08), S.dirt * 0.7); }
    } };
    s.add(BLADE, skin(220, 24, (u, v) => { const k = v < 0.5 ? v * 2 : 2 - v * 2, side = v < 0.5 ? 1 : -1, x = mix(back(u), edge(u), k), thick = v === 0 || v === 0.5 || v === 1 ? 0 : 0.02 * (k < 0.7 ? 1 : 1 - (k - 0.7) / 0.3) * (1 - 0.6 * smooth(0.85, 1, u)); return [x - 0.02, -0.1 + u * 1.34, side * thick]; }, { round: true }));
    const W = wood({ light: 0x8a5a34, dark: 0x4a2812, rings: 30, end: 9, coat: 0.4 });
    for (const z of [-1, 1]) s.add(W, block(0.17, 0.5, 0.055, 0.024, 26, ([x, y, q]) => [x + 0.022 * cos(y * 12) + (y < -0.18 ? 0.05 * ((-0.18 - y) / 0.07) : 0), y, q * (1 - 0.25 * (abs(x) / 0.085) ** 2)]), [-0.0, -0.36, z * 0.034]);
    for (const y of [-0.18, -0.35, -0.52]) for (const z of [-1, 1]) s.add(BRASS, drum(0.022, 0.012, { n: 28 }), [0, y, z * 0.063], 1, [E, 0, 0]);
    s.add(dull({ hex: 0x9a2a1c, fade: 0.25 }), pipe([[0.03, -0.58, 0.05], [0.12, -0.7, 0.06], [0.04, -0.84, 0.02], [-0.08, -0.72, -0.05], [0.0, -0.58, -0.05]], 0.015, { n: 80, m: 10 }));
  } },
  // The knife of the army: dark steel with a clipped point and a saw along its back, bright where it was ground, a guard across, and a grip of leather rings
  // with a few turns of green cord around it.
  armyknife: { turn: [0.18, 0.3, -0.74], draw(s) {
    const L = 1.06, back = (t) => mix(-0.128, 0.034, smooth(0.6, 1.02, t) ** 1.05), edge = (t) => mix(0.136 + 0.02 * sin(min(1, t * 1.2) * PI), 0.036, smooth(0.6, 1, t) ** 2.1);
    const BLADE = { shade(S, x, y, z) {
      const t = clamp((y - 0.06) / L), b = back(t), k = (x - b) / max(0.02, edge(t) - b), n = fbm(x * 7, y * 5, z * 7, 4), line = noise(x * 90, y * 5, 1);
      set(S, lin(0x4a545b)); S.metal = 1; S.rough = 0.36 + n * 0.14; const g = 1 + n * 0.42 + line * 0.12; S.r *= g; S.g *= g; S.b *= g;
      if (k > 0.7) { set(S, lin(0xe8edf0)); S.rough = 0.14 + abs(line) * 0.1; }
      S.bump = (a, c, d) => noise(a * 80, c * 5, d * 80); S.amp = 0.0008; if (S.first) { if (S.wear) blend(S, lin(0xf6f8f8), 0.65); blend(S, lin(0x07090a), S.dirt * 0.75); }
    } };
    const fuller = (x, t) => 0.021 * smooth(0.034, 0.014, abs(x + 0.012)) * smooth(0.03, 0.07, t) * smooth(0.66, 0.6, t);
    s.add(BLADE, skin(220, 36, (u, v) => { const k = v < 0.5 ? v * 2 : 2 - v * 2, side = v < 0.5 ? 1 : -1, x = mix(back(u), edge(u), k), flat = k < 0.05 ? k / 0.05 : 1, thick = v === 0 || v === 0.5 || v === 1 ? 0 : 0.045 * flat * (k < 0.7 ? 1 : 1 - (k - 0.7) / 0.3) * (1 - 0.5 * smooth(0.8, 1, u)) - fuller(x, u); return [x, 0.06 + u * L, side * thick]; }, { round: true }));
    for (let i = 0; i < 7; i++) s.add(BLADE, slab([[-0.108, -0.045], [-0.108, 0.045], [-0.184, 0.024]], 0.076, { edge: 0.004, n: 4 }), [0, 0.19 + i * 0.078, 0]);
    // The guard, rounded at both ends and bent a little to the front.
    const G = metal({ hex: 0x9aa4aa, rough: 0.3, smudge: 0.16, dirty: 0.9 });
    s.add(G, block(0.54, 0.075, 0.17, 0.03, 30, ([x, y, z]) => [x + 0.02, y + 0.05 * (x / 0.27) ** 2, z * (1 - 0.35 * (x / 0.27) ** 4)]), [0, 0.028, 0]);
    // Ring beside ring, the dark ones between the light ones.
    const ring = (hexa) => dull({ hex: hexa, fade: 0.22 }), A = ring(0x8a5a34), B = ring(0x6a4022), C = ring(0x3a2416);
    for (let i = 0; i < 12; i++) { const y = -0.05 - i * 0.052, k = 1 + 0.09 * cos((i / 11) * 2 * PI), m = i % 4 === 3 ? C : i % 2 ? B : A; s.add(m, lathe([[0, -0.025], [0.088 * k, -0.025], [0.098 * k, -0.015], [0.098 * k, 0.015], [0.088 * k, 0.025], [0, 0.025]], { edge: 0.006, n: 60 }), [0, y, 0], [1.16, 1, 0.92]); }
    s.add(G, lathe([[0, -0.07], [0.07, -0.07], [0.108, -0.045], [0.112, 0.03], [0.09, 0.045], [0, 0.045]], { edge: 0.012, n: 70 }), [0, -0.712, 0], [1.14, 1, 0.92]);
    // The cord, three turns and what is left of it.
    const K = dull({ hex: 0x6f7c46, fade: 0.2 });
    for (let i = 0; i < 4; i++) s.add(K, torus(0.104, 0.0165, 70, 12), [0, -0.3 - i * 0.034, 0], [1.16, 0.94, 1], [E, 0.06, 0]);
    s.add(K, pipe([[0.1, -0.31, 0.06], [0.17, -0.38, 0.09], [0.2, -0.5, 0.06], [0.17, -0.6, 0.03]], 0.014, { n: 50, m: 10 })); s.add(K, pipe([[0.09, -0.4, 0.07], [0.13, -0.47, 0.1], [0.12, -0.57, 0.08]], 0.014, { n: 40, m: 10 }));
  } },
  // An adjustable spanner: one jaw stands, the other one is moved by the ribbed screw between them.
  wrench: { turn: [0.3, 0.26, -0.72], draw(s) {
    const C = metal({ hex: 0xc6ccd1, rough: 0.17, smudge: 0.18, grime: 0x0e0d0c, dirty: 0.95, rust: 0.05 }), shape = (pts, r = 0.05) => { const q = new T.Shape(), n = pts.length, at = (i, j, k) => { const u = pts[(i + n) % n], v = pts[(j + n) % n], l = hypot(v[0] - u[0], v[1] - u[1]), t = min(k / l, 0.48); return [u[0] + (v[0] - u[0]) * t, u[1] + (v[1] - u[1]) * t]; }; pts.forEach((v, i) => { const k = v[2] ?? r, x = at(i, i - 1, k), y = at(i, i + 1, k); i ? q.lineTo(...x) : q.moveTo(...x); q.quadraticCurveTo(v[0], v[1], ...y); }); return q; };
    // The handle: flat, a hole at its end, a red field in the middle.
    const handle = shape([[-0.13, -1.02, 0.12], [0.13, -1.02, 0.12], [0.085, -0.5, 0.2], [0.11, 0.32], [-0.11, 0.32], [-0.085, -0.5, 0.2]]); handle.holes.push(new T.Path().absarc(0, -0.88, 0.052, 0, 2 * PI, true));
    s.add(C, slab(handle, 0.12, { edge: 0.024, n: 40 })); s.add(paint({ hex: 0xc02a1c, chips: 0.5 }), slab(shape([[-0.055, -0.7], [0.055, -0.7], [0.05, 0.1], [-0.05, 0.1]], 0.05), 0.128, { edge: 0.006 }));
    // The head is a little turned.
    s.at([0.0, 0.34, 0], [0, 0, 0.3], () => {
      const head = shape([[-0.1, -0.12, 0.1], [0.12, -0.12, 0.1], [0.34, 0.1, 0.08], [0.36, 0.21, 0.03], [-0.06, 0.21, 0.02], [-0.06, 0.6, 0.03], [-0.13, 0.66, 0.05], [-0.27, 0.56, 0.1], [-0.33, 0.26, 0.14], [-0.24, 0.02, 0.14]]);
      head.holes.push(new T.Path([[-0.02, -0.01], [-0.02, 0.17], [0.26, 0.17], [0.26, -0.01]].map((v) => new T.Vector2(...v)))); s.add(C, slab(head, 0.19, { edge: 0.024, n: 30 }));
      s.add(C, slab(shape([[0.11, 0.225, 0.02], [0.4, 0.225, 0.03], [0.37, 0.42, 0.08], [0.24, 0.6, 0.06], [0.11, 0.56, 0.03]]), 0.17, { edge: 0.022, n: 30 }));
      // The screw lies in its window.
      s.at([-0.005, 0.08, 0], [0, 0, -E], () => { s.add(BRIGHT, drum(0.075, 0.25), [0, 0.125, 0]); s.add(BRIGHT, thread(0.112, 0.25, 0.048, 0.03)); }); s.add(DARK, box(0.27, 0.17, 0.02, 0.004), [0.12, 0.08, -0.07]);
    });
  } },
  // Bent and split at both ends, red paint, bare steel where it bites.
  crowbar: { turn: [0.2, 0.3, -0.72], draw(s) {
    const c = curve([[0.3, 0.7, 0], [0.24, 0.84, 0], [0.08, 0.9, 0], [-0.04, 0.8, 0], [-0.03, 0.55, 0], [0, 0.1, 0], [0, -0.5, 0], [-0.02, -0.78, 0], [-0.09, -0.98, 0]]), RED = paint({ hex: 0xc8281a, chips: 0.6, coat: 0.6 }), f = c.computeFrenetFrames(240, false);
    const M = { shade(S, x, y, z) { if ((x > 0.13 && y > 0.5) || y < -0.82 + noise(x * 9, z * 9, 1) * 0.06 || (x > 0.05 && y > 0.8 + noise(x * 20, z * 20, 2) * 0.05)) STEEL.shade(S, x, y, z); else RED.shade(S, x, y, z); } };
    s.add(M, skin(24, 240, (u, v) => { const i = Math.round(v * 240), p = c.getPointAt(v), a = u * 2 * PI, k = v < 0.13 ? smooth(0.13, 0, v) : v > 0.9 ? smooth(0.9, 1, v) : 0, flat = 1 - k * 0.72, wide = 1 + k * 1.1, q = (abs(cos(a)) ** 6 + abs(sin(a)) ** 6) ** (-1 / 6) * 0.056, nz = sin(a) * q * wide, end = v < 0.004 || v > 0.996 ? 0.2 : 1, N = f.normals[i], B = f.binormals[i], n = abs(N.z) > 0.5 ? B : N; return [p.x + n.x * cos(a) * q * flat * end, p.y + n.y * cos(a) * q * flat * end, nz * end]; }, { ring: true }));
    for (const [x, y, t] of [[0.262, 0.8, 0.9], [-0.075, -0.93, 0.3]]) s.add(DARK, slab([[-0.016, -0.09], [0.016, -0.09], [0.0, 0.07]], 0.05, { edge: 0.004 }), [x, y, 0], 1, [0, E, t]);
  } },
  // An angle grinder: motor, guard, disc, and sparks fly off.
  cutter: { turn: [-1.0, -0.5, 0.42], halo: 0.02, draw(s) {
    const Y = smoothly({ hex: 0xf0a818, coat: 0.8, wear: 0xfff0c0, dirty: 0.75 }), K = rubber({ hex: 0x26282b, dust: 0.08, coat: 0.4 }), lie = [0, 0, E], d = dice(5);
    s.add(Y, lathe([[0, -0.3], [0.17, -0.3], [0.2, -0.26], [0.2, 0.22], [0.18, 0.28], [0, 0.28]], { edge: 0.02, n: 90 }), [0.16, 0.12, 0], 1, lie); s.add(K, lathe([[0, -0.34], [0.1, -0.34], [0.14, -0.3], [0.13, -0.18], [0.13, 0.08], [0.16, 0.2], [0.17, 0.24], [0, 0.24]], { edge: 0.02, n: 80 }), [0.66, 0.12, 0], 1, lie);
    for (let i = 0; i < 6; i++) s.add(K, torus(0.201, 0.008, 80, 10), [0.33 - i * 0.045, 0.12, 0], 1, [0, E, 0]); for (let i = 0; i < 5; i++) s.add(DARK, box(0.1, 0.016, 0.04, 0.005), [0.03, 0.03 + i * 0.045, 0.186]); s.add(K, block(0.2, 0.05, 0.07, 0.018, 10), [0.52, -0.02, 0.0]);
    // The head of the gear, the handle at the side, the guard and the disc.
    s.add(metal({ hex: 0xa8aeb2, rough: 0.36, cast: 0.16, grain: 50 }), block(0.3, 0.3, 0.3, 0.06, 20), [-0.24, 0.11, 0]); s.add(K, lathe([[0, 0], [0.05, 0], [0.075, 0.03], [0.06, 0.08], [0.062, 0.34], [0.08, 0.4], [0.05, 0.44], [0, 0.44]], { edge: 0.014, n: 60 }), [-0.24, 0.12, 0.15], 1, [E, 0, 0]);
    s.add(STEEL, skin(60, 10, (u, v) => { const a = 0.35 + u * (PI - 0.2), k = v < 0.4 ? v / 0.4 : 1, r = 0.12 + k * 0.44, y = v < 0.4 ? -0.05 : -0.05 - ((v - 0.4) / 0.6) * 0.13; return [-0.24 + cos(a) * r, y, -sin(a) * r]; })); s.add(metal({ hex: 0x8a9094, rough: 0.5, cast: 0.5, grain: 70 }), drum(0.52, 0.024, { edge: 0.006, n: 120 }), [-0.24, -0.13, 0]); s.add(smoothly({ hex: 0xc8281a }), hoop(0.07, 0.26, 0.034, { n: 70 }), [-0.24, -0.13, 0]); s.add(BRIGHT, hex(0.07, 0.06), [-0.24, -0.16, 0]);
    const FIRE = { clean: true, shade(S) { set(S, lin(0xffb040)); S.glow = 9; } }; for (let i = 0; i < 30; i++) { const a = 2.6 + (d() - 0.5) * 0.9, q = 0.54 + d() * 0.36, l = 0.03 + d() * 0.07, x = -0.24 + cos(a) * q, z = sin(a) * q, y = -0.13 - (q - 0.4) * 0.35 * d() + d() * 0.05; s.add(FIRE, pipe([[x, y, z], [x + cos(a) * l, y - l * 0.3, z + sin(a) * l]], 0.0045, { n: 2, m: 5 })); }
  } },
  // A can for petrol: pressed cross, three handles, the cap with its lever.
  fuel: { turn: [0.34, -0.52, 0], draw(s) {
    const R = paint({ hex: 0xc4261a, chips: 0.52, coat: 0.7 }), cross = (x, y) => { const p = abs(x) / 0.36, q = abs(y + 0.04) / 0.46; if (p > 1 || q > 1) return 0; const k = abs(p - q) * 0.36; return smooth(0.075, 0.04, k) * smooth(1, 0.9, max(p, q)); }, frame = (x, y) => smooth(0.03, 0.0, abs(max(abs(x) / 0.4, abs(y + 0.04) / 0.5) - 1) * 0.42);
    s.add(R, block(1.0, 1.2, 0.4, 0.09, 90, ([x, y, z], c) => [x, y, z + (c === 2 ? Math.sign(z) * (cross(x, y) * 0.026 - frame(x, y) * 0.02) : 0)]));
    s.add(R, block(1.02, 0.03, 0.06, 0.012, 14), [0, -0.0, 0.0]); for (const z of [-0.11, 0, 0.11]) s.add(R, pipe([[-0.34, 0.56, z], [-0.33, 0.7, z], [-0.26, 0.76, z], [0.04, 0.76, z], [0.12, 0.7, z], [0.14, 0.56, z]], 0.032, { n: 70, m: 16 }));
    s.at([0.33, 0.6, 0], [0, 0, -0.42], () => { s.add(R, drum(0.11, 0.16, { edge: 0.016 }), [0, 0.02, 0]); s.add(STEEL, drum(0.12, 0.07, { edge: 0.016 }), [0, 0.12, 0]); s.add(BRIGHT, block(0.07, 0.03, 0.3, 0.012, 12), [0, 0.165, 0.0]); s.add(BRIGHT, pipe([[-0.0, 0.16, 0.14], [0.1, 0.12, 0.15], [0.14, 0.0, 0.14]], 0.018, { n: 30 })); s.add(BRASS, drum(0.03, 0.32, { n: 30 }), [0.115, 0.09, 0], 1, [E, 0, 0]); });
    // A drop, so that everybody knows what is in it.
    s.add(smoothly({ hex: 0xf4d23c, coat: 1 }), slab(Array.from({ length: 40 }, (_, i) => { const t = (i / 40) * 2 * PI, r = 0.085; return [sin(t) * r * (0.55 - 0.45 * cos(t)) * 1.35, cos(t) * r * 1.5]; }).reverse(), 0.03, { edge: 0.008 }), [0, -0.04, 0.232]);
  } },
  // A clear bottle, the label blue, drops on it.
  water: { turn: [0.2, -0.3, 0.3], draw(s) {
    const d = dice(41), r = (y) => (y < -0.62 ? 0.27 : y < 0.3 ? 0.29 + 0.014 * cos(y * 46) * (abs(y + 0.14) > 0.23 ? 1 : 0) : y < 0.62 ? mix(0.29, 0.105, smooth(0.3, 0.6, y)) : 0.1), prof = (k, top) => [[0, -0.76], [0.2, -0.76], ...Array.from({ length: 70 }, (_, i) => { const y = -0.73 + (i / 69) * (top + 0.73); return [r(y) - k, y]; })];
    s.add(glass({ hex: 0xe8f6ff, haze: 0.045 }), lathe([...prof(0, 0.76)], { edge: 0.02, n: 110 })); s.add(water(0x9fdcf4, 0x2f8fc4, 0.34), lathe([...prof(0.016, 0.42), [0, 0.42]], { edge: 0.01, n: 90 }));
    const L = { shade(S, x, y) { const wave = y + 0.12 + 0.035 * sin(x * 17); set(S, wave > 0.02 ? lin(0xf4f8fa) : lin(0x1c6fc0)); if (abs(wave - 0.02) < 0.012) set(S, lin(0x64c0f0)); S.coat = 0.8; S.rough = 0.35; if (S.first) blend(S, lin(0x0a1420), S.dirt * 0.4); } }; s.add(L, new T.CylinderGeometry(0.298, 0.298, 0.42, 110, 1, true), [0, -0.14, 0]);
    s.add(smoothly({ hex: 0x1f66c8, coat: 0.9 }), lathe([[0, 0.92], [0.115, 0.92], [0.13, 0.9], [0.13, 0.78], [0.12, 0.765], [0, 0.765]], { edge: 0.012, n: 90 })); for (let i = 0; i < 28; i++) { const a = (i / 28) * 2 * PI; s.add(smoothly({ hex: 0x1f66c8, coat: 0.9 }), box(0.012, 0.11, 0.014, 0.004), [sin(a) * 0.13, 0.842, cos(a) * 0.13], 1, [0, a, 0]); } s.add(smoothly({ hex: 0xe8f2f8, coat: 0.9 }), torus(0.112, 0.014, 70, 12), [0, 0.735, 0], 1, [E, 0, 0]);
    for (let i = 0; i < 26; i++) { const a = (d() - 0.5) * 2.6 - 0.2, y = d() > 0.5 ? 0.12 + d() * 0.3 : -0.68 + d() * 0.28, q = r(y) + 0.002; s.add(water(0xdff4ff, 0x8fcbea, 0.2), ball(0.012 + d() * 0.014, 12), [sin(a) * q, y, cos(a) * q], [1, 1.25, 0.6], [0, a, 0]); }
  } },
  // Lemonade in glass with a crown cork.
  soda: { turn: [0.2, -0.3, -0.24], draw(s) {
    const prof = (k, top) => [[0, -0.8], [0.22, -0.8], [0.27, -0.76], [0.28, -0.7], [0.28, 0.02], [0.27, 0.12], [0.2, 0.28], [0.13, 0.42], [0.105, 0.56], [0.1, top]].map(([r, y]) => [max(0, r - k), y + (y < -0.7 ? k : 0)]);
    s.add(glass({ hex: 0xfff0dc, haze: 0.04 }), lathe([...prof(0, 0.8), [0.12, 0.82], [0.12, 0.86], [0.1, 0.87]], { edge: 0.04, n: 110 })); s.add(water(0xffa030, 0xd05008, 0.36), lathe([...prof(0.018, 0.6), [0, 0.6]], { edge: 0.03, n: 90 }));
    // On the label a slice of orange.
    const L = { shade(S, x, y, z) { const a = Math.atan2(x, z) * 0.29, r = hypot(a, y), t = Math.atan2(y, a); set(S, lin(0xf6eed6)); if (abs(abs(y) - 0.2) < 0.014) set(S, lin(0x2f8a3c)); if (r < 0.165) set(S, lin(0xf07a14)); if (r < 0.142) set(S, lin(0xfff0c8)); if (r < 0.13 && r > 0.02 && abs((((t / (2 * PI)) * 8) % 1 + 1) % 1 - 0.5) < 0.43) set(S, lin(0xf8961e)); S.coat = 0.4; S.rough = 0.5; if (S.first) { if (fbm(x * 6, y * 6, z * 6, 3) > 0.52) blend(S, lin(0xc8b48a), 0.6); blend(S, lin(0x1a1008), S.dirt * 0.4); } } }; s.add(L, new T.CylinderGeometry(0.286, 0.286, 0.46, 110, 1, true), [0, -0.34, 0]);
    s.add(paint({ hex: 0xd02c1e, chips: 0.4 }), skin(168, 16, (u, v) => { const a = u * 2 * PI, k = v < 0.5 ? v * 2 : 1, y = v < 0.5 ? 0.93 - 0.012 * k ** 4 : 0.918 - (v - 0.5) * 0.15, r = 0.128 * k + (v > 0.5 ? (v - 0.5) * 0.05 * (1 + 0.5 * cos(a * 21)) : 0); return [cos(a) * r, y, sin(a) * r]; }, { ring: true }));
    const d = dice(3); for (let i = 0; i < 22; i++) { const a = (d() - 0.5) * 2.4 - 0.3, y = -0.02 + d() * 0.5; s.add(water(0xffe0a8, 0xf0a040, 0.3), ball(0.008 + d() * 0.012, 10), [sin(a) * 0.12, y, cos(a) * 0.12]); }
  } },
  // The case of an army doctor.
  kit: { turn: [0.38, -0.5, 0], draw(s) {
    const R = smoothly({ hex: 0xc8241a, rough: 0.4, coat: 0.7, wear: 0xf0a898, worn: 0.45, fade: 0.14, spots: 0.1 }), W = smoothly({ hex: 0xf6f2ea, coat: 0.6, fade: 0.1, spots: 0.14 });
    for (const y of [-0.215, 0.215]) s.add(R, block(1.26, 0.4, 0.46, 0.07, 30, ([x, p, z], c) => [x, p, z + (c === 2 && abs(x) < 0.54 && abs(p) < 0.13 ? -Math.sign(z) * 0.012 : 0)]), [0, y, 0]); s.add(rubber({ hex: 0x26282b }), block(1.2, 0.05, 0.42, 0.02, 14), [0, 0, 0]);
    s.add(W, block(0.36, 0.12, 0.03, 0.012, 12), [0, 0.0, 0.232]); s.add(W, block(0.12, 0.36, 0.03, 0.012, 12), [0, 0.0, 0.232]);
    for (const x of [-0.42, 0.42]) { s.add(STEEL, block(0.13, 0.2, 0.035, 0.014, 12), [x, 0.01, 0.238]); s.add(BRIGHT, block(0.09, 0.09, 0.03, 0.012, 10), [x, 0.05, 0.258]); s.add(DARK, drum(0.05, 0.1, { n: 30 }), [x * 0.62, 0.43, 0], 1, [0, 0, E]); }
    s.add(rubber({ hex: 0x2b2d30, dust: 0.06, coat: 0.5 }), pipe([[-0.26, 0.42, 0], [-0.25, 0.55, 0], [-0.17, 0.62, 0], [0.17, 0.62, 0], [0.25, 0.55, 0], [0.26, 0.42, 0]], 0.042, { n: 70 })); for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) s.add(STEEL, block(0.1, 0.1, 0.48, 0.03, 10), [x * 0.6, y * 0.385, 0]);
  } },
};
