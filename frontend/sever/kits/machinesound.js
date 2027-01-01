// What can be heard when he builds something that runs: powder that trickles, petrol that gurgles up a neck, a wire brush, a hub with its
// ticking, boards that stand up, a lid that claps, a disc that climbs to its highest tone, and an engine that coughs twice and then catches.
// Made with the tools of sound.js like everything at the table.
import { more } from "../sound.js";

more(({ tone, hiss, rnd, sfx, echo }) => {
  const ring = (t, list, len, vol, wet) => list.forEach((f, i) => { const n = tone(f * rnd(0.99, 1.01), t, len * (1 - i * 0.14), vol * (1 - i * 0.14), "sine", sfx(), 0.001); if (wet) n.connect(echo()); });
  const thud = (t, f, vol, len = 0.1) => tone(f, t, len, vol, "sine", sfx(), 0.002, 0.45), tick = (t, f, vol) => { tone(f, t, 0.02, vol, "square", sfx(), 0.001, 0.7); hiss(t, 0.012, 4300, vol * 2); };
  const clack = (t, f, vol) => { tone(f, t, 0.07, 0.36 * vol, "triangle", sfx(), 0.001, 0.7); tone(f * 2.1, t, 0.035, 0.13 * vol, "sine", sfx(), 0.001, 0.8); thud(t, f * 0.5, 0.4 * vol); hiss(t, 0.02, 1700, 0.3 * vol); };
  return {
    // Dry grains out of two tins, and stirred: round and round over the tin. x: how far it is.
    "mach-pour"(t, v) { ring(t + 0.16, [1320, 2210], 0.08, 0.04 * v); for (let i = 0; i < 16; i++) hiss(t + 0.3 + i * 0.022, 0.04, rnd(2400, 5200), 0.15 * v, { q: 1.4 }); hiss(t + 0.28, 0.42, 1500, 0.16 * v, { attack: 0.08, bend: 1.5, q: 0.8 }); },
    "mach-stir"(t, v, x = 0) { hiss(t, 0.2, 760 + x * 900, 0.34 * v, { attack: 0.06, bend: 1.5, q: 1.1 }); for (let i = 0; i < 4; i++) hiss(t + i * 0.035 + rnd(0, 0.012), 0.02, rnd(2600, 4800), 0.12 * v, { q: 2 }); ring(t + 0.06, [1980 + x * 300], 0.09, 0.014 * v); },
    "mach-sink"(t, v) { hiss(t, 0.3, 2600, 0.34 * v, { attack: 0.03, bend: 0.3, q: 1.2 }); tone(300, t + 0.02, 0.24, 0.09 * v, "sine", sfx(), 0.04, 0.5); },
    // The good click: it lands, it sits, and it rings a little.
    "mach-click"(t, v) { thud(t, 168, 0.72 * v, 0.12); hiss(t, 0.022, 2500, 0.62 * v, { wet: 0.25 }); ring(t, [1180, 1910, 2980, 4460], 0.2, 0.085 * v, true); tick(t + 0.055, 1750, 0.075 * v); ring(t + 0.055, [2640, 3960], 0.24, 0.045 * v, true); },
    // Petrol runs into a canister: the fuller it is, the higher it gurgles. x: how full.
    "mach-glug"(t, v, x = 0) { for (let i = 0; i < 3; i++) { const f = 150 + x * 210 + rnd(-14, 22); tone(f, t + i * 0.07, 0.075, 0.2 * v, "sine", sfx(), 0.012, 1.7); tone(f * 2.3, t + i * 0.07 + 0.01, 0.05, 0.05 * v, "sine", sfx(), 0.008, 1.5); } hiss(t, 0.24, 900 + x * 1400, 0.13 * v, { attack: 0.05, bend: 1.3, q: 0.8 }); },
    "mach-full"(t, v) { tone(420, t, 0.12, 0.16 * v, "sine", sfx(), 0.01, 1.8); ring(t + 0.09, [1720, 2590, 3900], 0.34, 0.05 * v, true); },
    // A lever of steel jumps over its dead point and holds.
    "mach-snap"(t, v) { ring(t, [940, 1620, 2710], 0.06, 0.08 * v); hiss(t, 0.018, 2900, 0.5 * v); const a = t + 0.07; thud(a, 128, 0.85 * v, 0.15); hiss(a, 0.035, 3100, 0.8 * v, { wet: 0.3 }); ring(a, [612, 1043, 1688, 2760, 4210], 0.32, 0.1 * v, true); hiss(a, 0.14, 420, 0.3 * v, { type: "lowpass" }); tick(a + 0.06, 1500, 0.05 * v); },
    // Wire over rust: coarse, and clearer the brighter it gets.
    "mach-scrub"(t, v, x = 0) { v *= 1.4; for (let i = 0; i < 6; i++) hiss(t + i * 0.024, 0.026, 1500 + x * 1500 + rnd(-200, 300), 0.3 * v, { q: 1.3 }); ring(t, [1480 + x * 600, 2330 + x * 900], 0.1, 0.018 * v * x); },
    // A hub with a good bearing: it ticks, faster and faster, and then it runs out.
    "mach-tick"(t, v, x = 0) { v *= 1.6; for (let i = 0; i < 4; i++) tick(t + i * (0.034 - 0.012 * x), 1700 + x * 700, 0.045 * v); hiss(t, 0.12, 700 + x * 900, 0.1 * v, { attack: 0.04, q: 1.6 }); },
    "mach-hub"(t, v) { v *= 1.3; for (let i = 0, a = t; i < 16; i++, a += 0.018 * 1.11 ** i) tick(a, 2300 - i * 40, 0.05 * v * (1 - i / 18)); ring(t, [1960, 2940], 0.5, 0.03 * v, true); },
    // Four boards jump onto their edges, one after the other.
    "mach-boards"(t, v) { [300, 268, 344, 322].forEach((f, i) => clack(t + 0.24 + i * 0.1, f, 0.85 * v)); ring(t + 0.58, [1720, 2600], 0.1, 0.05 * v); },
    // A nail goes in to its head. x: which one.
    "mach-nail"(t, v, x = 0) { thud(t, 150, 0.8 * v, 0.11); tone(340 + x * 40, t, 0.07, 0.34 * v, "triangle", sfx(), 0.001, 0.7); hiss(t, 0.02, 2600, 0.6 * v, { wet: 0.15 }); ring(t, [1560 + x * 190, 2480 + x * 260, 3900], 0.16, 0.07 * v, true); },
    "mach-hinge"(t, v, x = 0) { v *= 1.8; for (let i = 0, a = t; i < 7; i++) { a += rnd(0.01, 0.024); tone(rnd(210, 270) * (1 + x * 0.5), a, 0.03, 0.06 * v, "sawtooth", sfx(), 0.004, 1.14); } hiss(t, 0.12, 620, 0.08 * v, { attack: 0.04, q: 2 }); },
    // The lid comes down on an empty box.
    "mach-clap"(t, v) { thud(t, 92, 1 * v, 0.24); tone(214, t, 0.14, 0.5 * v, "triangle", sfx(), 0.001, 0.66); hiss(t, 0.05, 1300, 0.7 * v, { wet: 0.35 }); hiss(t + 0.02, 0.28, 520, 0.24 * v, { attack: 0.03, bend: 0.6, q: 0.6 }); clack(t + 0.11, 286, 0.4 * v); ring(t + 0.05, [1870, 2810], 0.14, 0.04 * v, true); },
    // Blue sparks between a wire and its clip.
    "mach-zap"(t, v) { for (let i = 0; i < 5; i++) { const a = t + i * 0.016 + rnd(0, 0.01); hiss(a, 0.014, rnd(3800, 7200), 0.42 * v, { q: 1.5 }); tone(rnd(900, 2100), a, 0.012, 0.06 * v, "square", sfx(), 0.001, 0.6); } tone(118, t, 0.1, 0.08 * v, "sawtooth", sfx(), 0.004, 1.2); },
    // A spanner with a ratchet: higher the tighter it gets.
    "mach-nut"(t, v, x = 0) { v *= 1.4; for (let i = 0; i < 3; i++) tick(t + i * 0.032, 1300 + x * 800 + i * 70, 0.05 * v); tone(190 + x * 150, t, 0.11, 0.06 * v, "sawtooth", sfx(), 0.02, 1.12); ring(t + 0.03, [1650 + x * 500], 0.1, 0.02 * v * x); },
    // The disc climbs: every piece begins where the one before it has ended. x: how fast it runs.
    "mach-whine"(t, v, x = 0) { const f = 150 * 2 ** (x * 2.7), up = 2 ** 0.46; for (const [k, g] of [[1, 0.1], [2.01, 0.055], [3.98, 0.022]]) tone(f * k, t, 0.34, g * v, "sawtooth", sfx(), 0.05, up); hiss(t, 0.34, f * 5, (0.05 + 0.16 * x) * v, { attack: 0.06, bend: up, q: 2.2 }); if (x > 0.35) for (let i = 0; i < 6; i++) hiss(t + rnd(0, 0.26), 0.02, rnd(3800, 8200), 0.16 * v * x, { q: 1.6 }); },
    "mach-cut"(t, v) { v *= 1.7; for (const [f, g] of [[975, 0.085], [1962, 0.05], [3880, 0.02]]) { tone(f, t, 0.5, g * v, "sawtooth", sfx(), 0.02, 1.03); tone(f * 1.03, t + 0.42, 1.25, g * 0.8 * v, "sawtooth", sfx(), 0.05, 0.16); } hiss(t, 0.46, 5200, 0.3 * v, { attack: 0.01, q: 0.9, wet: 0.2 }); hiss(t + 0.42, 1.1, 3600, 0.15 * v, { attack: 0.05, bend: 0.2, q: 1.8 }); for (let i = 0; i < 18; i++) hiss(t + i * 0.024, 0.018, rnd(3600, 9000), 0.2 * v, { q: 1.7 }); ring(t, [2960, 4430], 0.6, 0.04 * v, true); },
    // An engine falls on its rubber feet and coughs.
    "mach-cough"(t, v) { [0, 0.13, 0.22].forEach((d, i) => { thud(t + d, 112 + i * 16, (0.6 - i * 0.18) * v, 0.1); ring(t + d, [820 + i * 90, 1410], 0.08, 0.05 * v * (1 - i * 0.25)); }); tone(74, t + 0.1, 0.2, 0.34 * v, "sawtooth", sfx(), 0.02, 0.6); hiss(t + 0.1, 0.22, 380, 0.5 * v, { type: "lowpass", attack: 0.02, bend: 0.6 }); },
    "mach-copper"(t, v, x = 0) { v *= 1.5; for (let i = 0; i < 3; i++) { ring(t + i * 0.04, [1120 + x * 420 + i * 40, 2210 + x * 700], 0.09, 0.022 * v); hiss(t + i * 0.04, 0.04, 1500 + x * 900, 0.16 * v, { q: 1.8 }); } tone(170 + x * 90, t + 0.1, 0.05, 0.09 * v, "triangle", sfx(), 0.003, 0.85); },
    "mach-chain"(t, v) { for (let i = 0; i < 26; i++) { const a = t + 0.02 + i * 0.0215; tick(a, 1500 + (i % 4) * 260, 0.035 * v); if (i % 3 === 0) ring(a, [2350 + i * 24, 3700], 0.05, 0.02 * v); } ring(t + 0.6, [1480, 2380, 3620], 0.2, 0.07 * v, true); thud(t + 0.6, 210, 0.3 * v, 0.07); },
    "mach-file"(t, v, x = 0) { v *= 1.5; for (let i = 0; i < 5; i++) hiss(t + i * 0.022, 0.026, 2500 + x * 1500 + i * 130, 0.25 * v, { q: 1.9 }); ring(t + 0.03, [2790 + x * 700, 4180 + x * 900], 0.16, 0.024 * v * (0.3 + x), true); },
    // He pulls the cord: trr. x: how far.
    "mach-crank"(t, v, x = 0) { for (let i = 0; i < 4; i++) { const a = t + i * 0.027; thud(a, 88 + x * 26, 0.34 * v, 0.04); tone(64 + x * 18 + i * 3, a, 0.032, 0.17 * v, "sawtooth", sfx(), 0.003, 0.8); tick(a, 980 + x * 260, 0.03 * v); } hiss(t, 0.12, 620 + x * 380, 0.2 * v, { attack: 0.02, q: 1.1 }); },
    // And it catches: a roar that climbs, shakes, and settles.
    "mach-run"(t, v) {
      v *= 1.35;
      const bang = (a, f, g, i) => { tone(f, a, 0.055, 0.34 * g, "sawtooth", sfx(), 0.003, 0.72); if (i % 2) hiss(a, 0.05, 700 + f * 4, 0.42 * g, { q: 0.8 }); else tone(f * 2.02, a, 0.04, 0.14 * g, "square", sfx(), 0.002, 0.8); };
      for (let a = 0, i = 0; a < 2.15; i++) { const up = a < 0.35 ? a / 0.35 : a < 1.2 ? 1 : a < 1.9 ? 1 - ((a - 1.2) / 0.7) * 0.55 : 0.45 * (1 - (a - 1.9) / 0.25), gap = 0.052 - 0.029 * up; bang(t + a, 74 + 78 * up + (i % 2) * 5, v * (0.5 + 0.4 * up) * (a > 1.9 ? 1 - (a - 1.9) / 0.3 : 1), i); a += gap; }
      for (const [f, g] of [[152, 0.11], [305, 0.06], [612, 0.025]]) { tone(f * 0.5, t, 0.4, g * v, "sawtooth", sfx(), 0.05, 2); tone(f, t + 0.36, 0.9, g * v, "sawtooth", sfx(), 0.05, 1.03); tone(f, t + 1.2, 0.95, g * 0.8 * v, "sawtooth", sfx(), 0.05, 0.42); }
      hiss(t + 0.1, 1.5, 2600, 0.12 * v, { attack: 0.3, bend: 1.3, q: 1.4 }); hiss(t, 0.2, 420, 0.6 * v, { type: "lowpass", attack: 0.01 });
    },
  };
});
