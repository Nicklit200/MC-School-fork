// The voices of the six kinds. Each of them announces what comes with a sound of its own: he hears it before he sees it.
import { more } from "./sound.js";

more(({ tone, hiss, growl, rnd, sfx, echo }) => ({
  // Прыгун: teeth that chatter faster and faster, then the leap, and the fall on his belly.
  coil(t, v) { growl(t, rnd(118, 134), 0.62, 0.42 * v, 1.55); for (let i = 0; i < 10; i++) { const a = t + 0.58 * (1 - (1 - i / 10) ** 1.7); tone(680 + i * 70, a, 0.03, 0.1 * v, "square", sfx(), 0.001, 0.6); hiss(a, 0.02, 2700, 0.24 * v); } },
  leap(t, v) { growl(t, rnd(225, 260), 0.5, 0.62 * v, 1.5); hiss(t, 0.38, 620, 0.34 * v, { bend: 3.4, attack: 0.09, q: 1.2 }); },
  slam(t, v) { tone(88, t, 0.22, 0.6 * v, "sine", sfx(), 0.003, 0.45); hiss(t, 0.16, 420, 0.5 * v, { type: "lowpass" }); hiss(t + 0.05, 0.3, 1100, 0.13 * v, { attack: 0.05 }); growl(t + 0.14, 170, 0.5, 0.2 * v, 0.6); },
  // Бурдюк: skin that is stretched, and what is in it. Then it all comes out.
  swell(t, v, long = 0.9) { for (const [f, k] of [[66, 0.3], [99, 0.16]]) tone(f, t, long, k * v, "sawtooth", echo(), long * 0.8, 2.7); for (let i = 0; i < 6; i++) tone(rnd(300, 380) + i * 55, t + (long * i) / 6.5, 0.11, 0.045 * v, "sawtooth", sfx(), 0.03, 1.35); for (let i = 0; i < 12; i++) { const a = t + long * (1 - (1 - i / 12) ** 1.4); tone(rnd(130, 240) + i * 14, a, 0.07, 0.17 * v, "sine", sfx(), 0.008, 2.1); } },
  splat(t, v) { hiss(t, 0.14, 900, 1.15 * v, { wet: 0.4, q: 0.4 }); hiss(t, 0.55, 230, 1.1 * v, { type: "lowpass", wet: 0.45 }); tone(104, t, 0.3, 0.85 * v, "sine", sfx(), 0.002, 0.3); for (let i = 0; i < 12; i++) { const a = t + 0.12 + i * 0.045 + rnd(0, 0.04); hiss(a, 0.06, rnd(380, 1300), 0.3 * v * (1 - i / 14)); tone(rnd(160, 320), a, 0.05, 0.12 * v * (1 - i / 14), "sine", sfx(), 0.004, 1.9); } },
  // Плевун: it rises in his throat, he spits, it splashes and goes on hissing.
  gargle(t, v) { for (let i = 0; i < 15; i++) { const a = t + i * 0.048 + rnd(0, 0.012); tone(rnd(150, 210) + i * 17, a, 0.06, 0.2 * v, "sine", sfx(), 0.006, 1.9); hiss(a, 0.04, 700 + i * 70, 0.13 * v, { q: 2.4 }); } growl(t, 150, 0.78, 0.16 * v, 1.7); },
  spew(t, v) { hiss(t, 0.2, 720, 0.75 * v, { bend: 3.4, attack: 0.02, q: 1.1, wet: 0.2 }); tone(320, t, 0.14, 0.24 * v, "triangle", sfx(), 0.004, 0.4); hiss(t + 0.1, 0.4, 2700, 0.12 * v, { attack: 0.1, bend: 0.5 }); },
  splash(t, v) { hiss(t, 0.12, 620, 0.8 * v, { type: "lowpass" }); for (let i = 0; i < 6; i++) tone(rnd(220, 480), t + 0.03 + i * 0.03, 0.06, 0.1 * v, "sine", sfx(), 0.004, 2); hiss(t + 0.06, 1.5, 4300, 0.24 * v, { attack: 0.06, q: 0.7, bend: 0.75 }); },
  sizzle(t, v) { hiss(t, 0.42, 4900, 0.3 * v, { attack: 0.02, q: 0.8, bend: 0.7 }); for (let i = 0; i < 4; i++) hiss(t + rnd(0, 0.3), 0.02, rnd(2600, 5200), 0.22 * v); },
  // Крикун: a breath that will not end, and then everybody knows. If somebody is quicker, only a cough.
  breath(t, v) { hiss(t, 1.5, 480, 0.42 * v, { attack: 1.35, bend: 5, q: 2.2, wet: 0.35 }); hiss(t, 1.5, 1900, 0.13 * v, { attack: 1.4, bend: 1.9, q: 5 }); tone(196, t, 1.5, 0.085 * v, "triangle", sfx(), 1.4, 3.4); for (let i = 0; i < 7; i++) tone(120 + i * 12, t + 0.1 + i * 0.19, 0.07, 0.07 * v, "sawtooth", sfx(), 0.02, 1.2); },
  scream(t, v) { for (const [f, d, k] of [[820, 1.25, 0.1], [1233, 1.2, 0.075], [1650, 1.05, 0.05], [2470, 0.85, 0.03]]) { tone(f * rnd(0.98, 1.02), t, d, k * v, "sawtooth", sfx(), 0.05, 0.72); tone(f * 1.018, t + 0.02, d, k * 0.7 * v, "sawtooth", echo(), 0.06, 0.7); } hiss(t, 1.2, 2900, 0.34 * v, { q: 2.6, attack: 0.05, bend: 0.62, wet: 0.7 }); growl(t, 330, 1.1, 0.4 * v, 0.7); },
  choke(t, v) { hiss(t, 0.09, 1500, 0.5 * v, { q: 1.4 }); tone(520, t, 0.13, 0.15 * v, "sawtooth", sfx(), 0.006, 0.35); for (const d of [0.16, 0.34]) { growl(t + d, 190, 0.16, 0.32 * v, 0.6); hiss(t + d, 0.1, 900, 0.28 * v); } },
  // Щитоносец: what hits the shield rings, he throws himself against the hero, and in the end it breaks.
  ward(t, v) { for (const f of [540, 1190, 2140]) tone(f * rnd(0.96, 1.04), t, 0.24, 0.11 * v, "triangle", sfx(), 0.001, 0.94); hiss(t, 0.06, 1700, 0.5 * v, { wet: 0.2 }); tone(138, t, 0.13, 0.4 * v, "sine", sfx(), 0.002, 0.6); },
  shove(t, v) { hiss(t, 0.2, 420, 0.5 * v, { bend: 2.2, attack: 0.04, q: 1.1 }); tone(98, t + 0.05, 0.2, 0.6 * v, "sine", sfx(), 0.004, 0.5); tone(610, t + 0.05, 0.12, 0.08 * v, "triangle", sfx(), 0.002, 0.8); },
  shatter(t, v) { hiss(t, 0.1, 2400, 0.9 * v, { wet: 0.35 }); tone(170, t, 0.18, 0.5 * v, "sine", sfx(), 0.002, 0.4); for (let i = 0; i < 12; i++) { const a = t + 0.04 + i * 0.045 + rnd(0, 0.03); tone(rnd(1500, 3900), a, 0.09, 0.055 * v * (1 - i / 15), "triangle", sfx(), 0.001, 0.8); hiss(a, 0.03, rnd(2600, 5200), 0.24 * v * (1 - i / 15)); } },
  // Слухач: he clicks with his tongue and knows where he is.
  clicks(t, v) { for (let i = 0; i < 7; i++) { const a = t + i * 0.075 - i * i * 0.0045; tone(2350 - i * 60, a, 0.018, 0.2 * v, "square", sfx(), 0.001, 0.5); hiss(a, 0.014, 3900, 0.36 * v, { wet: 0.5 }); } growl(t + 0.36, 205, 0.55, 0.42 * v, 1.5); },
}));
