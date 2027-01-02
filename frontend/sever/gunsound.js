// What one hears of a gun he has worked on: a shot that hardly leaves the barrel, a magazine that goes in, a gun that has jammed. At the bench: a
// thread that turns, something that sits for good, the rag on the steel. Made with the tools of sound.js, like everything else.
import { more } from "./sound.js";

more(({ tone, hiss, rnd, sfx, echo }) => {
  const ring = (t, list, len, vol, wet) => list.forEach((f, i) => { const n = tone(f * rnd(0.985, 1.015), t, len * (1 - i * 0.13), vol * (1 - i * 0.12), "sine", sfx(), 0.001); if (wet) n.connect(echo()); });
  return {
    // A short breath, and the works of the gun behind it.
    hush(t) { hiss(t, 0.075, 1250, 0.5, { attack: 0.002, bend: 0.5, q: 0.7 }); hiss(t, 0.11, 420, 0.34, { type: "lowpass" }); tone(150, t, 0.07, 0.26, "sine", sfx(), 0.001, 0.5); ring(t + 0.045, [2350, 3600], 0.05, 0.022); },
    hushes(t) { hiss(t, 0.05, 1450, 0.34, { attack: 0.002, bend: 0.55, q: 0.8 }); tone(165, t, 0.045, 0.2, "sine", sfx(), 0.001, 0.5); ring(t + 0.03, [2600], 0.035, 0.016); },
    // Out with the empty one, in with the next.
    reload(t) { hiss(t, 0.06, 1500, 0.24, { bend: 0.6, q: 1.4 }); ring(t + 0.02, [1180, 2050], 0.07, 0.04); const a = t + 0.36; hiss(a - 0.07, 0.08, 1300, 0.2, { bend: 2, attack: 0.03, q: 1.6 }); tone(172, a, 0.1, 0.46, "sine", sfx(), 0.002, 0.45); hiss(a, 0.03, 2500, 0.46, { wet: 0.12 }); ring(a, [980, 1660, 2510], 0.12, 0.06, true); },
    // It wants to, and cannot: a dull knock and something loose in it.
    jam(t) { tone(210, t, 0.08, 0.42, "triangle", sfx(), 0.001, 0.55); hiss(t, 0.05, 900, 0.5, { type: "lowpass" }); ring(t + 0.01, [620, 1040, 1730], 0.09, 0.06); for (let i = 0; i < 3; i++) tone(rnd(900, 1700), t + 0.1 + i * 0.05, 0.03, 0.045, "triangle", sfx(), 0.001, 0.8); },
    // x: how far it is screwed in, from 0 to 1: the thread gets tighter, and so does its voice.
    "gun-thread"(t, v, x = 0) { for (let i = 0; i < 2; i++) { const a = t + i * 0.028; tone(1250 + x * 800 + i * 120, a, 0.02, 0.05 * v, "square", sfx(), 0.001, 0.7); hiss(a, 0.014, 4200, 0.13 * v); } tone(210 + x * 190, t, 0.08, 0.05 * v, "sawtooth", sfx(), 0.02, 1.12); },
    "gun-home"(t, v) { hiss(t, 0.02, 3400, 0.6 * v, { q: 1 }); tone(196, t, 0.1, 0.5 * v, "sine", sfx(), 0.002, 0.5); ring(t, [1320, 2110, 3240, 4700], 0.26, 0.075 * v, true); tone(1175, t + 0.07, 0.34, 0.07 * v, "triangle", sfx(), 0.004).connect(echo()); },
    "gun-beam"(t, v) { tone(1568, t, 0.05, 0.05 * v, "square", sfx(), 0.002); tone(2093, t + 0.06, 0.16, 0.05 * v, "sine", sfx(), 0.004).connect(echo()); },
    "gun-rag"(t, v, x = 0) { hiss(t, 0.17, 700 + x * 900, 0.3 * v, { attack: 0.05, bend: 1.4, q: 0.8 }); hiss(t + 0.03, 0.12, 2600, 0.07 * v, { attack: 0.04 }); tone(240 + x * 260, t + 0.02, 0.11, 0.025 * v, "sine", sfx(), 0.03, 1.15); },
  };
});
