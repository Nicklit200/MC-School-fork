// Every sound is synthesised here, so there are no audio files to load.
let ac, master, music, sfx, echo, noise, wind, tension, volume = { music: 0.7, sfx: 0.9 };
let mood = 0, danger = false, nextNote = 0, nextCrow = 0, timer;
const rnd = (a, b) => a + Math.random() * (b - a);

function impulse(seconds, decay) {
  const b = ac.createBuffer(2, ac.sampleRate * seconds, ac.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = b.getChannelData(c);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** decay;
  }
  return b;
}
export function wake() {
  if (ac) {
    if (ac.state !== "running" && !document.hidden) ac.resume();
    return;
  }
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return;
  ac = new Ctx();
  const squash = ac.createDynamicsCompressor();
  squash.threshold.value = -16;
  master = ac.createGain();
  if (far) master.gain.value = 0.2;
  master.connect(squash).connect(ac.destination);
  music = ac.createGain();
  sfx = ac.createGain();
  echo = ac.createConvolver();
  echo.buffer = impulse(3.2, 2.6);
  const wet = ac.createGain();
  wet.gain.value = 0.5;
  music.connect(master);
  sfx.connect(master);
  echo.connect(wet).connect(master);
  noise = ac.createBuffer(1, ac.sampleRate * 3, ac.sampleRate);
  const d = noise.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  // Wind: slow filtered noise with two drifting gusts.
  const src = ac.createBufferSource(), low = ac.createBiquadFilter();
  wind = ac.createGain();
  src.buffer = noise;
  src.loop = true;
  low.type = "bandpass";
  low.frequency.value = 340;
  low.Q.value = 0.55;
  wind.gain.value = 0.05;
  src.connect(low).connect(wind).connect(music);
  src.start();
  for (const [rate, depth, target] of [[0.07, 150, low.frequency], [0.11, 0.024, wind.gain]]) {
    const lfo = ac.createOscillator(), g = ac.createGain();
    lfo.frequency.value = rate;
    g.gain.value = depth;
    lfo.connect(g).connect(target);
    lfo.start();
  }
  // A low pulse that fades in when something hunts the hero.
  tension = ac.createGain();
  tension.gain.value = 0;
  const saw = ac.createOscillator(), dark = ac.createBiquadFilter(), beat = ac.createOscillator(), beatGain = ac.createGain(), pulse = ac.createGain();
  saw.type = "sawtooth";
  saw.frequency.value = 55;
  dark.type = "lowpass";
  dark.frequency.value = 190;
  beat.frequency.value = 1.9;
  beatGain.gain.value = 0.5;
  pulse.gain.value = 0.5;
  beat.connect(beatGain).connect(pulse.gain);
  saw.connect(dark).connect(pulse).connect(tension).connect(music);
  saw.start();
  beat.start();
  setVolume(volume);
  nextNote = ac.currentTime + 0.5;
  nextCrow = ac.currentTime + 7;
  timer ??= setInterval(score, 400);
}
// While he speaks into the microphone the game is only heard from far away, see note.js. An iPhone puts its sound to sleep when the
// microphone comes and when it goes, and wakes it if it is asked, often only a moment later.
let far = false;
export function whisper(on) {
  far = on;
  if (ac) master.gain.setTargetAtTime(on ? 0.2 : 1, ac.currentTime, 0.06);
  for (const ms of [0, 300, 1200]) setTimeout(() => ac && wake(), ms);
}
export function setVolume(v) {
  volume = v;
  if (!ac) return;
  music.gain.setTargetAtTime(v.music, ac.currentTime, 0.05);
  sfx.gain.setTargetAtTime(v.sfx, ac.currentTime, 0.05);
}
document.addEventListener("visibilitychange", () => ac && (document.hidden ? ac.suspend() : ac.resume()));
// The woods and the mines farther out sound like the ones near by, only the black wood is as uneasy as the depot.
export function setMood(zone) { mood = { 9: 1, 10: 2, 11: 3 }[zone] ?? zone; }
export function setDanger(on) {
  if (!ac || danger === on) return;
  danger = on;
  tension.gain.setTargetAtTime(on ? 0.2 : 0, ac.currentTime, on ? 0.5 : 1.8);
}

function tone(freq, at, len, vol, type = "sine", to = music, attack = 0.02, bend = 1) {
  const o = ac.createOscillator(), g = ac.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, at);
  if (bend !== 1) o.frequency.exponentialRampToValueAtTime(freq * bend, at + len);
  g.gain.setValueAtTime(0, at);
  g.gain.linearRampToValueAtTime(vol, at + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, at + len);
  o.connect(g).connect(to);
  o.start(at);
  o.stop(at + len + 0.05);
  return g;
}
function hiss(at, len, freq, vol, { q = 0.8, type = "bandpass", to = sfx, bend = 1, attack = 0.004, wet = 0 } = {}) {
  const n = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  n.buffer = noise;
  f.type = type;
  f.Q.value = q;
  f.frequency.setValueAtTime(freq, at);
  if (bend !== 1) f.frequency.exponentialRampToValueAtTime(freq * bend, at + len);
  g.gain.setValueAtTime(0, at);
  g.gain.linearRampToValueAtTime(vol, at + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, at + len);
  n.connect(f).connect(g).connect(to);
  if (wet) {
    const w = ac.createGain();
    w.gain.value = wet;
    g.connect(w).connect(echo);
  }
  n.start(at, Math.random() * 2.4, len + 0.1);
}
const KEYS = [
  [110, [1, 1.2, 1.5, 1.8]], [98, [1, 1.2, 1.5, 2]],
  [92.5, [1, 1.189, 1.5, 1.782]], [82.4, [1, 1.06, 1.5, 1.6]],
  // Farm, town, hospital.
  [98, [1, 1.26, 1.5, 1.682]], [87.3, [1, 1.189, 1.5, 1.782]], [77.8, [1, 1.122, 1.5, 1.587]],
];
// Slow pads and a few distant piano-like notes. Never the same twice.
function score() {
  if (!ac || ac.state !== "running") return;
  forget();
  const now = ac.currentTime, [root, steps] = KEYS[mood] || KEYS[0];
  if (now > nextNote) {
    const base = root * [1, 1, 0.75, 1.2][Math.floor(rnd(0, 4))];
    for (const r of [1, steps[1], steps[2]]) for (const det of [-1, 1]) {
      const g = tone(base * r * (1 + det * 0.0025), now, 11, 0.026, "triangle", music, 4);
      g.connect(echo);
    }
    for (let i = 0, at = now + rnd(1, 3); i < Math.floor(rnd(1, 4)); i++, at += rnd(1.1, 2.6)) {
      const f = root * 4 * steps[Math.floor(rnd(0, 4))];
      tone(f, at, 3.4, 0.028, "sine", music, 0.012).connect(echo);
      tone(f * 2.01, at, 1.1, 0.007, "sine", music, 0.006);
    }
    nextNote = now + rnd(7, 10);
  }
  if (now > nextCrow) {
    if (mood < 2 || (mood === 5 && Math.random() < 0.6)) crow(now);
    else if (mood === 4) (Math.random() < 0.2 ? crow : birds)(now);
    else if (mood === 5) creak(now);
    else if (mood === 6) drip(now);
    else if (mood === 3) tone(rnd(70, 95), now, 3.5, 0.05, "sawtooth", echo, 1.4, 0.7);
    else hiss(now, 2.2, 700, 0.03, { to: echo, attack: 0.9, bend: 0.4 });
    nextCrow = now + (mood === 4 || mood === 6 ? rnd(5, 13) : rnd(13, 30));
  }
}
const aside = () => {
  const pan = ac.createStereoPanner ? ac.createStereoPanner() : ac.createGain();
  if (pan.pan) pan.pan.value = rnd(-0.8, 0.8);
  pan.connect(music);
  return pan;
};
function birds(at) {
  const to = aside(), base = rnd(2500, 3600), up = Math.random() < 0.5 ? 1.25 : 0.8;
  for (let i = 0, t = at; i < Math.floor(rnd(3, 8)); i++, t += rnd(0.1, 0.24)) tone(base * rnd(0.9, 1.15), t, rnd(0.07, 0.13), 0.028, "sine", to, 0.012, up);
}
// A sign that swings in the wind.
function creak(at) {
  const to = aside();
  for (let i = 0; i < 3; i++) tone(rnd(310, 360), at + i * 0.9, 0.55, 0.014, "sawtooth", to, 0.2, i % 2 ? 0.78 : 1.3);
}
// Water somewhere behind a wall.
function drip(at) {
  const to = aside();
  for (let i = 0; i < Math.floor(rnd(2, 5)); i++) tone(rnd(900, 1250), at + i * rnd(0.7, 1.1), 0.11, 0.05, "sine", to, 0.002, 1.7);
}
function crow(at) {
  const pan = ac.createStereoPanner ? ac.createStereoPanner() : ac.createGain();
  if (pan.pan) pan.pan.value = rnd(-0.8, 0.8);
  const f = ac.createBiquadFilter();
  f.type = "bandpass";
  f.frequency.value = 1500;
  f.Q.value = 1.6;
  f.connect(pan).connect(music);
  pan.connect(echo);
  const base = rnd(430, 540);
  for (let i = 0; i < Math.floor(rnd(2, 5)); i++) {
    const t = at + i * rnd(0.36, 0.44);
    tone(base, t, 0.26, 0.085, "sawtooth", f, 0.03, 0.74);
    hiss(t, 0.22, 1700, 0.05, { to: f, attack: 0.03 });
  }
}
// The voice of somebody who is dead and wants to get up all the same: a throat that no longer closes as it should. Three rough waves, one of them
// an octave below, and none of it even: chance pulls at the pitch and at the strength, like a real throat does, for a beat that comes
// back again and again sounds like a frog in a pond. The mouth opens and closes again, and there is as much breath in it as voice.
let crush = null;
function growl(at, base, len, vol, bend = 0.75) {
  const end = at + len, gain = (v, to) => { const g = ac.createGain(); g.gain.value = v; g.connect(to); return g; }, band = (from, top, last, q, v) => { const f = ac.createBiquadFilter(); f.type = "bandpass"; f.Q.value = q; f.frequency.setValueAtTime(from, at); f.frequency.linearRampToValueAtTime(top, at + len * 0.38); f.frequency.linearRampToValueAtTime(last, end); f.connect(gain(v, mouth)); return f; };
  const mouth = ac.createGain(), throat = ac.createWaveShaper(), body = ac.createGain(), all = [];
  // Small voices are higher in the mouth as well.
  const high = Math.pow(base / 90, 0.3), lips = rnd(0.9, 1.12) * high;
  mouth.gain.setValueAtTime(0, at);
  mouth.gain.linearRampToValueAtTime(vol * 1.15, at + Math.min(0.16, len * 0.28));
  mouth.gain.setValueAtTime(vol * 1.15, at + len * 0.45);
  mouth.gain.exponentialRampToValueAtTime(0.001, end);
  mouth.connect(sfx);
  mouth.connect(echo);
  const mouths = [band(330 * lips, 620 * lips, 380 * lips, 4.5, 1), band(900 * lips, 1180 * lips, 760 * lips, 5.5, 0.62), band(2300, 2700, 2100, 4, 0.2)];
  // What the throat gives: pressed, so that it rattles when it is loud.
  if (crush?.ac !== ac) { const c = new Float32Array(257); for (let i = 0; i < 257; i++) { const x = i / 128 - 1; c[i] = Math.tanh(x * 2.6 + 0.35) - 0.33; } crush = { ac, c }; }
  throat.curve = crush.c;
  body.gain.value = 0.62;
  body.connect(throat);
  for (const f of mouths) throat.connect(f);
  // Chance, slow for the pitch and fast for the strength: the same noise through a narrow door, every time from another place.
  const luck = (rate, depth, to) => { const n = ac.createBufferSource(), f = ac.createBiquadFilter(); n.buffer = noise; n.loop = true; f.type = "lowpass"; f.frequency.value = rate; f.Q.value = 0.3; n.connect(f); f.connect(gain(depth, to)); n.start(at, Math.random() * 2.5); all.push(n); };
  const drop = Math.max(0.3, bend);
  for (const [k, v, type] of [[1, 0.5, "sawtooth"], [0.5, 0.42, "sawtooth"], [1.013, 0.24, "square"]]) {
    const o = ac.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(base * k * rnd(0.96, 1.02), at);
    o.frequency.linearRampToValueAtTime(base * k * (drop > 1 ? (1 + drop) / 2 : 1.06), at + len * 0.3);
    o.frequency.exponentialRampToValueAtTime(base * k * drop, end);
    luck(7, base * k * 2.2, o.frequency);
    o.connect(gain(v, body));
    o.start(at);
    all.push(o);
  }
  luck(75, 5.5, body.gain);
  // The breath, through the same mouth.
  const air = ac.createBufferSource(), wind1 = gain(0.5, body);
  air.buffer = noise; air.loop = true;
  for (const f of mouths) air.connect(gain(0.3, f));
  air.connect(wind1);
  air.start(at, Math.random() * 2.5);
  all.push(air);
  for (const n of all) n.stop(end + 0.05);
}
// An engine, and only that: its beat comes back again and again.
function rumble(at, base, len, vol, bend = 0.75) {
  const f = ac.createBiquadFilter(), f2 = ac.createBiquadFilter(), out = ac.createGain();
  f.type = f2.type = "bandpass";
  f.frequency.setValueAtTime(rnd(420, 600), at);
  f.frequency.linearRampToValueAtTime(rnd(260, 380), at + len);
  f.Q.value = 3;
  f2.frequency.value = rnd(950, 1250);
  f2.Q.value = 5;
  out.gain.value = vol;
  f.connect(out);
  f2.connect(out);
  out.connect(sfx);
  out.connect(echo);
  const lfo = ac.createOscillator(), depth = ac.createGain(), o = ac.createOscillator(), env = ac.createGain();
  o.type = "sawtooth";
  o.frequency.setValueAtTime(base, at);
  o.frequency.exponentialRampToValueAtTime(base * bend, at + len);
  lfo.frequency.value = rnd(22, 31);
  depth.gain.value = base * 0.16;
  lfo.connect(depth).connect(o.frequency);
  env.gain.setValueAtTime(0, at);
  env.gain.linearRampToValueAtTime(1, at + len * 0.3);
  env.gain.exponentialRampToValueAtTime(0.001, at + len);
  o.connect(env);
  env.connect(f);
  env.connect(f2);
  for (const n of [o, lfo]) { n.start(at); n.stop(at + len + 0.05); }
}
const bell = (at, notes, gap, vol = 0.09) => notes.forEach((f, i) => tone(f, at + i * gap, 0.9, vol, "triangle", sfx, 0.008).connect(echo));
const SOUNDS = {
  step(t, v, floor) {
    if (floor === 2) { hiss(t, 0.05, rnd(1000, 1500), 0.11 * v, { q: 0.9 }); tone(rnd(140, 170), t, 0.05, 0.07 * v, "sine", sfx, 0.002, 0.6); }
    else if (floor) { tone(rnd(105, 130), t, 0.09, 0.16 * v, "sine", sfx, 0.003, 0.6); hiss(t, 0.05, 1100, 0.07 * v); }
    else { hiss(t, 0.1, rnd(420, 620), 0.13 * v, { q: 0.6 }); hiss(t + 0.03, 0.09, rnd(2400, 3400), 0.028 * v); }
  },
  swing(t) { hiss(t, 0.2, 620, 0.22, { bend: 2.8, attack: 0.07, q: 1.6 }); },
  roll(t) { hiss(t, 0.3, 1500, 0.15, { bend: 0.4, attack: 0.05, q: 0.7 }); tone(92, t + 0.12, 0.13, 0.17, "sine", sfx, 0.006, 0.55); hiss(t + 0.12, 0.2, 420, 0.16, { q: 0.6, attack: 0.02 }); hiss(t + 0.3, 0.09, 520, 0.12, { q: 0.6 }); },
  hit(t) { tone(150, t, 0.16, 0.5, "sine", sfx, 0.002, 0.35); hiss(t, 0.09, 850, 0.42); hiss(t, 0.16, 260, 0.35, { type: "lowpass" }); },
  chop(t) { hiss(t, 0.07, 1500, 0.5, { wet: 0.25 }); tone(230, t, 0.13, 0.4, "triangle", sfx, 0.002, 0.55); tone(118, t, 0.17, 0.3, "sine", sfx, 0.002, 0.7); },
  mine(t) { for (const f of [1730, 2590, 3840]) tone(f * rnd(0.97, 1.03), t, 0.24, 0.085, "sine", sfx, 0.001); hiss(t, 0.09, 2300, 0.42, { wet: 0.3 }); tone(170, t, 0.09, 0.3, "sine", sfx, 0.002, 0.5); },
  // The mine at home: the wheel creaks, the cart rattles over a joint of the rails, ore falls into the box, a knock from below.
  winch(t, v) { tone(rnd(250, 300), t, 0.34, 0.03 * v, "sawtooth", sfx, 0.1, rnd(0.8, 1.2)); hiss(t + 0.16, 0.03, 2400, 0.12 * v); },
  wagon(t, v) { for (const d of [0, 0.1]) { tone(rnd(125, 150), t + d, 0.07, 0.1 * v, "triangle", sfx, 0.002, 0.7); hiss(t + d, 0.04, 2100, 0.09 * v); } hiss(t, 0.3, 240, 0.12 * v, { type: "lowpass", attack: 0.05 }); },
  spill(t, v) { for (let i = 0; i < 8; i++) hiss(t + i * 0.05 + rnd(0, 0.03), 0.09, rnd(500, 1700), 0.13 * v); tone(140, t + 0.06, 0.14, 0.12 * v, "sine", sfx, 0.003, 0.6); },
  knock(t, v) { for (let i = 0; i < 3; i++) { const a = t + i * 0.42 + rnd(0, 0.05); tone(rnd(88, 104), a, 0.16, 0.075 * v, "sine", sfx, 0.003, 0.7); hiss(a, 0.06, 520, 0.08 * v, { type: "lowpass", wet: 0.9 }); } },
  // Somebody who waits: three knocks on a rail, or on iron bars. far: from 0, close by, to 1, then mostly the echo is left.
  rail(t, v, far = 0) { for (let i = 0; i < 3; i++) { const a = t + i * 0.42 + rnd(0, 0.02), k = v * (i ? 0.9 : 1); for (const [f, l, g] of [[523, 1.5, 0.12], [1372, 1.1, 0.085], [2610, 0.6, 0.05 * (1 - far)]]) { const n = tone(f * rnd(0.995, 1.005), a, l, g * k, "sine", sfx, 0.002); n.connect(echo); } tone(150, a, 0.08, 0.22 * k * (1 - far * 0.7), "sine", sfx, 0.002, 0.6); hiss(a, 0.035, 2600, 0.3 * k * (1 - far * 0.8), { wet: 0.6 }); } },
  bars(t, v, far = 0) { for (let i = 0; i < 3; i++) { const a = t + i * 0.42 + rnd(0, 0.03), k = v * (i ? 0.9 : 1); for (const [f, l, g] of [[312, 0.5, 0.13], [745, 0.42, 0.1], [1490, 0.3, 0.07 * (1 - far)]]) { const n = tone(f * rnd(0.98, 1.02), a, l, g * k, "triangle", sfx, 0.002); n.connect(echo); } hiss(a, 0.05, 1700, 0.32 * k * (1 - far * 0.75), { wet: 0.6 }); } },
  // Fists against bars, a blow at the lock, the chain on the ground, a door that has not moved for a year, a boulder that rolls away.
  rattle(t, v) { for (let i = 0; i < 3; i++) { const a = t + i * 0.27 + rnd(0, 0.05); for (const f of [265, 590, 1130]) tone(f * rnd(0.95, 1.05), a, 0.2, 0.07 * v, "triangle", sfx, 0.002, 0.95); hiss(a, 0.06, 900, 0.22 * v, { wet: 0.3 }); } growl(t + 0.2, 92, 0.7, 0.13 * v); },
  lock(t) { for (const f of [640, 1510, 2870]) tone(f * rnd(0.97, 1.03), t, 0.28, 0.1, "triangle", sfx, 0.001); hiss(t, 0.05, 3100, 0.5, { wet: 0.25 }); tone(140, t, 0.1, 0.34, "sine", sfx, 0.002, 0.5); for (let i = 0; i < 4; i++) tone(rnd(1500, 2600), t + 0.09 + i * 0.06 + rnd(0, 0.02), 0.05, 0.035, "triangle", sfx, 0.001, 0.9); },
  chain(t) { for (let i = 0; i < 9; i++) { const a = t + i * 0.035 + rnd(0, 0.02); tone(rnd(1300, 3000), a, 0.09, 0.06, "triangle", sfx, 0.001, 0.85); hiss(a, 0.03, 3600, 0.16); } tone(118, t, 0.14, 0.4, "sine", sfx, 0.002, 0.5); hiss(t, 0.1, 700, 0.3, { wet: 0.3 }); },
  shriek(t) { for (const [d, f, l, b] of [[0.3, 410, 0.5, 1.5], [0.62, 560, 0.42, 1.28], [0.9, 730, 0.3, 0.7]]) for (const q of [1, 1.507, 2.02]) tone(f * q * rnd(0.99, 1.01), t + d, l, 0.05 / q, "sawtooth", sfx, 0.07, b); hiss(t + 0.3, 0.9, 2300, 0.1, { q: 3, bend: 1.5, attack: 0.2, wet: 0.5 }); for (const f of [196, 470, 905]) tone(f, t + 1.12, 0.5, 0.12, "triangle", sfx, 0.002); hiss(t + 1.12, 0.09, 1000, 0.4, { wet: 0.4 }); },
  boulder(t) { tone(82, t, 0.22, 0.55, "sine", sfx, 0.003, 0.5); hiss(t, 0.12, 420, 0.5, { type: "lowpass", wet: 0.3 }); for (let i = 0; i < 6; i++) hiss(t + 0.1 + i * 0.075 + rnd(0, 0.03), 0.09, rnd(260, 620), 0.3 * (1 - i * 0.13), { type: "lowpass" }); },
  fall(t) { for (let i = 0; i < 9; i++) hiss(t + i * 0.075 + rnd(0, 0.04), 0.05, rnd(900, 2300), 0.2); hiss(t + 0.35, 0.8, 1500, 0.2, { attack: 0.4 }); tone(72, t + 1, 0.4, 0.6, "sine", sfx, 0.004, 0.5); hiss(t + 1, 0.5, 480, 0.45, { wet: 0.4 }); },
  crumble(t) { for (let i = 0; i < 8; i++) hiss(t + i * 0.045, 0.09, rnd(400, 1500), 0.24); },
  // Something rare lies in his hand: three soft bells, one above the other, and for the very best a fourth with a long echo.
  rare(t, v = 1, best = 0) { [784, 1047, 1319, ...(best ? [1760] : [])].forEach((f, i) => { tone(f, t + i * 0.085, best && i === 3 ? 0.9 : 0.34, 0.075 * v, "sine", sfx, 0.006); tone(f * 2, t + i * 0.085, 0.2, 0.02 * v, "triangle", sfx, 0.004); }); hiss(t, 0.42, 5200, 0.04 * v, { q: 0.8 }); },
  pick(t) { hiss(t, 0.1, 2600, 0.14, { q: 1.2 }); hiss(t + 0.07, 0.09, 1500, 0.14); tone(520, t + 0.05, 0.12, 0.06, "sine", sfx, 0.004, 1.4); },
  click(t) { tone(880, t, 0.04, 0.08, "square", sfx, 0.002, 0.7); hiss(t, 0.02, 3800, 0.1); },
  open(t) { hiss(t, 0.24, 1100, 0.17, { bend: 3, attack: 0.09, q: 2.2 }); tone(300, t + 0.17, 0.06, 0.09, "triangle", sfx, 0.002); },
  crate(t) { for (let i = 0; i < 4; i++) tone(rnd(300, 360) + i * 40, t + i * 0.06, 0.09, 0.05, "sawtooth", sfx, 0.01); tone(120, t + 0.26, 0.16, 0.3, "sine", sfx, 0.003, 0.6); },
  door(t, v) { for (let i = 0; i < 3; i++) tone(rnd(190, 230) + i * 26, t + i * 0.07, 0.13, 0.05 * v, "sawtooth", sfx, 0.03, 1.12); hiss(t, 0.2, 900, 0.12 * v, { attack: 0.06, bend: 1.4 }); tone(120, t + 0.24, 0.09, 0.12 * v, "sine", sfx, 0.004, 0.7); },
  // Boards come off, a saw bites into steel, a dial clicks, somebody rummages, fists against a door.
  pry(t) { for (let i = 0; i < 3; i++) tone(rnd(150, 210) + i * 45, t + i * 0.05, 0.12, 0.07, "sawtooth", sfx, 0.02, 1.25); hiss(t + 0.16, 0.06, 1400, 0.36, { wet: 0.2 }); tone(190, t + 0.16, 0.1, 0.22, "triangle", sfx, 0.002, 0.5); },
  grind(t) { tone(rnd(205, 235), t, 0.36, 0.11, "sawtooth", sfx, 0.03, 0.88); tone(rnd(1640, 1820), t, 0.34, 0.035, "sawtooth", sfx, 0.02, 0.94); hiss(t, 0.36, 3600, 0.34, { q: 1.4, attack: 0.03, wet: 0.25 }); },
  dial(t) { for (let i = 0; i < 4; i++) { tone(1900, t + i * 0.09, 0.02, 0.09, "square", sfx, 0.001, 0.6); hiss(t + i * 0.09, 0.015, 4200, 0.12); } },
  rummage(t) { for (let i = 0; i < 4; i++) hiss(t + i * 0.12 + rnd(0, 0.04), 0.09, rnd(1500, 3000), 0.16, { attack: 0.02 }); tone(240, t + 0.3, 0.05, 0.09, "triangle", sfx, 0.002, 0.7); },
  bang(t, v) { for (let i = 0; i < 3; i++) { const a = t + i * 0.27 + rnd(0, 0.05); tone(rnd(78, 96), a, 0.16, 0.34 * v, "sine", sfx, 0.002, 0.6); hiss(a, 0.07, 420, 0.24 * v, { wet: 0.3 }); } growl(t + 0.2, 92, 0.7, 0.13 * v); },
  // A fist against wood, two fists against a door with its iron, and the wooden bar that slides back.
  thump(t, v) { tone(rnd(64, 84), t, 0.15, 0.52 * v, "sine", sfx, 0.002, 0.62); hiss(t, 0.06, 340, 0.5 * v, { type: "lowpass", wet: 0.2 }); },
  slam(t, v) { tone(rnd(84, 102), t, 0.18, 0.66 * v, "sine", sfx, 0.002, 0.55); hiss(t, 0.05, 880, 0.5 * v, { wet: 0.25 }); tone(rnd(196, 236), t, 0.08, 0.22 * v, "triangle", sfx, 0.002, 0.6); for (const f of [1240, 2130]) tone(f * rnd(0.94, 1.06), t + 0.012, 0.07, 0.026 * v, "triangle", sfx, 0.001); },
  bar(t) { hiss(t, 0.46, 480, 0.3, { q: 1.5, attack: 0.07, bend: 1.8, wet: 0.2 }); for (let i = 0; i < 4; i++) tone(rnd(138, 180) + i * 15, t + 0.03 + i * 0.1, 0.11, 0.045, "sawtooth", sfx, 0.02, 1.16); tone(152, t + 0.52, 0.13, 0.3, "triangle", sfx, 0.002, 0.55); hiss(t + 0.52, 0.05, 1150, 0.22, { wet: 0.25 }); },
  rustle(t) { for (let i = 0; i < 6; i++) hiss(t + i * 0.085 + rnd(0, 0.04), 0.12, rnd(2100, 4300), 0.24, { attack: 0.035, q: 0.8 }); },
  drop(t) { tone(190, t, 0.08, 0.17, "triangle", sfx, 0.002, 0.6); hiss(t, 0.05, 1300, 0.12); },
  equip(t) { hiss(t, 0.1, 1900, 0.2, { bend: 0.5 }); tone(640, t + 0.06, 0.1, 0.1, "triangle", sfx, 0.002, 1.3); },
  eat(t) { for (let i = 0; i < 3; i++) hiss(t + i * 0.19, 0.09, rnd(1100, 1700), 0.3, { q: 1.5 }); },
  drink(t) { for (let i = 0; i < 3; i++) tone(rnd(230, 270), t + i * 0.2, 0.13, 0.22, "sine", sfx, 0.02, 1.9); },
  bandage(t) { hiss(t, 0.3, 3100, 0.22, { attack: 0.03, bend: 1.7, q: 0.9 }); hiss(t + 0.34, 0.16, 1500, 0.12); },
  craft(t) { for (let i = 0; i < 3; i++) { hiss(t + i * 0.16, 0.05, 2100, 0.28); tone(420 + i * 45, t + i * 0.16, 0.09, 0.17, "triangle", sfx, 0.002, 0.7); } bell(t + 0.5, [659, 988], 0.09, 0.06); },
  build(t) { for (let i = 0; i < 4; i++) { tone(170, t + i * 0.13, 0.1, 0.35, "triangle", sfx, 0.002, 0.6); hiss(t + i * 0.13, 0.04, 1700, 0.3); } },
  // The people at their work, quietly and further away the quieter: a nail, a hand saw, a file, the anvil, a poker in the coals.
  nail(t, v) { tone(rnd(290, 340), t, 0.07, 0.3 * v, "triangle", sfx, 0.001, 0.6); hiss(t, 0.035, 2100, 0.3 * v, { wet: 0.12 }); tone(1450, t, 0.05, 0.05 * v, "sine", sfx, 0.001, 0.9); },
  handsaw(t, v) { hiss(t, 0.3, 1250, 0.24 * v, { q: 1.6, attack: 0.09, bend: 1.5 }); hiss(t + 0.4, 0.26, 1900, 0.15 * v, { q: 1.6, attack: 0.08, bend: 0.65 }); },
  rasp(t, v) { hiss(t, 0.2, 3300, 0.17 * v, { q: 2.6, attack: 0.05, bend: 1.25 }); tone(rnd(1180, 1260), t, 0.18, 0.012 * v, "sawtooth", sfx, 0.05, 1.1); },
  anvil(t, v) { for (const f of [1180, 2360, 3510]) tone(f * rnd(0.98, 1.02), t, 0.3, 0.05 * v, "sine", sfx, 0.001); hiss(t, 0.03, 2800, 0.2 * v, { wet: 0.15 }); },
  poke(t, v) { hiss(t, 0.34, 900, 0.22 * v, { q: 0.9, attack: 0.1, bend: 0.7 }); for (let i = 0; i < 4; i++) hiss(t + rnd(0.05, 0.4), 0.02, 3400, 0.16 * v); },
  shot(t) { hiss(t, 0.07, 1900, 1.1, { wet: 0.5, q: 0.4 }); hiss(t, 0.3, 420, 0.8, { type: "lowpass", wet: 0.6 }); tone(170, t, 0.14, 0.7, "sine", sfx, 0.001, 0.3); },
  burst(t) { hiss(t, 0.05, 2100, 0.7, { wet: 0.25, q: 0.5 }); tone(190, t, 0.07, 0.45, "sine", sfx, 0.001, 0.35); },
  bow(t) { tone(210, t, 0.16, 0.35, "triangle", sfx, 0.001, 0.5); hiss(t, 0.16, 2600, 0.22, { bend: 0.4 }); tone(95, t, 0.06, 0.3, "sine", sfx, 0.001, 0.6); },
  blast(t) { hiss(t, 0.12, 1100, 1.3, { wet: 0.6, q: 0.4 }); hiss(t, 0.5, 260, 1.2, { type: "lowpass", wet: 0.7 }); tone(110, t, 0.26, 0.9, "sine", sfx, 0.001, 0.3); },
  // A home made gun coughs, a bullet that misses whistles into the ground, a gun that breaks falls to pieces.
  pop(t) { hiss(t, 0.06, 1250, 1, { wet: 0.45, q: 0.5 }); hiss(t + 0.02, 0.24, 620, 0.6, { type: "lowpass", wet: 0.4 }); tone(230, t, 0.11, 0.6, "triangle", sfx, 0.001, 0.35); tone(1650, t + 0.1, 0.05, 0.05, "square", sfx, 0.001, 0.8); },
  miss(t) { hiss(t, 0.2, 5200, 0.2, { q: 3, bend: 0.35, attack: 0.015 }); tone(2300, t, 0.18, 0.035, "sine", sfx, 0.01, 0.45); hiss(t + 0.1, 0.12, 520, 0.34, { type: "lowpass" }); },
  snap(t) { for (const f of [880, 1470, 2350]) tone(f * rnd(0.97, 1.03), t, 0.17, 0.1, "triangle", sfx, 0.001, 0.7); hiss(t, 0.07, 2500, 0.55); for (let i = 0; i < 4; i++) tone(rnd(1200, 2500), t + 0.17 + i * 0.08 + rnd(0, 0.03), 0.06, 0.07, "triangle", sfx, 0.001, 0.8); },
  // The chainsaw: the cord whirs out and it catches, and at the very end it chokes and the chain flies off.
  cord(t) { hiss(t, 0.18, 650, 0.55, { bend: 3.6, attack: 0.03, q: 2.2 }); for (let i = 0; i < 7; i++) hiss(t + 0.01 + i * 0.022, 0.014, 2600, 0.24, { q: 2 }); for (let i = 0; i < 3; i++) tone(62 + i * 16, t + 0.14 + i * 0.055, 0.08, 0.34, "sawtooth", muffled(t), 0.006, 0.8); },
  stall(t) { const to = muffled(t); for (let i = 0; i < 6; i++) tone(132 - i * 15, t + i * (0.07 + i * 0.012), 0.11, 0.3, "sawtooth", to, 0.006, 0.6); hiss(t, 0.12, 3000, 0.45, { wet: 0.2 }); for (const f of [1180, 1960, 3050]) tone(f * rnd(0.97, 1.03), t, 0.2, 0.07, "triangle", sfx, 0.001, 0.75); for (let i = 0; i < 5; i++) tone(rnd(900, 2300), t + 0.42 + i * 0.075 + rnd(0, 0.03), 0.07, 0.06, "triangle", sfx, 0.001, 0.8); hiss(t + 0.55, 0.5, 520, 0.12, { attack: 0.12, bend: 0.5 }); },
  // A board gives way: a dry crack, and splinters that fly.
  splinter(t, v) { hiss(t, 0.045, 2600, 0.5 * v, { wet: 0.2 }); for (let i = 0; i < 4; i++) hiss(t + 0.035 + i * 0.035 + rnd(0, 0.015), 0.03, rnd(1000, 3000), 0.26 * v); tone(rnd(230, 300), t, 0.09, 0.2 * v, "triangle", sfx, 0.002, 0.45); tone(92, t, 0.15, 0.32 * v, "sine", sfx, 0.002, 0.6); },
  empty(t) { tone(1300, t, 0.03, 0.14, "square", sfx, 0.001, 0.6); hiss(t, 0.02, 3600, 0.2); },
  clang(t) { for (const f of [410, 987, 1520]) tone(f * rnd(0.96, 1.04), t, 0.4, 0.09, "triangle", sfx, 0.001); hiss(t, 0.1, 900, 0.4); },
  smelt(t) { hiss(t, 1.1, 700, 0.4, { attack: 0.2, bend: 1.6 }); for (let i = 0; i < 6; i++) hiss(t + rnd(0.1, 0.9), 0.03, 3000, 0.25); },
  break(t) { hiss(t, 0.18, 1900, 0.5, { bend: 0.4 }); tone(330, t, 0.18, 0.3, "square", sfx, 0.002, 0.3); },
  // Cloth rips: one thread after the other, faster and higher, and what is left of it flaps.
  rend(t) { for (let i = 0; i < 12; i++) hiss(t + i * 0.027 + rnd(0, 0.009), 0.045, 1200 + i * 210 + rnd(-140, 140), 0.2 + i * 0.014, { q: 1.5, attack: 0.002 }); hiss(t, 0.36, 2100, 0.28, { q: 0.7, attack: 0.05, bend: 1.9 }); hiss(t + 0.35, 0.14, 820, 0.15, { attack: 0.02, bend: 0.6 }); },
  // A helmet cracks: a dry blow, the crack runs on, and a piece of it jumps over the ground.
  shell(t) { tone(410, t, 0.09, 0.32, "triangle", sfx, 0.001, 0.5); hiss(t, 0.05, 2600, 0.5, { wet: 0.2 }); for (let i = 0; i < 4; i++) hiss(t + 0.045 + i * 0.03, 0.022, rnd(2200, 4300), 0.26); for (const [d, v] of [[0.24, 0.07], [0.37, 0.045], [0.45, 0.028]]) tone(rnd(1180, 1320), t + d, 0.12, v, "triangle", sfx, 0.001); },
  // Under the cloth of a vest the plates give way.
  plates(t) { tone(116, t, 0.17, 0.44, "sine", sfx, 0.002, 0.5); for (const f of [520, 1130, 1780]) tone(f * rnd(0.97, 1.03), t + 0.02, 0.28, 0.08, "triangle", sfx, 0.001); hiss(t + 0.04, 0.26, 1700, 0.26, { attack: 0.02, bend: 1.5 }); },
  fire(t) { hiss(t, 0.9, 1500, 0.26, { attack: 0.14, bend: 0.5 }); for (let i = 0; i < 5; i++) hiss(t + rnd(0.1, 0.8), 0.02, 3400, 0.3); },
  hurt(t) { tone(168, t, 0.24, 0.25, "sawtooth", sfx, 0.012, 0.6); hiss(t, 0.11, 500, 0.4); },
  groan(t, v) { growl(t, rnd(68, 96), rnd(0.8, 1.4), 0.34 * v); },
  attack(t, v) { growl(t, rnd(115, 145), 0.42, 0.5 * v, 1.25); },
  die(t) { growl(t, 104, 0.95, 0.5, 0.42); tone(66, t + 0.6, 0.24, 0.4, "sine", sfx, 0.004, 0.6); },
  wolf(t, v) { growl(t, 178, 0.55, 0.34 * v, 1.12); },
  roar(t) { growl(t, 58, 1.9, 1, 0.62); growl(t + 0.05, 87, 1.7, 0.7, 0.6); },
  task(t) { bell(t, [523, 659, 784], 0.1); },
  // The bell of a bicycle: two short rings.
  bell(t) { for (const a of [0, 0.3]) for (let i = 0; i < 5; i++) for (const [f, v] of [[2350, 0.07], [3140, 0.045], [4710, 0.02]]) tone(f, t + a + i * 0.045, 0.32, v * (1 - i * 0.12), "sine", sfx, 0.002).connect(echo); },
  chapter(t) { bell(t, [392, 523, 659, 784, 1047], 0.12, 0.1); },
  level(t) { bell(t, [440, 554, 659, 880], 0.08); },
  full(t) { tone(210, t, 0.12, 0.17, "square", sfx, 0.004, 0.8); tone(168, t + 0.13, 0.16, 0.15, "square", sfx, 0.004, 0.8); },
  alarm(t) { for (let i = 0; i < 3; i++) tone(390, t + i * 1.15, 1.1, 0.13, "sawtooth", sfx, 0.4, 1.7).connect(echo); },
  death(t) { tone(196, t, 2.6, 0.2, "sawtooth", echo, 0.05, 0.3); tone(98, t, 2.2, 0.35, "sine", sfx, 0.02, 0.5); },
};
// What a motor under a cover sounds like.
function muffled(t) {
  const f = ac.createBiquadFilter();
  f.type = "lowpass";
  f.frequency.setValueAtTime(900, t);
  f.connect(sfx);
  return f;
}
// ---------- a motor that goes on running ----------
// Its strokes as two rough waves, one an octave below, the exhaust as noise in the same beat, the chain high above it, and
// what the chain tears at. It lives only as long as somebody keeps asking for it: every call carries it a third of a
// second further, then it fades away by itself. So it stops whatever becomes of the game.
let motor = null;
function engine() {
  const t = ac.currentTime, all = [], out = ac.createGain();
  const gain = (v, to) => { const n = ac.createGain(); n.gain.value = v; n.connect(to); return n; };
  const pass = (type, f, q, to, db = 0) => { const n = ac.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = q; n.gain.value = db; n.connect(to); return n; };
  const wave = (type, f, to) => { const o = ac.createOscillator(); o.type = type; o.frequency.value = f; if (to) o.connect(to); all.push(o); return o; };
  const wind = (to) => { const n = ac.createBufferSource(); n.buffer = noise; n.loop = true; n.connect(to); n.start(t, Math.random() * 2); all.push(n); };
  out.gain.value = 0;
  out.connect(sfx);
  const top = pass("lowpass", 700, 0.7, out), rough = ac.createWaveShaper(), body = pass("peaking", 420, 1, pass("peaking", 1250, 1.2, top, 4), 6);
  rough.curve = Float32Array.from({ length: 257 }, (_, i) => 0.5 * Math.tanh((i / 128 - 1) * 2.6));
  rough.connect(body);
  const one = wave("sawtooth", 46, gain(0.5, rough)), sub = gain(0.5, rough), low = wave("sawtooth", 23, sub), twin = wave("square", 46.3, gain(0.16, rough));
  // The exhaust: noise that opens with every stroke.
  const puff = gain(0.02, out), beat = gain(0.4, puff), open = gain(0.5, beat.gain);
  wind(pass("bandpass", 1500, 0.6, beat));
  one.connect(open);
  const whirr = gain(0, out), tear = gain(0, out), grain = pass("bandpass", 1100, 1.1, tear), chatter = gain(0, tear.gain);
  wind(pass("bandpass", 4300, 1.1, whirr));
  wind(grain);
  wave("triangle", 19, chatter);
  // No motor runs evenly.
  const shake = [[5.3, 1], [13.7, 0.7]].map(([f, part]) => { const g = gain(0, one.frequency); for (const o of [low, twin]) g.connect(o.frequency); wave("sine", f, g); return { g, part }; });
  for (const o of all) if (o.frequency) o.start(t);
  return { out, all, one, low, twin, sub, top, puff, whirr, tear, grain, chatter, shake, until: 0, next: 0, speed: 46 };
}
// run: from 0, idling, to 1, at full speed. load: how hard it works, from 0 to 1. wood: in a trunk, else in something soft.
// loud: how near it is, for somebody else's.
export function throttle(run, load = 0, wood = true, loud = 1) {
  if (!ac || ac.state !== "running") return;
  const t = ac.currentTime;
  motor ??= engine();
  const m = motor;
  m.until = t + 0.35;
  if (t < m.next && m.run === run) return;
  Object.assign(m, { next: t + 0.045, run });
  // Under load it goes down and its voice becomes even.
  const f = run ? 168 * (1 - (wood ? 0.27 : 0.2) * load) * rnd(0.985, 1.015) : 45 * rnd(0.95, 1.05), to = (p, v, soft) => p.setTargetAtTime(v, t, soft);
  to(m.one.frequency, f, run ? 0.06 : 0.11);
  to(m.low.frequency, f / 2, run ? 0.06 : 0.11);
  to(m.twin.frequency, f * 1.006, run ? 0.06 : 0.11);
  for (const { g, part } of m.shake) to(g.gain, f * part * (run ? 0.016 : 0.05), 0.05);
  to(m.sub.gain, run ? 0.62 - 0.34 * load : 0.7, 0.05);
  to(m.top.frequency, run ? 2300 + 500 * load : 620, 0.06);
  to(m.puff.gain, run ? 0.085 : 0.05, 0.05);
  to(m.whirr.gain, run ? 0.045 * (1 - 0.35 * load) : 0, 0.07);
  to(m.grain.frequency, wood ? 1250 : 560, 0.03);
  to(m.tear.gain, (wood ? 0.62 : 0.8) * load, 0.03);
  to(m.chatter.gain, (wood ? 0.34 : 0.45) * load, 0.03);
  // Loud enough to be strong, and not louder than a shot.
  m.out.gain.cancelScheduledValues(t);
  to(m.out.gain, (run ? 0.19 : 0.13) * loud, 0.03);
  m.out.gain.setTargetAtTime(0, m.until, 0.05);
}
// Quiet at once. down: it runs out by itself, the last strokes come slower.
export function hush(down) {
  if (!motor) return;
  const m = motor, t = ac.currentTime, long = down ? 0.12 : 0.03;
  motor = null;
  if (down) for (const o of [m.one, m.low, m.twin]) o.frequency.setTargetAtTime(12, t, 0.12);
  m.out.gain.cancelScheduledValues(t);
  m.out.gain.setTargetAtTime(0, t, long);
  for (const o of m.all) o.stop(t + long * 9);
}
// Nobody has asked for it lately: away with it.
const forget = () => { if (motor && ac.currentTime > motor.until + 0.5) hush(); };
document.addEventListener("visibilitychange", () => { if (document.hidden && ac) hush(); });
// pan: from -1, on the left, to 1, on the right.
export function play(name, v = 1, extra, pan = 0) {
  if (!ac || ac.state !== "running" || v < 0.03) return;
  const out = sfx;
  if (pan && ac.createStereoPanner) { sfx = ac.createStereoPanner(); sfx.pan.value = Math.max(-1, Math.min(1, pan)); sfx.connect(out); }
  try { SOUNDS[name]?.(ac.currentTime + 0.005, v, extra); } finally { sfx = out; }
}
export const soundNames = Object.keys(SOUNDS);
// For somebody who builds a motor of his own, see fogsound.js: as long as nothing can be heard there is nothing.
export const desk = () => (ac && ac.state === "running" ? { ac, sfx, noise } : null);
// Another file may bring sounds of its own, made with the same tools.
export const more = (make) => Object.assign(SOUNDS, make({ tone, hiss, growl, rumble, rnd, sfx: () => sfx, echo: () => echo }));
