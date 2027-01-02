// What one hears of a gun that somebody else fires, see sentry.js: the bolt before it, the shots, every bullet where it ends, and the click after the last one. All of it knows how loud it has
// to be (v): he is eight metres away, and not in his own hands. Made with the tools of sound.js.
import { more } from "./sound.js";

more(({ tone, hiss, rnd, sfx, echo }) => {
  const ring = (t, list, len, vol, wet) => list.forEach((f, i) => { const n = tone(f * rnd(0.97, 1.03), t, len * (1 - i * 0.14), vol * (1 - i * 0.15), "triangle", sfx(), 0.001); if (wet) n.connect(echo()); });
  // One shot from far away: no crack any more, only the blow of it and what comes back from the wood.
  const thump = (t, v) => { hiss(t, 0.09, 300, 0.6 * v, { type: "lowpass", wet: 0.9 }); hiss(t, 0.05, 900, 0.16 * v, { wet: 0.9, q: 0.5 }); tone(118, t, 0.09, 0.26 * v, "sine", sfx(), 0.002, 0.5); };
  return {
    "sentry-shot"(t, v) { hiss(t, 0.045, 1650, 1.05 * v, { wet: 0.3, q: 0.45 }); hiss(t, 0.15, 360, 0.9 * v, { type: "lowpass", wet: 0.45 }); tone(146, t, 0.085, 0.6 * v, "sine", sfx(), 0.001, 0.36); },
    // It goes past his ear.
    "sentry-crack"(t, v) { hiss(t, 0.016, 5600, 0.62 * v, { q: 0.6, wet: 0.15 }); tone(3100, t, 0.05, 0.05 * v, "sine", sfx(), 0.001, 0.3); },
    // ---------- where it ends ----------
    "sentry-soil"(t, v) { hiss(t, 0.055, 460, 0.95 * v, { type: "lowpass" }); tone(132, t, 0.05, 0.3 * v, "sine", sfx(), 0.001, 0.6); hiss(t + 0.012, 0.09, 1700, 0.15 * v, { bend: 0.6 }); },
    "sentry-sand"(t, v) { hiss(t, 0.085, 320, 1.1 * v, { type: "lowpass" }); tone(104, t, 0.07, 0.42 * v, "sine", sfx(), 0.001, 0.6); hiss(t + 0.03, 0.16, 3000, 0.11 * v, { attack: 0.02, bend: 0.6 }); },
    "sentry-stone"(t, v) { hiss(t, 0.03, 3000, 0.85 * v, { wet: 0.2 }); tone(rnd(360, 460), t, 0.045, 0.34 * v, "triangle", sfx(), 0.001, 0.5); for (let i = 0; i < 2; i++) hiss(t + 0.05 + i * 0.05 + rnd(0, 0.03), 0.02, rnd(2200, 4200), 0.16 * v); if (Math.random() < 0.4) { const f = rnd(1500, 2500); tone(f, t + 0.01, 0.34, 0.07 * v, "sine", sfx(), 0.004, rnd(0.42, 0.6)).connect(echo()); } },
    "sentry-wood"(t, v) { hiss(t, 0.035, 1500, 0.75 * v, { wet: 0.1 }); tone(rnd(230, 290), t, 0.07, 0.4 * v, "triangle", sfx(), 0.001, 0.5); hiss(t + 0.03, 0.03, rnd(1800, 3200), 0.2 * v); },
    "sentry-iron"(t, v) { ring(t, [rnd(760, 900), 1640, 2870], 0.26, 0.13 * v, true); hiss(t, 0.03, 2600, 0.6 * v, { wet: 0.25 }); tone(150, t, 0.06, 0.3 * v, "sine", sfx(), 0.001, 0.6); },
    // ---------- his gun ----------
    // The bolt goes back and forward: now it is his turn. And when nothing is left in it: twice a dry click that everybody knows.
    "sentry-bolt"(t, v) { hiss(t, 0.07, 1500, 0.55 * v, { bend: 0.6, q: 1.2 }); ring(t, [1180, 1900], 0.04, 0.09 * v); const a = t + 0.11; tone(190, a, 0.07, 0.5 * v, "sine", sfx(), 0.001, 0.5); hiss(a, 0.028, 2500, 0.85 * v, { wet: 0.2 }); ring(a, [1040, 1720, 2680], 0.13, 0.1 * v, true); },
    "sentry-click"(t, v) { for (const d of [0, 0.13]) { hiss(t + d, 0.016, 3700, 0.75 * v, { wet: 0.15 }); tone(1380 - d * 1200, t + d, 0.03, 0.2 * v, "square", sfx(), 0.001, 0.6); ring(t + d, [2250, 3300], 0.06, 0.06 * v, true); } },
    // ---------- far away ----------
    // Somebody still holds a post, somewhere behind the wood: two long bursts and a short one.
    "fire-far"(t, v) { let a = t; for (const [n, rest] of [[5, 0.75], [7, 1.05], [3, 0]]) { for (let i = 0; i < n; i++) { thump(a, v * rnd(0.85, 1.1)); a += 0.118 + rnd(-0.006, 0.006); } a += rest; } },
  };
});
