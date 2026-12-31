// Tools he makes out of a log and a stone, wherever he is: see kits.js. The first number goes along the handle, the second down to him;
// the finished drawing is also what he holds in his hand. Each of them has one moment: the axe gets its bright edge, the stone of the
// pick swings through the wood, the crooked branch of the spear snaps straight.
const P = Math.PI, { sin, cos, min, max, abs, hypot, floor, atan2, exp } = Math;
const WOOD = 0xf0c48c, PALE = 0xf0d6a2, DARK = 0x241710, BAST = 0x4a2f22, CORD = 0x9a7148, ROCK = 0xffffff, KEEN = 0xe3ebee, ROPE = 0xcaa768;
const mix = (a, b, u) => a + (b - a) * u, span = (v, a, b) => max(0, min(1, (v - a) / (b - a))), hard = (u) => u * u, out = (u) => 1 - (1 - u) ** 3;
// A die that always falls the same way: a thing never changes its face.
const die = (n) => { const v = sin(n * 91.7 + 3.1) * 43758.5453; return v - floor(v); };

// ---------- shapes ----------
// A smooth line through some points, every number of them is carried along: one place on it, from 0 to 1, and n + 1 of them.
const place = (pts, t) => { const v = t * (pts.length - 1), k = max(0, min(pts.length - 2, floor(v))), u = v - k, [a, b, c, d] = [-1, 0, 1, 2].map((q) => pts[max(0, min(pts.length - 1, k + q))]); return b.map((_, j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * u + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * u * u + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * u ** 3)); };
const smooth = (pts, n) => Array.from({ length: n + 1 }, (_, i) => place(pts, i / n));
// Where such a line is at a point along the handle.
const on = (line, a) => { let i = 1; while (i < line.length - 1 && line[i][0] < a) i++; const p = line[i - 1], q = line[i], u = span(a, p[0], q[0]); return p.map((c, k) => mix(c, q[k], u)); };
// Rings around a line of [along, down, how wide, how high]. They begin underneath, nobody sees where they close. cut: how far its ends
// lean, so that one looks onto the pale wood from above: everything that would stand out over the cut lies on it.
const rings = (line, n = 12, { lump, cut = [0, 0] } = {}) => line.map(([a, b, r, h = r], i) => {
  const m = line.length - 1, p = line[max(0, i - 1)], q = line[min(m, i + 1)], l = hypot(q[0] - p[0], q[1] - p[1]) || 1, c = (q[0] - p[0]) / l, s = (q[1] - p[1]) / l;
  return Array.from({ length: n + 1 }, (_, j) => { const w = P * 1.5 - (2 * P * (j % n)) / n, k = lump ? lump(i, j % n, a, w) : 1, u = cos(w) * r * k, up = sin(w) * h * k; return [max(line[0][0] + cut[0] * (up + h), min(line[m][0] - cut[1] * (up + h), i === 0 ? -9 : i === m ? 9 : a - s * u)), b + c * u, up]; });
});
// The cut end of a stick with its year rings.
function cap(o, ring, left, hex = PALE) {
  const mid = [0, 1, 2].map((c) => ring.slice(1).reduce((a, p) => a + p[c], 0) / (ring.length - 1)), rows = [0, 0.3, 0.36, 0.62, 0.68, 1].map((q) => ring.map((p) => p.map((c, k) => mid[k] + (c - mid[k]) * q)));
  return o.skin("plain", hex, left ? rows : rows.reverse(), { tone: (i) => [1.06, 0.98, 0.8, 0.96, 0.78, 0.92][left ? i : 5 - i], worn: 0, fade: 0.1 });
}
function stick(o, kind, hex, line, { n, lump, cut, ends = [1, 1], ...more } = {}) { const r = rings(line, n, { lump, cut }); o.skin(kind, hex, r, more); ends.forEach((on2, i) => on2 && cap(o, i ? r.at(-1) : r[0], !i)); return o; }
// Dark bast around the grip, strip over strip, and a cord crosswise over it.
function wrap(o, line, from, to, { pitch = 0.03, n = 12 } = {}) {
  const m = Math.round((to - from) / 0.0055), at = Array.from({ length: m + 1 }, (_, i) => { const a = mix(from, to, i / m), [, b, r] = on(line, a); return [a, b, r + (i && i < m ? 0.004 : 0)]; }), saw = (a, w) => { const v = (a - from) / pitch + w / (2 * P) + 5; return v - floor(v); };
  o.skin("plain", BAST, rings(at, n, { lump: (i, j, a, w) => (i && i < m ? 1 + 0.12 * saw(a, w) : 1) }), { tone: (i, j, p) => 0.62 + 0.75 * saw(p[0], P * 1.5 - (2 * P * j) / n), worn: 0.15 });
  for (const s of [-1, 1]) { const k = 40, turns = (to - from) / 0.058; o.wire("plain", CORD, Array.from({ length: k + 1 }, (_, i) => { const u = i / k, a = mix(from + 0.008, to - 0.008, u), [, b, r] = on(line, a), w = s * u * turns * 2 * P + P / 2; return [-sin(w) * (r + 0.0085), a, b + cos(w) * (r + 0.0085)]; }), 0.0032, 4); }
  return o;
}
// So much of a thing is done: something happens once, and never when a saved game is laid out.
const beat = (c, key, yes, fn) => { if (yes && !c[key] && c.live) fn(); c[key] = yes; };
// A group that is only there until his hand has taken it away.
const gone = (c, name, yes) => { (c.q.gone ??= {})[name] = yes; c.hide(c.own(name), yes); };

// ---------- the axe ----------
const HAFT = smooth([[-0.135, 0.02, 0.034], [-0.112, 0.016, 0.036], [-0.06, 0.004, 0.031], [0.02, -0.005, 0.0265], [0.16, -0.008, 0.025], [0.36, -0.003, 0.025], [0.54, 0.001, 0.0265], [0.66, 0, 0.0265], [0.735, 0, 0.025]], 26);
const LEFT = [[0.57, -0.066], [0.562, -0.03], [0.56, 0.03], [0.553, 0.075], [0.525, 0.14], [0.487, 0.19], [0.448, 0.236]], RIGHT = [[0.69, -0.07], [0.7, -0.03], [0.704, 0.03], [0.712, 0.075], [0.74, 0.135], [0.768, 0.17], [0.802, 0.2]];
const EDGE = [[0.448, 0.236], [0.525, 0.278], [0.625, 0.294], [0.725, 0.27], [0.802, 0.2]];
// The edge itself, and how far the ground band reaches in from it: v 0 is the edge, 1 its inner line.
const rim = (s, v) => { const p = place(EDGE, s), a = place(EDGE, max(0, s - 0.02)), b = place(EDGE, min(1, s + 0.02)), l = hypot(b[0] - a[0], b[1] - a[1]), w = 0.05 * sin(P * s) ** 0.55 * v; return [p[0] + ((b[1] - a[1]) / l) * w, p[1] - ((b[0] - a[0]) / l) * w]; };
const head = (s, t) => { const a = place(LEFT, t), b = place(RIGHT, t), i = rim(s, 1), l = LEFT.at(-1), r = RIGHT.at(-1), k = t * t; return [mix(a[0], b[0], s) + (i[0] - mix(l[0], r[0], s)) * k, mix(a[1], b[1], s) + (i[1] - mix(l[1], r[1], s)) * k]; };
const COLS = Array.from({ length: 27 }, (_, i) => i / 26), GRIND = [0.1, 0.3, 0.5, 0.7, 0.9].map((s) => rim(s, 0.5)), ALONG = [[0.45, 0.25], [0.8, 0.25]], BACK = [ALONG[1], ALONG[0]];
const notch = (s) => 0.004 * (die(s * 77) - 0.6) + [[0.24, 0.02], [0.52, 0.026], [0.73, 0.018]].reduce((a, [at, d]) => max(a, d * max(0, 1 - abs(s - at) / 0.05)), 0);

// ---------- the pick ----------
const HELVE = smooth([[-0.13, 0.014, 0.034, 0.034], [-0.108, 0.011, 0.036, 0.036], [-0.05, 0.002, 0.03, 0.03], [0.05, -0.004, 0.0265, 0.0265], [0.25, -0.006, 0.026, 0.026], [0.45, -0.002, 0.028, 0.028], [0.57, 0, 0.032, 0.032], [0.635, 0, 0.05, 0.042], [0.68, 0, 0.064, 0.048], [0.76, 0, 0.064, 0.048], [0.815, 0, 0.05, 0.04]], 30);
const HUB = [0.42, 0], BOW = 0.3, HALF = 0.98, OPEN = -0.7, horn = (w) => [HUB[0] + BOW * cos(w), HUB[1] + BOW * sin(w)];
function crescent(o, from, to, n, more, kind = "rock", hex = ROCK, big = 1) {
  return o.skin(kind, hex, Array.from({ length: n + 1 }, (_, i) => { const w = mix(from, to, i / n), u = abs(w) / HALF, wide = 0.098 * (1 - u ** 2.1) * big + 0.002, h = 0.034 * (1 - u ** 2.4) * big + 0.001; return [[0.5, 0], [0.34, 0.66], [0.04, 1], [-0.3, 0.6], [-0.5, 0]].map(([r, up]) => [HUB[0] + (BOW + r * wide) * cos(w), HUB[1] + (BOW + r * wide) * sin(w), up * h]); }), { both: true, ...more });
}

// ---------- the spear ----------
const SHAFT = smooth([[-0.125, 0, 0.024], [-0.1, 0, 0.0265], [0, 0.001, 0.0245], [0.12, 0, 0.0235], [0.3, 0.001, 0.0225], [0.47, 0, 0.0225], [0.58, 0, 0.022], [0.62, 0, 0.019]], 40), TURNS = [0.548, 0.566, 0.584, 0.602, 0.62];
const A0 = -0.125, A1 = 0.6, arch = (a) => { const s = span(a, A0, A1); return -(0.086 * sin(P * s) - 0.018 * sin(2 * P * s)); }, lean = (a) => { const s = span(a, A0, A1); return (-P * (0.086 * cos(P * s) - 0.036 * cos(2 * P * s))) / (A1 - A0); };
// A point of the straight spear, [along, down], as it lies in the crooked one, and how far it is turned there. k: how crooked it still is.
const bow = (a, b, k) => { const w = Math.atan(lean(a) * k), over = a - max(A0, min(A1, a)); return [a - sin(w) * b, k * (arch(a) + over * lean(a)) + cos(w) * b, w]; };
function crook(c, k) {
  const { q } = c, tip = c.part("tip"), [y, z] = [q.c.y, q.c.z];
  q.body.traverse((m) => {
    if (!m.isMesh) return;
    const { position: p, normal: n } = m.geometry.attributes, was = (m.userData.straight ??= [p.array.slice(), n.array.slice()]);
    for (let i = 0; i < p.count * 3; i += 3) { const [a, b, w] = bow(was[0][i + 1] + y, was[0][i + 2] + z, k), u = was[1][i + 1], v = was[1][i + 2]; p.array[i + 1] = a - y; p.array[i + 2] = b - z; n.array[i + 1] = u * cos(w) - v * sin(w); n.array[i + 2] = u * sin(w) + v * cos(w); }
    p.needsUpdate = n.needsUpdate = true;
  });
  const lay = (g, a) => { const [x, b, w] = bow(a, 0, k); c.slide(g, x - a, b); c.spin(g, w); };
  lay(tip.own("point"), 0.64);
  TURNS.forEach((a, i) => lay(tip.own("turn" + i), a));
}

export const KIT = {
  // ---------------------------------------------------------------- a stick, a stone with its wedge, and an edge that shines
  axe: {
    where: "hand", scale: 430, at: [-10, -8], show: "roll", held: true, left: "stone",
    parts: [
      {
        id: "haft", name: "Рукоять", at: [-96, 140, -2], from: [-0.06, 0], sound: "wood", act: "rest",
        draw(o) { stick(o, "wood", WOOD, HAFT, { cut: [0.8, 0.3], n: 14, tone: (i, j) => 1.25 + 0.16 * sin(j * 2.3 + sin(i * 0.4)) }); wrap(o, HAFT, -0.085, 0.1); },
      },
      {
        id: "head", name: "Камень", at: [226, 90, 0], from: [0.26, 0], sound: "stone",
        draw(o) {
          const S = [0, 0.035, 0.2, 0.4, 0.6, 0.8, 0.965, 1], Q = [0, 0.035, 0.16, 0.34, 0.5, 0.66, 0.82, 1], up = (s, t) => (s <= 0 || s >= 1 || t <= 0 ? 0 : (s < 0.05 || s > 0.95 || t < 0.05 ? 0.72 : 1) * on([[0, 0.034], [0.16, 0.05], [0.34, 0.05], [0.5, 0.036], [0.7, 0.026], [1, 0.0175]], t)[1]);
          o.skin("rock", ROCK, S.map((s, i) => Q.map((t, j) => { const inner = i > 1 && i < 6 && j > 1 && j < 7, d = inner ? 0.012 : 0, [a, b] = head(s, t); return [a + (die(i * 9 + j) - 0.5) * d, b + (die(i * 5 + j * 7) - 0.5) * d, up(s, t) * (inner ? 0.88 + 0.24 * die(i * 3 + j * 11) : 1)]; })), { both: true, flat: 0.16, tone: () => 1.2 });
          o.own("edge", [...rim(0.5, 0.2), 0]).skin("shiny", KEEN, COLS.map((s) => [[...rim(s, 0.45), 0.0085], [...rim(s, 0), 0.001]]), { both: true, worn: 0, fade: 0 });
          o.own("band", [...rim(0.5, 0.7), 0]).skin("shiny", KEEN, COLS.map((s) => [[...rim(s, 1), 0.0168], [...rim(s, 0.45), 0.0085]]), { both: true, worn: 0, fade: 0, tone: () => 0.93 });
          o.own("_dull", [...rim(0.5, 0.2), 0]).skin("rock", ROCK, COLS.map((s) => [[...rim(s, 0.62), 0.0135], [...rim(s, max(0.16, notch(s) / 0.05 + 0.1)), 0.008], [...rim(s, notch(s) / 0.05 - 0.02), 0]]), { both: true, flat: 0.2, tone: () => 0.85 });
          o.own("_rough", [...rim(0.5, 0.7), 0]).skin("rock", ROCK, COLS.map((s) => [[...rim(s, 1.12), 0.0205], [...rim(s, 0.44), 0.012]]), { both: true, flat: 0.2, tone: () => 0.95 });
          o.own("wedge", [0.74, 0, 0]).slab("plain", PALE, [[0.65, -0.002], [0.752, -0.021, 0.004], [0.752, 0.021, 0.004], [0.65, 0.002]], 0.062, { bevel: 0.004 });
        },
        // It hangs crooked, and the wedge in it drives itself home.
        act: {
          sec: 0.5,
          show(u, c) {
            const one = hard(span(u, 0.12, 0.3)), two = hard(span(u, 0.6, 0.76));
            c.slide(c.own("wedge"), 0.06 * (1 - 0.6 * one - 0.4 * two), 0);
            c.spin(c.body, 0.1 * (1 - 0.7 * one - 0.3 * two));
            beat(c, "k1", u >= 0.3, () => { c.play("desk-hit", 0.55, 1); c.push(-26, 0, -0.1); });
            beat(c, "k2", u >= 0.76, () => { c.play("desk-hit", 0.8, 1); c.push(-44, 0, 0.12); c.quake(0.5); c.dust(0.7, 0.0, 2, 0xcfc4b0); });
          },
        },
      },
    ],
    last: {
      do: "rub", text: "Наточите топор", tool: "stone", on: "head", path: GRIND, times: 2, x: -0.012,
      show(u, c) {
        const one = span(u, 0, 0.5), two = span(u, 0.5, 1);
        c.come(c.own("edge"), one, ALONG); c.go(c.own("_dull"), one, ALONG); gone(c, "_dull", one >= 1);
        c.come(c.own("band"), two, BACK); c.go(c.own("_rough"), two, BACK); gone(c, "_rough", two >= 1);
        if (c.tool) c.sparks(...c.tool, 2);
      },
    },
  },

  // ---------------------------------------------------------------- a handle with a slot, and the stone sickle that is pulled through it
  pick: {
    where: "hand", scale: 425, at: [-10, -14], show: "roll", held: true, left: "log",
    parts: [
      {
        id: "haft", name: "Рукоять", at: [-92, 144, -1.5], from: [-0.06, 0], sound: "wood", act: "rest",
        draw(o) {
          const square = (a, w) => mix(1, (abs(cos(w)) ** 4 + abs(sin(w)) ** 4) ** -0.25, span(a, 0.58, 0.68));
          stick(o, "wood", WOOD, HELVE, { cut: [0.8, 0], n: 16, lump: (i, j, a, w) => square(a, w), tone: (i, j) => 1.25 + 0.14 * sin(j * 2.1 + sin(i * 0.5)) });
          wrap(o, HELVE, -0.08, 0.1);
          o.pin("plain", DARK, 0.72, 0, 0.026, 0.098, { seg: 18 });
          o.own("peg", [0.72, 0, -0.03]).dish("plain", PALE, [[0.016, -0.05], [0.017, 0.03], [0.021, 0.046], [0.021, 0.056], [0.014, 0.063], [0, 0.064]], 0.72, 0, { seg: 14 });
        },
      },
      {
        id: "stone", name: "Камень", at: [262, 30, 40], from: [-0.12, -0.14], sound: "stone", act: "slip",
        draw(o) { const s = o.own("sickle", [...HUB, 0]); crescent(s, -HALF, HALF, 22, { flat: 0.14, tone: () => 1.05 }); for (const e of [-1, 1]) crescent(s, e < 0 ? -HALF : HALF * 0.76, e < 0 ? -HALF * 0.76 : HALF, 8, { worn: 0, fade: 0.1 }, "shiny", KEEN, 1.06); },
      },
    ],
    last: {
      do: "pull", text: "Протяните камень", tool: "hand", on: "stone", from: horn(HALF + OPEN + 0.02), to: horn(HALF),
      show(u, c) {
        c.spin(c.own("sickle"), OPEN * (1 - u));
        const peg = c.part("haft").own("peg");
        c.slide(peg, 0, 0, -0.055);
        if (u >= 1) { if (c.live) c.move(0.18, (v) => c.slide(peg, 0, 0, -0.055 * (1 - hard(v))), () => { c.push(0, 60, 0.1); }); else c.slide(peg, 0, 0, 0); }
        else c.dust(0.72, 0.07, 1, 0xb9b4aa);
        beat(c, "jam", u >= 1, () => { c.play("desk-wood", 1); c.quake(1); c.push(0, 90, 0.2); });
      },
    },
  },

  // ---------------------------------------------------------------- a crooked branch, a stone point with its rope, and one long press
  spear: {
    where: "hand", scale: 410, at: [-4, -20], show: "roll", held: true, left: "log",
    parts: [
      {
        id: "shaft", name: "Древко", at: [-104, 142, 0], from: [-0.06, -0.03], sound: "wood", act: "settle",
        draw(o) { stick(o, "wood", WOOD, SHAFT, { cut: [0.8, 0], n: 12, ends: [1, 0], tone: (i, j) => 1.15 + 0.15 * sin(j * 2.2 + sin(i * 0.4)) }); wrap(o, SHAFT, -0.02, 0.1); },
      },
      {
        id: "tip", name: "Остриё", at: [238, 100, -16], from: [0.16, 0], sound: "stone", act: "tap",
        draw(o) {
          const s = o.own("point", [0.64, 0, 0]), T2 = [[0.575, 0.012], [0.63, 0.014], [0.65, 0.05], [0.668, 0.07], [0.7, 0.066], [0.74, 0.052], [0.79, 0.031], [0.83, 0.013], [0.853, 0.0015]];
          s.skin("rock", ROCK, T2.map(([a, b], i) => { const h = [0.012, 0.014, 0.02, 0.024, 0.025, 0.022, 0.016, 0.009, 0.001][i]; return [[-1, 0], [-0.55, 0.6], [0, 1], [0.55, 0.6], [1, 0]].map(([d, up]) => [a, b * d, h * up]); }), { both: true, flat: 0.12, tone: () => 1.5 });
          TURNS.forEach((a, i) => o.own("turn" + i, [a, 0, 0]).wire("plain", i % 2 ? ROPE : 0xb08c50, Array.from({ length: 17 }, (_, j) => { const w = (j / 16) * 2 * P - P / 2; return [-sin(w) * 0.03, a + 0.006 * cos(w), cos(w) * 0.03]; }), 0.0098, 6));
        },
      },
    ],
    last: {
      do: "hold", text: "Выпрямите копьё", tool: "hand", on: "shaft", at: [0.26, -0.085], sec: 0.8,
      show(u, c) {
        crook(c, u < 0.78 ? 1 - 0.6 * (u / 0.78) : 0.4 * (1 - hard(span(u, 0.78, 1))));
        TURNS.forEach((_, i) => { const v = 1 + 0.55 * (1 - span(u, 0.78 + (4 - i) * 0.03, 0.9 + (4 - i) * 0.025)); c.part("tip").own("turn" + i).scale.set(v, 1 + (v - 1) * 0.4, v); });
        beat(c, "snap", u >= 1, () => { c.play("desk-hook", 1); c.quake(1); c.push(0, 60, 0.1); });
      },
    },
  },
};
