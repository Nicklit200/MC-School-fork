// What can be heard when he makes what protects him: iron that rattles in a pile, a sheet that swells up and rings like a gong, a heavy roll
// that runs down, film that comes off, boots that stomp, a brush, a radio that wakes up, and a hammer that bounces off. Made with the
// tools of sound.js like everything at the table.
import { more } from "../sound.js";

more(({ tone, hiss, rnd, sfx, echo }) => {
  const ring = (t, list, len, vol, wet) => list.forEach((f, i) => { const n = tone(f * rnd(0.992, 1.008), t, len * (1 - i * 0.12), vol * (1 - i * 0.13), "sine", sfx(), 0.001); if (wet) n.connect(echo()); });
  const thud = (t, f, vol, len = 0.12) => tone(f, t, len, vol, "sine", sfx(), 0.002, 0.45), tick = (t, f, vol) => { tone(f, t, 0.02, vol, "square", sfx(), 0.001, 0.7); hiss(t, 0.012, 4200, vol * 2); };
  return {
    // One plate falls beside the other. x: the first, 0, to the last of them, 1.
    "wear-plate"(t, v, x = 0) { const k = 1 + x * 0.42; ring(t, [620, 1010, 1680, 2540].map((f) => f * k), 0.22, 0.085 * v, true); hiss(t, 0.02, 2600 * k, 0.5 * v); thud(t, 170 * k, 0.4 * v, 0.07); },
    // It rattles until it is held.
    "wear-rattle"(t, v) { v *= 2; for (let i = 0; i < 5; i++) { const a = t + i * rnd(0.022, 0.04); tone(rnd(900, 1900), a, 0.03, 0.035 * v, "triangle", sfx(), 0.001, 0.85); hiss(a, 0.01, 3600, 0.12 * v); } },
    // A strap is thrown over and snaps into its buckle. x: the second one is higher.
    "wear-strap"(t, v, x = 0) { hiss(t, 0.09, 700, 0.3 * v, { attack: 0.03, bend: 2, q: 0.9 }); const a = t + 0.085; ring(a, [1750, 2790, 4150].map((f) => f * (1 + x * 0.12)), 0.09, 0.075 * v); hiss(a, 0.016, 4300, 0.5 * v); thud(a, 210, 0.42 * v, 0.06); },
    // Bands of cloth are drawn tight, both at once.
    "wear-tight"(t, v) { for (let i = 0; i < 9; i++) hiss(t + i * 0.014, 0.022, 1500 + i * 210, 0.3 * v, { q: 1.3 }); thud(t + 0.13, 104, 0.7 * v, 0.14); hiss(t + 0.13, 0.1, 620, 0.5 * v, { type: "lowpass" }); ring(t + 0.135, [690, 1120, 1830], 0.14, 0.05 * v); },
    // The radio wakes up: a crackle, two tones, and it is quiet.
    "wear-radio"(t, v) { v *= 1.6; hiss(t, 0.13, 2100, 0.2 * v, { attack: 0.004, q: 0.9, bend: 0.8 }); for (let i = 0; i < 6; i++) hiss(t + rnd(0, 0.13), 0.008, rnd(1500, 4200), 0.25 * v, { q: 3 }); tone(1245, t + 0.15, 0.055, 0.045 * v, "square", sfx(), 0.002); tone(1661, t + 0.22, 0.09, 0.045 * v, "square", sfx(), 0.002).connect(echo()); hiss(t + 0.32, 0.05, 2400, 0.14 * v, { q: 0.9 }); },
    // Steel gives way and swells. x: how far.
    "wear-swell"(t, v, x = 0) { tone(74 + x * 92, t, 0.24, 0.24 * v, "sawtooth", sfx(), 0.05, 1.3); tone(298 + x * 420, t + 0.02, 0.2, 0.05 * v, "triangle", sfx(), 0.05, 1.24); hiss(t, 0.2, 420 + x * 900, 0.26 * v, { attack: 0.06, q: 1.6, bend: 1.4 }); if (x > 0.3) ring(t + rnd(0.02, 0.1), [1210 + x * 600], 0.12, 0.03 * v); },
    // It jumps into its form and rings like a bell.
    "wear-gong"(t, v) { v *= 0.85; thud(t, 92, 0.8 * v, 0.26); hiss(t, 0.03, 2200, 0.6 * v, { wet: 0.3 }); for (const [f, g, l] of [[233, 0.2, 1.3], [349, 0.12, 1.1], [587, 0.1, 0.9], [932, 0.055, 0.7], [1480, 0.035, 0.5], [2217, 0.02, 0.36]]) { const a = tone(f, t, l, g * v, "sine", sfx(), 0.002, 0.992); a.connect(echo()); tone(f * 1.012, t, l * 0.8, g * 0.5 * v, "sine", sfx(), 0.002, 0.992); } },
    // A coin that comes to rest.
    "wear-coin"(t, v) { for (let i = 0, a = t; i < 9; i++) { ring(a, [1480 - i * 16, 2360], 0.05, 0.045 * v * (0.5 + 0.06 * i)); hiss(a, 0.008, 3300, 0.16 * v); a += 0.052 * 0.86 ** i; } thud(t, 150, 0.3 * v, 0.08); },
    // A heavy roll lands, and runs down. x: how far it is.
    "wear-roll"(t, v, x = 0) { thud(t, 84 + x * 30, 0.34 * v, 0.13); hiss(t, 0.15, 480 + x * 300, 0.42 * v, { attack: 0.04, q: 0.8, bend: 1.25 }); for (let i = 0; i < 3; i++) hiss(t + 0.02 + i * 0.04, 0.02, rnd(1500, 2400), 0.1 * v, { q: 1.6 }); },
    "wear-drop"(t, v) { thud(t, 72, 0.8 * v, 0.2); hiss(t, 0.14, 360, 0.6 * v, { type: "lowpass" }); hiss(t + 0.02, 0.12, 1300, 0.14 * v, { attack: 0.02 }); },
    // Tape is torn by the weight of what it held.
    "wear-tear"(t, v) { for (let i = 0; i < 5; i++) hiss(t + i * 0.011, 0.02, 2600 + i * 260, 0.34 * v, { q: 1.3 }); tone(310, t + 0.05, 0.05, 0.14 * v, "triangle", sfx(), 0.001, 0.6); },
    // Film that sticks a little. x: how far it is off.
    "wear-film"(t, v, x = 0) { v *= 1.7; for (let i = 0; i < 7; i++) hiss(t + i * 0.013 + rnd(0, 0.006), 0.014, 2800 + x * 1500 + rnd(-500, 900), 0.24 * v, { q: 2.4 }); hiss(t, 0.1, 4200 + x * 1300, 0.12 * v, { attack: 0.02, bend: 1.2, q: 1.2 }); },
    "wear-gleam"(t, v, x = 0) { const k = 1 + x * 0.19; [2093, 3136, 4186, 5274].forEach((f, i) => tone(f * k, t + i * 0.022, 0.62 - i * 0.1, 0.042 * v * (1 - i * 0.16), "sine", sfx(), 0.004).connect(echo())); hiss(t, 0.16, 5600, 0.09 * v, { attack: 0.04, bend: 1.4, q: 2 }); },
    // A boot comes down. x: the second one.
    "wear-stomp"(t, v, x = 0) { thud(t, 96 - x * 10, 0.9 * v, 0.14); hiss(t, 0.05, 900, 0.55 * v, { type: "lowpass" }); hiss(t + 0.012, 0.03, 1900, 0.22 * v); tone(232, t, 0.05, 0.16 * v, "triangle", sfx(), 0.001, 0.6); },
    // The lace runs through a hole and is drawn tight. x: how far up.
    "wear-lace"(t, v, x = 0) { v *= 1.5; hiss(t, 0.075, 1300 + x * 900, 0.28 * v, { attack: 0.02, bend: 1.7, q: 2 }); tone(190 + x * 120, t + 0.07, 0.05, 0.16 * v, "triangle", sfx(), 0.001, 0.72); tick(t + 0.072, 1500 + x * 500, 0.03 * v); },
    // Bristles over leather. x: how far it is done: at the end it squeaks.
    "wear-brush"(t, v, x = 0) { hiss(t, 0.16, 1500 + x * 1500, 0.32 * v, { attack: 0.045, bend: 1.3, q: 0.7 }); hiss(t + 0.02, 0.1, 3800, 0.08 * v, { attack: 0.03 }); if (x > 0.66) tone(1320 + x * 500, t + 0.05, 0.05, 0.03 * v, "triangle", sfx(), 0.01, 1.2); },
    // The hammer strikes, and the armour gives nothing. x: the first blow, the second, the third.
    "wear-bounce"(t, v, x = 0) { v *= 0.82; const k = [1, 1.19, 1.5][x] || 1; thud(t, 128 * k, 0.8 * v, 0.14); hiss(t, 0.022, 3300, 0.8 * v, { wet: 0.35 }); ring(t, [523, 830, 1318, 2093, 3322].map((f) => f * k), 0.5 + x * 0.14, 0.085 * v, true); for (let i = 0; i < 3; i++) tick(t + 0.09 + i * 0.05, 1900 * k, 0.03 * v * (1 - i * 0.3)); },
    // The hammer itself: what the armour answers is the bounce.
    "wear-bare"(t, v) { thud(t, 210, 0.3 * v, 0.05); },
    // A plate of steel falls from high above.
    "wear-slab"(t, v) { thud(t, 66, 0.95 * v, 0.28); hiss(t, 0.06, 1500, 0.7 * v, { wet: 0.3 }); hiss(t, 0.24, 280, 0.5 * v, { type: "lowpass" }); ring(t, [392, 659, 1046, 1661], 0.34, 0.08 * v, true); },
  };
});
