// What is heard in the trading city: a cheerful tune out of loudspeakers that turn too slowly, shutters that roll up, somebody
// behind a door, a lift of chains, and a row of trolleys that comes nearer. All of it by synthesis, like everything in sound.js.
import { more } from "./sound.js";

// The tune: eight bars for whoever comes to buy, in steps of half a tone above the ground note, one figure for every beat, a dot
// holds the note before it. low: what the bass does under it.
const TUNE = ["7 9 12 . 9 7 4 .", "5 7 9 . 7 5 2 .", "4 5 7 12 . 11 9 7", "9 . 7 . 5 4 2 .", "7 9 12 . 14 12 9 .", "12 . 9 7 9 . 5 .", "4 7 5 2 4 . 0 2", "0 . . 7 0 . . ."].map((q) => q.split(" "));
const BASS = [0, 5, 0, 7, 0, 5, 7, 0], GROUND = 233, BEAT = 0.36;
export const PHRASE = BEAT * 16;
more(({ tone, hiss, growl, rnd, sfx, echo }) => ({
  // Two bars at a time. The band is worn out: every note sinks a little.
  tune8(t, v, part = 0) {
    for (const k of [0, 1]) {
      const bar = TUNE[(part * 2 + k) % TUNE.length], at = t + k * BEAT * 8, up = (n) => GROUND * 2 ** (n / 12);
      bar.forEach((n, i) => { if (n === ".") return; let long = 1; while (bar[i + long] === ".") long++; const a = at + i * BEAT, f = up(+n) * (1 + 0.006 * Math.sin(a * 1.7)); tone(f * 2, a, BEAT * long * 1.25, 0.075 * v, "triangle", echo(), 0.012, 0.985); tone(f * 2.006, a, BEAT * long, 0.05 * v, "sine", sfx(), 0.012, 0.98); tone(f * 4, a, 0.16, 0.018 * v, "sine", sfx(), 0.004, 0.99); });
      for (let i = 0; i < 4; i++) { const a = at + i * BEAT * 2, f = up(BASS[(part * 2 + k) % 8]) / 2; tone(i % 2 ? f * 1.5 : f, a, BEAT * 1.4, 0.085 * v, "triangle", sfx(), 0.02, 0.97); hiss(a + BEAT, 0.05, 5200, 0.03 * v); }
    }
    hiss(t, BEAT * 16, 2400, 0.012 * v, { attack: 0.4 });
  },
  // The first moment: the needle falls, a crackle, and somebody invites him in for ever.
  jingle8(t, v) { hiss(t, 0.5, 1800, 0.16 * v, { attack: 0.02 }); for (let i = 0; i < 9; i++) hiss(t + rnd(0, 0.9), 0.02, rnd(2200, 5200), 0.16 * v); for (const [i, n] of [0, 4, 7, 12].entries()) tone(466 * 2 ** (n / 12), t + 0.5 + i * 0.26, 0.9, 0.12 * v, "sine", echo(), 0.01, 0.985); },
  shutter8(t, v) { for (let i = 0; i < 34; i++) { const a = t + i * 0.052 + i * i * 0.0004; hiss(a, 0.035, rnd(1100, 2600), 0.36 * v, { q: 0.5 }); tone(rnd(190, 250) + i * 2, a, 0.035, 0.13 * v, "square", sfx(), 0.001, 0.8); } tone(62, t, 2.1, 0.22 * v, "sawtooth", sfx(), 0.15, 1.35); hiss(t + 2.05, 0.1, 700, 0.7 * v, { wet: 0.5 }); tone(82, t + 2.05, 0.26, 0.6 * v, "sine", echo(), 0.002, 0.6); },
  knock8(t, v) { for (const d of [0, 0.17, 0.42]) { tone(128, t + d, 0.09, 0.6 * v, "sine", sfx(), 0.002, 0.7); hiss(t + d, 0.05, 620, 0.42 * v); tone(410, t + d, 0.06, 0.09 * v, "triangle", echo(), 0.001, 0.9); } },
  bolt8(t, v) { hiss(t, 0.05, 2300, 0.4 * v); tone(520, t, 0.05, 0.12 * v, "square", sfx(), 0.001, 0.7); hiss(t + 0.16, 0.16, 900, 0.3 * v, { attack: 0.05 }); tone(210, t + 0.33, 0.12, 0.3 * v, "triangle", echo(), 0.002, 0.8); },
  hoist8(t, v) { for (let i = 0; i < 22; i++) { hiss(t + i * 0.09, 0.03, rnd(1500, 2100), 0.16 * v); tone(rnd(310, 350), t + i * 0.09, 0.03, 0.05 * v, "square", sfx(), 0.001, 0.9); } tone(58, t, 2, 0.34 * v, "sawtooth", sfx(), 0.3, 1.12); tone(116, t, 2, 0.12 * v, "sawtooth", sfx(), 0.3, 1.12); tone(90, t + 1.95, 0.3, 0.6 * v, "sine", echo(), 0.002, 0.6); },
  coins8(t, v) { for (let i = 0; i < 5; i++) { const f = rnd(2100, 3300); tone(f, t + i * 0.05, 0.16, 0.19 * v, "triangle", echo(), 0.001, 0.99); tone(f * 1.51, t + i * 0.05, 0.09, 0.045 * v, "sine", sfx(), 0.001, 0.99); } },
  page8(t, v) { hiss(t, 0.22, 2600, 0.2 * v, { attack: 0.08, bend: 1.4, q: 0.6 }); hiss(t + 0.24, 0.08, 1500, 0.16 * v); },
  bark8(t, v) { for (const d of [0, 0.24]) { growl(t + d, 240, 0.12, 0.5 * v, 0.7); hiss(t + d, 0.07, 1100, 0.3 * v); } },
  // The Storekeeper: wheels, a run, trolleys that fly apart, one that he throws.
  roll8(t, v) { for (let i = 0; i < 9; i++) { hiss(t + i * 0.075, 0.05, rnd(1700, 3400), 0.26 * v, { q: 1.6 }); if (i % 2) tone(rnd(1150, 1500), t + i * 0.075, 0.05, 0.022 * v, "square", sfx(), 0.002, 1.06); } hiss(t, 0.7, 300, 0.24 * v, { type: "lowpass", attack: 0.08 }); },
  haul8(t, v) { growl(t, 92, 0.8, 0.8 * v, 1.3); for (let i = 0; i < 5; i++) hiss(t + 0.1 + i * 0.13, 0.05, rnd(1900, 3000), 0.3 * v); tone(1320, t + 0.2, 0.5, 0.035 * v, "square", sfx(), 0.05, 1.25); },
  smash8(t, v) { hiss(t, 0.2, 900, 1.05 * v, { wet: 0.5, q: 0.4 }); tone(66, t, 0.4, 0.95 * v, "sine", echo(), 0.002, 0.5); for (let i = 0; i < 11; i++) { const a = t + 0.02 + rnd(0, 0.7) * (i / 11); tone(rnd(700, 2900), a, rnd(0.15, 0.5), 0.075 * v, "triangle", echo(), 0.001, 0.97); hiss(a, 0.04, rnd(2000, 5000), 0.3 * v); } },
  hurl8(t, v) { growl(t, 130, 0.3, 0.6 * v, 1.5); hiss(t + 0.08, 0.35, 900, 0.5 * v, { attack: 0.08, bend: 2.2 }); for (let i = 0; i < 3; i++) hiss(t + 0.34 + i * 0.05, 0.04, 2600, 0.3 * v); },
  glass8(t, v) { hiss(t, 0.4, 5200, 0.7 * v, { q: 0.3, wet: 0.4 }); hiss(t, 0.1, 900, 0.8 * v); for (let i = 0; i < 16; i++) tone(rnd(2200, 6200), t + rnd(0, 0.6), rnd(0.05, 0.2), 0.07 * v, "triangle", echo(), 0.001, 0.98); },
}));
