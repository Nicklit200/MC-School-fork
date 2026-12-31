// The seventeen small parts of motorcycle and car as they are painted for the windows, see pictures.js. turn: from where one sees at once
// what it is. How they lie in the world and in his hand: smallparts.js in the folder of the game.
import { E, PI, T, V, abs, ball, block, box, coil, cos, curve, dice, drum, fbm, hex, hoop, hypot, lathe, max, min, noise, pipe, rock, sin, skin, slab, thread, torus } from "./forms.js";
import { blend, dull, glass, light, metal, paint, rubber, smoothly } from "./surfaces.js";
import { lin } from "./tracer.js";

export const STEEL = metal({}), BRIGHT = metal({ hex: 0xcfd4d8, rough: 0.16, smudge: 0.08, dirty: 0.7 }), MIRROR = metal({ hex: 0xdfe4e8, rough: 0.05, smudge: 0.03, lines: 0.01, dirty: 0.5 }), DARK = metal({ hex: 0x6d747a, rough: 0.38 }), IRON = metal({ hex: 0x8c8f90, rough: 0.46, cast: 0.22, rust: 0.18 });
export const BRASS = metal({ hex: 0xe0b258, shine: 0xfff0c0, rough: 0.22, grime: 0x3a2408, dirty: 0.85 }), COPPER = metal({ hex: 0xd97a48, shine: 0xffc8a0, rough: 0.24, grime: 0x3a1608 }), ALU = metal({ hex: 0xc6cbce, rough: 0.34, cast: 0.1, grain: 60 }), GUM = rubber(), SOFT = rubber({ hex: 0x26282b, dust: 0.12, coat: 0.6, rough: 0.35 });
// Something that sits on a bent line and looks along it.
export const along = (s, c, t, draw) => { const old = s.m, p = c.getPointAt(t), q = new T.Quaternion().setFromUnitVectors(V(0, 1, 0), c.getTangentAt(t)); s.m = old.clone().multiply(new T.Matrix4().compose(p, q, V(1, 1, 1))); draw(s); s.m = old; };
// A clamp of steel band with its little screw.
export const clamp = (s, r, w = 0.12, turn = 0) => s.at([0, 0, 0], [0, turn, 0], () => {
  s.add(BRIGHT, hoop(r, r + 0.018, w, { edge: 0.006 }));
  for (let i = 0; i < 9; i++) { const a = 0.7 + i * 0.16; s.add(DARK, box(0.012, w * 0.52, 0.012, 0.003), [sin(a) * (r + 0.018), 0, cos(a) * (r + 0.018)], 1, [0, a, 0]); }
  s.at([0, 0, r + 0.045], [0, 0, 0], () => { s.add(STEEL, box(0.15, w * 0.95, 0.085, 0.02)); s.add(BRIGHT, drum(0.043, 0.24, { edge: 0.01 }), [0.03, 0, 0.012], 1, [0, 0, E]); s.add(STEEL, hex(0.062, 0.075), [0.165, 0, 0.012], 1, [0, 0, E]); s.add(DARK, box(0.012, 0.09, 0.018, 0.002), [0.206, 0, 0.012]); });
});
const PRINT = lin(0xe8d9a0);

export const PARTS = {
  // Rings of black rubber, and one of red paper with its holes.
  gasket: { turn: [0.92, 0.12, 0], draw(s) {
    const RED = dull({ hex: 0xc23327, second: 0x8f1e18, grain: 0.35, close: 80, pale: 0xe88a70, fade: 0.25 }), a = 0.33, shape = new T.Shape(), n = 90;
    // A plate with four ears around one large hole.
    for (let i = 0; i <= n; i++) { const t = (i / n) * 2 * PI, r = 0.4 + 0.1 * Math.pow(abs(sin(t * 2)), 3) + 0.012; i ? shape.lineTo(cos(t) * r, sin(t) * r) : shape.moveTo(cos(t) * r, sin(t) * r); }
    s.at([0.24, 0.06, -0.26], [-E + 0.2, 0.35, 0], () => {
      s.add(RED, slab(shape, 0.035, { edge: 0.008, n: 48, holes: [[0, 0, 0.23], ...[1, 3, 5, 7].map((i) => [cos((i * PI) / 4) * 0.42, sin((i * PI) / 4) * 0.42, 0.042])] }));
      s.add(STEEL, hoop(0.226, 0.262, 0.046, { edge: 0.008 }), [0, 0, 0], 1, [E, 0, 0]);
    });
    const ribbed = lathe([[0.275, -0.055], [0.425, -0.055], [0.425, 0.055], [0.385, 0.055], [0.372, 0.034], [0.33, 0.034], [0.317, 0.055], [0.275, 0.055]], { closed: true, edge: 0.014, n: 120 });
    s.add(GUM, ribbed, [-0.26, 0.055, 0.14]);
    s.add(GUM, torus(0.215, 0.047), [0.33, 0.12, 0.3], 1, [E + 0.32, 0.5, 0]);
    s.add(GUM, torus(0.125, 0.036), [-0.24, 0.036, 0.16], 1, [E, 0, 0]);
  } },
  // A bent hose with a clamp at each end.
  hose: { turn: [0.42, -0.35, 0.04], draw(s) {
    const c = curve([[-0.62, -0.5, 0.05], [-0.6, -0.2, 0.03], [-0.5, 0.18, 0], [-0.16, 0.4, 0], [0.16, 0.24, 0.02], [0.32, -0.02, 0.06], [0.62, -0.12, 0.12], [0.86, -0.1, 0.16]]), R = 0.155, N = 220;
    const f = c.computeFrenetFrames(N, false), side = (inner) => skin(64, N, (u, v) => { const i = Math.round(v * N), p = c.getPointAt(v), a = u * 2 * PI, r = inner ? R * 0.68 : R * (1 + 0.012 * sin(v * 420) * 0.5), n = f.normals[i], b = f.binormals[i]; return [p.x + (n.x * cos(a) + b.x * sin(a)) * r, p.y + (n.y * cos(a) + b.y * sin(a)) * r, p.z + (n.z * cos(a) + b.z * sin(a)) * r]; }, { ring: true });
    s.add(SOFT, side(false)); s.add(GUM, side(true));
    for (const t of [0, 1]) along(s, c, t, () => s.add(rubber({ hex: 0x2c2d2f, dust: 0.1, pale: 0x8a8984 }), lathe([[R * 0.68, 0], [R * 0.76, 0.012], [R * 0.92, 0.012], [R, 0]], { n: 64, closed: true }), [0, 0, 0]));
    along(s, c, 0.13, () => clamp(s, R + 0.004, 0.13, 0.5)); along(s, c, 0.88, () => clamp(s, R + 0.004, 0.13, 2.6));
  } },
  // A coil of red and blue wire, the ends bare.
  wire: { turn: [0.98, 0, 0], draw(s) {
    const RED = smoothly({ hex: 0xcf2a1c, rough: 0.35 }), BLUE = smoothly({ hex: 0x1c5fc4, rough: 0.35 }), d = dice(5);
    [[RED, 0, 0.62], [BLUE, 1, -0.5]].forEach(([m, j, out]) => {
      const pts = [], turns = 5, n = turns * 14;
      for (let i = 0; i <= n; i++) { const a = (i / 14) * 2 * PI + j * 0.35 + (j ? 2.5 : -0.35), lap = floor2(i / 14), r = 0.49 + ((lap * 2 + j) % 3) * 0.062 - 0.06 + (d() - 0.5) * 0.024; pts.push([cos(a) * r, 0.045 + ((lap * 2 + j) >> 2) * 0.075 + (d() - 0.5) * 0.02, sin(a) * r]); }
      const l = pts.at(-1), k = pts.at(-3), dx = l[0] - k[0], dz = l[2] - k[2], q = hypot(dx, dz);
      const tip = [l[0] + (dx / q) * 0.2 + out * 0.1, 0.17, l[2] + (dz / q) * 0.2 + 0.08], end = [tip[0] + out * 0.12, 0.12, tip[2] + 0.17];
      pts.push(tip, end);
      const c = curve(pts);
      s.add(m, pipe(c, 0.043, { n: 900, m: 16 }));
      // The strands of the bare end are twisted.
      const t = c.getTangentAt(1), e = c.getPointAt(1), w = V(-t.z, 0, t.x).normalize(), up = V(0, 1, 0);
      for (let i = 0; i < 5; i++) s.add(COPPER, pipe(Array.from({ length: 9 }, (_, h) => { const a = i * 1.2566 + h * 0.75, p = e.clone().addScaledVector(t, h * 0.021 - 0.01).addScaledVector(w, cos(a) * 0.014).addScaledVector(up, sin(a) * 0.014); return p.toArray(); }), 0.0105, { n: 40, m: 8 }));
    });
    // Two bands hold it together.
    for (const a of [2.75, 5.35]) s.at([cos(a) * 0.5, 0.085, sin(a) * 0.5], [0, -a, 0], () => s.add(smoothly({ hex: 0x2a2c2e, coat: 0.5 }), skin(60, 12, (u, v) => { const t = u * 2 * PI, k = 0.015 * (1 - (v * 2 - 1) ** 2); return [cos(t) * (0.125 + k), sin(t) * (0.105 + k), (v - 0.5) * 0.075]; }, { ring: true })));
  } },
  // Two steel rings with shining balls between them.
  bearing: { turn: [0.32, -0.62, 0], draw(s) {
    const lie = [E, 0, 0], w = 0.17;
    s.add(BRIGHT, lathe([[0.42, -w], [0.56, -w], [0.56, w], [0.42, w], [0.42, 0.1], [0.45, 0.05], [0.455, 0], [0.45, -0.05], [0.42, -0.1]], { closed: true, edge: 0.018, n: 128 }), [0, 0, 0], 1, lie);
    s.add(BRIGHT, lathe([[0.17, -w], [0.28, -w], [0.28, -0.1], [0.25, -0.05], [0.245, 0], [0.25, 0.05], [0.28, 0.1], [0.28, w], [0.17, w]], { closed: true, edge: 0.016, n: 110 }), [0, 0, 0], 1, lie);
    for (let i = 0; i < 9; i++) { const a = (i / 9) * 2 * PI + 0.15; s.add(MIRROR, ball(0.099, 56), [cos(a) * 0.35, sin(a) * 0.35, 0.015]); }
    // The cage of brass between them.
    for (const z of [0.055, -0.055]) s.add(BRASS, skin(180, 8, (u, v) => { const a = u * 2 * PI + 0.15, k = 0.03 * (0.5 - 0.5 * cos(a * 9 - 0.15 * 9 + 0)), r = 0.318 + v * 0.064; return [cos(a) * r, sin(a) * r, (z > 0 ? 1 : -1) * (0.102 - k * 2.2)]; }, { ring: true }));
  } },
  // White china, a steel nut, a thread and the bent hook at the end.
  plug: { turn: [0.3, -0.35, -0.72], draw(s) {
    const CHINA = smoothly({ hex: 0xf1efe8, rough: 0.25, coat: 1, dirty: 0.35, fade: 0.05 }), BLUE = smoothly({ hex: 0x2464b4, rough: 0.3 });
    s.add(STEEL, lathe([[0, 1.02], [0.058, 1.02], [0.07, 0.99], [0.07, 0.93], [0.05, 0.915], [0.05, 0.89], [0.074, 0.875], [0.074, 0.8], [0, 0.8]], { edge: 0.01 }));
    s.add(CHINA, lathe([[0, 0.82], [0.075, 0.82], [0.088, 0.8], ...[0, 1, 2, 3].flatMap((i) => [[0.092, 0.77 - i * 0.075], [0.115, 0.752 - i * 0.075], [0.115, 0.732 - i * 0.075], [0.094, 0.712 - i * 0.075]]), [0.112, 0.44], [0.12, 0.28], [0.12, 0.08], [0, 0.08]], { edge: 0.012, n: 96 }));
    s.add(BLUE, hoop(0.1, 0.1215, 0.045, { edge: 0.004 }), [0, 0.365, 0]);
    s.add(BRIGHT, lathe([[0.1, 0.12], [0.14, 0.12], [0.165, 0.08], [0.165, 0.05], [0, 0.05]], { edge: 0.01 }));
    s.add(BRIGHT, hex(0.218, 0.19, { edge: 0.02 }), [0, -0.04, 0]);
    s.add(STEEL, lathe([[0, -0.13], [0.165, -0.13], [0.165, -0.2], [0.145, -0.21], [0, -0.21]], { edge: 0.012 }));
    s.add(COPPER, hoop(0.12, 0.192, 0.036, { edge: 0.012 }), [0, -0.225, 0]);
    s.add(STEEL, thread(0.138, 0.4, 0.047, 0.026), [0, -0.64, 0]); s.add(STEEL, lathe([[0.075, -0.6], [0.118, -0.64], [0.118, -0.66], [0.085, -0.66], [0.075, -0.6]], { edge: 0.006 }));
    s.add(CHINA, lathe([[0, -0.68], [0.04, -0.68], [0.06, -0.62], [0.066, -0.5]], { edge: 0.008, n: 40 })); s.add(STEEL, drum(0.024, 0.1, { n: 32 }), [0, -0.7, 0]);
    s.add(STEEL, skin(40, 16, (u, v) => { const t = u, a = min(1, max(0, (t - 0.42) / 0.34)) * E, y = t < 0.42 ? -0.64 - t * 0.28 : -0.7576 - sin(a) * 0.07, x = t < 0.42 ? 0.1 : 0.1 - (1 - cos(a)) * 0.07 - max(0, t - 0.76) * 0.42, b = v * 2 * PI; return [x + cos(b) * 0.014 * (t < 0.42 ? 1 : cos(a)) , y + cos(b) * 0.014 * (t < 0.42 ? 0 : -sin(a)), sin(b) * 0.036]; }));
  } },
  // A bundle of spokes in a rubber band: hooks on one side, brass nipples on the other.
  spoke: { turn: [0.5, -0.12, 0.72], draw(s) {
    const d = dice(11), P = [[0, 0], ...Array.from({ length: 6 }, (_, i) => [cos(i * 1.047) * 0.052, sin(i * 1.047) * 0.052]), ...Array.from({ length: 9 }, (_, i) => [cos(i * 0.698 + 0.3) * 0.1, sin(i * 0.698 + 0.3) * 0.1])];
    P.forEach(([x, z], i) => {
      const f = 1 + d() * 0.5, a = d() * 6.3, up = (d() - 0.5) * 0.13, l = 0.92, q = (y) => { const k = abs(y) * 1.25 * f; return [x * (0.62 + k * 1.5), y + up, z * (0.62 + k * 1.5)]; };
      s.add(BRIGHT, pipe([q(-l), q(-0.5), q(0), q(0.5), q(l - 0.04), [q(l)[0], q(l)[1], q(l)[2]], [q(l)[0] + cos(a) * 0.05, q(l)[1] + 0.045, q(l)[2] + sin(a) * 0.05], [q(l)[0] + cos(a) * 0.11, q(l)[1] + 0.05, q(l)[2] + sin(a) * 0.11]], 0.0165, { n: 120, m: 12 }));
      s.add(BRIGHT, ball(0.03, 20), [q(l)[0] + cos(a) * 0.115, q(l)[1] + 0.05, q(l)[2] + sin(a) * 0.115], [1, 0.7, 1]);
      const e = q(-l); s.at(e, [0, 0, 0], () => { s.add(BRASS, lathe([[0, -0.09], [0.04, -0.09], [0.04, -0.055], [0.027, -0.045], [0.027, 0.07], [0, 0.07]], { edge: 0.006, n: 28 })); });
    });
    const BAND = rubber({ hex: 0xb8402a, dust: 0.06, coat: 0.5, pale: 0xe88a6a });
    for (const [y, t] of [[-0.05, 0.12], [0.0, -0.1], [0.055, 0.05]]) s.add(BAND, torus(0.093, 0.021, 80, 16), [0, y, 0], [1, 1, 1], [E + t, 0, 0]);
  } },
  // A piece cut out of an old tyre: knobs on a bent shell, the cords in the cut.
  rubber: { turn: [0.3, -0.72, 0.1], draw(s) {
    const R = 0.86, A = 0.74, TREAD = rubber({ hex: 0x25262a, dust: 0.1, pale: 0x85837c, grain: 0.16, coat: 0.35 }), IN = rubber({ hex: 0x303033, dust: 0.12 }), CORD = dull({ hex: 0xd0ad6c, fade: 0.3 }), d = dice(3), rip = (b, k) => fbm(b * 3 + k * 7, k * 3, 0, 3) * 0.07;
    // b goes across from side to side, a along the wheel, h is how far out.
    const at = (b, a, h) => { const r = R - 0.3 + cos(b) * (0.3 + h), x = sin(b) * (0.42 + h); return [x, cos(a) * r - R, sin(a) * r]; }, ends = (b, v) => (v * 2 - 1) * A + (v > 0.5 ? rip(b, 1) : rip(b, 2)) * abs(v * 2 - 1);
    s.add(TREAD, skin(90, 130, (u, v) => { const b = (u * 2 - 1) * 1.32; return at(b, ends(b, v), 0); }));
    s.add(IN, skin(90, 130, (u, v) => { const b = (u * 2 - 1) * 1.32; return at(b, ends(b, v), -0.075); }));
    // What the knife has cut: rubber, cord, rubber.
    for (const v of [0, 1]) for (const [m, h0, h1] of [[TREAD, 0, -0.026], [CORD, -0.026, -0.046], [IN, -0.046, -0.075]]) s.add(m, skin(90, 2, (u, w) => { const b = (u * 2 - 1) * 1.32; return at(b, ends(b, v), h0 + (h1 - h0) * w); }));
    for (const e of [-1.32, 1.32]) for (const [m, h0, h1] of [[TREAD, 0, -0.026], [CORD, -0.026, -0.046], [IN, -0.046, -0.075]]) s.add(m, skin(2, 130, (w, v) => at(e, ends(e, v), h0 + (h1 - h0) * w)));
    for (let i = 0; i < 44; i++) { const b = (((i + 0.5) / 44) * 2 - 1) * 1.28, a = ends(b, 1), p = at(b, a, -0.036), q = at(b + (d() - 0.5) * 0.06, a + 0.02 + d() * 0.07, -0.036 + (d() - 0.5) * 0.03); s.add(CORD, pipe([p, q], 0.0085, { n: 3, m: 7 })); }
    // Knobs in five rows, every second one moved by half.
    const step = 0.262;
    for (const [b, w, l, off] of [[0, 0.17, 0.155, 0], [-0.52, 0.16, 0.16, 0.5], [0.52, 0.16, 0.16, 0.5], [-1.03, 0.14, 0.15, 0], [1.03, 0.14, 0.15, 0]]) for (let i = -4; i < 5; i++) {
      const a = (i + off) * step; if (abs(a) > A - 0.1) continue;
      const p = at(b, a, 0.045), out = V(sin(b) * 0.42, cos(a) * cos(b) * 0.3, sin(a) * cos(b) * 0.3).normalize(), go = V(0, -sin(a), cos(a)), m = new T.Matrix4().makeBasis(V().crossVectors(out, go).normalize(), out, go), old = s.m;
      s.m = old.clone().multiply(m.setPosition(...p)); s.add(TREAD, block(w, 0.15, l, 0.02, 14, (q) => { const k = 1 - 0.55 * (q[1] + 0.075); return [q[0] * k, q[1] + noise(q[0] * 9 + i, q[1] * 9, q[2] * 9 + b * 5) * 0.006, q[2] * k]; })); s.m = old;
    }
  } },
  // A toothed belt, laid in a loop.
  belt: { turn: [0.5, -0.38, 0], draw(s) {
    const c = curve([[-0.66, 0.02, 0], [-0.54, 0.34, 0], [-0.18, 0.36, 0], [0.12, 0.27, 0], [0.46, 0.4, 0], [0.7, 0.16, 0], [0.56, -0.24, 0], [0.16, -0.36, 0], [-0.3, -0.34, 0], [-0.58, -0.26, 0]], true), W = 0.21, teeth = 38, N = teeth * 12, L = c.getLength();
    const prof = [[-1, 0.03], [-0.96, 0.042], [0.96, 0.042], [1, 0.03], [1, -0.02], [1, -1], [-1, -1], [-1, -0.02]];
    const BELT = { shade(S, x, y, z) { SOFT.shade(S, x, y, z); } };
    s.add(BELT, skin(N, prof.length * 3, (u, v) => { const p = c.getPointAt(u % 1), t = c.getTangentAt(u % 1), n = V(t.y, -t.x, 0), i = Math.min(prof.length * 3 - 1, Math.floor(v * prof.length * 3 + 1e-6)), a = prof[(i / 3) | 0], b = prof[(((i / 3) | 0) + 1) % prof.length], k = (i % 3) / 3, f = ((u * teeth) % 1), tooth = min(1, max(0, (0.5 - abs(f - 0.5) - 0.17) * 7)), low = -0.028 - tooth * 0.062, y = (q) => (q === -1 ? low : q), h = -(y(a[1]) + (y(b[1]) - y(a[1])) * k), z = (a[0] + (b[0] - a[0]) * k) * W; return [p.x + n.x * h, p.y + n.y * h, z]; }, { ring: true, round: true }));
    // Printed on its back: a line and short words.
    const INK = dull({ hex: 0xe6c65a, fade: 0.35, grain: 0.1, dirty: 0.3 }), mark = (a, b, z0, z1) => s.add(INK, skin(Math.max(4, Math.round((b - a) * 300)), 1, (u, v) => { const q = (a + (b - a) * u) % 1, p = c.getPointAt(q), t = c.getTangentAt(q); return [p.x - t.y * 0.0445, p.y + t.x * 0.0445, z0 + (z1 - z0) * v]; })), d = dice(9);
    for (let i = 0; i < 60; i++) { const a = i / 60; mark(a + 0.002, a + 0.0125, 0.118, 0.134); }
    for (let i = 0; i < 58; i++) if (i % 15 < 11) { const a = i / 58; mark(a, a + 0.0045 + d() * 0.004, -0.045, 0.045); if (i % 3) mark(a, a + 0.011, i % 2 ? 0.03 : -0.045, i % 2 ? 0.045 : -0.03); }
  } },
  // An orange accordion in a frame of sheet metal.
  filter: { turn: [0.5, -0.62, 0], draw(s) {
    const W = 0.66, H = 0.46, D = 0.15, PAPER = dull({ hex: 0xf58a30, second: 0xe06f1e, fade: 0.12, grain: 0.16, pale: 0xffd29a, dirty: 0.4 }), folds = 11;
    s.add(PAPER, skin(folds * 16, 40, (u, v) => { const f = (u * folds) % 1, t = 1 - abs(f - 0.5) * 2, k = min(1, max(0, t * 1.12 - 0.06)); return [(u * 2 - 1) * (W - 0.03), (v * 2 - 1) * (H - 0.03), (k * 2 - 1) * (D + 0.012) + noise(u * 40, v * 5, 0) * 0.006]; }));
    // The frame, open to the front and to the back.
    const side = (l) => { const p = [[-l, 0], [l, 0], [l - 0.07, 0.075], [-l + 0.07, 0.075]]; return slab(p, 0.018, { edge: 0.006 }); };
    for (const z of [D, -D]) for (const [x, y, t, l] of [[0, -H - 0.03, 0, W + 0.03], [0, H + 0.03, PI, W + 0.03], [-W - 0.03, 0, -E, H + 0.03], [W + 0.03, 0, E, H + 0.03]]) s.add(BRIGHT, side(l), [x, y, z], 1, [0, 0, t]);
    for (const y of [-1, 1]) s.add(STEEL, box(W * 2 + 0.07, 0.02, D * 2 + 0.02, 0.006), [0, y * (H + 0.026), 0]);
    for (const x of [-1, 1]) s.add(STEEL, box(0.02, H * 2 + 0.07, D * 2 + 0.02, 0.006), [x * (W + 0.026), 0, 0]);
    for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) s.add(DARK, ball(0.02, 20), [x * (W - 0.004), y * (H - 0.004), D + 0.012], [1, 1, 0.6]);
    // Two wires across keep the folds apart.
    for (const y of [-0.17, 0.17]) s.add(BRIGHT, pipe([[-W, y, D + 0.022], [0, y, D + 0.026], [W, y, D + 0.022]], 0.013, { n: 20, m: 10 }));
  } },
  // Brass jets: a slot for the screwdriver, a thread, a hole as thin as a hair.
  jet: { turn: [0.6, -0.4, 0], draw(s) {
    const HOLE = dull({ hex: 0x0c0906, fade: 0 }), jet = (long) => {
      for (const i of [0, PI]) s.add(BRASS, skin(48, 24, (u, v) => { const a = (u - 0.5) * (PI - 0.42), r = 0.235, x = Math.max(0.042, cos(a) * r), z = sin(a) * r, k = v * 4; return k < 1 ? [0.042 + (x - 0.042) * k, 0.0, z * (0.98 + 0.02 * k)] : k < 3 ? [x, (k - 1) * 0.082, z] : [x + (0.042 - x) * (k - 3), 0.164 + Math.min(1, (k - 3) * 6) * 0.012, z * (1 - 0.03 * min(1, (k - 3) * 5))]; }), [0, 0.1, 0], 1, [0, i, 0]);
      s.add(BRASS, drum(0.235, 0.1, { edge: 0.016 }), [0, 0.05, 0]); s.add(HOLE, drum(0.03, 0.01, { n: 24 }), [0, 0.1015, 0]); s.add(BRASS, hoop(0.03, 0.05, 0.02, { edge: 0.006, n: 32 }), [0, 0.103, 0]);
      s.add(BRASS, lathe([[0, 0.02], [0.15, 0.02], [0.15, -0.05], [0, -0.05]], { edge: 0.01 })); s.add(BRASS, thread(0.172, long, 0.062, 0.034), [0, -0.05 - long, 0]);
      s.add(BRASS, lathe([[0.06, -0.05 - long], [0.128, -0.045 - long], [0.115, -0.1 - long], [0.05, -0.1 - long], [0.034, -0.08 - long], [0.034, -0.02 - long]], { edge: 0.008 })); s.add(HOLE, drum(0.034, 0.01, { n: 24 }), [0, -0.075 - long, 0]);
    };
    s.at([-0.16, 0.5, 0.02], [0.02, 0.5, 0.08], () => jet(0.36));
    s.at([0.4, 0.21, -0.12], [0, -0.5, -1.32], () => jet(0.3), 0.9);
    s.at([0.28, 0.17, 0.52], [1.2, 0.95, 0], () => jet(0.2), 0.78);
  } },
  // A little barrel of brass on its arm.
  float: { turn: [0.42, -0.42, 0], draw(s) {
    const lie = [0, 0, E], TIN = metal({ hex: 0xb9b6ac, rough: 0.35, cast: 0.3, grain: 26 });
    s.add(BRASS, lathe([[0, -0.52], [0.16, -0.51], [0.27, -0.47], [0.325, -0.4], [0.335, -0.3], [0.335, 0.3], [0.325, 0.4], [0.27, 0.47], [0.16, 0.51], [0, 0.52]], { n: 128, edge: 0.05 }), [-0.12, -0.1, 0], 1, lie);
    for (const x of [-0.3, 0.3]) s.add(BRASS, torus(0.336, 0.011, 120, 12), [x - 0.12, -0.1, 0], 1, [0, E, 0]);
    s.add(TIN, torus(0.335, 0.017, 120, 14), [-0.12, -0.1, 0], [1, 1, 1], [0, E, 0]);
    // The arm: a strip soldered on, a hinge, and the needle that shuts the petrol off.
    s.add(TIN, ball(0.1, 32), [-0.12, 0.235, 0], [1.6, 0.3, 1.15]);
    s.add(BRASS, skin(60, 10, (u, v) => { const x = -0.2 + u * 1.02, y = 0.262 + 0.12 * (1 - cos(min(1, max(0, (u - 0.22) / 0.4)) * PI)) / 2, k = Math.floor(v * 10 + 0.01), z = [[-1, 0], [-1, 1], [-0.95, 1.2], [0.95, 1.2], [1, 1], [1, 0], [0.95, -0.2], [-0.95, -0.2], [-1, 0], [-1, 0], [-1, 0]][k]; return [x, y + z[1] * 0.022, z[0] * (0.1 - 0.02 * u)]; }));
    s.add(BRASS, hoop(0.032, 0.062, 0.36, { edge: 0.008, n: 48 }), [0.86, 0.4, 0], 1, [E, 0, 0]); s.add(BRIGHT, drum(0.03, 0.5, { edge: 0.008, n: 32 }), [0.86, 0.4, 0], 1, [E, 0, 0]);
    s.add(BRIGHT, lathe([[0, -0.02], [0.045, -0.02], [0.045, 0.12], [0.02, 0.2], [0, 0.23]], { edge: 0.006, n: 32 }), [0.56, 0.42, 0]);
  } },
  // A steel mushroom with its spring.
  valve: { turn: [0.36, -0.3, -0.8], draw(s) {
    // Where it was hot it is brown and blue.
    const HOT = metal({ hex: 0xc2c7cb, rough: 0.2, tint(S, x, y) { const t = max(0, 1 - abs(y + 0.62) * 6); blend(S, lin(0x9a7a4a), t * 0.7); blend(S, lin(0x5a6fa8), max(0, 1 - abs(y + 0.46) * 9) * 0.6); } });
    s.add(HOT, lathe([[0, -0.86], [0.3, -0.86], [0.345, -0.835], [0.345, -0.79], [0.29, -0.745], [0.17, -0.69], [0.095, -0.59], [0.06, -0.44], [0.052, -0.3], [0.052, 0.78], [0.04, 0.8], [0.04, 0.84], [0.052, 0.86], [0.052, 0.92], [0.035, 0.94], [0, 0.94]], { edge: 0.012, n: 120 }));
    s.add(metal({ hex: 0x9fb2c0, rough: 0.18 }), coil(0.185, 0.031, 6.6, 0.98, { squash: 0.8 }), [0, -0.22, 0]);
    s.add(STEEL, lathe([[0.055, 0.78], [0.1, 0.8], [0.225, 0.8], [0.235, 0.775], [0.235, 0.745], [0.15, 0.735], [0.14, 0.7], [0.055, 0.7]], { closed: true, edge: 0.01 }));
    for (const i of [0, PI]) s.add(BRASS, skin(24, 8, (u, v) => { const a = i + 0.12 + u * (PI - 0.24), r = 0.056 + v * 0.036; return [cos(a) * r, 0.806 + (1 - v) * 0.03, sin(a) * r]; }));
    s.add(DARK, lathe([[0.062, -0.24], [0.23, -0.24], [0.24, -0.26], [0.24, -0.285], [0.062, -0.285]], { closed: true, edge: 0.01 }));
  } },
  // Aluminium with three rings, and the rod below.
  piston: { turn: [0.34, -0.5, 0.2], draw(s) {
    const R = 0.42, groove = (y) => [[R, y + 0.022], [R - 0.045, y + 0.022], [R - 0.045, y - 0.022], [R, y - 0.022]];
    s.add(ALU, lathe([[0, 0.7], [0.3, 0.7], [0.32, 0.68], [0.33, 0.705], [R - 0.02, 0.705], [R, 0.685], ...groove(0.6), ...groove(0.5), ...groove(0.4), [R + 0.004, 0.33], [R + 0.004, 0.0], [R - 0.03, -0.02], [R - 0.05, 0], [R - 0.06, 0.4], [0, 0.44]], { edge: 0.006, n: 140 }));
    for (const y of [0.6, 0.5]) s.add(MIRROR, hoop(R - 0.04, R + 0.012, 0.036, { edge: 0.006, n: 140 }), [0, y, 0]);
    s.add(BRASS, hoop(R - 0.04, R + 0.01, 0.036, { edge: 0.005, n: 140 }), [0, 0.4, 0]);
    // The pin goes right through it.
    for (const i of [-1, 1]) s.at([0, 0.18, i * (R - 0.03)], [E, 0, 0], () => { s.add(DARK, hoop(0.085, 0.16, 0.09, { edge: 0.012, n: 64 })); s.add(BRIGHT, hoop(0.055, 0.112, 0.1, { edge: 0.01, n: 64 })); });
    s.add(BRIGHT, hoop(0.055, 0.11, 0.7, { edge: 0.01, n: 64 }), [0, 0.18, 0], 1, [E, 0, 0]);
    // The rod: a waist like an H, and the large eye with its two bolts.
    const f = metal({ hex: 0x9a9fa3, rough: 0.36, cast: 0.14, grain: 50 }), arm = [[-0.085, 0.12], [-0.14, -0.62], [0.14, -0.62], [0.085, 0.12]];
    s.add(f, slab(arm, 0.075, { edge: 0.012 })); for (const x of [-1, 1]) s.add(f, slab([[x * 0.055, 0.1], [x * 0.105, -0.62], [x * 0.15, -0.62], [x * 0.09, 0.1]].slice()[x > 0 ? "slice" : "reverse"](), 0.15, { edge: 0.014 }));
    s.at([0, -0.76, 0], [E, 0, 0], () => { s.add(f, hoop(0.19, 0.285, 0.19, { edge: 0.018, n: 90 })); s.add(COPPER, hoop(0.172, 0.194, 0.196, { edge: 0.006, n: 90 })); });
    for (const x of [-1, 1]) { s.add(f, box(0.13, 0.2, 0.19, 0.02), [x * 0.285, -0.76, 0]); s.add(BRIGHT, hex(0.058, 0.07), [x * 0.29, -0.885, 0]); s.add(BRIGHT, hex(0.052, 0.05), [x * 0.29, -0.64, 0]); }
    s.add(DARK, box(0.72, 0.012, 0.194, 0.003), [0, -0.76, 0]);
  } },
  // A cog wheel with its shining hub.
  cog: { turn: [0.3, -0.58, 0.06], draw(s) {
    const n = 18, R = 0.6, pts = [], G = metal({ hex: 0xa9afb4, rough: 0.27, dirty: 0.9, brush: [60, 60, 8] });
    for (let i = 0; i < n; i++) for (const [t, r] of [[-0.3, R - 0.115], [-0.215, R - 0.06], [-0.13, R - 0.004], [-0.1, R], [0.1, R], [0.13, R - 0.004], [0.215, R - 0.06], [0.3, R - 0.115]]) { const a = ((i + t) / n) * 2 * PI; pts.push([cos(a) * r, sin(a) * r]); }
    s.add(G, slab(pts, 0.25, { edge: 0.016, n: 48, holes: [[0, 0, 0.4]] }));
    // Five holes in the thinner plate between rim and hub.
    s.add(G, slab(Array.from({ length: 90 }, (_, i) => [cos((i / 90) * 2 * PI) * 0.42, sin((i / 90) * 2 * PI) * 0.42]), 0.13, { edge: 0.008, n: 40, holes: [[0, 0, 0.1], ...Array.from({ length: 5 }, (_, i) => [cos(i * 1.2566 + 0.3) * 0.288, sin(i * 1.2566 + 0.3) * 0.288, 0.076])] }));
    s.add(BRIGHT, hoop(0.105, 0.19, 0.36, { edge: 0.02, n: 90 }), [0, 0, 0], 1, [E, 0, 0]);
    s.add(DARK, box(0.055, 0.06, 0.34, 0.006), [0, 0.118, 0]);
  } },
  // The lever of a brake beside its rubber grip.
  lever: { turn: [0.75, 0.2, 0.32], draw(s) {
    s.add(BRIGHT, hoop(0.055, 0.082, 0.62, { edge: 0.008 }), [-0.62, 0, 0], 1, [0, 0, E]);
    // The grip with its rings, thick at the end.
    s.add(rubber({ hex: 0x232527, dust: 0.16, coat: 0.45 }), lathe([[0.083, 0.46], [0.19, 0.46], [0.19, 0.4], [0.128, 0.385], ...Array.from({ length: 13 }, (_, i) => [[0.142, 0.36 - i * 0.068], [0.142, 0.325 - i * 0.068], [0.12, 0.315 - i * 0.068], [0.12, 0.302 - i * 0.068]]).flat(), [0.15, -0.53], [0.17, -0.58], [0.15, -0.62], [0, -0.63]], { edge: 0.012, n: 80 }), [0.23, 0, 0], 1, [0, 0, E]);
    // Its clamp on the bar, and the lever that turns in it.
    s.add(ALU, hoop(0.084, 0.135, 0.17, { edge: 0.016 }), [-0.42, 0, 0], 1, [0, 0, E]); s.add(ALU, box(0.17, 0.12, 0.26, 0.03), [-0.42, 0, 0.2]); s.add(STEEL, hex(0.045, 0.06), [-0.42, 0.075, 0.09]);
    s.add(BRIGHT, hex(0.06, 0.24, { edge: 0.012 }), [-0.4, 0, 0.27]); s.add(BRASS, drum(0.03, 0.27, { n: 32 }), [-0.4, 0, 0.27]);
    const c = curve([[-0.5, 0, 0.3], [-0.36, 0, 0.29], [-0.12, 0, 0.4], [0.2, 0, 0.46], [0.56, 0, 0.44], [0.84, 0, 0.4]]);
    s.add(ALU, skin(36, 160, (u, v) => { const p = c.getPointAt(v), t = c.getTangentAt(v), a = u * 2 * PI, w = v < 0.16 ? 0.085 - v * 0.12 : 0.066 - 0.018 * sin((v - 0.16) * 3.4), h = 0.043, k = v < 0.012 || v > 0.99 ? 0.02 : 1; return [p.x - t.z * cos(a) * w * k, sin(a) * h * k, p.z + t.x * cos(a) * w * k]; }, { ring: true }));
    s.add(ALU, ball(0.075, 40), [0.86, 0, 0.398]);
    s.add(smoothly({ hex: 0x1e2022, coat: 0.6 }), pipe([[-0.52, 0, 0.27], [-0.66, 0, 0.26], [-0.82, 0.02, 0.3], [-0.96, 0.02, 0.42]], 0.032, { n: 60 })); s.add(BRASS, hoop(0.02, 0.052, 0.09, { edge: 0.01, n: 32 }), [-0.56, 0, 0.268], 1, [0, 0, E]);
  } },
  // A bulb whose wire glows.
  bulb: { turn: [0.16, -0.5, 0.36], halo: 0.055, draw(s) {
    const GLASS = glass({ hex: 0xf4faff, haze: 0.05 }), WIRE = light(0xffc25a, 9), C = [0, 0.32, 0];
    s.add(GLASS, lathe([[0.001, 0.8], [0.12, 0.785], [0.26, 0.72], [0.37, 0.6], [0.425, 0.44], [0.42, 0.28], [0.36, 0.12], [0.27, -0.02], [0.215, -0.14], [0.2, -0.24]], { edge: 0.05, n: 128 }));
    s.add(BRASS, lathe([[0, -0.2], [0.205, -0.2], [0.228, -0.215], [0.228, -0.3], [0.205, -0.315], [0.205, -0.56], [0.215, -0.57], [0.215, -0.6], [0.18, -0.625], [0, -0.63]], { edge: 0.01, n: 110 }));
    for (const x of [-1, 1]) s.add(STEEL, drum(0.028, 0.07, { n: 28 }), [x * 0.225, -0.46, 0], 1, [0, 0, E]);
    s.add(smoothly({ hex: 0x17181a }), lathe([[0.17, -0.62], [0.16, -0.655], [0, -0.66]], { edge: 0.01, n: 60 })); for (const x of [-0.07, 0.07]) s.add(BRIGHT, ball(0.042, 24), [x, -0.665, 0], [1, 0.6, 1]);
    s.add(smoothly({ hex: 0xcfdde0, coat: 1, rough: 0.2 }), lathe([[0.085, -0.2], [0.06, -0.08], [0.04, 0.06], [0.045, 0.1], [0, 0.12]], { edge: 0.02, n: 40 }));
    for (const x of [-1, 1]) s.add(STEEL, pipe([[x * 0.03, 0.08, 0], [x * 0.06, 0.2, 0], [x * 0.17, 0.36, 0], [x * 0.18, 0.43, 0]], 0.011, { n: 30, m: 8 }));
    s.add(WIRE, coil(0.032, 0.0115, 12, 0.37, { m: 8 }), [0.185, 0.43, 0], 1, [0, 0, E]);
    void C;
  } },
  // Three of them, each with the colour that says how much it bears.
  fuse: { turn: [0.36, -0.3, 0], draw(s) {
    const fuse = (hexa) => {
      const P = smoothly({ hex: hexa, rough: 0.22, coat: 1, dirty: 0.35 }), Z = metal({ hex: 0xd3d6d6, rough: 0.24 });
      s.add(P, box(0.66, 0.2, 0.17, 0.035), [0, 0.3, 0]); for (const x of [-1, 1]) s.add(P, box(0.17, 0.32, 0.12, 0.022), [x * 0.2, 0.08, 0]); s.add(P, box(0.54, 0.07, 0.12, 0.02), [0, -0.05, 0]);
      for (const x of [-1, 1]) { s.add(Z, slab([[-0.075, 0.2], [-0.075, -0.3], [-0.045, -0.36], [0.045, -0.36], [0.075, -0.3], [0.075, 0.2]], 0.036, { edge: 0.008 }), [x * 0.18, -0.2, 0]); s.add(BRIGHT, drum(0.022, 0.012, { n: 24 }), [x * 0.2, 0.402, 0]); }
      // The thin thread inside: it is whole.
      s.add(Z, pipe([[-0.12, 0.02, 0], [-0.07, 0.15, 0], [0, 0.07, 0], [0.07, 0.15, 0], [0.12, 0.02, 0]], 0.021, { n: 50, m: 12 }));
    };
    s.at([-0.5, -0.02, -0.12], [0, 0.28, 0.3], () => fuse(0xd8281e)); s.at([0.5, 0.0, -0.1], [0, -0.16, -0.28], () => fuse(0xf2b51c)); s.at([0, -0.06, 0.24], [0, 0.06, 0], () => fuse(0x1f6fd6));
  } },
};
function floor2(v) { return Math.min(4, Math.floor(v)); }
void paint; void rock;
