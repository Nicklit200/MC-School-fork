// What can be heard at the furnace and at the saw: voices that go on for as long as somebody asks for them, the fire, the stream, the
// blade and its cut, and the short sounds in between. Made with the tools of sound.js, like diesel.js.
import { desk, more } from "./sound.js";

more(({ tone, hiss, rnd, sfx, echo }) => ({
  // The lever is up again: the bags clap shut.
  "craft-clap"(t, v) { tone(rnd(286, 312), t, 0.07, 0.4 * v, "triangle", sfx(), 0.001, 0.7); hiss(t, 0.05, 1500, 0.5 * v); },
  // The breath of the bellows: it is there with the first inch of the pull.
  "craft-breath"(t, v) { hiss(t, 0.46, 640, 1.15 * v, { attack: 0.012, bend: 2.2, q: 0.6 }); hiss(t + 0.03, 0.5, 300, 0.8 * v, { type: "lowpass", attack: 0.03, bend: 1.8 }); tone(rnd(88, 96), t, 0.18, 0.22 * v, "sine", sfx(), 0.006, 0.8); hiss(t, 0.02, 2600, 0.2 * v); },
  // The metal comes over the lip.
  "craft-gush"(t, v) { hiss(t, 0.3, 1100, 0.6 * v, { attack: 0.01, bend: 0.5, q: 0.8 }); tone(rnd(310, 340), t, 0.16, 0.16 * v, "sine", sfx(), 0.006, 0.5); tone(rnd(150, 170), t, 0.2, 0.22 * v, "sine", sfx(), 0.006, 0.6); },
  // One heavy blow on the end of the table, and a bar that falls onto the others. i: which one.
  "craft-knock"(t, v) { tone(58, t, 0.4, 1.3 * v, "sine", sfx(), 0.002, 0.55); tone(132, t, 0.14, 0.7 * v, "triangle", sfx(), 0.001, 0.6); tone(340, t, 0.07, 0.35 * v, "triangle", sfx(), 0.001, 0.5); for (const [f, d] of [[523, 0.9], [1308, 0.7], [2141, 0.5], [3302, 0.3]]) tone(f * rnd(0.99, 1.01), t, d, 0.11 * v, "sine", sfx(), 0.001).connect(echo()); hiss(t, 0.06, 1500, 1.1 * v, { wet: 0.3 }); for (let i = 0; i < 6; i++) hiss(t + 0.04 + rnd(0, 0.2), 0.02, rnd(1800, 4200), 0.14 * v); },
  "craft-bar"(t, v, i = 0) { const f = [880, 988, 1175, 1319, 1480, 1760, 1976][Math.min(6, i)] * rnd(0.99, 1.01); for (const [k, d, g] of [[1, 0.55, 0.13], [2.76, 0.34, 0.075], [5.4, 0.18, 0.04]]) tone(f * k, t, d, g * v, "sine", sfx(), 0.001).connect(echo()); hiss(t, 0.018, 3600, 0.3 * v); tone(170, t, 0.06, 0.3 * v, "sine", sfx(), 0.001, 0.7); },
  // A lump goes under.
  "craft-lump"(t, v) { tone(rnd(168, 190), t, 0.18, 0.5 * v, "sine", sfx(), 0.004, 0.45); tone(rnd(430, 480), t + 0.01, 0.13, 0.17 * v, "sine", sfx(), 0.004, 0.42); hiss(t + 0.02, 0.2, 1900, 0.3 * v, { bend: 0.6, attack: 0.01 }); },
  // All of it is liquid.
  "craft-mirror"(t, v) { for (const [f, d] of [[784, 0], [1175, 0.07], [1568, 0.14]]) tone(f, t + d, 1, (0.1 - d * 0.35) * v, "sine", sfx(), 0.01).connect(echo()); },
  // A mould is full. i: which one of the row.
  "craft-full"(t, v, i = 0) { const f = [523, 587, 659, 784, 880, 1047][Math.min(5, i)]; tone(f, t, 0.6, 0.22 * v, "sine", sfx(), 0.003).connect(echo()); tone(f * 2, t, 0.3, 0.05 * v, "sine", sfx(), 0.003); tone(f * 2.76, t, 0.14, 0.06 * v, "sine", sfx(), 0.001); },
  // One more can be won, and it is gone.
  "craft-gold"(t, v) { for (const [f, d] of [[659, 0], [988, 0.1]]) tone(f, t + d, 0.7, 0.1 * v, "triangle", sfx(), 0.005).connect(echo()); },
  "craft-lost"(t, v) { tone(330, t, 0.16, 0.12 * v, "triangle", sfx(), 0.005, 0.8); tone(247, t + 0.13, 0.3, 0.12 * v, "triangle", sfx(), 0.005, 0.75); },
  // Metal on sand.
  "craft-spill"(t, v) { hiss(t, 0.34, 2700, 0.3 * v, { attack: 0.01, bend: 0.6 }); for (let i = 0; i < 4; i++) hiss(t + rnd(0, 0.3), 0.014, rnd(2400, 4600), 0.22 * v); },
  // The blade sticks.
  "craft-stuck"(t, v) { tone(74, t, 0.24, 0.8 * v, "sine", sfx(), 0.002, 0.5); for (const f of [238, 361, 547]) tone(f * rnd(0.98, 1.02), t, 0.3, 0.08 * v, "triangle", sfx(), 0.002, 0.85); hiss(t, 0.1, 900, 0.4 * v); },
}));

// air: [filter, from, to, q, how loud], tones: [[wave, from, to, how loud], ...]. From and to go with high, from 0 to 1.
const VOICE = {
  // The fifth of the fire lies where a phone can sing it. The stream rises like a bottle that is filled.
  fire: { air: ["lowpass", 260, 1700, 0.5, 0.26], tones: [["sine", 98, 98, 0.05], ["triangle", 196, 196, 0.036], ["sine", 294, 294, 0.05], ["sine", 588, 590, 0.018]] },
  stream: { air: ["bandpass", 520, 1900, 2, 0.13], tones: [["sine", 210, 660, 0.034], ["sine", 422, 1322, 0.01]] },
  blade: { air: ["bandpass", 800, 3600, 0.8, 0.06], tones: [["sawtooth", 60, 330, 0.03], ["triangle", 122, 664, 0.035]] },
  cut: { air: ["bandpass", 900, 2300, 1.2, 0.2], tones: [] },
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
