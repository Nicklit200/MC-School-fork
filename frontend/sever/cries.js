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
}));
