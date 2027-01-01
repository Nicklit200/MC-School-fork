// What can be heard of the combine: its horn, fists on sheet metal, the starter that does not catch, a cough, and at last the
// big diesel, with the bats of the reel in front of it.
import { desk, more } from "./sound.js";

more(({ tone, hiss, growl, rumble, rnd, sfx, echo }) => ({
  // Three long blasts of an old horn, two notes that do not quite fit. far: from 0, close by, to 1, then the field answers.
  horn(t, v, far = 0) {
    for (let i = 0; i < 3; i++) {
      const a = t + i * 0.82, l = i === 2 ? 0.86 : 0.56;
      for (const [f, k] of [[311, 0.16], [392, 0.13], [622, 0.045 * (1 - far)], [784, 0.03 * (1 - far)]]) tone(f * rnd(0.996, 1.004), a, l, k * v, "sawtooth", sfx(), 0.03, 0.985).connect(echo());
      hiss(a, l, 900, 0.05 * v * (1 - far), { q: 0.6, attack: 0.03, wet: 0.5 });
    }
  },
  tin(t, v) { for (const f of [148, 263, 421]) tone(f * rnd(0.93, 1.07), t, 0.26, 0.12 * v, "triangle", sfx(), 0.002, 0.8); tone(rnd(72, 92), t, 0.14, 0.46 * v, "sine", sfx(), 0.002, 0.6); hiss(t, 0.09, 780, 0.34 * v, { wet: 0.3 }); hiss(t + 0.03, 0.2, 2400, 0.05 * v, { q: 2 }); },
  // The starter: it turns the big engine over, slower and slower, and lets go.
  starter(t, v) {
    for (let i = 0, a = t; i < 7; i++) { const k = 1 - i * 0.07; tone(72 * k, a, 0.13, 0.3 * v, "sawtooth", sfx(), 0.02, 0.72); tone(214 * k, a, 0.12, 0.07 * v, "square", sfx(), 0.02, 0.8); hiss(a, 0.1, 460 * k, 0.26 * v, { q: 1.2, attack: 0.03 }); a += 0.135 + i * 0.012; }
    tone(980, t + 0.02, 0.95, 0.018 * v, "sawtooth", sfx(), 0.05, 0.62); hiss(t + 1.05, 0.05, 1500, 0.24 * v); tone(120, t + 1.05, 0.08, 0.2 * v, "sine", sfx(), 0.002, 0.5);
  },
  // It catches: single strokes, each of them a small explosion, and then they fail it.
  cough(t, v) {
    for (let i = 0, a = t; i < 13; i++) { const k = i < 8 ? 1 : 1 - (i - 8) * 0.13; tone(rnd(46, 54), a, 0.12, 0.44 * v * k, "sine", sfx(), 0.003, 0.6); tone(rnd(88, 104), a, 0.09, 0.2 * v * k, "sawtooth", sfx(), 0.004, 0.6); hiss(a, 0.1, 320, 0.34 * v * k, { type: "lowpass", wet: 0.2 }); a += i < 3 ? 0.13 - i * 0.02 : i < 8 ? 0.062 : 0.06 + (i - 7) * 0.026; }
  },
  cough2(t, v) { for (const d of [0, 0.09]) { tone(rnd(44, 52), t + d, 0.15, 0.6 * v, "sine", sfx(), 0.003, 0.55); hiss(t + d, 0.13, 360, 0.44 * v, { type: "lowpass", wet: 0.25 }); } },
  // A bang out of the pipe.
  backfire(t, v) { hiss(t, 0.06, 1500, 0.95 * v, { wet: 0.6, q: 0.5 }); hiss(t, 0.34, 320, 0.75 * v, { type: "lowpass", wet: 0.6 }); tone(120, t, 0.2, 0.7 * v, "sine", sfx(), 0.001, 0.3); hiss(t + 0.3, 0.9, 700, 0.06 * v, { attack: 0.2, bend: 0.5 }); },
  // And this time it stays.
  ignite(t, v) { rumble(t, 46, 1.9, 0.8 * v, 1.9); tone(38, t, 1.3, 0.7 * v, "sine", sfx(), 0.05, 1.7); hiss(t, 1.2, 240, 0.6 * v, { type: "lowpass", attack: 0.1, bend: 2.2, wet: 0.4 }); hiss(t + 0.1, 0.9, 1800, 0.12 * v, { attack: 0.3, bend: 1.6 }); },
  // Somebody comes under the bats.
  mow(t, v) { tone(96, t, 0.2, 0.62 * v, "sine", sfx(), 0.002, 0.42); hiss(t, 0.12, 640, 0.6 * v, { type: "lowpass" }); for (let i = 0; i < 4; i++) hiss(t + 0.03 + i * 0.045, 0.05, rnd(900, 2400), 0.3 * v); tone(rnd(300, 380), t + 0.02, 0.12, 0.12 * v, "triangle", sfx(), 0.002, 0.7); },
  // A bale goes to pieces.
  thresh(t, v) { hiss(t, 0.7, 2600, 0.4 * v, { attack: 0.03, bend: 0.5, q: 0.6 }); for (let i = 0; i < 9; i++) hiss(t + i * 0.05 + rnd(0, 0.03), 0.08, rnd(1500, 4200), 0.24 * v); tone(80, t, 0.24, 0.5 * v, "sine", sfx(), 0.003, 0.5); },
  bump(t, v) { tone(62, t, 0.4, 0.85 * v, "sine", sfx(), 0.003, 0.45); hiss(t, 0.2, 420, 0.7 * v, { type: "lowpass", wet: 0.4 }); for (const f of [180, 330, 560, 910]) tone(f * rnd(0.96, 1.04), t + 0.01, 0.5, 0.09 * v, "triangle", sfx(), 0.002, 0.9); for (let i = 0; i < 7; i++) { hiss(t + 0.3 + i * 0.1 + rnd(0, 0.06), 0.06, rnd(300, 700), 0.2 * v, { type: "lowpass" }); } hiss(t + 0.1, 0.8, 3200, 0.14 * v, { attack: 0.1 }); },
  steam(t, v) { hiss(t, 3.2, 4200, 0.2 * v, { attack: 0.3, bend: 0.55, q: 0.5 }); hiss(t, 2.6, 1700, 0.08 * v, { attack: 0.5, bend: 0.6 }); for (let i = 0; i < 6; i++) tone(rnd(1300, 2300), t + 0.7 + i * rnd(0.32, 0.5), 0.09, 0.03 * v, "triangle", sfx(), 0.001, 0.9); },
}));

// ---------- the engine as long as it runs ----------
// Six slow cylinders: two rough waves an octave apart, noise that opens with every stroke, and the clatter of the bats. Like
// the other engines of this game it only lives as long as somebody asks for it: every call carries it a third of a second
// further, then it fades away by itself, whatever becomes of the game.
let mill = null;
function build({ ac, sfx, noise }) {
  const t = ac.currentTime, all = [], out = ac.createGain(), pan = ac.createStereoPanner ? ac.createStereoPanner() : null;
  const gain = (v, to) => { const n = ac.createGain(); n.gain.value = v; n.connect(to); return n; }, pass = (type, f, q, to, db = 0) => { const n = ac.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = q; n.gain.value = db; n.connect(to); return n; };
  const wave = (type, f, to) => { const o = ac.createOscillator(); o.type = type; o.frequency.value = f; o.connect(to); all.push(o); return o; }, wind = (to) => { const n = ac.createBufferSource(); n.buffer = noise; n.loop = true; n.connect(to); n.start(t, Math.random() * 2); all.push(n); };
  out.gain.value = 0;
  if (pan) out.connect(pan).connect(sfx); else out.connect(sfx);
  const top = pass("lowpass", 420, 0.6, out), belly = pass("peaking", 74, 1.1, top, 9), rough = ac.createWaveShaper();
  rough.curve = Float32Array.from({ length: 257 }, (_, i) => 0.55 * Math.tanh((i / 128 - 1) * 2.4));
  rough.connect(belly);
  const one = wave("sawtooth", 42, gain(0.5, rough)), low = wave("square", 21, gain(0.42, rough)), knock = gain(0, top), beat = gain(0.3, knock), open = gain(0.6, beat.gain);
  wind(pass("bandpass", 620, 0.7, beat));
  one.connect(open);
  // The bats: a soft clatter some times in a second.
  const reel = gain(0, out), slap = gain(0.35, reel), hit = gain(0.65, slap.gain), bats = wave("square", 6, hit);
  wind(pass("bandpass", 1500, 0.8, slap));
  for (const o of [one, low, bats]) o.start(t);
  return { ac, out, pan, all, one, low, bats, top, knock, reel, until: 0, next: 0 };
}
// turns: from 0, it stands, to 1. reel: turns of the reel in a second. loud: how near it is, side: from -1, on the left, to 1.
export function diesel(turns, reel, loud, side) {
  const d = (turns > 0 || mill) && desk();
  if (!d) return;
  if (mill && (mill.ac !== d.ac || d.ac.currentTime > mill.until + 0.5)) mill = null;
  if (!mill && !(turns > 0)) return;
  const t = d.ac.currentTime, m = (mill ??= build(d));
  m.until = t + 0.35;
  if (t < m.next) return;
  m.next = t + 0.045;
  for (const o of m.all) o.stop(t + 1);
  const to = (p, v, soft) => p.setTargetAtTime(v, t, soft), f = (24 + 40 * turns) * (1 + (Math.random() - 0.5) * (turns < 0.6 ? 0.12 : 0.02));
  to(m.one.frequency, f, 0.06);
  to(m.low.frequency, f / 2, 0.06);
  to(m.top.frequency, 260 + 520 * turns, 0.08);
  to(m.knock.gain, 0.3 + 0.5 * turns, 0.06);
  to(m.bats.frequency, Math.max(0.5, reel * 6), 0.08);
  to(m.reel.gain, reel > 0.1 ? 0.16 : 0, 0.12);
  if (m.pan) to(m.pan.pan, side, 0.1);
  m.out.gain.cancelScheduledValues(t);
  to(m.out.gain, turns > 0 ? (0.12 + 0.12 * turns) * loud : 0, turns > 0 ? 0.06 : 0.05);
  m.out.gain.setTargetAtTime(0, m.until, 0.07);
}
