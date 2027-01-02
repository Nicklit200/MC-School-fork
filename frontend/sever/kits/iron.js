// What he forges, files and drives together at the bench: see kits.js. The first number goes along the handle, the second down to him.
// Everything is drawn as it is when it is done, show(0) takes it back: what glows is clay in his hands, see knead() in shapes.js.
import { beat, clay, die, ends, flash, gone, hard, knead, mix, on, out, place, rings, sheen, smooth, span, star } from "./shapes.js";

const P = Math.PI, { sin, cos, min, max, abs, sign, hypot, floor, exp } = Math;
const TAPE = 0x2f6fb0, DARK = 0x14181b, IRON = 0x59666e, STEEL = 0xb4bec2, PALE = 0xc8d2d6, RED = 0xb8342a, BRASS = 0xd8b86a;
// A colour in the numbers the renderer counts with, and so much of it.
const lin = (hex) => [16, 8, 0].map((s) => { const v = ((hex >> s) & 255) / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }), times = (c, k) => c.map((v) => v * k);
// How iron glows: from cold, 0, over dark red and orange to nearly white, 1.
const RAMP = [[0, 0.02, 0.012, 0.012], [0.15, 0.07, 0.009, 0.004], [0.35, 0.4, 0.03, 0.004], [0.55, 1, 0.16, 0.01], [0.75, 1, 0.4, 0.04], [0.9, 1, 0.7, 0.2], [1, 1, 0.92, 0.55]];
const glow = (h) => { let i = 1; while (i < RAMP.length - 1 && RAMP[i][0] < h) i++; const a = RAMP[i - 1], b = RAMP[i], u = span(h, a[0], b[0]); return [1, 2, 3].map((k) => mix(a[k], b[k], u)); };
const circle = (a, b, r, n = 22) => Array.from({ length: n }, (_, i) => [a + cos((i / n) * 2 * P) * r, b + sin((i / n) * 2 * P) * r]), box = (a, b, c, d, r = 0) => [[a, b, r], [c, b, r], [c, d, r], [a, d, r]];
// Light lies on polished steel in soft bands, askew. seed: every piece has its own, turn: which way they run, deep: how strong they are.
const steel = (seed, { turn = 0.35, deep = 0.34, many = 15 } = {}) => (c, a, b) => { const v = a * cos(turn) + b * sin(turn); c.multiplyScalar(1 + deep * (0.62 * sin(v * many + seed * 2.1) + 0.38 * sin(v * many * 2.6 + seed * 5))); };
// What the file and the years leave on it: a few fine scratches, some catch the light, some are dark.
function scratches(o, n, [a0, b0, a1, b1], thick, seed, turn = 0.15) { for (let i = 0; i < n; i++) { const a = mix(a0, a1, die(seed + i * 3)), b = mix(b0, b1, die(seed + i * 5 + 1)), l = 0.012 + 0.03 * die(seed + i * 7), w = turn + 0.5 * (die(seed + i * 11) - 0.5); o.line(i % 3 ? 0xc3ced4 : 0x6b7880, [a - cos(w) * l * 0.5, b - sin(w) * l * 0.5], [a + cos(w) * l * 0.5, b + sin(w) * l * 0.5], 0.0009, thick); } return o; }
// Tape around something round: turn beside turn.
const wound = (o, from, to, r, turns, hex = TAPE) => { const n = turns * 2; return o.lathe("shiny", hex, [[r - 0.004, from], [r, from + 0.002], ...Array.from({ length: n - 1 }, (_, i) => [r - (i % 2 ? 0 : 0.0024), from + ((to - from) * (i + 1)) / n]), [r, to - 0.002], [r - 0.004, to]], 0, { seg: 20 }); };
// The blue roll he knows from the self made gun.
const roll = (o, name, a, b) => { const q = o.own(name, [a, b, 0]); q.slab("shiny", TAPE, circle(a, b, 0.075), 0.05, { hole: [circle(a, b, 0.05)], bevel: 0.004, worn: 0.2 }).slab("plain", 0xc8a873, circle(a, b, 0.0505), 0.054, { hole: [circle(a, b, 0.043)], bevel: 0.002 }); for (const r of [0.056, 0.063, 0.069]) q.slab("shiny", 0x255a90, circle(a, b, r + 0.0012), 0.0512, { hole: [circle(a, b, r)], bevel: 0.0004, steps: 1, worn: 0 }); return q; };

// ---------- the machete ----------
// Its back is straight and then slants down to the tip, its belly gets broad towards the end.
const BACK = [[0.112, -0.037], [0.16, -0.044], [0.3, -0.05], [0.46, -0.057], [0.585, -0.062], [0.603, -0.06], [0.746, 0.012]], BELLY = smooth([[0.112, 0.0355], [0.16, 0.04], [0.27, 0.046], [0.4, 0.06], [0.5, 0.075], [0.58, 0.084], [0.64, 0.08], [0.692, 0.062], [0.725, 0.037], [0.746, 0.012]], 40);
const A0 = 0.112, LONG = 0.634, THIRD = LONG / 3, SHORT = 0.13, AT = [0, 0.002, ...Array.from({ length: 26 }, (_, i) => ((i + 1) / 26) * 0.86), 0.89, 0.92, 0.95, 0.975, 0.99, 1];
// Once across the blade: [from its back, -1, to its edge, 1; how thick there]. A groove runs along its back, and the edge is ground.
const FACE = [[-1, 0.8], [-0.95, 1], [-0.64, 1], [-0.52, 0.6], [-0.3, 0.6], [-0.18, 1], [0.5, 0.97], [0.68, 0.9], [1, 0.06]], ACROSS = [...FACE.slice(0, 6).reverse().map(([t, h]) => [t, -h]), ...FACE, ...FACE.slice(5).reverse().map(([t, h]) => [t, -h])];
// w: how far each third of the bar is beaten. more(i, j): how far it stands out over that.
const blade = (w, more = () => 0) => AT.map((s, i) => {
  const v = s * 3, k = min(2, floor(v)), f = v - k, a = A0 + s * LONG, W = f < 0.22 && k ? mix(w[k - 1], w[k], 0.5 + f / 0.44) : f > 0.78 && k < 2 ? mix(w[k], w[k + 1], (f - 0.78) / 0.44) : w[k];
  let x = A0 + f * mix(SHORT, THIRD, w[k]);
  for (let q = 0; q < k; q++) x += mix(SHORT, THIRD, w[q]);
  const y = on(BACK, a)[1], z = on(BELLY, a)[1], m = (y + z) / 2, half = (z - y) / 2, thin = mix(0.0082, 0.0055, s), shut = i && i < AT.length - 1 ? 1 : 0;
  return ACROSS.map(([t, h], j) => { const e = more(i, j) * shut, b = mix(t * 0.026, m + t * half, W), up = mix(sign(h) * (abs(t) > 0.9 ? 0.013 : 0.021), h * thin, W); return [x, shut ? b + sign(t) * e : m * W, shut ? up + sign(h) * e : 0]; });
});
// q: how far the cold has come from the hilt to the tip.
const hot = (i, j, q) => max(0, 0.5 + 0.42 * span(AT[i], 0, 0.4) - 0.16 * abs(ACROSS[j][0]) ** 2) * (1 - span(q - AT[i], 0, 0.22));
const gleam = lin(0xc6d0d4), polish = (i, j, q) => { const [t] = ACROSS[j], s = AT[i]; return times(gleam, mix(0.12, 1, span(q - s, 0.12, 0.34)) * (t > 0.9 ? 1.7 : t > 0.6 ? 0.78 : t > -0.55 && t < -0.25 ? 0.5 : t < -0.9 ? 1.25 : 1) * (0.93 + 0.14 * die(i * 3)) * (1 + 0.24 * cos(s * 9 - 1.2))); };
function form(c, w, q) {
  knead(c.own("blade"), [blade(w)], (k, i, j) => polish(i, j, q));
  knead(c.own("_heat"), [blade(w, (i, j) => (hot(i, j, q) > 0.09 ? 0.0012 : -0.0024))], (k, i, j, up) => times(glow(hot(i, j, q)), 0.78 + 0.28 * abs(up)));
}

// ---------- the crowbar ----------
// The claw is a tongue of iron: so far along it, so far beside its middle line, bent so much. It gives way between S0 and S1.
const END = 0.53, S0 = 0.035, S1 = 0.185, TIP = 0.3, FULL = 2.18;
const curl = (s, t, u) => { const k = (u * FULL) / (S1 - S0), w = k * max(0, min(S1, s) - S0), r = max(0, s - S1), x = END + min(s, S0) + (k > 1e-3 ? sin(w) / k : max(0, min(S1, s) - S0)) + cos(w) * r, y = (k > 1e-3 ? (1 - cos(w)) / k : 0) + sin(w) * r; return [x - sin(w) * t, y + cos(w) * t, w]; };
const NECK = [0, 0, 0.004, 0.02, 0.035, 0.055, 0.075, 0.095, 0.115, 0.135, 0.155, 0.17, 0.185, 0.197, 0.206], HORN = [0.206, 0.216, 0.228, 0.242, 0.258, 0.274, 0.288, 0.296, 0.3, 0.3], RIM = [0, 38, 52, 90, 128, 142, 180, 218, 232, 270, 308, 322, 360].map((w) => ((270 - w) * P) / 180), square = (w, p = 7) => (abs(cos(w)) ** p + abs(sin(w)) ** p) ** (-1 / p);
// How wide it is, how wide the notch in it, how thick.
const width = (s) => on([[0, 0.032], [0.03, 0.0275], [0.11, 0.0265], [0.155, 0.032], [0.206, 0.047], [0.25, 0.0545], [0.288, 0.0555], [0.3, 0.053]], s)[1], notch = (s) => on([[0.206, 0], [0.228, 0.006], [0.258, 0.017], [0.288, 0.0245], [0.3, 0.0265]], s)[1], deep = (s) => on([[0, 0.032], [0.03, 0.0275], [0.12, 0.0255], [0.17, 0.022], [0.206, 0.0185], [0.25, 0.013], [0.285, 0.006], [0.3, 0.0016]], s)[1];
const claw = (u, more = () => 0) => [
  NECK.map((s, i) => RIM.map((w, j) => { const e = more(0, i, j), shut = i ? 1 : 0, q = square(w), [a, b] = curl(s, shut * (width(s) + e) * cos(w) * q, u); return [a, b, shut * (deep(s) + e) * sin(w) * q]; })),
  ...[-1, 1].map((side, k) => HORN.map((s, i) => RIM.map((w, j) => { const e = more(k + 1, i, j), shut = i < HORN.length - 1 ? 1 : 0, q = square(w), W = width(s), n = notch(s), [a, b] = curl(s, (side * (W + n)) / 2 + shut * ((W - n) / 2 + e) * cos(w) * q, u); return [a, b, shut * (deep(s) + e) * sin(w) * q]; }))),
];
const along = (k, i) => (k ? HORN[i] : NECK[i]), warm = (k, i, q) => max(0, 0.34 + 0.62 * (along(k, i) / TIP) ** 0.8) * q;
// Dark where the fire was, bright where it has been filed, and brightest along its broken edges.
const coldClaw = (k, i, j) => { const s = along(k, i), v = span(s, 0.15, 0.24); return times([0, 1, 2].map((c) => mix(lin(0x55626a)[c], lin(0xa8b5bc)[c], v)), (0.82 + 0.75 * span(s, 0.27, 0.3)) * (j % 3 ? 1.4 : 0.88) * (0.93 + 0.14 * die(i * 3 + k))); };
// The other end: from the bar to its edge, [along, down, how wide, how high].
const FLAT = [[-0.034, 0, 0.0295, 0.0285], [-0.034, 0, 0.0295, 0.0285], [-0.05, 0, 0.0285, 0.0275], [-0.07, 0.001, 0.029, 0.0255], [-0.095, 0.0035, 0.0325, 0.022], [-0.12, 0.007, 0.037, 0.0175], [-0.145, 0.011, 0.041, 0.013], [-0.158, 0.0135, 0.0425, 0.0105], [-0.165, 0.015, 0.0432, 0.0092], [-0.166, 0.0152, 0.0433, 0.009], [-0.178, 0.0175, 0.0443, 0.0055], [-0.19, 0.02, 0.0452, 0.0012], [-0.19, 0.02, 0.0452, 0.0012]].reverse();
function shape(c, u, q) {
  knead(c.own("iron"), claw(u), coldClaw);
  knead(c.own("_heat"), claw(u, (k, i) => (warm(k, i, q) > 0.09 ? 0.0013 : -0.0026)), (k, i, j, up) => times(glow(warm(k, i, q)), 0.76 + 0.3 * abs(up)));
}

// ---------- the wrench ----------
const BODY = [[-0.122, -0.012, 0.02], [-0.105, -0.044, 0.03], [0, -0.042, 0.05], [0.2, -0.033, 0.1], [0.4, -0.042, 0.06], [0.462, -0.088, 0.05], [0.53, -0.128, 0.05], [0.64, -0.138, 0.06], [0.755, -0.112, 0.05], [0.8, -0.066, 0.02], [0.796, -0.036, 0.006], [0.64, -0.028, 0.006], [0.626, -0.01, 0.01], [0.626, 0.118, 0.02], [0.585, 0.142, 0.03], [0.5, 0.128, 0.04], [0.45, 0.082, 0.04], [0.4, 0.044, 0.05], [0.2, 0.034, 0.1], [0, 0.044, 0.05], [-0.105, 0.046, 0.03], [-0.122, 0.014, 0.02]];
const JAW = [[0.6, 0, 0.004], [0.79, -0.004, 0.004], [0.806, 0.018, 0.014], [0.78, 0.06, 0.03], [0.71, 0.096, 0.03], [0.65, 0.112, 0.012], [0.6, 0.112, 0.006]], WHEEL = [0.532, 0.061], WIDE = 0.085, holes = () => [circle(-0.082, 0, 0.017, 18), box(0.49, 0.016, 0.574, 0.106, 0.008)];

// ---------- the knife of the army ----------
// A clipped point, teeth along the back, and an edge that is still rough: that one he grinds himself. From the guard to the tip, [along, down].
const K0 = 0.112, TIPK = [0.53, 0.016], SPINE = [[K0, -0.034], [0.34, -0.0365], [0.366, -0.0345], [0.45, -0.0125], TIPK], CUTK = smooth([[K0, 0.04], [0.2, 0.0435], [0.32, 0.0465], [0.41, 0.044], [0.475, 0.0345], [0.512, 0.0235], TIPK], 30);
const WHET = [0.16, 0.26, 0.36, 0.44, 0.5].map((a) => [a, on(CUTK, a)[1] - 0.004]), TEETH = Array.from({ length: 7 }, (_, i) => 0.158 + i * 0.0245);
// A strip along the edge, so wide from it towards the middle.
const rim = (wide, out = 0) => [...CUTK.map(([a, b]) => [a, b + out]), ...CUTK.map(([a, b], i) => [a - 0.012 * (i / 30), b - wide * (1 - 0.55 * (i / 30) ** 3)]).reverse()];

export const KIT = {
  // ---------------------------------------------------------------- dark steel, rings of leather, a green cord, and the whetstone
  armyknife: {
    where: "forge", scale: 590, at: [-84, -18], show: "roll", held: true, left: "rope",
    parts: [
      {
        id: "blade", name: "Клинок", at: [106, 119, -3], from: [0.16, 0], sound: "steel", act: "settle",
        draw(o) {
          // The tang goes through the whole handle.
          o.slab("shiny", 0x6d7a82, box(-0.128, -0.011, 0.13, 0.011, 0.003), 0.013, { bevel: 0.002 });
          o.slab("shiny", 0x4b565d, [...SPINE.map(([a, b]) => [a, b, 0.002]), ...CUTK.slice(0, -1).reverse().map(([a, b]) => [a, b])], 0.0225, { bevel: 0.0055, steps: 3, fine: 0.02, worn: 0.5, ink: steel(5, { turn: 0.2, many: 20, deep: 0.3 }) });
          for (const a of TEETH) o.slab("shiny", 0x59656d, [[a - 0.0115, -0.032], [a - 0.0035, -0.0495, 0.001], [a + 0.0115, -0.032]], 0.0205, { bevel: 0.0035, steps: 2, worn: 0.8 });
          // A groove along its middle, and the number they have struck into it.
          o.mark(0x1f272b, box(0.142, -0.0105, 0.338, 0.0035, 0.006), 0.0225).mark(0x7d8b93, box(0.146, 0.0022, 0.334, 0.0042, 0.001), 0.0229);
          for (let i = 0; i < 4; i++) o.line(0x2a3338, [0.124 + i * 0.0042, -0.0075], [0.124 + i * 0.0042, 0.0005], 0.0011, 0.0228);
          scratches(o, 6, [0.17, -0.027, 0.33, -0.014], 0.0226, 4);
          o.own("edge", [0.3, 0.036, 0]).slab("shiny", 0xe2ebef, rim(0.0135, 0.0006), 0.0155, { bevel: 0.0045, steps: 2, worn: 0, ink: steel(2, { turn: 1.2, many: 46, deep: 0.2 }) });
          o.own("_dull", [0.3, 0.036, 0]).slab("metal", 0x5d686f, rim(0.0165, 0.0026), 0.0205, { bevel: 0.004, steps: 2 });
          star(o, "_glint", 0.47, 0.03, 0.03);
        },
      },
      {
        id: "grip", name: "Рукоять", at: [-226, 96, 4], from: [-0.24, 0], sound: "wood", act: "slip",
        draw(o) {
          // Ring beside ring of leather, pressed together, between two pieces of steel.
          const n = 13, r = [[-0.1, 0, 0.001], [-0.1, 0, 0.0265]];
          for (let i = 0; i < n; i++) { const a = -0.1 + (i * 0.186) / n, w = 0.186 / n, k = 0.0305 - 0.0022 * cos((i / (n - 1)) * 2 * P); r.push([a + w * 0.12, 0, k], [a + w * 0.88, 0, k], [a + w, 0, k - 0.0032]); }
          r.push([0.086, 0, 0.001]);
          o.skin("plain", 0xffffff, rings(r, 16), { tone: (i) => { const q = floor((i - 2) / 3) % 3, v = (i - 2) % 3 === 2 ? 0.42 : 1, c = [lin(0x7c5233), lin(0x5f3b23), lin(0x8a6040)][max(0, q)]; return c.map((x) => x * v); }, worn: 0.2 });
          o.slab("shiny", 0x98a4ab, [[0.084, -0.066, 0.012], [0.104, -0.066, 0.008], [0.104, 0.074, 0.008], [0.084, 0.074, 0.012]], 0.046, { bevel: 0.007, steps: 3, fine: 0.02, worn: 1, ink: steel(3, { turn: 1.5, many: 30 }) });
          o.skin("shiny", 0x98a4ab, rings([[-0.136, 0, 0.001], [-0.136, 0, 0.02], [-0.13, 0, 0.0285], [-0.112, 0, 0.0305], [-0.1, 0, 0.0285], [-0.1, 0, 0.001]], 16), { worn: 0.8 });
        },
      },
      {
        id: "cord", name: "Верёвка", at: [212, -84, 0], from: [0, -0.08], sound: "cloth", act: "rest",
        draw(o) {
          const q = o.own("_roll", [-0.088, 0, 0]);
          for (let i = 0; i < 3; i++) q.wire("plain", [0x6d7a45, 0x5a6638, 0x788650][i], Array.from({ length: 31 }, (_, k) => { const w = (k / 30) * 2 * P; return [(i - 1) * 0.009, -0.088 + cos(w) * (0.052 + i * 0.006), sin(w) * (0.046 + i * 0.006)]; }), 0.0062, 6);
          // Its end is tied around the handle first.
          const e = o.own("+tie", [-0.088, 0, 0]);
          for (let i = 0; i < 2; i++) e.wire("plain", i ? 0x5a6638 : 0x6d7a45, Array.from({ length: 23 }, (_, k) => { const w = (k / 22) * 2 * P; return [-sin(w) * 0.0345, -0.0925 + i * 0.0085 + cos(w) * 0.0015, cos(w) * 0.0345]; }), 0.0052, 6);
        },
        then: { do: "wind", text: "Обмотайте рукоять", what: "rope", path: [[-0.082, 0], [0.066, 0]], r: [0.0335, 0.0335], turns: 4, thick: 0.0105, hex: 0x64713f },
      },
    ],
    last: {
      do: "rub", text: "Наточите клинок", tool: "stone", on: "blade", path: WHET, times: 2, x: -0.014,
      show(u, c) {
        if (ends(c, u)) return;
        // The rough iron goes off from the guard to the tip, under it the edge is white.
        const far = min(1, u * 1.04), glint = c.own("_glint");
        c.go(c.own("_dull"), far, [[K0 - 0.01, 0.03], [0.56, 0.03]]); gone(c, "_dull", far >= 1);
        c.grow(glint, 0);
        if (!c.live) return;
        if (u < 1) { if (c.tool) { c.sparks(c.tool[0] + 0.02, c.tool[1] + 0.02, 2); } return; }
        c.play("tool-ring");
        c.move(0.36, (v) => { const [a, b] = place(CUTK, 0.03 + 0.95 * v); c.slide(glint, a - 0.47, b - 0.03); c.grow(glint, 1.2 * sin(P * min(1, v * 1.02)) ** 0.6); c.spin(glint, v * 0.9); }, () => c.grow(glint, 0));
      },
    },
  },

  // ---------------------------------------------------------------- a bar that glows, a dark handle, three blows
  machete: {
    where: "forge", scale: 450, at: [10, -10], show: "roll", held: true, left: "ingot",
    parts: [
      {
        id: "bar", name: "Полоса", at: [92, 118, -2], from: [0.06, 0], sound: "steel", act: "rest",
        draw(o) {
          o.slab("shiny", 0x4a545a, [[-0.1, -0.014, 0.008], [0.13, -0.018], [0.13, 0.018], [-0.1, 0.014, 0.008]], 0.018, { hole: [circle(-0.05, 0, 0.006, 10), circle(0.04, 0, 0.006, 10)], bevel: 0.003 });
          clay(o.own("blade"), "shiny", [blade([1, 1, 1])], (k, i, j) => polish(i, j, 2));
          clay(o.own("_heat"), "glow", [blade([1, 1, 1])], () => [1, 0.4, 0.05]);
        },
      },
      {
        id: "grip", name: "Рукоять", at: [-222, 110, 3], from: [-0.24, 0], sound: "wood", act: "slip",
        draw(o) {
          o.slab("wood", 0x5e4030, [[-0.134, -0.03, 0.02], [-0.06, -0.034, 0.05], [0.04, -0.029, 0.06], [0.105, -0.034, 0.01], [0.105, 0.034, 0.01], [0.04, 0.03, 0.06], [-0.05, 0.036, 0.05], [-0.1, 0.054, 0.02], [-0.134, 0.05, 0.02]], 0.05, { bevel: 0.016, steps: 4 });
          for (const a of [-0.07, 0, 0.07]) o.pin("shiny", 0xc9b27a, a, 0.001, 0.0085, 0.0535);
          o.slab("shiny", 0x8d989e, box(0.102, -0.054, 0.124, 0.054, 0.008), 0.05, { bevel: 0.007, steps: 3 });
        },
      },
    ],
    last: {
      do: "hit", text: "Раскуйте полосу", tool: "forge", sound: "iron-blow", on: "bar", at: [0, 1, 2].map((k) => [A0 + k * THIRD + SHORT / 2, 0]),
      show(u, c) {
        if (ends(c, u)) return;
        const w = [0, 1, 2].map((k) => span(u * 3, k, k + 1)), was = c.w || w;
        c.w = w;
        gone(c, "_heat", u >= 1 && !c.live);
        c.fire("bar", 0.12 + 0.2 * (1 + u), 0, 0.5, u >= 1 && !c.live ? 0 : 0.42, 0xffa45a);
        if (!c.live) return form(c, w, u >= 1 ? 2 : 0);
        c.move(0.14, (v) => form(c, w.map((q, k) => mix(was[k], q, min(1.12, 1.25 * out(v)) - (v > 0.75 ? 0.12 * span(v, 0.75, 1) : 0))), 0), () => form(c, w, 0));
        const k = min(2, floor(u * 3 - 0.01));
        c.sparks(A0 + k * THIRD + 0.07, 0, 12, 0xffc060);
        if (u < 1) return;
        c.quake(1); c.hop(0.5);
        c.wait(0.16, () => { c.play("iron-quench"); c.move(0.4, (v) => { form(c, w, 1.4 * v); c.fire("bar", 0.52, 0, 0.5, 0.42 * (1 - v), 0xffa45a); if (Math.random() < 0.4) c.steam(A0 + LONG * min(1, v * 1.2), 0); }, () => { form(c, w, 2); gone(c, "_heat", true); }); });
      },
    },
  },

  // ---------------------------------------------------------------- a red bar, a claw out of the fire, and tongs
  crowbar: {
    where: "forge", scale: 450, at: [0, -15], show: "roll", held: true, left: "ingot",
    parts: [
      {
        id: "rod", name: "Прут", at: [-90, 132, -2], from: [-0.05, 0], sound: "steel", act: "settle",
        draw(o) {
          const bar = (a, b, r) => rings([[a, 0, 0.001], [a, 0, r * 0.88], [a + 0.003, 0, r], [b - 0.003, 0, r], [b, 0, r * 0.88], [b, 0, 0.001]], 6, { turn: P / 6 });
          o.skin("shiny", RED, bar(-0.04, 0.505, 0.0285), { flat: 0.03, scoop: 0, worn: 0.35 }).skin("shiny", 0x7d8a92, bar(0.503, 0.55, 0.0265), { flat: 0.03, scoop: 0 });
          // Beaten flat, a little bent, and ground sharp at its end.
          clay(o, "shiny", [FLAT.map(([a, b, r, h], i) => RIM.map((w) => { const q = i && i < FLAT.length - 1 ? square(w) : 0.02; return [a, b + cos(w) * r * q, sin(w) * h * q]; }))], (k, i, j) => times(lin(0x93a0a8), (i > 8 ? sheen(1 - (i - 9) / 2) * 1.35 : 0.78 + 0.3 * sin(i * 1.1 + 0.6)) * (j % 3 ? 1.3 : 0.9)));
          wound(o, 0.0, 0.16, 0.034, 6);
        },
      },
      {
        id: "claw", name: "Коготь", at: [194, 104, 14], from: [0.22, 0], sound: "steel", act: "slam",
        draw(o) { clay(o.own("iron"), "shiny", claw(1), coldClaw); clay(o.own("_heat"), "glow", claw(1), () => [1, 0.4, 0.05]); },
      },
    ],
    last: {
      do: "pull", text: "Загните коготь", tool: "tongs", sound: "iron-bend", on: "claw", from: [END + TIP - 0.02, 0], to: curl(TIP - 0.02, 0, 1).slice(0, 2), hand: (u) => curl(TIP - 0.012, 0, u),
      show(u, c) {
        if (ends(c, u)) return;
        const q = 1 - 0.42 * u, [a, b] = curl(0.24, 0, u);
        gone(c, "_heat", u >= 1 && !c.live);
        shape(c, u, u >= 1 && !c.live ? 0 : q);
        c.fire("claw", a, b, 0.42, u >= 1 && !c.live ? 0 : 0.6 * q, 0xffa45a);
        if (!c.live || u < 1) return;
        c.play("iron-ting"); c.quake(0.5);
        c.wait(0.05, () => { c.play("iron-quench", 0.8); c.move(0.4, (v) => { shape(c, 1, q * (1 - v)); c.fire("claw", a, b, 0.42, 0.6 * q * (1 - v), 0xffa45a); if (Math.random() < 0.35) c.steam(a, b); }, () => { shape(c, 1, 0); gone(c, "_heat", true); }); });
      },
    },
  },

  // ---------------------------------------------------------------- a body with a red field, a jaw, a brass wheel that moves it
  wrench: {
    where: "forge", scale: 430, at: [0, -30], show: "roll", held: true, left: "steel",
    parts: [
      {
        id: "body", name: "Корпус", at: [-104, 116, -2], from: [0, 0.06], sound: "steel", act: "settle",
        draw(o) {
          o.slab("shiny", 0x8d9aa2, BODY, 0.062, { hole: holes(), bevel: 0.0115, steps: 3, fine: 0.03, worn: 0.95, ink: steel(1) });
          o.mark(0x232a2e, box(0.082, -0.0235, 0.398, 0.0235, 0.016), 0.062).mark(0xa9311f, box(0.088, -0.0175, 0.392, 0.0175, 0.012), 0.0624).mark(0xd05a3c, box(0.1, -0.013, 0.38, -0.009, 0.002), 0.0628);
          scratches(o, 9, [0.53, -0.105, 0.72, -0.055], 0.0624, 3); scratches(o, 5, [-0.04, -0.027, 0.07, 0.027], 0.0624, 8);
          // The jaw that never moves has teeth where it bites.
          for (let i = 0; i < 9; i++) o.line(0x3d484f, [0.652 + i * 0.016, -0.031 - i * 0.0005], [0.652 + i * 0.016, -0.041 - i * 0.0005], 0.0035, 0.0624);
          o.own("_crust").slab("metal", 0x44586a, BODY.map(([a, b, r]) => [a + (a < 0 ? -0.002 : 0.002), b * 1.03, r]), 0.068, { hole: holes(), bevel: 0.012, steps: 3 });
        },
        then: { do: "rub", text: "Зачистите корпус", tool: "file", path: [[-0.07, 0], [0.62, 0]], times: 2, show(u, c) { const far = min(1, u * 1.6); c.go(c.own("_crust"), far, [[-0.12, 0], [0.8, 0]]); gone(c, "_crust", far >= 1); if (c.tool) { c.sparks(...c.tool, 1); c.chip(...c.tool, 1, 0x4a5a66, { size: 3 }); } } },
      },
      {
        id: "jaw", name: "Челюсть", at: [232, 110, 4], from: [0, 0.16], sound: "steel", act: "slip",
        draw(o) {
          const q = o.own("jaw", [0.7, 0.05, 0]);
          q.slab("shiny", 0xaab6bc, JAW, 0.05, { bevel: 0.009, steps: 3, fine: 0.024, worn: 0.95, ink: steel(4, { turn: -0.6, many: 21 }) });
          for (let i = 0; i < 9; i++) q.line(0x3d484f, [0.632 + i * 0.0175, 0.0035], [0.632 + i * 0.0175, 0.0135], 0.0035, 0.0504);
          scratches(q, 4, [0.65, 0.03, 0.74, 0.06], 0.0504, 5);
          for (let i = 0; i < 5; i++) q.slab("shiny", 0x8f9ba2, [[0.602, 0.011 + i * 0.0205], [0.574, 0.0165 + i * 0.0205, 0.003], [0.574, 0.0235 + i * 0.0205, 0.003], [0.602, 0.029 + i * 0.0205]], 0.036, { bevel: 0.003 });
        },
      },
      {
        id: "wheel", name: "Колёсико", at: [118, 128, 0], from: [0, -0.1], sound: "click", act: "press",
        draw(o) {
          const n = 16, rows = Array.from({ length: 29 }, (_, i) => { const b = mix(-0.041, 0.041, i / 28), shut = i && i < 28 ? 1 : 0; return Array.from({ length: n + 1 }, (_, j) => { const w = P * 1.5 - (2 * P * (j % n)) / n, v = (b / 0.0205 + w / (2 * P) + 9) % 1, r = shut * (0.0385 - 0.0065 * (1 - abs(v * 2 - 1))) * (i < 2 || i > 26 ? 0.88 : 1); return [WHEEL[0] - cos(w) * r, WHEEL[1] + b, sin(w) * r]; }); });
          o.own("wheel", [...WHEEL, 0]).skin("shiny", BRASS, rows, { worn: 0.4, fade: 0, tone: (i, j) => { const b = mix(-0.041, 0.041, i / 28), w = P * 1.5 - (2 * P * (j % n)) / n, v = (b / 0.0205 + w / (2 * P) + 9) % 1; return 0.45 + 0.9 * abs(v * 2 - 1); } });
          o.pin("shiny", 0x9aa6ac, 0.532, 0.012, 0.007, 0.064).pin("shiny", 0x9aa6ac, 0.532, 0.11, 0.007, 0.064);
        },
      },
    ],
    last: {
      do: "turn", text: "Покрутите колёсико", tool: "hand", on: "wheel", at: WHEEL, r: 0.05, turns: 2, sound: "iron-wheel",
      show(u, c) {
        if (ends(c, u)) return;
        c.spin(c.own("wheel"), u * 4 * P, "down");
        c.slide(c.part("jaw").own("jaw"), 0, u >= 1 ? 0 : 0.012 + (WIDE - 0.012) * sin(P * span(u, 0, 1)));
        if (c.live && u >= 1) { c.play("iron-bite"); c.quake(0.8); c.push(0, -60, 0.1); c.sparks(0.7, -0.015, 12); }
      },
    },
  },

  // ---------------------------------------------------------------- a handle out of an oak board, a head, tape, and a wedge of steel
  sledge: {
    where: "forge", scale: 400, at: [0, -8], show: "roll", held: true, left: "steel",
    parts: [
      {
        id: "plank", name: "Доска", at: [-60, 128, -1], from: [0, -0.05], sound: "wood", act: "settle",
        draw(o) {
          const oak = (o2, line, half) => o2.skin("wood", 0xe4bd90, half === undefined ? rings(line, 16) : line.map(([a, b, r, h]) => [...Array.from({ length: 9 }, (_, j) => { const w = half > 0 ? P * 0.5 - (P * j) / 8 : P * 1.5 - (P * j) / 8; return [a, b + cos(w) * r, sin(w) * h]; }), [a, b, half > 0 ? h : -h].map((v, c) => (c === 2 ? (half > 0 ? h : -h) : v))]), { tone: (i, j) => 1.25 + 0.12 * sin(j * 2.2 + sin(i * 0.4)), seed: 2 });
          oak(o, smooth([[-0.125, 0, 0.001, 0.001], [-0.124, 0, 0.034, 0.032], [-0.1, 0, 0.039, 0.036], [-0.03, 0, 0.034, 0.032], [0.1, 0, 0.0285, 0.027], [0.35, 0, 0.028, 0.0265], [0.55, 0, 0.03, 0.028], [0.7, 0, 0.031, 0.029], [0.75, 0, 0.031, 0.029]], 38));
          // Behind the head the end is split: two halves that the wedge drives apart.
          for (const d of [-1, 1]) {
            const q = o.own(d < 0 ? "far" : "near", [0.74, 0, 0]), rows = [0.74, 0.77, 0.8, 0.826, 0.835].map((a, i) => { const k = [1, 1, 1, 0.97, 0.86][i], lean = 0.25 * (a - 0.74); return Array.from({ length: 10 }, (_, j) => { const w = d > 0 ? P * 0.5 - (P * j) / 9 : P * 1.5 - (P * j) / 9; return [a, d * lean + cos(w) * 0.031 * k, sin(w) * 0.029 * k]; }); });
            q.skin("wood", 0xe4bd90, rows, { tone: () => 1.25, seed: 2 });
            // Where it is torn open the wood is pale.
            q.skin("plain", 0xf0c98c, rows.map((r) => [r[0], r[9]].map(([a, , up]) => [a, d * 0.25 * (a - 0.74), up])).map((r) => (d > 0 ? r : r)), { worn: 0, fade: 0, both: false });
            const end = rows.at(-1), mid = [0.836, d * 0.25 * 0.096 + d * 0.012, 0];
            q.skin("plain", 0xf0c98c, [end, end.map(() => mid)], { worn: 0, fade: 0, tone: () => 1.1 });
          }
          o.own("_board", [0.35, -0.01, 0]).slab("wood", 0xf0cfa0, box(-0.13, -0.055, 0.84, 0.042), 0.08, { bevel: 0.004 });
          o.own("_waste", [0.35, 0.07, 0]).slab("wood", 0xf0cfa0, box(-0.13, 0.044, 0.84, 0.095), 0.08, { bevel: 0.004 });
        },
        then: { do: "cut", text: "Выпилите рукоять", tool: "saw", path: [[-0.12, 0.043], [0.83, 0.043]], falls: ["_board", "_waste"], x: -0.042 },
      },
      {
        id: "head", name: "Боёк", at: [262, 60, 0], from: [0.24, 0], sound: "steel", act: "slam",
        draw(o) {
          // One heavy block with broken corners, a waist on both sides of the eye, and two faces that have struck a lot.
          const half = [[0.585, 0.052, 0.012], [0.592, 0.078, 0.01], [0.59, 0.146, 0.01], [0.603, 0.158, 0.006], [0.727, 0.158, 0.006], [0.74, 0.146, 0.01], [0.738, 0.078, 0.01], [0.745, 0.052, 0.012]];
          o.slab("shiny", 0x46596a, [...half.map(([a, b, r]) => [a, -b, r]), ...half.map((p) => p).reverse()], 0.148, { bevel: 0.024, steps: 3, fine: 0.022, worn: 0.8, ink: steel(2, { turn: 1.35, many: 19, deep: 0.3 }) });
          for (const d of [-1, 1]) {
            o.slab("shiny", 0x9eabb2, [[0.6, d * 0.15, 0.004], [0.73, d * 0.15, 0.004], [0.727, d * 0.171, 0.008], [0.603, d * 0.171, 0.008]], 0.138, { bevel: 0.02, steps: 3, fine: 0.02, worn: 1, ink: steel(5 + d, { turn: 0.1, many: 40, deep: 0.25 }) });
            o.line(0x222c34, [0.594, d * 0.0985], [0.736, d * 0.0985], 0.0035, 0.1484).line(0x6f8596, [0.594, d * 0.1025], [0.736, d * 0.1025], 0.002, 0.1484);
          }
          scratches(o, 7, [0.615, -0.13, 0.715, 0.13], 0.1484, 6, 1.3);
        },
      },
      {
        id: "tape", name: "Изолента", at: [-262, 46, 0], from: [0, 0.08], sound: "tape", act: "rest",
        draw(o) { roll(o, "_roll", -0.005, 0); wound(o.own("+grip", [0, 0, 0]), -0.09, 0.08, 0.041, 6); },
        then: { do: "wind", text: "Примотайте боёк", what: "tape", path: [[0.5, 0], [0.58, 0]], r: [0.03, 0.029], turns: 3, hex: TAPE },
      },
      {
        id: "wedge", name: "Клин", at: [206, 158, 0], from: [0.12, 0], sound: "steel", act: "tap",
        draw(o) { o.own("wedge", [0.8, 0, 0]).slab("shiny", 0xc9d4d9, [[0.712, -0.0015], [0.842, -0.0245, 0.004], [0.85, -0.021, 0.003], [0.85, 0.021, 0.003], [0.842, 0.0245, 0.004], [0.712, 0.0015]], 0.05, { bevel: 0.005, steps: 3, fine: 0.012, worn: 1, ink: steel(7, { turn: 1.4, many: 60 }) }); },
      },
    ],
    last: {
      do: "hit", text: "Вбейте клин", tool: "forge", sound: "iron-blow", on: "wedge", at: [[0.93, 0], [0.9, 0], [0.87, 0]],
      show(u, c) {
        c.slide(c.own("wedge"), 0.085 * (1 - u), 0);
        for (const [n, d] of [["far", 1], ["near", -1]]) c.spin(c.part("plank").own(n), d * 0.24 * (1 - u));
        beat(c, "boom", u >= 1, () => { c.play("iron-boom"); c.quake(1); c.hop(1); c.push(-120, 0, 0.3); });
      },
    },
  },
};
