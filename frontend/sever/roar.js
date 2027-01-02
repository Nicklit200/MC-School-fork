// What «Гром» sounds like: the starter, the roar when it catches, eight cylinders that never run quite evenly, and what can be
// heard when something flies over its bonnet. The engine lives like that of the motorcycle, see fogsound.js: only as long as
// somebody asks for it.
import { desk, more } from "./sound.js";

more(({ tone, hiss, growl, rnd, sfx, echo }) => ({
  // It turns over and does not catch, then it does.
  crank(t, v) { for (let i = 0; i < 5; i++) { const a = t + i * 0.15; tone(rnd(86, 94) - i * 3, a, 0.13, 0.26 * v, "sawtooth", sfx(), 0.02, 0.82); tone(rnd(590, 640), a, 0.12, 0.03 * v, "square", sfx(), 0.02, 0.9); hiss(a, 0.1, 340, 0.2 * v, { type: "lowpass" }); } },
  roar8(t, v) { growl(t, 66, 1.5, 0.95 * v, 1.9); for (const [f, k] of [[52, 0.42], [78, 0.24], [104, 0.2]]) { tone(f, t, 0.55, k * v, "sawtooth", sfx(), 0.05, 2.7); tone(f * 2.6, t + 0.5, 1.1, k * 0.8 * v, "sawtooth", sfx(), 0.05, 0.42); } hiss(t, 1.4, 260, 0.6 * v, { type: "lowpass", attack: 0.12, bend: 2.4, wet: 0.35 }); hiss(t + 0.2, 0.9, 1500, 0.12 * v, { attack: 0.2, bend: 1.7 }); },
  // A body on sheet metal, and one that is as big as a door.
  bonk(t, v) { tone(rnd(94, 112), t, 0.17, 0.6 * v, "sine", sfx(), 0.002, 0.5); tone(rnd(210, 250), t, 0.12, 0.2 * v, "triangle", sfx(), 0.002, 0.7); hiss(t, 0.1, 480, 0.5 * v, { type: "lowpass" }); hiss(t + 0.03, 0.12, 1500, 0.16 * v, { bend: 0.5 }); tone(rnd(76, 88), t + rnd(0.13, 0.19), 0.13, 0.34 * v, "sine", sfx(), 0.003, 0.6); },
  smash(t, v) { tone(58, t, 0.5, 0.85 * v, "sine", sfx(), 0.002, 0.42); hiss(t, 0.34, 520, 0.8 * v, { type: "lowpass", bend: 0.5, wet: 0.3 }); hiss(t, 0.16, 2300, 0.45 * v, { wet: 0.3 }); for (const f of [212, 388, 655, 1190]) tone(f * rnd(0.96, 1.04), t, 0.5, 0.075 * v, "triangle", sfx(), 0.002, 0.94); for (let i = 0; i < 7; i++) tone(rnd(1400, 3600), t + 0.07 + i * 0.05 + rnd(0, 0.03), 0.08, 0.04 * v, "triangle", sfx(), 0.001, 0.8); },
  // The brakes, the water that boils over, the wheels in a puddle, a lever that finds its gear.
  screech(t, v) { for (const f of [860, 1130, 1490]) tone(f * rnd(0.98, 1.02), t, 0.62, 0.05 * v, "sawtooth", sfx(), 0.05, 0.86); hiss(t, 0.6, 1900, 0.22 * v, { q: 2.4, attack: 0.05, bend: 0.8 }); },
  boil(t, v) { hiss(t, 2.6, 4300, 0.42 * v, { attack: 0.12, q: 0.6, bend: 0.7, wet: 0.2 }); hiss(t, 1.8, 900, 0.16 * v, { attack: 0.3, bend: 0.6 }); for (let i = 0; i < 6; i++) tone(rnd(150, 230), t + 0.3 + i * 0.2, 0.09, 0.09 * v, "sine", sfx(), 0.01, 1.8); },
  puddle(t, v) { hiss(t, 0.46, 1250, 0.34 * v, { q: 0.5, attack: 0.015, bend: 0.5 }); hiss(t + 0.03, 0.26, 4200, 0.12 * v, { attack: 0.02, bend: 0.6 }); tone(150, t, 0.12, 0.16 * v, "sine", sfx(), 0.004, 0.5); },
  shift(t, v) { tone(170, t, 0.06, 0.2 * v, "triangle", sfx(), 0.002, 0.6); hiss(t, 0.03, 2300, 0.2 * v); hiss(t + 0.05, 0.03, 1500, 0.16 * v); },
  // Air that is pressed in, and the fire behind.
  boost(t, v) { hiss(t, 0.9, 900, 0.4 * v, { q: 1.6, attack: 0.25, bend: 4.4 }); tone(320, t, 0.8, 0.05 * v, "triangle", sfx(), 0.2, 4.6); hiss(t + 0.1, 0.7, 240, 0.7 * v, { type: "lowpass", attack: 0.06 }); tone(74, t + 0.08, 0.6, 0.5 * v, "sawtooth", echo(), 0.03, 1.7); },
}));

let mill = null;
function build({ ac, sfx, noise }) {
  const t = ac.currentTime, all = [], gain = (v, to) => { const n = ac.createGain(); n.gain.value = v; n.connect(to); return n; }, wave = (type, f, to) => { const o = ac.createOscillator(); o.type = type; o.frequency.value = f; o.connect(to); all.push(o); return o; }, pass = (type, f, q, to, db = 0) => { const n = ac.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = q; n.gain.value = db; n.connect(to); return n; };
  const out = ac.createGain(), dull = pass("lowpass", 260, 0.7, out), belly = pass("peaking", 92, 1, pass("peaking", 340, 1.3, dull, 4), 7), rough = ac.createWaveShaper();
  out.gain.value = 0;
  out.connect(sfx);
  rough.curve = Float32Array.from({ length: 257 }, (_, i) => 0.55 * Math.tanh((i / 128 - 1) * 3));
  rough.connect(belly);
  // Four of the eight on each side, and they do not take turns fairly: that is the rolling in its voice when it stands.
  const lope = gain(0.62, rough), one = wave("sawtooth", 42, gain(0.5, lope)), two = wave("sawtooth", 42.4, gain(0.34, lope)), low = wave("triangle", 21, gain(0.85, lope)), swell = gain(0.3, lope.gain), roll = [wave("sine", 6.4, swell), wave("sine", 9.7, gain(0.17, lope.gain))];
  // Every stroke lets some air out.
  const puff = gain(0.2, dull), beat = gain(0.5, puff), air = ac.createBufferSource(), band = pass("bandpass", 330, 0.5, beat);
  air.buffer = noise; air.loop = true; air.connect(band); air.start(t, Math.random() * 2); all.push(air);
  low.connect(gain(0.5, beat.gain));
  const blow = gain(0, out), whine = wave("triangle", 900, blow);
  for (const o of [one, two, low, whine, ...roll]) o.start(t);
  return { ac, out, all, one, two, low, roll, swell, puff, dull, whine, blow, until: 0, next: 0 };
}
// turns: from 0, it just runs, to 1, as fast as it can. load: how hard it pulls. blower: with a turbine on it, loud: how near.
export function v8(turns, { load = 0.5, blower = false, loud = 1 } = {}) {
  const d = desk();
  if (!d) return;
  if (mill && (mill.ac !== d.ac || d.ac.currentTime > mill.until + 0.5)) mill = null;
  const t = d.ac.currentTime, m = (mill ??= build(d));
  m.until = t + 0.35;
  if (t < m.next) return;
  m.next = t + 0.05;
  for (const o of m.all) o.stop(t + 1);
  const to = (p, v, soft) => p.setTargetAtTime(v, t, soft), f = (38 + 88 * turns) * (1 + (Math.random() - 0.5) * (turns < 0.2 ? 0.045 : 0.012));
  to(m.one.frequency, f, 0.06);
  to(m.two.frequency, f * 1.009, 0.06);
  to(m.low.frequency, f / 2, 0.06);
  m.roll.forEach((o, i) => to(o.frequency, f / (i ? 4.3 : 6.5), 0.08));
  // The faster it turns the smoother it gets.
  to(m.swell.gain, 0.34 - 0.26 * turns, 0.1);
  to(m.dull.frequency, 220 + turns * (420 + 620 * load), 0.08);
  to(m.puff.gain, 0.2 + 0.3 * turns * load, 0.08);
  to(m.whine.frequency, f * 9.5, 0.09);
  to(m.blow.gain, blower ? 0.02 + 0.05 * turns * load : 0, 0.1);
  m.out.gain.cancelScheduledValues(t);
  to(m.out.gain, (0.13 + 0.075 * turns) * loud, 0.08);
  m.out.gain.setTargetAtTime(0, m.until, 0.09);
}
