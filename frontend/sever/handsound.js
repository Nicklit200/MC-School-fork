// What can be heard while he builds: hammer and nail, brick on brick, the trowel, the saw, rope and screw, glass, fire, steps,
// and a content breath at the end. Made with the tools of sound.js, short and dry like at the table, see tablesound.js.
import { more } from "./sound.js";

more(({ tone, hiss, rnd, sfx, echo }) => {
  const thud = (t, f, vol, len = 0.09) => tone(f, t, len, vol, "sine", sfx(), 0.002, 0.45);
  const ring = (t, list, len, vol, wet) => list.forEach((f, i) => { const n = tone(f * rnd(0.985, 1.015), t, len * (1 - i * 0.13), vol * (1 - i * 0.12), "sine", sfx(), 0.001); if (wet) n.connect(echo()); });
  const wood = (t, f, v) => { tone(f, t, 0.075, 0.3 * v, "triangle", sfx(), 0.001, 0.72); tone(f * 2.06, t, 0.04, 0.1 * v, "sine", sfx(), 0.001, 0.8); thud(t, f * 0.5, 0.3 * v, 0.1); hiss(t, 0.022, 1600, 0.26 * v); };
  return {
    // The nail goes in: steel on steel, the board under it answers lower every time. deep: how far it is in, from 0 to 1.
    "hand-nail"(t, v, deep = 0.5) { const f = 1.24 - deep * 0.34; ring(t, [2320 * f, 3480 * f, 5120 * f], 0.085, 0.062 * v, true); hiss(t, 0.014, 4200, 0.42 * v, { q: 1.1, wet: 0.12 }); tone(262 - deep * 64, t, 0.09, 0.42 * v, "triangle", sfx(), 0.001, 0.62); thud(t, 134 - deep * 26, 0.55 * v, 0.13); },
    // The last blow: flush.
    "hand-flush"(t, v) { thud(t, 96, 0.72 * v, 0.17); tone(188, t, 0.1, 0.44 * v, "triangle", sfx(), 0.001, 0.6); hiss(t, 0.03, 1900, 0.5 * v, { wet: 0.2 }); ring(t, [1840, 2760], 0.07, 0.05 * v, true); },
    "hand-bent"(t, v) { ring(t, [1510, 1985, 2744], 0.24, 0.075 * v, true); hiss(t, 0.02, 3200, 0.36 * v); thud(t, 172, 0.24 * v, 0.06); },
    "hand-board"(t, v) { wood(t, rnd(196, 226), 1.15 * v); wood(t + 0.055, rnd(236, 262), 0.42 * v); },
    "hand-wood"(t, v) { wood(t, rnd(280, 340), 0.8 * v); },
    "hand-lift"(t, v) { hiss(t, 0.15, 1300, 0.13 * v, { attack: 0.04, q: 0.7, bend: 1.5 }); tone(rnd(196, 224), t + 0.02, 0.05, 0.07 * v, "triangle", sfx(), 0.004, 0.8); },
    // Something heavy is put down.
    "hand-heavy"(t, v) { thud(t, 72, 0.85 * v, 0.24); thud(t + 0.03, 118, 0.44 * v, 0.14); hiss(t, 0.09, 420, 0.5 * v, { type: "lowpass" }); wood(t + 0.012, 168, 0.8 * v); hiss(t + 0.03, 0.22, 900, 0.09 * v, { attack: 0.04, bend: 0.6 }); },
    // Two bricks: hard, a little hollow, and grit between them.
    "hand-brick"(t, v) { tone(rnd(560, 640), t, 0.05, 0.2 * v, "triangle", sfx(), 0.001, 0.8); tone(rnd(1240, 1420), t, 0.035, 0.07 * v, "sine", sfx(), 0.001, 0.85); thud(t, 150, 0.5 * v, 0.09); for (let i = 0; i < 3; i++) hiss(t + 0.004 + i * 0.016, 0.02, rnd(1900, 3300), 0.24 * v * (1 - i * 0.25)); },
    "hand-tap"(t, v) { ring(t, [2650, 3890], 0.06, 0.05 * v); tone(rnd(690, 760), t, 0.045, 0.16 * v, "triangle", sfx(), 0.001, 0.82); hiss(t, 0.012, 3600, 0.3 * v); },
    // The trowel draws mortar out: wet, with a thin ring of the blade.
    "hand-trowel"(t, v) { hiss(t, 0.2, rnd(900, 1250), 0.24 * v, { attack: 0.05, q: 1.1, bend: 1.5 }); hiss(t + 0.02, 0.16, 3800, 0.06 * v, { attack: 0.04, bend: 1.3, q: 2 }); tone(rnd(1720, 1900), t + 0.03, 0.16, 0.014 * v, "sine", sfx(), 0.05, 1.08); },
    "hand-slap"(t, v) { hiss(t, 0.06, 620, 0.5 * v, { type: "lowpass" }); hiss(t, 0.05, 1500, 0.24 * v); thud(t, 126, 0.3 * v, 0.07); },
    // One stroke of the saw. back: he draws it, that is lighter.
    "hand-saw"(t, v, back = 0) { const l = back ? 0.17 : 0.22; hiss(t, l, back ? 1500 : 1180, (back ? 0.26 : 0.44) * v, { attack: 0.05, q: 1.6, bend: back ? 0.86 : 1.3 }); hiss(t, l, back ? 3300 : 2700, 0.12 * v, { attack: 0.05, q: 1.3, bend: 1.15 }); for (let i = 0; i < 7; i++) tone(rnd(300, 350) * (back ? 0.9 : 1.08), t + 0.02 + i * (l / 8), 0.018, 0.045 * v, "sawtooth", sfx(), 0.003, 0.9); },
    "hand-crack"(t, v) { hiss(t, 0.04, 2300, 0.5 * v, { wet: 0.2 }); tone(262, t, 0.08, 0.24 * v, "triangle", sfx(), 0.001, 0.5); wood(t + 0.24, 232, 0.8 * v); wood(t + 0.34, 290, 0.32 * v); },
    // A turn of the brace, or of a wrench over its notches.
    "hand-turn"(t, v, u = 0.5) { hiss(t, 0.1, 1700 - u * 500, 0.15 * v, { attack: 0.03, q: 2.2, bend: 1.2 }); for (let i = 0; i < 3; i++) tone(rnd(520, 580) - u * 90, t + i * 0.034, 0.03, 0.05 * v, "triangle", sfx(), 0.004, 0.86); },
    "hand-notch"(t, v, u = 0) { tone(1300 + u * 420, t, 0.022, 0.075 * v, "square", sfx(), 0.001, 0.7); hiss(t, 0.014, 4300, 0.2 * v); thud(t, 210 + u * 60, 0.12 * v, 0.035); },
    "hand-tight"(t, v) { ring(t, [880, 1420, 2260], 0.16, 0.085 * v, true); hiss(t, 0.03, 2400, 0.5 * v, { wet: 0.15 }); thud(t, 128, 0.52 * v, 0.11); },
    // Rope over a wheel, and the wheel itself.
    "hand-rope"(t, v) { hiss(t, 0.24, 760, 0.3 * v, { attack: 0.06, q: 1.4, bend: 1.4 }); tone(rnd(262, 296), t + 0.03, 0.2, 0.035 * v, "sawtooth", sfx(), 0.07, rnd(0.86, 1.18)); for (let i = 0; i < 3; i++) tone(980, t + 0.05 + i * 0.06, 0.016, 0.045 * v, "square", sfx(), 0.001, 0.7); },
    "hand-chain"(t, v) { for (let i = 0; i < 6; i++) { const a = t + i * 0.034 + rnd(0, 0.012); tone(rnd(1500, 2900), a, 0.05, 0.045 * v, "triangle", sfx(), 0.001, 0.85); hiss(a, 0.018, 3600, 0.12 * v); } },
    // A lamp: the cord, the click, and a glass that begins to sing.
    "hand-click"(t, v) { tone(1650, t, 0.02, 0.12 * v, "square", sfx(), 0.001, 0.6); hiss(t, 0.014, 4600, 0.34 * v); thud(t, 240, 0.2 * v, 0.04); tone(1450, t + 0.055, 0.02, 0.07 * v, "square", sfx(), 0.001, 0.6); },
    "hand-lamp"(t, v) { tone(120, t, 0.9, 0.03 * v, "sawtooth", sfx(), 0.1); [523, 784, 1047].forEach((f, i) => tone(f, t + i * 0.04, 1.1, 0.03 * v, "sine", sfx(), 0.02).connect(echo())); },
    "hand-hook"(t, v) { ring(t, [1180, 1890, 2950], 0.09, 0.055 * v); wood(t + 0.03, 262, 0.5 * v); },
    "hand-glass"(t, v) { ring(t, [1240, 2480, 3760, 5020], 0.5, 0.05 * v, true); hiss(t, 0.02, 5200, 0.2 * v); wood(t, 210, 0.35 * v); },
    "hand-squeak"(t, v) { tone(rnd(1180, 1460), t, 0.14, 0.05 * v, "sine", sfx(), 0.03, rnd(1.15, 1.4)); hiss(t, 0.14, 2600, 0.05 * v, { attack: 0.03 }); },
    "hand-brush"(t, v) { hiss(t, 0.22, rnd(1500, 2100), 0.2 * v, { attack: 0.07, q: 0.6, bend: 0.8 }); hiss(t + 0.03, 0.15, 4300, 0.05 * v, { attack: 0.05 }); },
    "hand-plane"(t, v) { hiss(t, 0.3, 1900, 0.34 * v, { attack: 0.06, q: 1, bend: 1.45 }); hiss(t, 0.28, 4600, 0.12 * v, { attack: 0.07, bend: 1.2 }); tone(228, t, 0.24, 0.05 * v, "triangle", sfx(), 0.05, 1.15); },
    "hand-soil"(t, v) { hiss(t, 0.13, 560, 0.46 * v, { type: "lowpass", attack: 0.012 }); for (let i = 0; i < 4; i++) hiss(t + 0.03 + i * 0.03, 0.05, rnd(700, 1700), 0.13 * v); thud(t, 92, 0.3 * v, 0.1); },
    "hand-fall"(t, v) { for (let i = 0; i < 6; i++) hiss(t + i * 0.035 + rnd(0, 0.02), 0.07, rnd(420, 1300), 0.17 * v); thud(t + 0.03, 104, 0.24 * v, 0.12); },
    "hand-seed"(t, v) { for (let i = 0; i < 4; i++) { tone(rnd(900, 1500), t + i * 0.03 + rnd(0, 0.015), 0.022, 0.05 * v, "triangle", sfx(), 0.001, 0.8); } hiss(t, 0.09, 700, 0.16 * v, { type: "lowpass", attack: 0.02 }); },
    "hand-water"(t, v) { for (let i = 0; i < 6; i++) tone(rnd(700, 1500), t + i * 0.045 + rnd(0, 0.03), 0.045, 0.032 * v, "sine", sfx(), 0.004, rnd(1.3, 1.8)); hiss(t, 0.32, 2900, 0.12 * v, { attack: 0.06, q: 0.5 }); },
    // A match, and the fire that takes.
    "hand-match"(t, v) { hiss(t, 0.09, 3100, 0.4 * v, { attack: 0.02, bend: 1.5 }); hiss(t + 0.1, 0.5, 1700, 0.34 * v, { attack: 0.02, bend: 0.5, wet: 0.1 }); hiss(t + 0.1, 0.05, 5200, 0.28 * v); },
    "hand-fire"(t, v) { hiss(t, 1.3, 520, 0.42 * v, { attack: 0.35, bend: 2.1, q: 0.6 }); for (let i = 0; i < 9; i++) hiss(t + 0.2 + rnd(0, 1.2), 0.014, rnd(2600, 4800), 0.26 * v); tone(74, t, 1.2, 0.16 * v, "sine", sfx(), 0.4, 1.3); },
    "hand-crackle"(t, v) { for (let i = 0; i < 3; i++) hiss(t + rnd(0, 0.3), 0.012, rnd(2400, 4600), 0.2 * v); },
    "hand-bellows"(t, v) { hiss(t, 0.46, 560, 0.44 * v, { attack: 0.09, bend: 1.9, q: 0.7 }); tone(198, t, 0.16, 0.05 * v, "sawtooth", sfx(), 0.05, 0.8); hiss(t + 0.12, 0.5, 340, 0.34 * v, { type: "lowpass", attack: 0.12 }); },
    "hand-anvil"(t, v) { ring(t, [1046, 2093, 2794, 4186, 5588], 0.7, 0.075 * v, true); hiss(t, 0.02, 3800, 0.6 * v, { wet: 0.25 }); thud(t, 122, 0.6 * v, 0.1); },
    // Red iron in water: a roar that boils away.
    "hand-steam"(t, v) { hiss(t, 1.5, 2600, 0.6 * v, { attack: 0.02, bend: 0.55, q: 0.5, wet: 0.3 }); hiss(t, 0.9, 5200, 0.24 * v, { attack: 0.02, bend: 0.7 }); hiss(t + 0.05, 1.2, 520, 0.3 * v, { type: "lowpass", attack: 0.05 }); for (let i = 0; i < 12; i++) tone(rnd(240, 620), t + 0.05 + rnd(0, 1.1), 0.06, 0.05 * v, "sine", sfx(), 0.006, rnd(1.4, 2)); },
    "hand-sheet"(t, v) { ring(t, [318, 497, 742, 1130, 1684], 0.34, 0.07 * v, true); hiss(t, 0.06, 1500, 0.4 * v, { wet: 0.2 }); thud(t, 94, 0.4 * v, 0.14); },
    "hand-post"(t, v, deep = 0.5) { thud(t, 84 - deep * 14, 0.95 * v, 0.2); tone(212 - deep * 46, t, 0.12, 0.46 * v, "triangle", sfx(), 0.001, 0.6); hiss(t, 0.045, 1000, 0.5 * v, { wet: 0.25 }); hiss(t + 0.02, 0.12, 380, 0.3 * v, { type: "lowpass" }); },
    "hand-stone"(t, v) { thud(t, 88, 0.7 * v, 0.16); tone(rnd(392, 440), t, 0.05, 0.16 * v, "triangle", sfx(), 0.001, 0.7); for (let i = 0; i < 4; i++) hiss(t + i * 0.022, 0.03, rnd(900, 2300), 0.24 * v * (1 - i * 0.2)); },
    "hand-tile"(t, v) { ring(t, [1980, 3120, 4350], 0.075, 0.055 * v); hiss(t, 0.012, 4300, 0.26 * v); hiss(t, 0.05, 700, 0.22 * v, { type: "lowpass" }); },
    "hand-gate"(t, v) { for (let i = 0; i < 7; i++) { const a = t + i * 0.055; ring(a, [420, 690, 1120], 0.08, 0.04 * v); hiss(a, 0.03, 1700, 0.2 * v); } hiss(t, 0.42, 300, 0.24 * v, { type: "lowpass", attack: 0.06 }); },
    "hand-switch"(t, v) { thud(t, 160, 0.46 * v, 0.08); ring(t, [1240, 1980], 0.08, 0.07 * v); hiss(t, 0.02, 3300, 0.46 * v); tone(98, t + 0.05, 0.7, 0.05 * v, "sawtooth", sfx(), 0.12, 1.02); },
    "hand-hum"(t, v) { tone(100, t, 1.1, 0.055 * v, "sawtooth", sfx(), 0.2); tone(200, t, 1.1, 0.024 * v, "sawtooth", sfx(), 0.2); for (let i = 0; i < 5; i++) hiss(t + rnd(0, 0.4), 0.012, 5200, 0.12 * v); },
    // All of it at once while the hours fly: a roll of blows, faster and faster. u: how far he is.
    "hand-roll"(t, v, u = 0) { const n = 2 + Math.round(u * 2); for (let i = 0; i < n; i++) { const a = t + (i / n) * 0.085 + rnd(0, 0.008); tone(rnd(190, 300), a, 0.045, 0.17 * v, "triangle", sfx(), 0.001, 0.65); hiss(a, 0.014, rnd(1900, 3800), 0.2 * v); } thud(t, rnd(96, 124), 0.2 * v, 0.07); },
    "hand-rush"(t, v) { hiss(t, 3.4, 420, 0.15 * v, { attack: 1.1, bend: 3.2, q: 0.6, wet: 0.5 }); tone(82, t, 3.2, 0.05 * v, "sine", sfx(), 1, 1.9); },
    "hand-step"(t, v) { tone(rnd(100, 126), t, 0.1, 0.17 * v, "sine", sfx(), 0.003, 0.6); hiss(t, 0.05, 1000, 0.07 * v); hiss(t + 0.02, 0.07, 420, 0.1 * v, { type: "lowpass" }); if (Math.random() < 0.3) tone(rnd(230, 290), t + 0.04, 0.13, 0.013 * v, "sawtooth", sfx(), 0.04, 1.2); },
    // He is content.
    "hand-breath"(t, v) { hiss(t, 0.7, 780, 0.11 * v, { attack: 0.34, bend: 1.5, q: 0.9 }); hiss(t + 0.85, 1.1, 1100, 0.13 * v, { attack: 0.16, bend: 0.42, q: 0.8 }); tone(142, t + 0.9, 0.55, 0.018 * v, "sawtooth", sfx(), 0.12, 0.8); },
    "hand-done"(t, v) { [262, 392, 523, 659].forEach((f, i) => { tone(f, t + i * 0.13, 2.1, 0.05 * v, "triangle", sfx(), 0.02).connect(echo()); tone(f * 2.003, t + i * 0.13, 0.9, 0.012 * v, "sine", sfx(), 0.01); }); },
    "hand-hen"(t, v) { for (let i = 0; i < 4; i++) tone(rnd(520, 640) * (i === 3 ? 1.25 : 1), t + i * 0.16, i === 3 ? 0.2 : 0.07, 0.05 * v, "sawtooth", sfx(), 0.012, i === 3 ? 1.3 : 0.82); },
  };
});
