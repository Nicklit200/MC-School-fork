// What can be heard at the furnace and at the saw: voices that go on for as long as somebody asks for them, the fire, the stream, the
// blade and its cut, and the short sounds in between. Made with the tools of sound.js, like diesel.js.
import { desk, more } from "./sound.js";

more(({ tone, hiss, rnd, sfx, echo }) => ({
  // The lever is up again: the bags clap shut.
  "craft-clap"(t, v) { tone(rnd(286, 312), t, 0.05, 0.2 * v, "triangle", sfx(), 0.001, 0.7); hiss(t, 0.03, 1500, 0.22 * v); },
  // A lump goes under.
  "craft-lump"(t, v) { tone(rnd(168, 190), t, 0.14, 0.3 * v, "sine", sfx(), 0.004, 0.45); hiss(t + 0.02, 0.09, 700, 0.12 * v, { type: "lowpass" }); },
  // All of it is liquid.
  "craft-mirror"(t, v) { for (const [f, d] of [[784, 0], [1175, 0.07]]) tone(f, t + d, 0.9, 0.07 * v, "sine", sfx(), 0.01).connect(echo()); },
  // A mould is full. i: which one of the row.
  "craft-full"(t, v, i = 0) { const f = [523, 587, 659, 784, 880, 1047][Math.min(5, i)]; tone(f, t, 0.5, 0.12 * v, "sine", sfx(), 0.003).connect(echo()); tone(f * 2.76, t, 0.12, 0.03 * v, "sine", sfx(), 0.001); },
  // One more can be won, and it is gone.
  "craft-gold"(t, v) { for (const [f, d] of [[659, 0], [988, 0.1]]) tone(f, t + d, 0.7, 0.1 * v, "triangle", sfx(), 0.005).connect(echo()); },
  "craft-lost"(t, v) { tone(330, t, 0.16, 0.12 * v, "triangle", sfx(), 0.005, 0.8); tone(247, t + 0.13, 0.3, 0.12 * v, "triangle", sfx(), 0.005, 0.75); },
  // Metal on sand.
  "craft-spill"(t, v) { hiss(t, 0.34, 2700, 0.3 * v, { attack: 0.01, bend: 0.6 }); for (let i = 0; i < 4; i++) hiss(t + rnd(0, 0.3), 0.014, rnd(2400, 4600), 0.22 * v); },
  // A log rolls on to the table and lies.
  "craft-roll"(t, v) { hiss(t, 0.6, 260, 0.5 * v, { type: "lowpass", attack: 0.12, bend: 0.7 }); for (let i = 0; i < 6; i++) { const a = t + 0.04 + i * (0.075 + i * 0.006); tone(rnd(96, 124), a, 0.08, 0.2 * v, "sine", sfx(), 0.004, 0.7); hiss(a, 0.03, rnd(500, 900), 0.12 * v); } },
  "craft-log"(t, v) { tone(64, t, 0.26, 0.9 * v, "sine", sfx(), 0.002, 0.5); tone(148, t, 0.13, 0.5 * v, "triangle", sfx(), 0.001, 0.6); hiss(t, 0.05, 620, 0.5 * v, { type: "lowpass" }); tone(118, t + 0.11, 0.09, 0.3 * v, "sine", sfx(), 0.002, 0.6); for (let i = 0; i < 4; i++) hiss(t + 0.03 + rnd(0, 0.16), 0.016, rnd(1400, 2800), 0.12 * v); },
  // The last fibres give way, the board is free: a dry crack that swings after.
  "craft-free"(t, v) { hiss(t, 0.026, 2600, 0.5 * v, { wet: 0.15 }); hiss(t + 0.03, 0.018, 1900, 0.3 * v); tone(520, t, 0.05, 0.16 * v, "triangle", sfx(), 0.001, 0.55); for (let i = 0; i < 4; i++) tone(238 * (1 - i * 0.02), t + 0.02 + i * 0.042, 0.04, 0.13 * v * (1 - i * 0.22), "triangle", sfx(), 0.002, 0.9); },
  // A clean board sounds like a bar of a marimba, every next one a step higher. A torn one is only wood.
  "craft-clean"(t, v, i = 0) { const f = [392, 440, 494, 587, 659, 784, 988][Math.min(6, i)]; tone(f, t, 0.5, 0.15 * v, "sine", sfx(), 0.002).connect(echo()); tone(f * 3.93, t, 0.09, 0.045 * v, "sine", sfx(), 0.001); tone(f * 2, t, 0.22, 0.04 * v, "triangle", sfx(), 0.002); },
  "craft-dull"(t, v) { tone(172, t, 0.09, 0.34 * v, "triangle", sfx(), 0.001, 0.6); hiss(t, 0.05, 520, 0.3 * v, { type: "lowpass" }); },
  // The wood closes on the blade: it shrieks and stands. Then the wedge: one blow, and the cut springs open.
  "craft-pinch"(t, v) { tone(610, t, 0.34, 0.09 * v, "sawtooth", sfx(), 0.006, 0.32); tone(1480, t, 0.24, 0.05 * v, "sine", sfx(), 0.01, 0.5); hiss(t, 0.3, 2400, 0.3 * v, { attack: 0.01, bend: 0.35, q: 1.6 }); tone(70, t + 0.2, 0.2, 0.7 * v, "sine", sfx(), 0.002, 0.5); },
  "craft-wedge"(t, v) { tone(92, t, 0.2, 0.9 * v, "sine", sfx(), 0.002, 0.5); tone(228, t, 0.1, 0.46 * v, "triangle", sfx(), 0.001, 0.6); for (const f of [1180, 1890, 2950]) tone(f, t, 0.12, 0.05 * v, "sine", sfx(), 0.001); hiss(t, 0.03, 1500, 0.5 * v, { wet: 0.2 }); for (let i = 0; i < 5; i++) hiss(t + 0.05 + i * 0.026 + rnd(0, 0.01), 0.016, rnd(1500, 3200), 0.34 * v * (1 - i * 0.14)); tone(330, t + 0.06, 0.12, 0.16 * v, "triangle", sfx(), 0.002, 0.7); },
  // The blade sticks.
  "craft-stuck"(t, v) { tone(74, t, 0.24, 0.8 * v, "sine", sfx(), 0.002, 0.5); for (const f of [238, 361, 547]) tone(f * rnd(0.98, 1.02), t, 0.3, 0.08 * v, "triangle", sfx(), 0.002, 0.85); hiss(t, 0.1, 900, 0.4 * v); },
}));

// air: [filter, from, to, q, how loud], tones: [[wave, from, to, how loud], ...]. From and to go with high, from 0 to 1.
const VOICE = {
  fire: { air: ["lowpass", 240, 1500, 0.5, 0.26], tones: [["sine", 98, 98, 0.07], ["sine", 147, 147, 0.05]] },
  stream: { air: ["bandpass", 480, 1700, 2.2, 0.22], tones: [["sine", 190, 640, 0.06]] },
  // The blade sinks when it has to work, the cut hisses in clear wood and growls in a knot, and a blade that has nothing to do rings.
  blade: { air: ["bandpass", 800, 3600, 0.8, 0.05], tones: [["sawtooth", 60, 330, 0.026], ["triangle", 122, 664, 0.034], ["sine", 181, 1003, 0.01]] },
  cut: { air: ["bandpass", 560, 2700, 1.1, 0.25], tones: [["sawtooth", 61, 124, 0.12], ["square", 92, 187, 0.045]] },
  ring: { air: ["bandpass", 2400, 5200, 3, 0.012], tones: [["sine", 860, 2380, 0.011], ["sine", 1310, 3630, 0.005]] },
};
const live = {};
function build({ ac, sfx, noise }, { air, tones }) {
  const t = ac.currentTime, out = ac.createGain(), all = [], gain = (v, to) => { const n = ac.createGain(); n.gain.value = v; n.connect(to); return n; };
  out.gain.value = 0;
  out.connect(sfx);
  const f = ac.createBiquadFilter(), wind = ac.createBufferSource();
  f.type = air[0];
  f.Q.value = air[3];
  f.connect(gain(air[4], out));
  wind.buffer = noise;
  wind.loop = true;
  wind.connect(f);
  wind.start(t, Math.random() * 2);
  all.push(wind);
  const sung = gain(0, out), notes = tones.map(([type, from, to, v]) => { const o = ac.createOscillator(); o.type = type; o.connect(gain(v, sung)); o.start(t); all.push(o); return { o, from, to }; });
  return { ac, out, f, sung, notes, all, until: 0, next: 0 };
}
// Asked for in every picture: every call carries it a third of a second further, then it fades away, whatever becomes of the game.
// loud, high: from 0 to 1. sing: does it have its tone, too?
export function voice(name, loud, high = 0.5, sing = 1) {
  const d = desk(), V = VOICE[name];
  if (!d) return;
  const t = d.ac.currentTime, [, from, to] = V.air;
  let m = live[name];
  if (m && (m.ac !== d.ac || t > m.until + 0.5)) m = live[name] = null;
  if (!m) { if (loud < 0.02) return; m = live[name] = build(d, V); }
  m.until = t + 0.35;
  if (t < m.next) return;
  m.next = t + 0.04;
  for (const o of m.all) o.stop(t + 1);
  const set = (p, v, soft) => p.setTargetAtTime(v, t, soft), h = Math.max(0, Math.min(1, high));
  set(m.f.frequency, from * (to / from) ** h, 0.05);
  for (const n of m.notes) set(n.o.frequency, n.from + (n.to - n.from) * h, 0.05);
  set(m.sung.gain, sing, 0.08);
  m.out.gain.cancelScheduledValues(t);
  set(m.out.gain, Math.max(0, Math.min(1, loud)), 0.05);
  m.out.gain.setTargetAtTime(0, m.until, 0.08);
}
