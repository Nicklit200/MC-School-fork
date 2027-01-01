// What is heard on the old airfield: a voice out of horns that nobody has listened to for years, leaves with letters that fall, a belt
// of rubber, cases that drop on it, a pump, the tractor with its horn, mud, a wheel that comes down, a torch and what it sets on fire.
// All of it by synthesis, like everything in sound.js.
import { more } from "./sound.js";

more(({ tone, hiss, growl, rumble, rnd, sfx, echo }) => ({
  // Two notes first, then somebody who speaks: one hears that it are words, and not which.
  tannoy12(t, v) {
    for (const [i, f] of [659, 523].entries()) { tone(f, t + i * 0.3, 0.55, 0.13 * v, "sine", echo(), 0.01, 0.995); tone(f * 2, t + i * 0.3, 0.3, 0.03 * v, "triangle", echo(), 0.01, 1); }
    for (let i = 0, a = t + 0.8; i < 13; i++) { const l = rnd(0.09, 0.2), f = rnd(180, 270); tone(f, a, l, 0.09 * v, "sawtooth", echo(), 0.02, rnd(0.84, 1.1)); hiss(a, l, rnd(900, 1900), 0.16 * v, { q: 5, attack: 0.02 }); a += l + (i % 5 === 4 ? rnd(0.12, 0.24) : rnd(0.01, 0.05)); }
    hiss(t + 0.7, 2.3, 2600, 0.03 * v, { attack: 0.1 });
  },
  flap12(t, v) { for (let i = 0; i < 4; i++) { const a = t + i * 0.014 + rnd(0, 0.008); hiss(a, 0.018, rnd(2400, 4600), 0.12 * v, { q: 1.4 }); tone(rnd(900, 1500), a, 0.012, 0.02 * v, "square", sfx(), 0.001, 0.7); } },
  belt12(t, v) { hiss(t, 1.1, 360, 0.24 * v, { type: "lowpass", attack: 0.2 }); for (let i = 0; i < 5; i++) { tone(rnd(88, 96), t + i * 0.21, 0.12, 0.09 * v, "sawtooth", sfx(), 0.02, 0.96); hiss(t + i * 0.21, 0.03, 1700, 0.06 * v); } },
  drop12(t, v) { tone(92, t, 0.14, 0.42 * v, "sine", sfx(), 0.002, 0.55); hiss(t, 0.08, 700, 0.36 * v); hiss(t + 0.1, 0.06, 1500, 0.12 * v); },
  pump12(t, v) { for (const d of [0, 0.17]) { hiss(t + d, 0.12, 520, 0.24 * v, { attack: 0.03, q: 1.6, bend: 1.5 }); tone(118, t + d, 0.09, 0.12 * v, "triangle", sfx(), 0.01, 1.2); } },
  pour12(t, v) { for (let i = 0; i < 9; i++) tone(rnd(300, 420) + i * 26, t + i * 0.045, 0.06, 0.07 * v, "sine", sfx(), 0.004, 1.3); hiss(t, 0.45, 1500, 0.14 * v, { attack: 0.05, bend: 1.4 }); tone(700, t + 0.46, 0.05, 0.1 * v, "square", sfx(), 0.001, 0.8); },
  // The tractor: a slow heavy engine, a horn of two notes that has gone wrong, wheels that slide, mud that sucks, steel on steel.
  engine12(t, v) { rumble(t, 52, 0.75, 0.62 * v, 1.25); for (let i = 0; i < 8; i++) { const a = t + i * (0.1 - i * 0.004); tone(rnd(42, 50), a, 0.09, 0.4 * v, "sine", sfx(), 0.003, 0.7); hiss(a, 0.05, 280, 0.24 * v, { type: "lowpass" }); } },
  horn12(t, v) { for (const [f, k] of [[185, 0.2], [233, 0.16], [370, 0.05]]) { tone(f, t, 0.62, k * v, "sawtooth", echo(), 0.02, 0.99); tone(f * 0.94, t + 0.66, 0.34, k * v, "sawtooth", echo(), 0.02, 0.96); } hiss(t, 0.9, 760, 0.08 * v, { attack: 0.02 }); growl(t + 0.1, 78, 0.9, 0.5 * v, 1.2); },
  skid12(t, v) { hiss(t, 0.85, rnd(820, 980), 0.5 * v, { q: 2.4, attack: 0.04, bend: 0.55 }); tone(560, t, 0.7, 0.05 * v, "sawtooth", sfx(), 0.05, 0.6); hiss(t, 0.7, 260, 0.36 * v, { type: "lowpass" }); },
  mud12(t, v) { hiss(t, 0.5, 340, 0.9 * v, { type: "lowpass", wet: 0.3 }); tone(74, t, 0.45, 0.7 * v, "sine", sfx(), 0.004, 0.4); for (let i = 0; i < 6; i++) { tone(rnd(120, 210), t + 0.12 + i * 0.1, 0.1, 0.14 * v, "sine", sfx(), 0.02, 1.8); hiss(t + 0.12 + i * 0.1, 0.08, rnd(420, 760), 0.24 * v, { q: 2 }); } growl(t + 0.35, 66, 1, 0.55 * v, 0.7); },
  smash12(t, v) { hiss(t, 0.24, 760, 1.05 * v, { wet: 0.5, q: 0.4 }); tone(54, t, 0.5, 1 * v, "sine", echo(), 0.002, 0.45); for (const f of [310, 620, 1180, 1730]) tone(f * rnd(0.95, 1.05), t + 0.01, 0.6, 0.08 * v, "triangle", echo(), 0.001, 0.97); for (let i = 0; i < 6; i++) hiss(t + 0.1 + rnd(0, 0.4), 0.05, rnd(1500, 3200), 0.2 * v); },
  fall12(t, v) { tone(60, t, 0.6, 1 * v, "sine", echo(), 0.002, 0.4); hiss(t, 0.4, 420, 0.9 * v, { type: "lowpass", wet: 0.4 }); for (let i = 0; i < 9; i++) tone(rnd(240, 1400), t + 0.05 + i * 0.06, 0.3, 0.06 * v, "triangle", echo(), 0.001, 0.9); growl(t + 0.25, 70, 1.1, 0.8 * v, 0.55); },
  tyre12(t, v) { for (const [d, k] of [[0, 1], [0.24, 0.5], [0.42, 0.24]]) { tone(108, t + d, 0.16, 0.7 * v * k, "sine", sfx(), 0.002, 0.6); hiss(t + d, 0.08, 520, 0.5 * v * k); } },
  // The torch and the fire.
  torch12(t, v) { hiss(t, 0.5, 620, 0.4 * v, { attack: 0.22, bend: 2.2 }); hiss(t + 0.2, 0.4, 2400, 0.14 * v, { attack: 0.1 }); },
  flame12(t, v) { hiss(t, 0.85, 480, 0.95 * v, { type: "lowpass", attack: 0.05, bend: 1.8, wet: 0.2 }); hiss(t, 0.8, 1500, 0.4 * v, { attack: 0.06, q: 0.5 }); for (let i = 0; i < 7; i++) hiss(t + i * 0.11, 0.05, rnd(900, 2600), 0.22 * v); tone(80, t, 0.6, 0.3 * v, "sawtooth", sfx(), 0.05, 0.8); },
  hiss12(t, v) { hiss(t, 0.6, 3600, 0.6 * v, { attack: 0.02, bend: 1.6, q: 0.8 }); for (let i = 0; i < 4; i++) tone(1500 + i * 300, t + i * 0.12, 0.06, 0.12 * v, "square", sfx(), 0.002, 1.1); },
}));
