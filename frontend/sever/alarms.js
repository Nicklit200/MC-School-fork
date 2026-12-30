// The voices of the bunker: the starter, the diesel, relays that fall one after the other, the siren, readers, doors of steel,
// mines, and what the Commandant does. All of it by synthesis, like everything in sound.js.
import { more } from "./sound.js";

more(({ tone, hiss, growl, rnd, sfx, echo }) => ({
  // He pulls at it: it coughs and does not catch yet. Then it does.
  crank(t, v) { for (let i = 0; i < 4; i++) { const a = t + i * 0.115; tone(rnd(58, 68), a, 0.1, 0.5 * v, "sawtooth", sfx(), 0.004, 0.7); hiss(a, 0.07, 420, 0.3 * v, { type: "lowpass" }); } },
  engine7(t, v) { for (let i = 0; i < 26; i++) { const a = t + 1.3 * (1 - (1 - i / 26) ** 1.8); tone(62 + i * 1.4, a, 0.09, 0.42 * v, "sawtooth", sfx(), 0.004, 0.8); hiss(a, 0.05, 340 + i * 8, 0.22 * v, { type: "lowpass" }); } tone(98, t + 0.5, 2.4, 0.16 * v, "sawtooth", echo(), 0.7, 1.02); tone(49, t + 0.5, 2.6, 0.4 * v, "sine", sfx(), 0.6, 1.02); hiss(t, 0.5, 900, 0.4 * v, { attack: 0.02 }); },
  hum7(t, v) { v *= 0.6; for (const [f, k] of [[49, 0.3], [98, 0.13], [147, 0.05]]) tone(f, t, 2.6, k * v, "sawtooth", sfx(), 0.5, 1); hiss(t, 2.4, 240, 0.1 * v, { type: "lowpass", attack: 0.6 }); },
  relay(t, v) { hiss(t, 0.02, 2600, 0.5 * v); tone(1900, t, 0.02, 0.12 * v, "square", sfx(), 0.001, 0.6); tone(120, t + 0.004, 0.06, 0.3 * v, "sine", echo(), 0.002, 0.6); hiss(t + 0.07, 0.24, 6400, 0.05 * v, { attack: 0.02 }); },
  // One howl through all the floors, up and down again.
  siren7(t, v) { v *= 2.3; for (const [f, k] of [[210, 0.2], [212.6, 0.16], [420, 0.07]]) { tone(f, t, 2.1, k * v, "sawtooth", echo(), 1.4, 2.5); tone(f * 2.45, t + 2, 2.2, k * v, "sawtooth", echo(), 0.1, 0.42); } hiss(t, 4, 520, 0.05 * v, { attack: 1.8 }); },
  // Readers.
  beep7(t, v) { tone(1320, t, 0.07, 0.16 * v, "square", sfx(), 0.002, 1); },
  grant(t, v) { tone(1046, t, 0.09, 0.17 * v, "square", sfx(), 0.002, 1); tone(1568, t + 0.1, 0.2, 0.17 * v, "square", sfx(), 0.002, 1); },
  deny(t, v) { for (const d of [0, 0.13]) tone(196, t + d, 0.1, 0.22 * v, "square", sfx(), 0.002, 0.96); },
  slide7(t, v) { hiss(t, 0.09, 1900, 0.6 * v, { attack: 0.005 }); hiss(t + 0.05, 0.62, 520, 0.42 * v, { attack: 0.08, bend: 1.5, q: 1.4 }); tone(74, t + 0.06, 0.6, 0.24 * v, "sawtooth", sfx(), 0.1, 1.12); tone(92, t + 0.66, 0.16, 0.5 * v, "sine", echo(), 0.002, 0.6); hiss(t + 0.66, 0.07, 900, 0.4 * v); },
  shutter7(t, v) { for (let i = 0; i < 16; i++) { const a = t + i * 0.055; hiss(a, 0.03, rnd(1300, 2300), 0.34 * v); tone(rnd(210, 260), a, 0.03, 0.14 * v, "square", sfx(), 0.001, 0.8); } tone(66, t, 0.95, 0.2 * v, "sawtooth", sfx(), 0.1, 1.2); },
  wheel7(t, v) { v *= 1.9; hiss(t, 0.3, 760, 0.3 * v, { attack: 0.1, q: 3, bend: 1.3 }); tone(310, t + 0.05, 0.2, 0.07 * v, "sawtooth", sfx(), 0.08, 1.1); for (const d of [0.02, 0.17, 0.31]) tone(1500, t + d, 0.02, 0.1 * v, "square", sfx(), 0.001, 0.7); },
  vault7(t, v) { v *= 1.5; for (let i = 0; i < 6; i++) { tone(140, t + i * 0.09, 0.1, 0.5 * v, "sine", echo(), 0.002, 0.55); hiss(t + i * 0.09, 0.04, 1500, 0.4 * v); } tone(41, t + 0.6, 1.9, 0.6 * v, "sawtooth", echo(), 0.3, 1.2); hiss(t + 0.6, 1.8, 300, 0.4 * v, { type: "lowpass", attack: 0.4 }); tone(66, t + 2.4, 0.5, 0.7 * v, "sine", echo(), 0.003, 0.5); },
  lift7(t, v) { tone(880, t, 0.16, 0.13 * v, "sine", echo(), 0.002, 1); tone(660, t + 0.2, 0.3, 0.13 * v, "sine", echo(), 0.002, 1); tone(55, t + 0.3, 1.5, 0.35 * v, "sawtooth", sfx(), 0.4, 1.1); hiss(t + 0.3, 1.5, 260, 0.22 * v, { type: "lowpass", attack: 0.4 }); },
  steam7(t, v) { hiss(t, 0.9, 3400, 0.2 * v, { attack: 0.12, q: 0.6, bend: 0.8 }); },
  // Something goes off.
  boom(t, v) { v *= 0.72; hiss(t, 0.5, 260, 1.1 * v, { type: "lowpass", wet: 0.6 }); hiss(t, 0.12, 1500, 0.9 * v, { q: 0.4, wet: 0.3 }); tone(96, t, 0.5, 0.95 * v, "sine", sfx(), 0.002, 0.26); for (let i = 0; i < 9; i++) hiss(t + 0.2 + i * 0.07 + rnd(0, 0.05), 0.05, rnd(700, 2200), 0.2 * v * (1 - i / 11)); },
  // The Commandant: a breath through the filter, the line before he runs, the wall, the ring of the grenade, the whistle.
  mask(t, v) { hiss(t, 0.55, 640, 0.34 * v, { attack: 0.3, q: 2.4, bend: 1.7 }); hiss(t + 0.7, 0.7, 420, 0.36 * v, { attack: 0.12, q: 2, bend: 0.6 }); tone(88, t + 0.7, 0.6, 0.07 * v, "sawtooth", sfx(), 0.2, 0.8); },
  rouse7(t, v) { growl(t, 82, 1.1, 0.75 * v, 1.35); hiss(t, 1, 520, 0.4 * v, { attack: 0.5, q: 1.6, bend: 2.2 }); for (let i = 0; i < 5; i++) tone(70, t + 0.2 + i * (0.19 - i * 0.02), 0.07, 0.45 * v, "sine", sfx(), 0.002, 0.6); },
  charge7(t, v) { growl(t, 104, 0.9, 0.85 * v, 1.2); for (let i = 0; i < 6; i++) { tone(64, t + i * 0.11, 0.09, 0.6 * v, "sine", sfx(), 0.002, 0.6); hiss(t + i * 0.11, 0.04, 320, 0.4 * v, { type: "lowpass" }); } },
  crash7(t, v) { hiss(t, 0.16, 700, 1.1 * v, { wet: 0.5, q: 0.4 }); tone(58, t, 0.5, 1 * v, "sine", echo(), 0.002, 0.5); for (const f of [410, 930, 1720]) tone(f * rnd(0.95, 1.05), t, 0.5, 0.09 * v, "triangle", echo(), 0.001, 0.96); growl(t + 0.12, 74, 0.9, 0.6 * v, 0.6); },
  pin7(t, v) { tone(2600, t, 0.12, 0.1 * v, "triangle", sfx(), 0.001, 0.98); hiss(t, 0.03, 4200, 0.3 * v); hiss(t + 0.14, 0.26, 520, 0.3 * v, { attack: 0.06, bend: 2 }); },
  gas7(t, v) { tone(900, t, 0.05, 0.2 * v, "square", sfx(), 0.001, 0.5); hiss(t + 0.02, 1.9, 2500, 0.34 * v, { attack: 0.1, q: 0.6, bend: 0.6, wet: 0.3 }); },
  cough7(t, v) { for (const d of [0, 0.2]) { growl(t + d, 170, 0.14, 0.34 * v, 0.6); hiss(t + d, 0.09, 1000, 0.26 * v); } },
  whistle7(t, v) { for (const [d, l] of [[0, 0.18], [0.26, 0.7]]) for (const f of [2350, 2420]) tone(f, t + d, l, 0.5 * v, "sine", echo(), 0.01, 1.03); },
  tank7(t, v) { tone(330, t, 0.09, 0.07 * v, "sine", echo(), 0.01, 2.2); },
}));
