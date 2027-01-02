// What one hears while he works on a gun: the breath of a dark room, steel that is touched, steel that sits for good, a casing on stone. No melody,
// nothing that praises him. Made with the tools of sound.js, like everything else.
import { desk, more } from "./sound.js";

more(({ tone, hiss, rnd, sfx, echo }) => {
  const ring = (t, list, len, vol, wet) => list.forEach((f, i) => { const n = tone(f * rnd(0.985, 1.015), t, len * (1 - i * 0.13), vol * (1 - i * 0.14), "sine", sfx(), 0.001); if (wet) n.connect(echo()); });
  const thud = (t, f, vol, len) => tone(f, t, len, vol, "sine", sfx(), 0.002, 0.46);
  return {
    // The light comes up.
    "smith-open"(t, v) { v *= 0.7; hiss(t, 1.5, 300, 0.24 * v, { attack: 0.5, bend: 2.1, q: 0.6, wet: 0.5 }); thud(t + 0.02, 66, 0.5 * v, 0.5); ring(t + 0.16, [1730, 2590], 0.1, 0.014 * v, true); },
    // His eye goes nearer, or back again.
    "smith-near"(t, v) { v *= 1.6; hiss(t, 0.3, 480, 0.2 * v, { attack: 0.13, bend: 2.4, q: 0.9 }); ring(t, [2950, 4400], 0.035, 0.035 * v); hiss(t, 0.012, 5200, 0.2 * v, { q: 1.3 }); },
    "smith-far"(t, v) { v *= 1.6; hiss(t, 0.28, 1050, 0.16 * v, { attack: 0.07, bend: 0.4, q: 0.9 }); hiss(t, 0.012, 4300, 0.14 * v, { q: 1.3 }); },
    // A finger on a part: two pieces of steel that only just touch.
    "smith-touch"(t, v) { ring(t, [3120, 4730], 0.05, 0.042 * v); hiss(t, 0.012, 5400, 0.3 * v, { q: 1.3 }); thud(t, 190, 0.18 * v, 0.05); },
    "smith-no"(t, v) { thud(t, 150, 0.34 * v, 0.08); hiss(t, 0.03, 900, 0.3 * v, { type: "lowpass" }); ring(t, [610, 930], 0.05, 0.03 * v); },
    // It clicks in, and it is heavy.
    "smith-seat"(t, v) { v *= 0.76; thud(t, 88, 0.85 * v, 0.2); tone(151, t, 0.09, 0.4 * v, "triangle", sfx(), 0.001, 0.6); hiss(t, 0.035, 2300, 0.7 * v, { wet: 0.3 }); hiss(t, 0.12, 520, 0.36 * v, { type: "lowpass" }); ring(t, [418, 697, 1142, 1890, 2980], 0.42, 0.08 * v, true); ring(t + 0.05, [2210, 3480], 0.06, 0.03 * v); },
    // The last turn: it will not move any more.
    "smith-home"(t, v) { v *= 0.82; hiss(t, 0.02, 3300, 0.5 * v, { q: 1.1 }); thud(t, 120, 0.6 * v, 0.12); ring(t, [890, 1480, 2360], 0.16, 0.06 * v, true); const a = t + 0.085; hiss(a, 0.03, 2600, 0.62 * v, { wet: 0.25 }); thud(a, 76, 0.7 * v, 0.2); ring(a, [352, 583, 966, 1610, 2540], 0.5, 0.075 * v, true); },
    "smith-off"(t, v) { hiss(t, 0.06, 1900, 0.34 * v, { bend: 0.6, q: 1.3 }); ring(t + 0.01, [1240, 2050, 3120], 0.1, 0.045 * v); thud(t + 0.02, 132, 0.4 * v, 0.1); },
    // Another magazine: out with the old one, in with the next, and his hand on it.
    "smith-load"(t, v) { ring(t, [1380, 2240], 0.05, 0.045 * v); hiss(t + 0.015, 0.1, 1500, 0.28 * v, { bend: 0.55, q: 1.5 }); const a = t + 0.36; hiss(a - 0.07, 0.07, 1250, 0.24 * v, { bend: 1.9, attack: 0.03, q: 1.6 }); thud(a, 158, 0.5 * v, 0.12); hiss(a, 0.035, 2200, 0.5 * v, { wet: 0.15 }); ring(a, [930, 1540, 2380], 0.13, 0.055 * v, true); },
    // Light runs along clean steel.
    "smith-clean"(t, v) { hiss(t, 0.5, 2600, 0.14 * v, { attack: 0.2, bend: 2.1, q: 1.6, wet: 0.5 }); ring(t + 0.3, [3080, 4610, 6150], 0.5, 0.014 * v, true); },
    // A casing jumps on the stone: three times, each time lower.
    "smith-case"(t, v) { v *= 2; for (const [d, k] of [[0, 1], [0.15, 0.6], [0.25, 0.36], [0.31, 0.2]]) { ring(t + d + rnd(0, 0.012), [4350, 6240, 8100], 0.1 * (0.5 + k / 2), 0.036 * k * v); hiss(t + d, 0.008, 6800, 0.1 * k * v); } },
    // The steel plate far back in the dark: x: 1 when it is hit, 0 for the wall behind it.
    "smith-plate"(t, v, x = 1) { if (x) { ring(t, [548, 871, 1463, 2190, 3120], 1.1, 0.05 * v, true); hiss(t, 0.03, 2700, 0.26 * v, { wet: 0.5 }); thud(t, 170, 0.2 * v, 0.08); } else { thud(t, 110, 0.3 * v, 0.12); hiss(t, 0.09, 700, 0.24 * v, { type: "lowpass", wet: 0.3 }); } },
  };
});
// The room breathes as long as he is there. Returns what ends it.
export function breath() {
  const d = desk();
  if (!d) return () => {};
  const { ac, sfx, noise } = d, t = ac.currentTime, src = ac.createBufferSource(), low = ac.createBiquadFilter(), out = ac.createGain(), slow = ac.createOscillator(), deep = ac.createGain();
  src.buffer = noise;
  src.loop = true;
  low.type = "bandpass"; low.frequency.value = 270; low.Q.value = 0.5;
  out.gain.setValueAtTime(0, t); out.gain.linearRampToValueAtTime(0.15, t + 1.8);
  slow.frequency.value = 0.14; deep.gain.value = 0.055;
  slow.connect(deep).connect(out.gain);
  src.connect(low).connect(out).connect(sfx);
  src.start(t, Math.random() * 2); slow.start(t);
  return () => { const n = ac.currentTime; out.gain.cancelScheduledValues(n); out.gain.setTargetAtTime(0, n, 0.12); deep.gain.setTargetAtTime(0, n, 0.12); src.stop(n + 0.9); slow.stop(n + 0.9); };
}
