// What can be heard while he takes a car apart: a ratchet, rust that lets go with a crack, a nut that falls on the road, sheet metal that
// groans before it comes free, a car that drops onto its hub. Made with the tools of sound.js, short and dry.
import { more } from "./sound.js";

more(({ tone, hiss, rnd, sfx, echo }) => {
  const ring = (t, list, len, vol, wet) => list.forEach((f, i) => { const n = tone(f * rnd(0.985, 1.015), t, len * (1 - i * 0.12), vol * (1 - i * 0.14), "sine", sfx(), 0.001); if (wet) n.connect(echo()); });
  const thud = (t, f, vol, len = 0.1) => tone(f, t, len, vol, "sine", sfx(), 0.002, 0.45);
  // Metal under load: a rough tone that slides, with grit in it.
  const groan = (t, f, len, v, way = 1.3) => { tone(f, t, len, 0.05 * v, "sawtooth", sfx(), len * 0.3, way); tone(f * 2.03, t + 0.02, len * 0.8, 0.022 * v, "sawtooth", sfx(), len * 0.25, way * 0.96); hiss(t, len, 1500, 0.07 * v, { q: 3, attack: len * 0.35, bend: way }); };
  const clatter = (t, n, v, from = 1100, to = 3400) => { for (let i = 0; i < n; i++) { const a = t + i * rnd(0.022, 0.05); tone(rnd(from, to), a, 0.05, 0.045 * v, "triangle", sfx(), 0.001, 0.82); hiss(a, 0.014, rnd(2400, 4800), 0.13 * v); } };
  return {
    // He goes down on his knees beside it, and up again.
    "strip-open"(t, v) { hiss(t, 0.3, 520, 0.16 * v, { type: "lowpass", attack: 0.09 }); hiss(t + 0.1, 0.16, 1700, 0.05 * v, { attack: 0.05 }); thud(t + 0.24, 84, 0.3 * v, 0.14); },
    "strip-near"(t, v) { hiss(t, 0.24, 640, 0.13 * v, { attack: 0.09, bend: 1.8, q: 0.8 }); },
    // The wrench sits down on the nut.
    "strip-set"(t, v) { ring(t, [1480, 2330, 3620], 0.1, 0.055 * v); hiss(t, 0.016, 3600, 0.3 * v, { q: 1.5 }); thud(t, 210, 0.24 * v, 0.05); },
    // One tooth of the ratchet, u: how far the nut is by now. back: it only slips.
    "strip-click"(t, v, u = 0) { hiss(t, 0.011, 3300 + u * 900, 0.24 * v, { q: 2.4 }); tone(1420 + u * 420, t, 0.016, 0.045 * v, "square", sfx(), 0.001, 0.8); thud(t, 300, 0.07 * v, 0.02); },
    "strip-back"(t, v) { hiss(t, 0.008, 4700, 0.1 * v, { q: 3 }); tone(2150, t, 0.01, 0.016 * v, "square", sfx(), 0.001, 0.8); },
    // It sits fast, and then it does not any more.
    "strip-stiff"(t, v) { groan(t, rnd(170, 230), 0.16, 0.9 * v, rnd(1.1, 1.35)); },
    "strip-crack"(t, v) { hiss(t, 0.03, 2100, 0.5 * v, { q: 1.1 }); ring(t, [690, 1120, 1980], 0.12, 0.07 * v); thud(t, 150, 0.4 * v, 0.07); for (let i = 0; i < 4; i++) hiss(t + 0.03 + i * rnd(0.012, 0.03), 0.012, rnd(2600, 4200), 0.1 * v); },
    // Off it is, and it jumps away over the stones.
    "strip-nut"(t, v, u = 0) { ring(t, [1900 + u * 500, 3010 + u * 700, 4520], 0.2, 0.085 * v, true); hiss(t, 0.014, 4200, 0.3 * v); let a = t + 0.3; for (let i = 0; i < 5; i++) { const k = 0.62 ** i; ring(a, [2600 + rnd(-300, 300), 4100], 0.05, 0.05 * v * k); hiss(a, 0.01, 5200, 0.14 * v * k); a += 0.17 * k + 0.02; } },
    // Steel on rust, with all his weight.
    "strip-hit"(t, v) { thud(t, 88, 0.95 * v, 0.2); thud(t, 190, 0.5 * v, 0.09); ring(t, [412, 668, 1090, 1770, 2860], 0.42, 0.1 * v, true); hiss(t, 0.06, 1500, 0.75 * v, { wet: 0.25 }); for (let i = 0; i < 7; i++) hiss(t + 0.05 + i * rnd(0.02, 0.045), 0.02, rnd(1800, 4400), 0.12 * v * (1 - i / 9)); },
    "strip-swing"(t, v) { hiss(t, 0.15, 900, 0.17 * v, { attack: 0.07, bend: 2.4, q: 0.9 }); },
    // This one will never move again.
    "strip-fast"(t, v) { thud(t, 126, 0.5 * v, 0.08); ring(t, [520, 830], 0.06, 0.05 * v); hiss(t, 0.04, 900, 0.34 * v); groan(t + 0.05, 140, 0.12, 0.5 * v, 1.05); },
    // He pulls: it groans, louder and higher the further it comes, and is free with a jerk.
    "strip-pull"(t, v, u = 0) { groan(t, 120 + u * 120, 0.24, 0.9 * v, 1.12 + u * 0.3); hiss(t, 0.1, 480, 0.13 * v, { type: "lowpass", attack: 0.03 }); },
    "strip-free"(t, v, heavy = 0.5) { thud(t, 108 - heavy * 46, 0.9 * v, 0.14 + heavy * 0.14); hiss(t, 0.05, 1900, 0.6 * v, { wet: 0.2 }); ring(t, [330 - heavy * 90, 560, 930, 1510], 0.3, 0.075 * v, true); hiss(t + 0.06, 0.34, 2600, 0.11 * v, { attack: 0.03, bend: 0.6 }); },
    // Without the wheel it drops onto its hub.
    "strip-sink"(t, v) { thud(t, 52, 1 * v, 0.34); thud(t + 0.02, 98, 0.6 * v, 0.16); hiss(t, 0.1, 620, 0.5 * v, { wet: 0.2 }); ring(t, [236, 377, 604], 0.3, 0.06 * v, true); tone(rnd(300, 340), t + 0.12, 0.3, 0.03 * v, "sawtooth", sfx(), 0.06, 0.74); tone(rnd(420, 470), t + 0.34, 0.24, 0.018 * v, "sawtooth", sfx(), 0.06, 1.3); },
    "strip-lid"(t, v) { groan(t, 210, 0.4, 0.9 * v, 1.5); tone(rnd(520, 600), t + 0.16, 0.3, 0.02 * v, "sawtooth", sfx(), 0.08, 0.72); thud(t + 0.5, 120, 0.44 * v, 0.1); ring(t + 0.5, [760, 1210], 0.1, 0.05 * v); },
    // In his hands it falls apart into what it was made of.
    "strip-burst"(t, v) { hiss(t, 0.05, 1700, 0.36 * v); clatter(t, 8, v); thud(t, 170, 0.3 * v, 0.07); },
    // One small part into the bag.
    "strip-bag"(t, v, u = 0) { tone(880 + u * 360, t, 0.05, 0.07 * v, "triangle", sfx(), 0.001, 0.86); hiss(t, 0.05, 900, 0.16 * v, { type: "lowpass", attack: 0.008 }); hiss(t, 0.01, 4200, 0.13 * v); },
    "strip-ground"(t, v) { thud(t, 150, 0.3 * v, 0.07); clatter(t, 3, 0.8 * v, 900, 2100); },
    // There is nothing left on it.
    "strip-done"(t, v) { for (let i = 0; i < 9; i++) { hiss(t + i * 0.03, 0.011, 3300 + i * 130, 0.16 * v, { q: 2.4 }); tone(1420 + i * 60, t + i * 0.03, 0.014, 0.03 * v, "square", sfx(), 0.001, 0.8); } [392, 523, 659, 784].forEach((f, i) => tone(f, t + 0.28 + i * 0.085, 1, 0.07 * v, "triangle", sfx(), 0.007).connect(echo())); thud(t + 0.28, 110, 0.4 * v, 0.16); },
  };
});
