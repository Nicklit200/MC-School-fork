// What can be heard at the table: cloth, wood, steel, a spring that jumps, the clack of a magazine, tape, a string, and the last
// pull. All of it is made with the tools of sound.js. Every sound ends dry and short, or eight parts in a row would be a noise.
import { more } from "./sound.js";

// v: how loud. For the ring of steel several high tones that die at a different speed.
more(({ tone, hiss, rnd, sfx, echo }) => {
  const ring = (t, list, len, vol, wet) => list.forEach((f, i) => { const n = tone(f * rnd(0.985, 1.015), t, len * (1 - i * 0.13), vol * (1 - i * 0.12), "sine", sfx(), 0.001); if (wet) n.connect(echo()); });
  const thud = (t, f, vol, len = 0.09) => tone(f, t, len, vol, "sine", sfx(), 0.002, 0.45);
  const tick = (t, f, vol = 0.07) => { tone(f, t, 0.022, vol, "square", sfx(), 0.001, 0.7); hiss(t, 0.012, 4300, vol * 2.2); };
  const bell = (t, notes, gap, vol) => notes.forEach((f, i) => { tone(f, t + i * gap, 1.2, vol, "triangle", sfx(), 0.006).connect(echo()); tone(f * 2.004, t + i * gap, 0.5, vol * 0.28, "sine", sfx(), 0.004); });
  return {
    // He lifts something off the cloth, and puts it down again.
    "desk-take"(t, v) { v *= 1.4; hiss(t, 0.12, 1500, 0.15 * v, { attack: 0.03, q: 0.7, bend: 1.5 }); hiss(t + 0.03, 0.07, 3600, 0.05 * v, { attack: 0.02 }); },
    "desk-lay"(t, v) { thud(t, 128, 0.26 * v, 0.1); hiss(t, 0.09, 520, 0.26 * v, { type: "lowpass" }); hiss(t + 0.015, 0.1, 1700, 0.07 * v, { attack: 0.02, q: 0.6 }); },
    // Wood on wood: hollow, and gone at once.
    "desk-wood"(t, v) { tone(318, t, 0.085, 0.34 * v, "triangle", sfx(), 0.001, 0.72); tone(655, t, 0.045, 0.13 * v, "sine", sfx(), 0.001, 0.8); thud(t, 158, 0.36 * v, 0.11); hiss(t, 0.025, 1500, 0.34 * v); tone(286, t + 0.075, 0.06, 0.12 * v, "triangle", sfx(), 0.001, 0.75); },
    // A click in two steps: it touches, and it sits.
    "desk-steel"(t, v) { ring(t, [2140, 3270, 4680], 0.07, 0.05 * v); hiss(t, 0.016, 4600, 0.3 * v, { q: 1.2 }); ring(t + 0.055, [1510, 2380, 3620, 5240], 0.17, 0.068 * v, true); hiss(t + 0.055, 0.022, 3500, 0.5 * v, { q: 1, wet: 0.12 }); thud(t + 0.055, 215, 0.34 * v, 0.07); },
    "desk-click"(t, v) { ring(t, [2680, 4120, 5900], 0.06, 0.06 * v); hiss(t, 0.014, 5000, 0.36 * v, { q: 1.3 }); thud(t, 260, 0.2 * v, 0.045); },
    // Pressed together, coil by coil, and then it jumps.
    "desk-spring"(t, v) {
      v *= 1.6;
      for (let i = 0; i < 8; i++) tone(820 + i * 125, t + i * 0.015, 0.03, 0.05 * v, "triangle", sfx(), 0.001, 1.1);
      hiss(t, 0.12, 1300, 0.12 * v, { bend: 2.4, attack: 0.05, q: 2 });
      for (let i = 0; i < 12; i++) tone((610 + 210 * Math.sin(i * 2.05)) * (1 + i * 0.012), t + 0.14 + i * 0.027, 0.055, 0.12 * v * (1 - i / 13), "triangle", sfx(), 0.002, 1.05);
      ring(t + 0.14, [1890, 2930], 0.3, 0.03 * v, true);
    },
    // Up into the grip, and the clack at the end.
    "desk-mag"(t, v) { v *= 0.8; hiss(t, 0.085, 1300, 0.26 * v, { bend: 2.1, attack: 0.04, q: 1.7 }); const a = t + 0.085; thud(a, 172, 0.62 * v, 0.1); hiss(a, 0.03, 2500, 0.62 * v, { wet: 0.2 }); ring(a, [980, 1660, 2510, 3740], 0.15, 0.085 * v, true); tick(a + 0.07, 1750, 0.05 * v); },
    // The slide goes back and holds, and lets go again. This is what he has waited for.
    "desk-back"(t, v) { hiss(t, 0.1, 1400, 0.3 * v, { bend: 2, attack: 0.045, q: 1.7 }); ring(t + 0.09, [1420, 2260, 3480], 0.1, 0.075 * v); hiss(t + 0.09, 0.02, 3400, 0.46 * v); thud(t + 0.09, 240, 0.3 * v, 0.06); },
    "desk-fore"(t, v) { v *= 0.76; hiss(t, 0.05, 2700, 0.4 * v, { bend: 0.6, q: 1.4 }); const a = t + 0.042; thud(a, 146, 0.72 * v, 0.13); hiss(a, 0.045, 3300, 0.72 * v, { wet: 0.4 }); hiss(a, 0.12, 620, 0.34 * v, { type: "lowpass" }); ring(a, [742, 1236, 1984, 3130, 4610], 0.26, 0.09 * v, true); },
    // Tape comes off the roll.
    "desk-tape"(t, v) { v *= 1.7; for (let i = 0; i < 12; i++) hiss(t + i * 0.02, 0.026, 1700 + i * 130 + rnd(0, 240), 0.3 * v, { q: 1.5 }); hiss(t, 0.27, 2500, 0.2 * v, { attack: 0.05, bend: 1.6, q: 1 }); tone(230, t + 0.25, 0.05, 0.12 * v, "triangle", sfx(), 0.001, 0.7); },
    // A lever or a wheel turns over its notches.
    "desk-turn"(t, v) { for (let i = 0; i < 4; i++) tick(t + i * 0.034, 1400 + i * 190, 0.05 * v); ring(t + 0.15, [2380, 3650, 5100], 0.09, 0.075 * v); hiss(t + 0.15, 0.018, 4400, 0.46 * v); thud(t + 0.15, 236, 0.3 * v, 0.06); },
    "desk-lid"(t, v) { v *= 0.85; ring(t, [432, 884, 1322, 2110], 0.2, 0.1 * v, true); hiss(t, 0.045, 1700, 0.46 * v, { wet: 0.15 }); thud(t, 134, 0.44 * v, 0.12); ring(t + 0.075, [1760, 2840], 0.06, 0.05 * v); hiss(t + 0.075, 0.015, 4200, 0.26 * v); },
    "desk-hum"(t, v) { tone(74, t, 0.5, 0.13 * v, "sawtooth", sfx(), 0.06, 1.9); tone(149, t, 0.46, 0.06 * v, "sawtooth", sfx(), 0.06, 1.85); hiss(t, 0.46, 900, 0.09 * v, { attack: 0.16, bend: 2.4, q: 2.2 }); },
    "desk-beep"(t, v) { v *= 1.5; tone(1318, t, 0.06, 0.06 * v, "square", sfx(), 0.002); tone(1760, t + 0.085, 0.12, 0.06 * v, "square", sfx(), 0.002).connect(echo()); },
    // The string is laid on and trembles, later it is drawn notch by notch, and at the end the hook has it.
    "desk-string"(t, v) { for (const [f, g, l] of [[196, 0.26, 0.6], [393, 0.12, 0.4], [591, 0.06, 0.26], [988, 0.03, 0.14]]) tone(f, t, l, g * v, "triangle", sfx(), 0.001, 0.985); hiss(t, 0.03, 2300, 0.26 * v); },
    "desk-notch"(t, v, high = 0) { tick(t, 1180 + high * 520, 0.075 * v); thud(t, 205 + high * 60, 0.12 * v, 0.035); if (high > 0.5) tone(150 + high * 90, t, 0.1, 0.05 * v, "sawtooth", sfx(), 0.03, 1.12); },
    "desk-hook"(t, v) { v *= 0.76; thud(t, 128, 0.7 * v, 0.14); hiss(t, 0.04, 2400, 0.62 * v, { wet: 0.3 }); ring(t, [690, 1150, 1870, 2930], 0.22, 0.085 * v, true); tone(118, t + 0.01, 0.35, 0.18 * v, "triangle", sfx(), 0.002, 0.96); },
    // It does not go in: a dull knock, and something rattles.
    "desk-no"(t, v) { tone(176, t, 0.1, 0.4 * v, "triangle", sfx(), 0.001, 0.58); hiss(t, 0.05, 760, 0.4 * v, { type: "lowpass" }); for (let i = 0; i < 3; i++) tone(rnd(1150, 1900), t + 0.05 + i * 0.045, 0.035, 0.035 * v, "triangle", sfx(), 0.001, 0.85); },
    // Six barrels begin to turn, faster and faster, and run out again.
    "desk-spin"(t, v) {
      v *= 1.6;
      for (const [f, g] of [[52, 0.15], [104.6, 0.08], [157, 0.035]]) { tone(f, t, 1.15, g * v, "sawtooth", sfx(), 0.5, 4.4); tone(f * 4.4, t + 1.05, 1.5, g * 0.75 * v, "sawtooth", sfx(), 0.05, 0.2); }
      hiss(t, 1.2, 520, 0.22 * v, { attack: 0.8, bend: 4.6, q: 1.9, wet: 0.2 }); hiss(t + 1.05, 1.5, 2300, 0.18 * v, { attack: 0.06, bend: 0.2, q: 1.9, wet: 0.3 });
      for (let i = 0, a = t; a < t + 1; a += Math.max(0.022, 0.15 * 0.84 ** i), i++) tick(a, 900 + i * 22, 0.045 * v);
    },
    // What other things are made of: woven cloth, leather, a stone, a coil of rope, something that falls into water, a jar, dough.
    "desk-cloth"(t, v) { hiss(t, 0.16, 900, 0.34 * v, { attack: 0.03, q: 0.6, bend: 0.7 }); hiss(t + 0.05, 0.12, 2600, 0.1 * v, { attack: 0.03 }); thud(t + 0.04, 120, 0.26 * v, 0.1); },
    "desk-leather"(t, v) { hiss(t, 0.1, 620, 0.42 * v, { type: "lowpass" }); tone(210, t, 0.07, 0.2 * v, "triangle", sfx(), 0.002, 0.7); for (let i = 0; i < 3; i++) tone(rnd(300, 420), t + 0.05 + i * 0.028, 0.03, 0.05 * v, "sawtooth", sfx(), 0.004, 1.2); },
    "desk-stone"(t, v) { thud(t, 176, 0.6 * v, 0.09); hiss(t, 0.04, 2100, 0.5 * v, { wet: 0.12 }); tone(940, t, 0.035, 0.12 * v, "triangle", sfx(), 0.001, 0.7); hiss(t + 0.05, 0.09, 1300, 0.12 * v, { attack: 0.02 }); },
    "desk-rope"(t, v) { for (let i = 0; i < 6; i++) hiss(t + i * 0.02, 0.04, rnd(700, 1500), 0.2 * v, { q: 1.2 }); thud(t + 0.09, 140, 0.24 * v, 0.08); },
    "desk-splash"(t, v) { hiss(t, 0.26, 900, 0.4 * v, { attack: 0.01, bend: 2.2, q: 0.8 }); for (let i = 0; i < 5; i++) tone(rnd(420, 980), t + 0.04 + i * 0.045, 0.06, 0.1 * v, "sine", sfx(), 0.004, 1.5); thud(t, 110, 0.3 * v, 0.12); },
    "desk-glass"(t, v) { ring(t, [1870, 2960, 4410], 0.34, 0.09 * v, true); hiss(t, 0.02, 4200, 0.3 * v); thud(t, 210, 0.24 * v, 0.06); },
    "desk-dough"(t, v) { thud(t, 96, 0.7 * v, 0.14); hiss(t, 0.12, 420, 0.36 * v, { type: "lowpass" }); tone(170, t + 0.02, 0.09, 0.14 * v, "sine", sfx(), 0.01, 0.6); },
    // What his hand does: a stitch is drawn tight, something is cut, rubbed (x: on what), wound, screwed in, stirred, pulled, struck, pressed.
    "desk-stitch"(t, v) { tick(t, 1900, 0.035 * v); hiss(t + 0.02, 0.13, 2400, 0.2 * v, { attack: 0.04, bend: 1.7, q: 2.2 }); thud(t + 0.14, 190, 0.1 * v, 0.04); },
    "desk-snip"(t, v, x = 0) { if (x === 1) { ring(t, [2900, 4300], 0.05, 0.05 * v); hiss(t, 0.05, 3800, 0.34 * v, { bend: 0.7, q: 1.4 }); tick(t + 0.055, 1700, 0.06 * v); } else if (x === 2) { for (let i = 0; i < 3; i++) hiss(t + i * 0.035, 0.035, 1500 + i * 160, 0.34 * v, { q: 1.6 }); } else { hiss(t, 0.09, 2500, 0.3 * v, { attack: 0.02, bend: 0.6, q: 1.1 }); tone(420, t, 0.04, 0.05 * v, "triangle", sfx(), 0.004, 0.7); } },
    "desk-rub"(t, v, x = 0) {
      if (x === 1) { for (let i = 0; i < 5; i++) hiss(t + i * 0.022, 0.024, 2300 + i * 120, 0.24 * v, { q: 1.8 }); ring(t, [1720], 0.09, 0.02 * v); }
      else if (x === 2) { hiss(t, 0.17, 1250, 0.36 * v, { attack: 0.03, bend: 1.5, q: 0.9 }); hiss(t + 0.02, 0.12, 3300, 0.1 * v, { attack: 0.03 }); }
      else if (x === 3) hiss(t, 0.17, 1700, 0.24 * v, { attack: 0.05, bend: 1.2, q: 0.6 });
      else if (x === 4) { thud(t, 88, 0.3 * v, 0.14); hiss(t, 0.16, 380, 0.24 * v, { type: "lowpass" }); }
      else { hiss(t, 0.19, 3100, 0.32 * v, { attack: 0.03, bend: 1.35, q: 1.7 }); ring(t + 0.02, [2480, 3910], 0.16, 0.026 * v, true); }
    },
    "desk-wind"(t, v, x = 0) { for (let i = 0; i < 4; i++) hiss(t + i * 0.03, 0.04, 800 + i * 140 + x * 500, 0.22 * v, { q: 1.4 }); tone(150 + x * 70, t + 0.12, 0.05, 0.12 * v, "triangle", sfx(), 0.003, 0.8); },
    "desk-screw"(t, v, x = 0) { for (let i = 0; i < 3; i++) tick(t + i * 0.03, 1200 + x * 700 + i * 90, 0.04 * v); tone(320 + x * 180, t, 0.09, 0.05 * v, "sawtooth", sfx(), 0.02, 1.1); },
    "desk-stir"(t, v) { hiss(t, 0.24, 640, 0.3 * v, { attack: 0.08, bend: 1.5, q: 1 }); tone(rnd(300, 380), t + 0.05, 0.05, 0.05 * v, "triangle", sfx(), 0.004, 0.8); tone(rnd(200, 260), t + 0.1, 0.07, 0.05 * v, "sine", sfx(), 0.01, 1.3); },
    "desk-pull"(t, v, x = 0) { hiss(t, 0.09, 1100 + x * 900, 0.22 * v, { attack: 0.03, bend: 1.5, q: 1.5 }); tone(170 + x * 120, t, 0.07, 0.06 * v, "sawtooth", sfx(), 0.02, 1.15); },
    "desk-hit"(t, v, x = 0) { if (x === 0) { ring(t, [1240, 2070, 3180], 0.16, 0.09 * v, true); hiss(t, 0.02, 3000, 0.6 * v, { wet: 0.2 }); } else { tone(x === 1 ? 260 : 190, t, 0.09, 0.42 * v, "triangle", sfx(), 0.001, 0.66); hiss(t, 0.035, x === 1 ? 1300 : 2100, 0.5 * v, { wet: 0.12 }); } thud(t, 118, 0.8 * v, 0.13); },
    "desk-press"(t, v, x = 0) { hiss(t, 0.12, 500 + x * 500, 0.22 * v, { attack: 0.05, q: 0.8 }); tone(120 + x * 60, t, 0.11, 0.1 * v, "sine", sfx(), 0.03, 1.1); },
    // A stiff thing jumps into its form: a crack, a hollow plop, and it lands. Cloth is drawn together, and the air goes out of it.
    "desk-snap"(t, v) {
      hiss(t, 0.018, 3400, 0.95 * v, { q: 0.8 }); hiss(t, 0.05, 1500, 0.5 * v, { q: 0.7, wet: 0.14 }); tone(520, t, 0.05, 0.34 * v, "triangle", sfx(), 0.001, 0.42);
      tone(150, t + 0.045, 0.13, 0.62 * v, "sine", sfx(), 0.004, 1.9); hiss(t + 0.045, 0.07, 620, 0.3 * v, { type: "lowpass" });
      for (let i = 0; i < 4; i++) hiss(t + 0.07 + i * 0.045, 0.028, rnd(900, 1500), 0.16 * v * (1 - i * 0.2), { q: 1.1 });
      thud(t + 0.235, 112, 0.42 * v); hiss(t + 0.235, 0.09, 480, 0.34 * v, { type: "lowpass" });
    },
    // A wet roller: it sticks a little and comes off again.
    "desk-paint"(t, v) { hiss(t, 0.2, 520, 0.34 * v, { attack: 0.04, bend: 1.3, q: 0.7 }); for (let i = 0; i < 5; i++) hiss(t + 0.02 + i * 0.034, 0.02, rnd(1500, 2600), 0.13 * v, { q: 2 }); thud(t, 84, 0.2 * v, 0.14); },
    "desk-puff"(t, v) { hiss(t, 0.05, 2100, 0.4 * v, { q: 0.9 }); tone(196, t, 0.07, 0.3 * v, "triangle", sfx(), 0.002, 0.6); hiss(t + 0.03, 0.26, 760, 0.46 * v, { attack: 0.03, bend: 0.5, q: 0.6 }); thud(t + 0.03, 98, 0.3 * v, 0.12); },
    "desk-good"(t, v) { tone(784, t, 0.16, 0.08 * v, "triangle", sfx(), 0.004).connect(echo()); tone(1175, t + 0.06, 0.3, 0.075 * v, "triangle", sfx(), 0.004).connect(echo()); },
    // A page of paper.
    "desk-page"(t, v) { for (let i = 0; i < 4; i++) hiss(t + i * 0.045 + rnd(0, 0.02), 0.08, rnd(2600, 5200), 0.16 * v, { attack: 0.02, q: 0.7 }); hiss(t, 0.22, 1300, 0.09 * v, { attack: 0.08, bend: 1.8 }); },
    // It rises from the table, and it is done.
    "desk-rise"(t, v) { hiss(t, 1, 480, 0.17 * v, { attack: 0.4, bend: 3.4, q: 0.9, wet: 0.6 }); tone(98, t, 1.1, 0.12 * v, "sine", sfx(), 0.3, 2); },
    "desk-done"(t, v) { bell(t, [392, 587, 784, 988], 0.085, 0.085 * v); ring(t + 0.34, [2350, 3520, 4700], 0.9, 0.022 * v, true); },
  };
});
