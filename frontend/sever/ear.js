// Listens while the microphone is on and hands over one short WAV per phrase.
// Silence never leaves the device.
const RATE = 16000;
export function wav(samples, rate) {
  const step = rate / RATE, n = Math.floor(samples.length / step), view = new DataView(new ArrayBuffer(44 + n * 2));
  const text = (at, t) => [...t].forEach((c, i) => view.setUint8(at + i, c.charCodeAt(0)));
  text(0, "RIFF"); view.setUint32(4, 36 + n * 2, true); text(8, "WAVEfmt ");
  view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true);
  view.setUint32(24, RATE, true); view.setUint32(28, RATE * 2, true); view.setUint16(32, 2, true); view.setUint16(34, 16, true);
  text(36, "data"); view.setUint32(40, n * 2, true);
  for (let i = 0; i < n; i++) {
    // The mean of the source samples is filter enough for speech.
    const a = Math.floor(i * step), b = Math.max(a + 1, Math.floor((i + 1) * step));
    let sum = 0;
    for (let j = a; j < b; j++) sum += samples[j];
    view.setInt16(44 + i * 2, Math.max(-1, Math.min(1, sum / (b - a))) * 32767, true);
  }
  return new Blob([view], { type: "audio/wav" });
}
// Decides where a phrase starts and ends. Fed with blocks of samples.
export function phrases(rate, done, talking = () => {}) {
  let floor = 0.006, loud = 0, quiet = 0, voiced = 0, on = false, parts = [];
  return (block) => {
    let e = 0;
    for (const v of block) e += v * v;
    e = Math.sqrt(e / block.length);
    const sec = block.length / rate, voice = e > Math.max(0.012, floor * 3);
    if (!voice) floor += (e - floor) * 0.05;
    parts.push(block);
    if (!on) {
      loud = voice ? loud + sec : 0;
      // Keep a little of what came before, or the first letter is lost.
      while (parts.length * sec > 0.5) parts.shift();
      if (loud < 0.12) return;
      on = true;
      quiet = 0;
      voiced = loud;
      talking(true);
      return;
    }
    if (voice) { quiet = 0; voiced += sec; } else quiet += sec;
    if (quiet < 0.75 && parts.length * sec < 12) return;
    const all = parts;
    // A roar that never stops is noise: learn it.
    if (quiet < 0.75) floor = Math.max(floor, e * 0.4);
    on = false;
    loud = 0;
    parts = [];
    talking(false);
    if (voiced < 0.28) return;
    const out = new Float32Array(all.reduce((a, b) => a + b.length, 0));
    let at = 0;
    for (const b of all) { out.set(b, at); at += b.length; }
    done(out);
  };
}
export function createEar({ clip, talking }) {
  let stream, ac, node;
  return {
    async start() {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
      ac = new (window.AudioContext || window.webkitAudioContext)();
      const mute = ac.createGain(), feed = phrases(ac.sampleRate, (samples) => clip(wav(samples, ac.sampleRate)), talking);
      mute.gain.value = 0;
      // Old but everywhere, and it needs no worker file of its own.
      node = ac.createScriptProcessor(4096, 1, 1);
      node.onaudioprocess = (e) => feed(new Float32Array(e.inputBuffer.getChannelData(0)));
      ac.createMediaStreamSource(stream).connect(node);
      node.connect(mute).connect(ac.destination);
      if (ac.state === "suspended") await ac.resume();
    },
    stop() {
      if (node) node.onaudioprocess = null;
      stream?.getTracks().forEach((t) => t.stop());
      ac?.close();
      stream = ac = node = null;
    },
  };
}
