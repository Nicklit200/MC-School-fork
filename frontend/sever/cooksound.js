// What can be heard at his stove: iron on iron, clay on the table, something wet that meets hot fat, bubbles that break, herbs that fall. And the pot that boils, for as long as somebody asks for
// it, see voice() in craftsound.js. What only one dish needs it brings along itself.
import { tune } from "./craftsound.js";
import { more } from "./sound.js";

more(({ tone, hiss, rnd, sfx, echo }) => {
  const ring = (t, list, len, vol, wet) => list.forEach((f, i) => { const n = tone(f * rnd(0.99, 1.01), t, len * (1 - i * 0.14), vol * (1 - i * 0.16), "sine", sfx(), 0.001); if (wet) n.connect(echo()); }), thud = (t, f, vol, len = 0.1) => tone(f, t, len, vol, "sine", sfx(), 0.002, 0.5);
  return {
    // The pan comes down on the stove, or is pushed over it.
    "cook-iron"(t, v) { ring(t, [312, 498, 871, 1420, 2260], 0.42, 0.075 * v, true); thud(t, 104, 0.6 * v, 0.13); hiss(t, 0.03, 1700, 0.5 * v, { wet: 0.15 }); },
    "cook-scrape"(t, v) { hiss(t, 0.22, 1450, 0.3 * v, { attack: 0.03, q: 1.3, bend: 1.3 }); hiss(t, 0.2, 3600, 0.1 * v, { attack: 0.04, bend: 0.8 }); tone(rnd(228, 262), t, 0.18, 0.03 * v, "sawtooth", sfx(), 0.03, 1.15); },
    // Clay on cloth or wood. x: every next one a little higher.
    "cook-clay"(t, v, x = 0) { const f = 1 + 0.07 * x; thud(t, 168 * f, 0.5 * v, 0.07); tone(412 * f, t, 0.08, 0.24 * v, "triangle", sfx(), 0.001, 0.7); ring(t, [1318 * f, 2093 * f, 3322 * f], 0.3, 0.04 * v, true); hiss(t, 0.02, 1900, 0.26 * v); },
    // Something wet meets hot fat: it hisses, bursts open and dies away. x: how much of it.
    "cook-hiss"(t, v, x = 1) { hiss(t, 0.35 + 0.8 * x, 4300, 0.5 * v, { attack: 0.014, bend: 0.68, q: 0.45, wet: 0.12 }); hiss(t, 0.3 + 0.4 * x, 7400, 0.24 * v, { attack: 0.02, bend: 0.8, q: 0.5 }); for (let i = 0; i < 4 + 8 * x; i++) hiss(t + 0.03 + rnd(0, 0.5 + 0.4 * x) ** 1.3, 0.013, rnd(2700, 6600), 0.2 * v * (1 - i * 0.05)); },
    // A bubble breaks. x: how large it is, from 0 to 1.
    "cook-blub"(t, v, x = 0.5) { const f = 560 - 330 * x; tone(f * rnd(0.92, 1.08), t, 0.045 + 0.06 * x, 0.2 * v, "sine", sfx(), 0.006, 1.5 - 0.1 * x); tone(f * 2.1, t + 0.02, 0.03, 0.05 * v, "sine", sfx(), 0.004, 1.4); hiss(t + 0.03, 0.03, 900, 0.07 * v, { q: 1.5 }); },
    "cook-plop"(t, v, x = 0.5) { tone(330 - 130 * x, t, 0.11, 0.34 * v, "sine", sfx(), 0.004, 0.5); tone(610 - 200 * x, t + 0.035, 0.09, 0.13 * v, "sine", sfx(), 0.005, 1.7); hiss(t, 0.09, 1300, 0.3 * v, { attack: 0.006, bend: 0.6 }); },
    // Herbs, salt, corn.
    "cook-fall"(t, v) { for (let i = 0; i < 9; i++) hiss(t + i * 0.032 + rnd(0, 0.02), 0.014, rnd(3200, 6800), 0.15 * v * (1 - i * 0.06)); },
    // It stands on his table: three warm notes, and a spoon that touches the plate.
    "cook-served"(t, v) { for (const [f, d, g] of [[392, 0, 1], [494, 0.07, 0.9], [587, 0.14, 0.9], [784, 0.24, 0.7]]) { tone(f, t + d, 1.3, 0.062 * v * g, "triangle", sfx(), 0.008).connect(echo()); tone(f * 2, t + d, 0.5, 0.018 * v * g, "sine", sfx(), 0.004); } ring(t + 0.02, [2637, 3951], 0.4, 0.022 * v, true); },
  };
});
tune({
  // A pot: low and round as long as it only simmers, and louder and brighter the nearer it is to running over.
  boil: { air: ["lowpass", 210, 1250, 0.9, 0.34], tones: [["sine", 74, 128, 0.05], ["triangle", 111, 196, 0.02]] },
  // Something thick that is stirred.
  stir: { air: ["bandpass", 260, 700, 0.9, 0.2], tones: [["sine", 88, 130, 0.03]] },
});
