// What one hears of his guns besides the shot: how he loads every one of them, a shot that hardly leaves the barrel, a gun that has jammed. At the bench: a
// thread that turns, something that sits for good, the rag on the steel. Made with the tools of sound.js, like everything else.
import { more } from "./sound.js";

more(({ tone, hiss, rnd, sfx, echo }) => {
  const ring = (t, list, len, vol, wet) => list.forEach((f, i) => { const n = tone(f * rnd(0.985, 1.015), t, len * (1 - i * 0.13), vol * (1 - i * 0.12), "sine", sfx(), 0.001); if (wet) n.connect(echo()); });
  return {
    // A short breath, and the works of the gun behind it.
    hush(t) { hiss(t, 0.075, 1250, 0.5, { attack: 0.002, bend: 0.5, q: 0.7 }); hiss(t, 0.11, 420, 0.34, { type: "lowpass" }); tone(150, t, 0.07, 0.26, "sine", sfx(), 0.001, 0.5); ring(t + 0.045, [2350, 3600], 0.05, 0.022); },
    hushes(t) { hiss(t, 0.05, 1450, 0.34, { attack: 0.002, bend: 0.55, q: 0.8 }); tone(165, t, 0.045, 0.2, "sine", sfx(), 0.001, 0.5); ring(t + 0.03, [2600], 0.035, 0.016); },
    // No two of his guns sound alike: the rifle cracks and rolls away over the fields, the many barrels of the minigun hum under every shot, and the quiet carbine only thumps.
    "gun-crack"(t) { hiss(t, 0.035, 3100, 1.15, { wet: 0.5, q: 0.5 }); hiss(t + 0.004, 0.46, 320, 0.85, { type: "lowpass", wet: 0.8 }); tone(138, t, 0.2, 0.75, "sine", sfx(), 0.001, 0.28); },
    "gun-rattle"(t) { hiss(t, 0.04, 1650, 0.62, { wet: 0.2, q: 0.6 }); tone(150, t, 0.06, 0.42, "sine", sfx(), 0.001, 0.4); tone(74, t, 0.075, 0.2, "sawtooth", sfx(), 0.004, 0.9); },
    "gun-thump"(t) { hiss(t, 0.09, 820, 0.46, { attack: 0.002, bend: 0.5, q: 0.7 }); hiss(t, 0.16, 250, 0.46, { type: "lowpass" }); tone(118, t, 0.1, 0.34, "sine", sfx(), 0.001, 0.5); },
    // ---------- what one hears while he loads ----------
    // x: how heavy the gun is, from 0 for the pistol to 1 for the rifle: lower and longer. None of it is as loud as a shot.
    // A latch, and the empty one slides out.
    "gun-out"(t, v, x = 0) { ring(t, [1500 - x * 420, 2450 - x * 500], 0.05, 0.05 * v); hiss(t + 0.015, 0.1 + x * 0.05, 1700 - x * 500, 0.26 * v, { bend: 0.55, q: 1.5 }); },
    // The new one goes in, and his hand slaps it home.
    "gun-in"(t, v, x = 0) { hiss(t - 0.0, 0.05, 1300 - x * 300, 0.22 * v, { bend: 1.8, attack: 0.02, q: 1.6 }); const a = t + 0.045; tone(205 - x * 70, a, 0.1 + x * 0.05, 0.5 * v, "sine", sfx(), 0.002, 0.45); hiss(a, 0.035, 2300 - x * 600, 0.5 * v, { wet: 0.12 }); ring(a, [1080 - x * 260, 1760 - x * 380, 2600 - x * 500], 0.11, 0.055 * v, true); },
    // The slide of a pistol runs forward.
    "gun-slide"(t, v) { hiss(t, 0.04, 2600, 0.34 * v, { bend: 1.5 }); const a = t + 0.035; hiss(a, 0.022, 3600, 0.5 * v); tone(330, a, 0.05, 0.28 * v, "triangle", sfx(), 0.001, 0.6); ring(a, [1950, 3100, 4300], 0.08, 0.05 * v, true); },
    // A bolt goes up and back, and forward again.
    "gun-draw"(t, v, x = 0) { ring(t, [1320 - x * 300], 0.03, 0.05 * v); hiss(t + 0.01, 0.085 + x * 0.03, 1900 - x * 400, 0.34 * v, { bend: 0.6, q: 1.3 }); const a = t + 0.08 + x * 0.03; hiss(a, 0.02, 2900, 0.3 * v); ring(a, [1600 - x * 350, 2500 - x * 400], 0.05, 0.04 * v); },
    "gun-shut"(t, v, x = 0) { hiss(t, 0.06, 1700 - x * 300, 0.3 * v, { bend: 1.7, q: 1.3 }); const a = t + 0.05; tone(235 - x * 75, a, 0.07, 0.36 * v, "sine", sfx(), 0.001, 0.5); hiss(a, 0.025, 2800 - x * 500, 0.48 * v, { wet: 0.1 }); ring(a, [1240 - x * 260, 2040 - x * 360, 3150 - x * 500], 0.1, 0.05 * v, true); },
    "gun-cock"(t, v) { ring(t, [980, 1720], 0.05, 0.055 * v); hiss(t, 0.02, 2600, 0.3 * v); ring(t + 0.05, [1380, 2300], 0.06, 0.05 * v); },
    // Two barrels break open, the shells jump out, two new ones slide in, and it snaps shut.
    "gun-break"(t, v) { hiss(t, 0.03, 1900, 0.4 * v); tone(150, t, 0.12, 0.36 * v, "sine", sfx(), 0.002, 0.6); ring(t, [720, 1180, 1890], 0.16, 0.06 * v, true); },
    "gun-hollow"(t, v) { for (let i = 0; i < 2; i++) { const a = t + i * 0.05; tone(rnd(520, 600), a, 0.05, 0.16 * v, "triangle", sfx(), 0.001, 0.7); tone(rnd(420, 500), a + 0.3, 0.05, 0.09 * v, "triangle", sfx(), 0.001, 0.8); } },
    "gun-shells"(t, v) { for (let i = 0; i < 2; i++) { const a = t + i * 0.055; hiss(a, 0.05, 1050, 0.24 * v, { bend: 1.6, q: 1.6 }); tone(240, a + 0.04, 0.05, 0.3 * v, "sine", sfx(), 0.001, 0.5); } },
    "gun-snap"(t, v) { tone(118, t, 0.13, 0.6 * v, "sine", sfx(), 0.001, 0.42); hiss(t, 0.04, 1700, 0.62 * v, { wet: 0.2 }); ring(t, [640, 1070, 1710, 2640], 0.2, 0.075 * v, true); },
    // One cartridge after the other through the gate.
    "gun-click"(t, v) { hiss(t, 0.03, 2100, 0.26 * v, { bend: 1.5 }); ring(t + 0.02, [1480, 2280], 0.045, 0.055 * v); tone(260, t + 0.02, 0.04, 0.2 * v, "sine", sfx(), 0.001, 0.6); },
    // The string is drawn, groans, and is held.
    "gun-string"(t, v) { tone(92, t, 0.3, 0.13 * v, "sawtooth", sfx(), 0.05, 1.7); hiss(t, 0.28, 620, 0.16 * v, { attack: 0.08, bend: 1.7, q: 2.2 }); for (let i = 0; i < 5; i++) tone(rnd(300, 420) + i * 30, t + 0.03 + i * 0.05, 0.02, 0.04 * v, "triangle", sfx(), 0.001, 0.9); },
    "gun-latch"(t, v) { hiss(t, 0.02, 2700, 0.42 * v); tone(290, t, 0.06, 0.3 * v, "triangle", sfx(), 0.001, 0.6); ring(t, [1180, 1930], 0.07, 0.05 * v); },
    "gun-slip"(t, v) { hiss(t, 0.08, 1500, 0.24 * v, { bend: 1.5, attack: 0.02, q: 1.4 }); tone(340, t + 0.07, 0.03, 0.14 * v, "triangle", sfx(), 0.001, 0.7); },
    // His flat hand on iron.
    "gun-slap"(t, v) { hiss(t, 0.045, 760, 0.62 * v, { type: "lowpass" }); tone(168, t, 0.08, 0.46 * v, "sine", sfx(), 0.001, 0.5); ring(t + 0.005, [560, 930, 1510], 0.09, 0.055 * v); },
    "gun-fizz"(t, v) { hiss(t, 0.34, 3200, 0.14 * v, { bend: 0.5, attack: 0.02 }); },
    // An empty casing on the ground.
    "gun-brass"(t, v) { for (let i = 0; i < 3; i++) ring(t + i * rnd(0.07, 0.11), [rnd(3300, 4400), rnd(5200, 6400)], 0.05, 0.02 * v * (1 - i * 0.3)); },
    // It wants to, and cannot: a dull knock and something loose in it.
    jam(t) { tone(210, t, 0.08, 0.42, "triangle", sfx(), 0.001, 0.55); hiss(t, 0.05, 900, 0.5, { type: "lowpass" }); ring(t + 0.01, [620, 1040, 1730], 0.09, 0.06); for (let i = 0; i < 3; i++) tone(rnd(900, 1700), t + 0.1 + i * 0.05, 0.03, 0.045, "triangle", sfx(), 0.001, 0.8); },
    // x: how far it is screwed in, from 0 to 1: the thread gets tighter, and so does its voice.
    "gun-thread"(t, v, x = 0) { for (let i = 0; i < 2; i++) { const a = t + i * 0.028; tone(1250 + x * 800 + i * 120, a, 0.02, 0.05 * v, "square", sfx(), 0.001, 0.7); hiss(a, 0.014, 4200, 0.13 * v); } tone(210 + x * 190, t, 0.08, 0.05 * v, "sawtooth", sfx(), 0.02, 1.12); },
    "gun-home"(t, v) { hiss(t, 0.02, 3400, 0.6 * v, { q: 1 }); tone(196, t, 0.1, 0.5 * v, "sine", sfx(), 0.002, 0.5); ring(t, [1320, 2110, 3240, 4700], 0.26, 0.075 * v, true); tone(1175, t + 0.07, 0.34, 0.07 * v, "triangle", sfx(), 0.004).connect(echo()); },
    "gun-beam"(t, v) { tone(1568, t, 0.05, 0.05 * v, "square", sfx(), 0.002); tone(2093, t + 0.06, 0.16, 0.05 * v, "sine", sfx(), 0.004).connect(echo()); },
    "gun-rag"(t, v, x = 0) { hiss(t, 0.17, 700 + x * 900, 0.3 * v, { attack: 0.05, bend: 1.4, q: 0.8 }); hiss(t + 0.03, 0.12, 2600, 0.07 * v, { attack: 0.04 }); tone(240 + x * 260, t + 0.02, 0.11, 0.025 * v, "sine", sfx(), 0.03, 1.15); },
  };
});
