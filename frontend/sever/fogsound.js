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
  // Somebody has heard the chain: a hoarse cry that climbs and breaks.
  cry(t, v) { const f = rnd(150, 190); growl(t, f, 0.62, 0.75 * v, 1.9); growl(t + 0.05, f * 1.48, 0.5, 0.3 * v, 1.6); tone(f * 2.6, t + 0.06, 0.42, 0.045 * v, "sawtooth", sfx(), 0.08, 1.7); hiss(t, 0.5, 1700, 0.2 * v, { q: 1.5, attack: 0.1, bend: 1.5, wet: 0.5 }); },
  // His elbow: a dull crack, and what is left of a voice. Less of it for somebody who hangs there and is beaten off, and one that is perfect.
  elbow(t, v) { tone(78, t, 0.17, 0.95 * v, "sine", sfx(), 0.001, 0.4); hiss(t, 0.05, 1500, 0.8 * v, { q: 0.7 }); hiss(t + 0.012, 0.13, 420, 0.75 * v, { type: "lowpass" }); for (let i = 0; i < 3; i++) hiss(t + 0.02 + i * 0.022, 0.03, rnd(900, 2100), 0.35 * v, { q: 1.6 }); growl(t + 0.03, 205, 0.36, 0.5 * v, 0.45); },
  crack(t, v) { tone(64, t, 0.3, 1.1 * v, "sine", sfx(), 0.001, 0.4); hiss(t, 0.035, 2600, 1.1 * v, { q: 0.6, wet: 0.5 }); hiss(t, 0.18, 360, 0.95 * v, { type: "lowpass", wet: 0.3 }); for (let i = 0; i < 5; i++) hiss(t + 0.02 + i * 0.02, 0.028, rnd(1100, 2700), 0.45 * v, { q: 1.8 }); tone(118, t + 0.01, 0.12, 0.5 * v, "triangle", sfx(), 0.001, 0.5); growl(t + 0.05, 240, 0.55, 0.6 * v, 0.34); },
  pound(t, v) { tone(104, t, 0.1, 0.6 * v, "sine", sfx(), 0.002, 0.5); hiss(t, 0.07, 620, 0.55 * v, { type: "lowpass" }); tone(rnd(900, 1100), t + 0.01, 0.16, 0.05 * v, "triangle", sfx(), 0.001, 0.97); growl(t + 0.02, 165, 0.18, 0.32 * v, 0.7); },
  // Somebody has the handlebar: steel rings under his claws.
  bar(t, v) { for (const [f, k] of [[612, 0.15], [1236, 0.1], [1871, 0.06], [2790, 0.035]]) tone(f * rnd(0.985, 1.015), t, 0.7, k * v, "triangle", sfx(), 0.001, 0.985); hiss(t, 0.05, 2300, 0.5 * v); tone(122, t, 0.15, 0.55 * v, "sine", sfx(), 0.002, 0.5); hiss(t + 0.04, 0.24, 980, 0.26 * v, { attack: 0.03, bend: 0.6 }); },
  // Feet behind him, and a breath close to his ear.
  paw(t, v) { tone(rnd(84, 100), t, 0.07, 0.42 * v, "sine", sfx(), 0.002, 0.5); hiss(t, 0.045, rnd(480, 760), 0.34 * v, { type: "lowpass" }); hiss(t + 0.012, 0.05, rnd(1500, 2300), 0.07 * v); },
  snarl(t, v) { growl(t, rnd(128, 150), 0.5, 0.5 * v, 1.35); hiss(t + 0.05, 0.3, 1150, 0.22 * v, { attack: 0.1, q: 1.3, bend: 1.3 }); },
  wheeze(t, v) { for (const d of [0, 0.34, 0.72]) { hiss(t + d, 0.24, 700 - d * 260, 0.2 * v, { attack: 0.07, q: 1.5, wet: 0.5 }); } growl(t + 0.1, 92, 0.6, 0.2 * v, 0.6); },
  // His own breath when it gets tight.
  huff(t, v) { hiss(t, 0.16, 640, 0.15 * v, { attack: 0.05, q: 0.9 }); hiss(t + 0.24, 0.2, 430, 0.13 * v, { attack: 0.06, q: 0.9 }); },
  // It lies on its side: steel on stones, a wheel that runs on.
  slide(t, v) { hiss(t, 0.85, 1150, 0.5 * v, { attack: 0.02, bend: 0.4, q: 0.6 }); for (let i = 0; i < 9; i++) { const a = t + i * 0.075 + rnd(0, 0.03); tone(rnd(480, 1900), a, 0.07, 0.07 * v * (1 - i / 11), "triangle", sfx(), 0.001, 0.8); hiss(a, 0.04, rnd(600, 2400), 0.3 * v * (1 - i / 11)); } for (let i = 0; i < 12; i++) hiss(t + 0.5 + i * (0.05 + i * 0.006), 0.014, 3800, 0.12 * v * (1 - i / 13), { q: 2 }); },
  caw(t, v) { for (let i = 0; i < 9; i++) { const a = t + rnd(0, 1.3), f = rnd(430, 560); tone(f, a, 0.2, 0.05 * v, "sawtooth", echo(), 0.02, 0.72); hiss(a, 0.16, 1700, 0.05 * v, { attack: 0.02, q: 1.6 }); } for (let i = 0; i < 16; i++) hiss(t + i * 0.055 + rnd(0, 0.03), 0.05, rnd(500, 900), 0.17 * v * (1 - i / 18), { attack: 0.015 }); },
  // Two hands that close on his jacket, and a voice right at his ear.
  grasp(t, v) { for (const d of [0, 0.07]) { tone(rnd(120, 142), t + d, 0.11, 0.75 * v, "sine", sfx(), 0.002, 0.45); hiss(t + d, 0.06, 900, 0.6 * v, { type: "lowpass" }); } for (let i = 0; i < 6; i++) hiss(t + 0.03 + i * 0.045 + rnd(0, 0.015), 0.07, rnd(1700, 3000), 0.17 * v, { attack: 0.015, q: 0.9 }); growl(t + 0.04, rnd(102, 118), 0.6, 0.85 * v, 1.5); },
  // And when nothing helps any more: a jerk, and then it is quiet.
  maul(t, v) { growl(t + 0.06, 168, 0.34, 0.9 * v, 2.1); hiss(t + 0.06, 0.34, 760, 0.3 * v, { attack: 0.2, bend: 2.6, q: 1.1 }); tone(52, t + 0.41, 0.75, 1.15 * v, "sine", sfx(), 0.002, 0.42); hiss(t + 0.41, 0.07, 480, 0.95 * v, { type: "lowpass" }); },
  // The knife: out of its sheath and through the air.
  slash(t, v) { hiss(t, 0.05, 5200, 0.3 * v, { q: 2.4, attack: 0.004 }); for (const f of [2380, 3570, 5120]) tone(f * rnd(0.99, 1.01), t, 0.34, 0.03 * v, "triangle", sfx(), 0.001, 0.985); hiss(t + 0.03, 0.17, 1500, 0.55 * v, { bend: 3.2, attack: 0.03, q: 1.2 }); tone(148, t + 0.09, 0.15, 0.6 * v, "sine", sfx(), 0.002, 0.35); hiss(t + 0.09, 0.09, 820, 0.5 * v); },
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

// ---------- wheels on gravel ----------
// A soft grinding that goes with the speed. Like the engine it lives only as long as somebody asks for it.
let road = null;
export function gravel(speed, rough = 0) {
  const d = desk();
  if (!d) return;
  if (road && (road.ac !== d.ac || d.ac.currentTime > road.until + 0.5)) road = null;
  const t = d.ac.currentTime;
  if (!road) {
    const { ac } = d, src = ac.createBufferSource(), band = ac.createBiquadFilter(), low = ac.createBiquadFilter(), out = ac.createGain();
    band.type = "bandpass"; band.Q.value = 0.5; low.type = "lowpass"; low.frequency.value = 2400; out.gain.value = 0;
    src.buffer = d.noise; src.loop = true; src.connect(band).connect(low).connect(out).connect(d.sfx); src.start(t, Math.random() * 2);
    road = { ac, src, band, out, until: 0, next: 0 };
  }
  road.until = t + 0.35;
  if (t < road.next) return;
  road.next = t + 0.06;
  road.src.stop(t + 1);
  road.src.playbackRate.setTargetAtTime(0.5 + 0.55 * speed, t, 0.08);
  road.band.frequency.setTargetAtTime(320 + 620 * speed + 500 * rough, t, 0.06);
  road.out.gain.cancelScheduledValues(t);
  road.out.gain.setTargetAtTime((0.045 + 0.05 * rough) * speed * (0.8 + Math.random() * 0.4), t, 0.05);
  road.out.gain.setTargetAtTime(0, road.until, 0.07);
}
