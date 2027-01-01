// What can be heard when he works iron: blows on something that glows, steam when it goes cold, a bar that is bent, a wheel with its
// ratchet, jaws that shut, and one blow that shakes the bench. Made with the tools of sound.js like everything at the table.
import { more } from "../sound.js";

more(({ tone, hiss, rnd, sfx, echo }) => {
  const ring = (t, list, len, vol, wet) => list.forEach((f, i) => { const n = tone(f * rnd(0.99, 1.01), t, len * (1 - i * 0.14), vol * (1 - i * 0.14), "sine", sfx(), 0.001); if (wet) n.connect(echo()); });
  const thud = (t, f, vol, len = 0.12) => tone(f, t, len, vol, "sine", sfx(), 0.002, 0.45), tick = (t, f, vol) => { tone(f, t, 0.02, vol, "square", sfx(), 0.001, 0.7); hiss(t, 0.012, 4200, vol * 2); };
  return {
    // x: the first blow, the second, the third one.
    "iron-blow"(t, v, x = 0) { v *= 0.7 + x * 0.12; thud(t, 118 - x * 14, 0.62 * v, 0.12 + x * 0.05); hiss(t, 0.03, 2600, 0.55 * v, { wet: 0.2 }); ring(t, [1174, 1864, 2990, 4180, 5530].map((f) => f * (1 + x * 0.06)), 0.34 + x * 0.16, 0.075 * v, true); },
    // Something hot goes cold: steam, and a few last drops that jump.
    "iron-quench"(t, v) { hiss(t, 0.62, 4300, 0.3 * v, { attack: 0.012, bend: 0.42, q: 0.5 }); hiss(t, 0.3, 1500, 0.2 * v, { attack: 0.01, bend: 0.6, q: 0.7 }); for (let i = 0; i < 7; i++) hiss(t + 0.12 + i * rnd(0.03, 0.07), 0.02, rnd(2500, 5200), 0.13 * v, { q: 3 }); },
    // x: how far it is bent.
    "iron-bend"(t, v, x = 0) { tone(96 + x * 60, t, 0.17, 0.2 * v, "sawtooth", sfx(), 0.03, 1.22); tone(612 + x * 260, t + 0.03, 0.12, 0.035 * v, "triangle", sfx(), 0.03, 1.12); hiss(t, 0.13, 700 + x * 500, 0.2 * v, { attack: 0.04, q: 1.4, bend: 1.3 }); },
    "iron-ting"(t, v) { ring(t, [1568, 2637, 4186], 0.6, 0.07 * v, true); hiss(t, 0.015, 4600, 0.26 * v); },
    // The wheel runs over its teeth. x: how far.
    "iron-wheel"(t, v, x = 0) { for (let i = 0; i < 3; i++) tick(t + i * 0.036, 1500 + x * 500 + i * 60, 0.05 * v); },
    "iron-bite"(t, v) { thud(t, 142, 0.6 * v, 0.12); hiss(t, 0.03, 3100, 0.55 * v, { wet: 0.3 }); ring(t, [784, 1318, 2093, 3322], 0.3, 0.08 * v, true); tick(t + 0.06, 1800, 0.05 * v); },
    // The whole bench hums, and everything on it.
    "iron-boom"(t, v) { v *= 0.8; tone(58, t, 0.55, 0.85 * v, "sine", sfx(), 0.003, 0.6); thud(t, 104, 0.6 * v, 0.2); hiss(t, 0.05, 1900, 0.6 * v, { wet: 0.4 }); hiss(t, 0.3, 300, 0.4 * v, { type: "lowpass" }); ring(t, [880, 1396, 2217, 3520], 0.5, 0.075 * v, true); for (let i = 0; i < 6; i++) tick(t + 0.16 + i * rnd(0.03, 0.06), rnd(1300, 2600), 0.03 * v); },
  };
});
