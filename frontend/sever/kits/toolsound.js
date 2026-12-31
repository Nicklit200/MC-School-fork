// What can be heard when he makes tools: a branch that creaks and jumps straight, a stone that grinds through wood and jams, a peg that
// drops into its hole, rope that is drawn tight, an edge that rings. Made with the tools of sound.js like everything at the table.
import { more } from "../sound.js";

more(({ tone, hiss, rnd, sfx, echo }) => {
  const thud = (t, f, vol, len = 0.1) => tone(f, t, len, vol, "sine", sfx(), 0.002, 0.45);
  return {
    // x: how much it is strained. The fibres give way one after the other.
    "tool-creak"(t, v, x = 0) { let a = t; for (let i = 0; i < 9; i++) { a += rnd(0.007, 0.02) * (1.2 - x * 0.5); tone(rnd(150, 230) * (1 + x * 0.7), a, 0.022, 0.13 * v, "sawtooth", sfx(), 0.002, 1.12); hiss(a, 0.012, 900 + x * 900, 0.3 * v, { q: 3 }); } },
    "tool-crack"(t, v) { hiss(t, 0.014, 3600, 0.8 * v, { q: 0.8 }); tone(610, t, 0.03, 0.24 * v, "square", sfx(), 0.001, 0.5); hiss(t + 0.018, 0.05, 1700, 0.3 * v, { q: 0.8 }); },
    // Straight: a crack, and then it hums like a string.
    "tool-snap"(t, v) { hiss(t, 0.02, 3000, 0.95 * v, { q: 0.7, wet: 0.35 }); tone(360, t, 0.05, 0.4 * v, "triangle", sfx(), 0.001, 0.5); thud(t, 122, 0.7 * v, 0.14); for (const [f, g, l] of [[131, 0.3, 0.62], [262, 0.13, 0.44], [395, 0.07, 0.28], [661, 0.035, 0.16]]) tone(f, t + 0.012, l, g * v, "triangle", sfx(), 0.002, 0.97); },
    "tool-zip"(t, v, x = 0) { hiss(t, 0.055, 900 + x * 1300, 0.34 * v, { attack: 0.02, bend: 1.9, q: 1.8 }); tone(180 + x * 150, t + 0.045, 0.04, 0.16 * v, "triangle", sfx(), 0.001, 0.7); },
    // Stone in a slot of wood. x: how far it is through.
    "tool-grind"(t, v, x = 0) { hiss(t, 0.13, 330 + x * 260, 0.62 * v, { attack: 0.02, q: 1.1, bend: 1.25 }); for (let i = 0; i < 4; i++) hiss(t + i * 0.028 + rnd(0, 0.01), 0.022, rnd(1300, 2300), 0.2 * v, { q: 2 }); tone(84 + x * 46, t, 0.12, 0.14 * v, "sawtooth", sfx(), 0.02, 1.1); },
    "tool-jam"(t, v) { v *= 0.78; thud(t, 88, 0.95 * v, 0.2); tone(214, t, 0.12, 0.46 * v, "triangle", sfx(), 0.001, 0.62); hiss(t, 0.05, 1500, 0.7 * v, { wet: 0.3 }); hiss(t + 0.04, 0.2, 700, 0.18 * v, { attack: 0.03, bend: 0.6 }); },
    "tool-peg"(t, v) { tone(540, t, 0.05, 0.44 * v, "triangle", sfx(), 0.001, 0.66); tone(1090, t, 0.024, 0.14 * v, "sine", sfx(), 0.001, 0.7); thud(t, 190, 0.5 * v, 0.08); hiss(t, 0.018, 2300, 0.4 * v, { wet: 0.15 }); },
    // The edge is good: light runs along it.
    "tool-ring"(t, v) { hiss(t, 0.2, 5200, 0.12 * v, { attack: 0.05, bend: 1.5, q: 2.4 }); [2349, 3520, 4699, 6271].forEach((f, i) => { const n = tone(f * rnd(0.997, 1.003), t + i * 0.012, 0.95 - i * 0.16, 0.05 * v * (1 - i * 0.17), "sine", sfx(), 0.004); n.connect(echo()); }); },
  };
});
