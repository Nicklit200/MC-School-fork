// What can be heard at the loom: the shuttle runs over the threads and knocks against its box, the heddles change, the beam beats the
// thread home, and one that goes wrong. Made with the tools of sound.js, short and dry like all the work of his hands.
import { more } from "./sound.js";

more(({ tone, hiss, rnd, sfx, echo }) => {
  const thud = (t, f, vol, len = 0.09) => tone(f, t, len, vol, "sine", sfx(), 0.002, 0.45);
  const wood = (t, f, v) => { tone(f, t, 0.07, 0.3 * v, "triangle", sfx(), 0.001, 0.72); tone(f * 2.3, t, 0.035, 0.09 * v, "sine", sfx(), 0.001, 0.8); hiss(t, 0.018, 1900, 0.24 * v); };
  return {
    // long: so many seconds it is on its way.
    "loom-fly"(t, v, long = 0.4) { hiss(t, long, 2300, 0.15 * v, { attack: long * 0.35, q: 1.2, bend: 1.5 }); hiss(t, long, 640, 0.14 * v, { attack: long * 0.3, bend: 1.2 }); for (let i = 0; i < 7; i++) tone(rnd(1500, 2100), t + (long * (i + 0.5)) / 7, 0.012, 0.02 * v, "triangle", sfx(), 0.001, 0.8); },
    "loom-box"(t, v) { wood(t, rnd(410, 460), 1.05 * v); wood(t + 0.028, rnd(300, 330), 0.45 * v); },
    "loom-shed"(t, v) { wood(t, 238, 0.45 * v); wood(t + 0.07, 196, 0.5 * v); hiss(t, 0.1, 900, 0.09 * v, { attack: 0.03 }); },
    // Twice, as it does: the beam, and the whole loom after it. n: how many of them were clean in a row, every time a note higher.
    "loom-beat"(t, v, n = 0) { thud(t, 78, 0.95 * v, 0.2); wood(t, 176, 1.1 * v); hiss(t, 0.05, 620, 0.4 * v, { type: "lowpass" }); thud(t + 0.05, 128, 0.3 * v, 0.1); const f = 392 * [1, 1.125, 1.25, 1.5, 1.667, 2, 2.25, 2.5][Math.min(7, n)]; tone(f, t + 0.01, 0.3, 0.05 * v, "sine", sfx(), 0.003).connect(echo()); },
    "loom-dull"(t, v) { thud(t, 66, 0.9 * v, 0.2); wood(t, 148, 0.9 * v); tone(174, t + 0.02, 0.22, 0.05 * v, "triangle", sfx(), 0.004, 0.84); },
    "loom-knot"(t, v) { wood(t, 520, 1 * v); wood(t + 0.05, 360, 0.9 * v); wood(t + 0.13, 420, 0.5 * v); hiss(t, 0.16, 3000, 0.3 * v, { bend: 0.6 }); tone(233, t, 0.2, 0.09 * v, "sawtooth", sfx(), 0.004, 0.7); },
    // A heavy chain that is drawn tight, link after link.
    "desk-chain"(t, v) { for (let i = 0; i < 5; i++) { const at = t + i * 0.034 + rnd(0, 0.01); tone(rnd(1900, 2700), at, 0.07, 0.07 * v, "triangle", sfx(), 0.001, 0.7); tone(rnd(3400, 4600), at, 0.04, 0.035 * v, "sine", sfx(), 0.001, 0.8); hiss(at, 0.02, 4200, 0.12 * v); } thud(t + 0.16, 160, 0.3 * v, 0.08); },
    "loom-fold"(t, v, n = 0) { hiss(t, 0.11, 900, 0.3 * v, { attack: 0.02, bend: 0.7 }); thud(t + 0.05, 150, 0.22 * v, 0.07); tone(523 * 2 ** (Math.min(12, n) / 12), t + 0.05, 0.12, 0.03 * v, "sine", sfx(), 0.002); },
  };
});
