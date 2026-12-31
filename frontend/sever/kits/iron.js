// What he forges, files and drives together at the bench: see kits.js. The first number goes along the handle, the second down to him.
// Everything is drawn as it is when it is done, show(0) takes it back: what glows is clay in his hands, see knead() in shapes.js.
import { beat, clay, die, ends, flash, gone, hard, knead, mix, on, out, rings, smooth, span, star } from "./shapes.js";

const P = Math.PI, { sin, cos, min, max, abs, sign, hypot, floor, exp } = Math;
const TAPE = 0x2f6fb0, DARK = 0x14181b, IRON = 0x59666e, STEEL = 0xb4bec2, PALE = 0xc8d2d6, RED = 0xb8342a, BRASS = 0xd8b86a;
// A colour in the numbers the renderer counts with, and so much of it.
const lin = (hex) => [16, 8, 0].map((s) => { const v = ((hex >> s) & 255) / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }), times = (c, k) => c.map((v) => v * k);
// How iron glows: from cold, 0, over dark red and orange to nearly white, 1.
const RAMP = [[0, 0.02, 0.012, 0.012], [0.15, 0.07, 0.009, 0.004], [0.35, 0.4, 0.03, 0.004], [0.55, 1, 0.16, 0.01], [0.75, 1, 0.4, 0.04], [0.9, 1, 0.7, 0.2], [1, 1, 0.92, 0.55]];
const glow = (h) => { let i = 1; while (i < RAMP.length - 1 && RAMP[i][0] < h) i++; const a = RAMP[i - 1], b = RAMP[i], u = span(h, a[0], b[0]); return [1, 2, 3].map((k) => mix(a[k], b[k], u)); };
const circle = (a, b, r, n = 22) => Array.from({ length: n }, (_, i) => [a + cos((i / n) * 2 * P) * r, b + sin((i / n) * 2 * P) * r]), box = (a, b, c, d, r = 0) => [[a, b, r], [c, b, r], [c, d, r], [a, d, r]];
// Tape around something round: turn beside turn.
const wound = (o, from, to, r, turns, hex = TAPE) => { const n = turns * 2; return o.lathe("shiny", hex, [[r - 0.004, from], [r, from + 0.002], ...Array.from({ length: n - 1 }, (_, i) => [r - (i % 2 ? 0 : 0.0024), from + ((to - from) * (i + 1)) / n]), [r, to - 0.002], [r - 0.004, to]], 0, { seg: 20 }); };
// The blue roll he knows from the self made gun.
const roll = (o, name, a, b) => { const q = o.own(name, [a, b, 0]); q.slab("shiny", TAPE, circle(a, b, 0.075), 0.05, { hole: [circle(a, b, 0.05)], bevel: 0.004, worn: 0.2 }).slab("plain", 0xc8a873, circle(a, b, 0.0505), 0.054, { hole: [circle(a, b, 0.043)], bevel: 0.002 }); for (const r of [0.056, 0.063, 0.069]) q.slab("shiny", 0x255a90, circle(a, b, r + 0.0012), 0.0512, { hole: [circle(a, b, r)], bevel: 0.0004, steps: 1, worn: 0 }); return q; };

// ---------- the machete ----------
// Its back is straight and then slants down to the tip, its belly gets broad towards the end.
const BACK = [[0.118, -0.038], [0.16, -0.044], [0.3, -0.05], [0.46, -0.057], [0.585, -0.062], [0.603, -0.06], [0.746, 0.012]], BELLY = smooth([[0.118, 0.036], [0.16, 0.04], [0.27, 0.046], [0.4, 0.06], [0.5, 0.075], [0.58, 0.084], [0.64, 0.08], [0.692, 0.062], [0.725, 0.037], [0.746, 0.012]], 40);
const A0 = 0.118, LONG = 0.628, THIRD = LONG / 3, SHORT = 0.128, AT = [...Array.from({ length: 27 }, (_, i) => (i / 26) * 0.86), 0.89, 0.92, 0.95, 0.975, 0.99, 1];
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
const NECK = [0, 0.012, 0.035, 0.06, 0.085, 0.11, 0.135, 0.16, 0.185, 0.205, 0.222], HORN = [0.2, 0.215, 0.235, 0.255, 0.275, 0.29, 0.3], RIM = Array.from({ length: 15 }, (_, j) => P * 1.5 - (2 * P * (j % 14)) / 14), square = (w, p = 5) => (abs(cos(w)) ** p + abs(sin(w)) ** p) ** (-1 / p);
const width = (s) => on([[0, 0.031], [0.05, 0.027], [0.12, 0.027], [0.17, 0.034], [0.222, 0.047]], s)[1], prong = (s) => on([[0.2, 0.0235, 0.024], [0.235, 0.0275, 0.0205], [0.27, 0.0325, 0.013], [0.3, 0.0345, 0.002]], s), deep = (s) => on([[0, 0.031], [0.05, 0.026], [0.16, 0.023], [0.22, 0.019], [0.27, 0.0125], [0.3, 0.002]], s)[1];
const claw = (u, more = () => 0) => [
  NECK.map((s, i) => RIM.map((w, j) => { const e = more(0, i, j), shut = i && i < NECK.length - 1 ? 1 : 0, q = square(w), [a, b] = curl(s, shut * (width(s) + e) * cos(w) * q, u); return [a, b, shut * (deep(s) + e) * sin(w) * q]; })),
  ...[-1, 1].map((side, k) => HORN.map((s, i) => RIM.map((w, j) => { const e = more(k + 1, i, j), shut = i && i < HORN.length - 1 ? 1 : 0, q = square(w), [, m, h] = prong(s), [a, b] = curl(s, side * m + shut * (h + e) * cos(w) * q, u); return [a, b, shut * (deep(s) + e) * sin(w) * q]; }))),
];
const along = (k, i) => (k ? HORN[i] : NECK[i]), warm = (k, i, q) => max(0, 0.34 + 0.62 * (along(k, i) / TIP) ** 0.8) * q;
const coldClaw = (k, i, j) => times(lin(k ? 0xc8d2d6 : 0x76838b), k ? 0.8 + 0.5 * (i / 6) : mix(0.75, 1.15, i / 10));
function shape(c, u, q) {
  knead(c.own("iron"), claw(u), coldClaw);
  knead(c.own("_heat"), claw(u, (k, i) => (warm(k, i, q) > 0.09 ? 0.0013 : -0.0026)), (k, i, j, up) => times(glow(warm(k, i, q)), 0.76 + 0.3 * abs(up)));
}

// ---------- the wrench ----------
const BODY = [[-0.122, -0.012, 0.02], [-0.105, -0.044, 0.03], [0, -0.042, 0.05], [0.2, -0.033, 0.1], [0.4, -0.042, 0.06], [0.462, -0.088, 0.05], [0.53, -0.128, 0.05], [0.64, -0.138, 0.06], [0.755, -0.112, 0.05], [0.8, -0.066, 0.02], [0.796, -0.036, 0.006], [0.64, -0.028, 0.006], [0.626, -0.01, 0.01], [0.626, 0.118, 0.02], [0.585, 0.142, 0.03], [0.5, 0.128, 0.04], [0.45, 0.082, 0.04], [0.4, 0.044, 0.05], [0.2, 0.034, 0.1], [0, 0.044, 0.05], [-0.105, 0.046, 0.03], [-0.122, 0.014, 0.02]];
const JAW = [[0.6, 0, 0.004], [0.79, -0.004, 0.004], [0.806, 0.018, 0.014], [0.78, 0.06, 0.03], [0.71, 0.096, 0.03], [0.65, 0.112, 0.012], [0.6, 0.112, 0.006]], WHEEL = [0.532, 0.061], WIDE = 0.085, holes = () => [circle(-0.082, 0, 0.017, 18), box(0.49, 0.016, 0.574, 0.106, 0.008)];

export const KIT = {
  // ---------------------------------------------------------------- a bar that glows, a dark handle, three blows
  machete: {
    where: "bench", scale: 450, at: [10, -10], show: "roll", held: true, left: "ingot",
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
    where: "bench", scale: 450, at: [0, -15], show: "roll", held: true, left: "ingot",
    parts: [
      {
        id: "rod", name: "Прут", at: [-90, 132, -2], from: [-0.05, 0], sound: "steel", act: "settle",
        draw(o) {
          const bar = (a, b, r) => rings([[a, 0, r], [b, 0, r]], 6, { turn: P / 6 });
          o.skin("shiny", RED, bar(-0.035, 0.505, 0.0285), { flat: 0.04, scoop: 0, worn: 0.5 }).skin("shiny", 0x8d989e, bar(0.505, 0.55, 0.027), { flat: 0.03, scoop: 0 });
          o.slab("shiny", PALE, [[-0.035, -0.028], [-0.085, -0.027, 0.03], [-0.182, -0.026, 0.006], [-0.19, -0.018, 0.004], [-0.188, 0.058, 0.004], [-0.178, 0.064, 0.006], [-0.085, 0.036, 0.03], [-0.035, 0.028]], 0.044, { bevel: 0.016, steps: 3 });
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
    where: "bench", scale: 430, at: [0, -30], show: "roll", held: true, left: "steel",
    parts: [
      {
        id: "body", name: "Корпус", at: [-104, 116, -2], from: [0, 0.06], sound: "steel", act: "settle",
        draw(o) {
          o.slab("shiny", STEEL, BODY, 0.062, { hole: holes(), bevel: 0.01, steps: 3 });
          o.mark(0x3a4348, box(0.085, -0.0225, 0.395, 0.0225, 0.014), 0.062).mark(0xb8402c, box(0.09, -0.018, 0.39, 0.018, 0.012), 0.0625);
          o.own("_crust").slab("metal", 0x44586a, BODY.map(([a, b, r]) => [a + (a < 0 ? -0.002 : 0.002), b * 1.03, r]), 0.068, { hole: holes(), bevel: 0.012, steps: 3 });
        },
        then: { do: "rub", text: "Зачистите корпус", tool: "file", path: [[-0.07, 0], [0.62, 0]], times: 2, show(u, c) { const far = min(1, u * 1.6); c.go(c.own("_crust"), far, [[-0.12, 0], [0.8, 0]]); gone(c, "_crust", far >= 1); if (c.tool) { c.sparks(...c.tool, 1); c.chip(...c.tool, 1, 0x4a5a66, { size: 3 }); } } },
      },
      {
        id: "jaw", name: "Челюсть", at: [232, 110, 4], from: [0, 0.16], sound: "steel", act: "slip",
        draw(o) { const q = o.own("jaw", [0.7, 0.05, 0]); q.slab("shiny", PALE, JAW, 0.05, { bevel: 0.008, steps: 3 }); for (let i = 0; i < 5; i++) q.slab("shiny", 0x9aa6ac, box(0.578, 0.012 + i * 0.02, 0.602, 0.023 + i * 0.02, 0.003), 0.036, { bevel: 0.003 }); },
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
    where: "bench", scale: 400, at: [0, -8], show: "roll", held: true, left: "steel",
    parts: [
      {
        id: "plank", name: "Доска", at: [-60, 128, -1], from: [0, -0.05], sound: "wood", act: "settle",
        draw(o) {
          o.skin("wood", 0xd8b088, rings(smooth([[-0.125, 0, 0.001, 0.001], [-0.124, 0, 0.034, 0.032], [-0.1, 0, 0.039, 0.036], [-0.03, 0, 0.034, 0.032], [0.1, 0, 0.0285, 0.027], [0.35, 0, 0.028, 0.0265], [0.55, 0, 0.03, 0.028], [0.8, 0, 0.031, 0.029], [0.83, 0, 0.0305, 0.0285], [0.831, 0, 0.001, 0.001]], 40), 16), { tone: () => 1.2 });
          o.own("_board", [0.35, -0.01, 0]).slab("wood", 0xb08058, box(-0.13, -0.055, 0.84, 0.042), 0.08, { bevel: 0.004 });
          o.own("_waste", [0.35, 0.07, 0]).slab("wood", 0xb08058, box(-0.13, 0.044, 0.84, 0.095), 0.08, { bevel: 0.004 });
        },
        then: { do: "cut", text: "Выпилите рукоять", tool: "saw", path: [[-0.12, 0.043], [0.83, 0.043]], falls: ["_board", "_waste"], x: -0.042 },
      },
      {
        id: "head", name: "Боёк", at: [262, 60, 0], from: [0.24, 0], sound: "steel", act: "slam",
        draw(o) {
          const FACES = [[-0.166, 0], [-0.166, 0.052], [-0.158, 0.064], [-0.128, 0.067], [-0.12, 0.077], [-0.05, 0.079], [0.05, 0.079], [0.12, 0.077], [0.128, 0.067], [0.158, 0.064], [0.166, 0.052], [0.166, 0]], body = lin(0x4f6a80), face = lin(0xdfe8ec), base = 1;
          o.skin("shiny", 0xffffff, FACES.map(([b, r]) => Array.from({ length: 9 }, (_, j) => { const w = P * 1.5 - (2 * P * (j % 8)) / 8 + P / 8; return [0.665 - cos(w) * r * 1.06, b, sin(w) * r]; })), { flat: 0.03, scoop: 0, worn: 0.25, fade: 0.1, tone: (i) => times(i < 3 || i > 8 ? face : body, base) });
        },
      },
      {
        id: "tape", name: "Изолента", at: [-262, 46, 0], from: [0, 0.08], sound: "tape", act: "rest",
        draw(o) { roll(o, "_roll", -0.005, 0); wound(o.own("+grip", [0, 0, 0]), -0.09, 0.08, 0.041, 6); },
        then: { do: "wind", text: "Примотайте боёк", what: "tape", path: [[0.5, 0], [0.58, 0]], r: [0.03, 0.029], turns: 2.5, hex: TAPE },
      },
      {
        id: "wedge", name: "Клин", at: [206, 158, 0], from: [0.12, 0], sound: "steel", act: "tap",
        draw(o) { o.own("wedge", [0.8, 0, 0]).slab("shiny", 0xdfe8ec, [[0.705, -0.002], [0.84, -0.0235, 0.005], [0.84, 0.0235, 0.005], [0.705, 0.002]], 0.052, { bevel: 0.004 }); },
      },
    ],
    last: {
      do: "hit", text: "Вбейте клин", tool: "hammer", sound: "iron-blow", on: "wedge", at: [[0.93, 0], [0.9, 0], [0.87, 0]],
      show(u, c) {
        c.slide(c.own("wedge"), 0.09 * (1 - u), 0);
        beat(c, "boom", u >= 1, () => { c.play("iron-boom"); c.quake(1); c.hop(1); c.push(-120, 0, 0.3); });
      },
    },
  },
};
