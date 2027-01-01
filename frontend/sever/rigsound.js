// What can be heard while he puts bicycle, motorcycle and car together: a wheel that ticks as it runs, a chain that comes to lie on
// its teeth, a nut that is drawn tight, tape, sheet iron, wood. Made with the tools of sound.js, short and dry.
import { more } from "./sound.js";

more(({ tone, hiss, rnd, sfx, echo }) => {
  const ring = (t, list, len, vol, wet) => list.forEach((f, i) => { const n = tone(f * rnd(0.985, 1.015), t, len * (1 - i * 0.12), vol * (1 - i * 0.12), "sine", sfx(), 0.001); if (wet) n.connect(echo()); });
  const thud = (t, f, vol, len = 0.1) => tone(f, t, len, vol, "sine", sfx(), 0.002, 0.45);
  const wood = (t, f, v) => { tone(f, t, 0.08, 0.3 * v, "triangle", sfx(), 0.001, 0.72); tone(f * 2.06, t, 0.04, 0.1 * v, "sine", sfx(), 0.001, 0.8); thud(t, f * 0.5, 0.32 * v); hiss(t, 0.022, 1600, 0.26 * v); };
  const ticks = (t, n, from, to, v) => { let a = t; for (let i = 0; i < n; i++) { const u = i / n; tone(rnd(2100, 2500), a, 0.014, 0.05 * v * (1 - u * 0.6), "square", sfx(), 0.001, 0.8); hiss(a, 0.01, 5200, 0.12 * v * (1 - u * 0.6)); a += from + (to - from) * u; } };
  return {
    // He rummages in rust and tries a nut with the spanner.
    scrap(t, v) { for (let i = 0; i < 3; i++) hiss(t + i * 0.1 + rnd(0, 0.04), 0.08, rnd(1500, 3000), 0.15 * v, { attack: 0.02 }); if (Math.random() < 0.6) for (let i = 0; i < 4; i++) { hiss(t + 0.22 + i * 0.05, 0.014, rnd(3000, 3900), 0.2 * v, { q: 2.4 }); tone(rnd(1450, 1700), t + 0.22 + i * 0.05, 0.018, 0.03 * v, "square", sfx(), 0.001, 0.8); } else { tone(rnd(300, 420), t + 0.24, 0.22, 0.05 * v, "sawtooth", sfx(), 0.05, rnd(1.15, 1.5)); ring(t + 0.3, [980, 1560, 2380], 0.09, 0.04 * v); } },
    "rig-open"(t, v) { thud(t, 82, 0.4 * v, 0.2); hiss(t, 0.3, 520, 0.12 * v, { type: "lowpass", attack: 0.08 }); wood(t + 0.05, 176, 0.35 * v); tone(118, t + 0.08, 0.7, 0.02 * v, "sawtooth", sfx(), 0.12, 1.01); },
    "rig-take"(t, v) { ring(t, [1320, 2110, 3170], 0.07, 0.04 * v); hiss(t, 0.09, 1900, 0.13 * v, { attack: 0.02, bend: 1.5 }); },
    "rig-fly"(t, v) { hiss(t, 0.42, 620, 0.17 * v, { attack: 0.16, bend: 2.5, q: 0.8 }); },
    // The magnet has it: a short dry click with a little body, and softer when it is pulled off again. Then it slides into its slot.
    "rig-snap"(t, v) { thud(t, 168, 0.42 * v, 0.06); tone(1720, t, 0.022, 0.085 * v, "square", sfx(), 0.001, 0.62); hiss(t, 0.016, 3600, 0.34 * v, { q: 1.6 }); ring(t + 0.012, [2093, 3136], 0.11, 0.04 * v, true); },
    "rig-loose"(t, v) { thud(t, 120, 0.3 * v, 0.05); tone(820, t, 0.03, 0.05 * v, "triangle", sfx(), 0.001, 0.7); },
    "rig-slide"(t, v) { hiss(t, 0.2, 1050, 0.2 * v, { attack: 0.05, bend: 1.7, q: 1 }); tone(240, t, 0.18, 0.02 * v, "sawtooth", sfx(), 0.05, 1.25); },
    // The frame goes into the clamp, and the clamp shuts.
    "rig-frame"(t, v) { thud(t, 96, 0.7 * v, 0.2); ring(t, [392, 622, 988, 1571, 2490], 0.5, 0.075 * v, true); hiss(t, 0.05, 1500, 0.5 * v, { wet: 0.2 }); for (let i = 0; i < 4; i++) { tone(1500 + i * 130, t + 0.2 + i * 0.05, 0.022, 0.06 * v, "square", sfx(), 0.001, 0.7); hiss(t + 0.2 + i * 0.05, 0.014, 4200, 0.2 * v); } ring(t + 0.42, [1180, 1870], 0.1, 0.07 * v); },
    // It jumps into its slot and runs on, ticking.
    "rig-wheel"(t, v) { thud(t, 118, 0.6 * v, 0.14); ring(t, [820, 1310, 2080, 3300], 0.26, 0.075 * v, true); hiss(t, 0.03, 2600, 0.5 * v, { wet: 0.15 }); ticks(t + 0.12, 16, 0.034, 0.105, v); },
    "rig-chain"(t, v) { for (let i = 0; i < 9; i++) { const a = t + i * 0.036 + rnd(0, 0.01); tone(rnd(1500, 2900), a, 0.05, 0.05 * v, "triangle", sfx(), 0.001, 0.85); hiss(a, 0.018, 3600, 0.15 * v); } ring(t + 0.34, [1240, 1980, 3120], 0.16, 0.08 * v, true); thud(t + 0.34, 180, 0.34 * v, 0.08); ticks(t + 0.42, 8, 0.05, 0.1, 0.8 * v); },
    "rig-bar"(t, v) { hiss(t, 0.09, 900, 0.24 * v, { attack: 0.03, bend: 1.6 }); thud(t + 0.07, 150, 0.52 * v, 0.1); ring(t + 0.07, [1040, 1660, 2640], 0.24, 0.085 * v, true); for (const [f, a] of [[2350, 0.05], [3140, 0.03]]) tone(f, t + 0.16, 0.4, a * v, "sine", sfx(), 0.002).connect(echo()); },
    // Leather on springs.
    "rig-seat"(t, v) { thud(t, 132, 0.5 * v, 0.11); hiss(t, 0.08, 640, 0.36 * v, { type: "lowpass" }); for (let i = 0; i < 7; i++) tone((430 + 130 * Math.sin(i * 2.1)) * (1 + i * 0.015), t + 0.05 + i * 0.03, 0.06, 0.08 * v * (1 - i / 8), "triangle", sfx(), 0.002, 1.04); tone(312, t + 0.1, 0.16, 0.025 * v, "sawtooth", sfx(), 0.05, 1.3); },
    "rig-pedal"(t, v) { ring(t, [1510, 2380, 3620], 0.15, 0.075 * v, true); thud(t, 190, 0.42 * v, 0.08); hiss(t, 0.02, 3400, 0.42 * v); ticks(t + 0.06, 7, 0.04, 0.09, 0.8 * v); },
    "rig-wood"(t, v) { wood(t, 192, 1.15 * v); wood(t + 0.06, 246, 0.5 * v); ring(t + 0.03, [760, 1190], 0.09, 0.05 * v); hiss(t + 0.04, 0.12, 900, 0.1 * v, { attack: 0.02 }); },
    // A few turns with the spanner, and it is tight.
    "rig-nut"(t, v) { for (let i = 0; i < 5; i++) { hiss(t + i * 0.034, 0.013, rnd(3200, 4300), 0.2 * v, { q: 2.2 }); tone(rnd(1500, 1750), t + i * 0.034, 0.016, 0.035 * v, "square", sfx(), 0.001, 0.8); } ring(t + 0.19, [1760, 2790, 4180], 0.13, 0.075 * v, true); thud(t + 0.19, 226, 0.28 * v, 0.06); },
    "rig-tape"(t, v) { for (let i = 0; i < 11; i++) hiss(t + i * 0.021, 0.026, 1700 + i * 130 + rnd(0, 240), 0.34 * v, { q: 1.5 }); hiss(t, 0.25, 2500, 0.22 * v, { attack: 0.05, bend: 1.6, q: 1 }); tone(230, t + 0.23, 0.05, 0.14 * v, "triangle", sfx(), 0.001, 0.7); },
    "rig-iron"(t, v) { ring(t, [418, 688, 1108, 1790], 0.24, 0.085 * v, true); hiss(t, 0.045, 1700, 0.44 * v, { wet: 0.15 }); thud(t, 124, 0.42 * v, 0.12); ring(t + 0.09, [1760, 2840], 0.06, 0.05 * v); },
    // Something heavy comes down onto its bolts.
    "rig-block"(t, v) { thud(t, 58, 0.95 * v, 0.34); thud(t + 0.02, 104, 0.5 * v, 0.16); ring(t, [262, 418, 690, 1130], 0.42, 0.09 * v, true); hiss(t, 0.07, 1100, 0.55 * v, { wet: 0.2 }); hiss(t + 0.03, 0.2, 380, 0.3 * v, { type: "lowpass" }); },
    "rig-spark"(t, v) { hiss(t, 0.06, 3800, 0.42 * v, { q: 1.4 }); tone(118, t + 0.04, 0.24, 0.12 * v, "sawtooth", sfx(), 0.02, 1.02); ring(t, [1900, 2850], 0.08, 0.05 * v); tone(880, t + 0.16, 0.12, 0.04 * v, "sine", sfx(), 0.01); },
    // One small part after the other clicks into its place, u: how far the node is by now. It is complete: two clean notes over a last turn of
    // the spanner. He steps up to it.
    "rig-tick"(t, v, u = 0) { tone(1180 + u * 980, t, 0.03, 0.07 * v, "triangle", sfx(), 0.001, 0.82); hiss(t, 0.012, 4300, 0.2 * v, { q: 1.4 }); tone(2360 + u * 1960, t, 0.022, 0.028 * v, "sine", sfx(), 0.001, 0.9); thud(t, 232 + u * 60, 0.15 * v, 0.03); },
    "rig-ready"(t, v) { ring(t, [523, 1046, 1571], 0.3, 0.08 * v, true); thud(t, 130, 0.5 * v, 0.12); hiss(t, 0.04, 1900, 0.4 * v, { wet: 0.15 }); [659, 988].forEach((f, i) => tone(f, t + 0.07 + i * 0.09, 0.7, 0.07 * v, "triangle", sfx(), 0.006).connect(echo())); },
    "rig-near"(t, v) { hiss(t, 0.2, 700, 0.12 * v, { attack: 0.07, bend: 1.7, q: 0.8 }); tone(196, t + 0.02, 0.07, 0.06 * v, "triangle", sfx(), 0.004, 0.85); },
    // It is his: a warm chord, and wheels that run.
    "rig-done"(t, v) { [392, 494, 587, 784, 988].forEach((f, i) => { tone(f, t + i * 0.075, 1.3, 0.075 * v, "triangle", sfx(), 0.008).connect(echo()); tone(f * 2.004, t + i * 0.075, 0.5, 0.02 * v, "sine", sfx(), 0.004); }); ticks(t + 0.4, 46, 0.075, 0.022, 0.5 * v); },
  };
});
