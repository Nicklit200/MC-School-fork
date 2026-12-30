// What can be heard in the fog and nowhere else.
import { desk, more } from "./sound.js";

more(({ tone, hiss, growl, rnd, sfx, echo }) => ({
  // Somebody who runs: a scream that climbs, far away in the fog.
  howl(t, v) { const f = rnd(300, 380); growl(t, rnd(165, 205), 0.95, 0.5 * v, 1.7); tone(f, t, 0.8, 0.05 * v, "sawtooth", sfx(), 0.12, 1.75); tone(f * 1.52, t + 0.06, 0.7, 0.028 * v, "sawtooth", echo(), 0.14, 1.6); hiss(t, 0.7, 1500, 0.13 * v, { q: 1.6, attack: 0.15, bend: 1.6, wet: 0.5 }); },
  heart(t, v) { tone(58, t, 0.13, 0.62 * v, "sine", sfx(), 0.006, 0.55); tone(49, t + 0.15, 0.16, 0.46 * v, "sine", sfx(), 0.008, 0.55); },
  // An arm that goes past his ear.
  whoosh(t, v) { hiss(t, 0.3, 620, 0.42 * v, { bend: 3.2, attack: 0.1, q: 1.3 }); hiss(t + 0.05, 0.22, 2600, 0.12 * v, { bend: 0.4, attack: 0.05 }); },
  thud(t) { tone(92, t, 0.2, 0.55, "sine", sfx(), 0.003, 0.4); hiss(t, 0.12, 480, 0.5, { type: "lowpass" }); for (let i = 0; i < 4; i++) hiss(t + 0.05 + i * 0.05, 0.06, rnd(700, 1900), 0.2); },
  // On wheels: the bell, the chain, breath behind his back.
  ring(t) { for (const d of [0, 0.13, 0.3]) for (const f of [2093, 2794, 4186]) tone(f * rnd(0.995, 1.005), t + d, 0.55, f > 4000 ? 0.018 : 0.05, "sine", sfx(), 0.001); },
  chain(t, v) { hiss(t, 0.018, rnd(3400, 5200), 0.1 * v, { q: 2 }); tone(rnd(900, 1100), t, 0.02, 0.018 * v, "square", sfx(), 0.001); },
  // The motorcycle: somebody is hit by it, he falls off it, he kicks it alive again.
  ram(t, v) { tone(110, t, 0.16, 0.5 * v, "sine", sfx(), 0.003, 0.45); hiss(t, 0.09, 700, 0.42 * v, { type: "lowpass" }); hiss(t + 0.02, 0.14, 2100, 0.12 * v, { bend: 0.5 }); },
  crash(t) { tone(74, t, 0.34, 0.6, "sine", sfx(), 0.003, 0.4); hiss(t, 0.3, 620, 0.55, { bend: 0.5 }); for (let i = 0; i < 5; i++) tone(rnd(300, 980), t + 0.06 + i * 0.11, 0.2, 0.05, "triangle", sfx(), 0.002, 0.8); hiss(t + 0.2, 0.8, 1300, 0.16, { attack: 0.1, bend: 0.4 }); },
  kick(t) { hiss(t, 0.09, 500, 0.4, { type: "lowpass" }); for (let i = 0; i < 4; i++) tone(48 + i * 7, t + 0.08 + i * 0.075, 0.07, 0.3, "sawtooth", sfx(), 0.004, 0.8); },
  gust(t, v) { hiss(t, 0.7, 520, 0.2 * v, { attack: 0.3, q: 0.5, bend: 1.3 }); },
  pant(t, v) { for (const d of [0, 0.17]) { hiss(t + d, 0.12, d ? 900 : 1300, 0.2 * v, { attack: 0.04, q: 1.4 }); tone(75, t + d, 0.06, 0.2 * v, "sine", sfx(), 0.003, 0.6); } },
}));

// ---------- its engine ----------
// Two big cylinders, a dull and even murmur that one can listen to for a long time: two rough waves an octave apart and the
// breath of the exhaust, all of it behind a low filter. Like the chainsaw it only lives as long as somebody asks for it: every
// call carries it a third of a second further, then it fades away by itself, whatever becomes of the game.
let mill = null;
function build({ ac, sfx, noise }) {
  const t = ac.currentTime, all = [], out = ac.createGain(), gain = (v, to) => { const n = ac.createGain(); n.gain.value = v; n.connect(to); return n; }, wave = (type, f, to) => { const o = ac.createOscillator(); o.type = type; o.frequency.value = f; o.connect(to); all.push(o); return o; };
  const dull = ac.createBiquadFilter(), belly = ac.createBiquadFilter();
  dull.type = "lowpass"; dull.Q.value = 0.4; dull.frequency.value = 240; belly.type = "peaking"; belly.frequency.value = 120; belly.Q.value = 0.9; belly.gain.value = 5;
  out.gain.value = 0;
  dull.connect(belly).connect(out).connect(sfx);
  const one = wave("sawtooth", 40, gain(0.42, dull)), low = wave("triangle", 20, gain(0.75, dull)), puff = gain(0.0, dull), beat = gain(0.5, puff);
  // Every stroke lets some air out.
  const air = ac.createBufferSource(), band = ac.createBiquadFilter(), open = gain(0.5, beat.gain);
  band.type = "bandpass"; band.frequency.value = 420; band.Q.value = 0.5;
  air.buffer = noise; air.loop = true; air.connect(band).connect(beat); air.start(t, Math.random() * 2); all.push(air);
  low.connect(open);
  for (const o of [one, low]) o.start(t);
  return { ac, out, all, one, low, puff, dull, until: 0, next: 0 };
}
// turns: from 0, it stands still, to 1. pace: how fast he goes. lean: how hard he swerves, it drops a little then.
export function rev(turns, pace, lean = 0) {
  const d = desk();
  if (!d) return;
  // Silent for so long that its parts have stopped by themselves: a new one.
  if (mill && (mill.ac !== d.ac || d.ac.currentTime > mill.until + 0.5)) mill = null;
  const t = d.ac.currentTime, m = (mill ??= build(d));
  m.until = t + 0.35;
  if (t < m.next) return;
  m.next = t + 0.05;
  for (const o of m.all) o.stop(t + 1);
  const to = (p, v, soft) => p.setTargetAtTime(v, t, soft), f = (34 + 62 * turns) * (1 - 0.05 * lean) * (1 + (Math.random() - 0.5) * (turns < 0.3 ? 0.05 : 0.012));
  to(m.one.frequency, f, 0.07);
  to(m.low.frequency, f / 2, 0.07);
  to(m.dull.frequency, 190 + 420 * turns, 0.09);
  to(m.puff.gain, 0.3 + 0.35 * turns, 0.08);
  m.out.gain.cancelScheduledValues(t);
  to(m.out.gain, turns ? 0.1 + 0.05 * turns : 0, turns ? 0.09 : 0.05);
  m.out.gain.setTargetAtTime(0, m.until, 0.07);
}
