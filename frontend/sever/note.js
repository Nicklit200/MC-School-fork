// He plays his own game and says aloud what he does not like: he holds the small sign in the upper left corner, talks, lets go, and his
// voice is on its way to the developer, with what he saw at that moment (notesight.js). It lies where his thumbs never are, and a touch in
// passing is nothing: only a finger that stays on it makes it listen. Two quick taps are the second way: then it listens without his finger,
// so that he can fight while he talks, until he touches it again. No window and next to nothing to read.
// Only he ever has this sign, see notes.js: nobody else is recorded, and for nobody else this file is even loaded.
import { createBox } from "./notebox.js";
import { finish, picture, read, scene, tale } from "./notesight.js";
import { KEY } from "./saves.js";
import { desk, wake, whisper } from "./sound.js";

// Three minutes, then it goes off by itself. So much fits into one note. What is shorter was a touch too many.
const LONG = 180, HEAVY = 1.7e6, SHORT = 0.6;
// So long his finger has to stay on it (ms), and so soon after the first tap the second one has to come. So long the microphone stays at hand
// after a note: the next one begins with its first word. Whoever needs longer than that to open it has been asked by his phone first, unless
// the browser knows that it is allowed.
const HOLD = 250, PAIR = 450, NEAR = 60000, ASKED = 900;
// So wide the strip beside the camera has to be for the sign to lie in it.
const STRIP = 44;
const REFUSED = "Разрешите микрофон для этого сайта", READY = "Зажмите и говорите", NOBODY = "Голоса не слышно. Скажите ещё раз";
// Is there a voice in it? Whoever talks is loud and quiet in turn, a room or a hand on the microphone hums all the same. In all his notes so far
// the loud fifth of a voice was nine times as loud as the quiet one and its loudest moment five times as loud as the middle, and what was no
// voice never came to four. levels: twelve a second, out of 128.
export function voiced(levels) {
  const l = [...levels].sort((a, b) => a - b), at = (u) => l[Math.min(l.length - 1, Math.floor(u * l.length))] || 0;
  return at(0.8) > 4 * Math.max(0.25, at(0.2)) || at(1) > 4 * Math.max(0.5, at(0.5));
}
const MIC = '<svg class="mic" viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.500 11.500a6.500 6.500 0 0 0 13 0M12 18v3"/></svg>';
const DONE = '<svg class="done" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.500 10 17.500 19 7.500"/></svg>';
const bytes = (blob) => (blob.arrayBuffer ? blob.arrayBuffer() : new Response(blob).arrayBuffer());
const silence = (stream) => stream?.getTracks().forEach((t) => t.stop());

// What this browser can record. An iPhone is best at the first one, the others at the second. Whoever knows neither takes what it likes.
function kind() {
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Macintosh/.test(navigator.userAgent)), all = ["audio/mp4", "audio/webm;codecs=opus", "audio/webm", "audio/ogg;codecs=opus"];
  if (!ios) all.push(all.shift());
  return all.find((t) => { try { return MediaRecorder.isTypeSupported(t); } catch { return false; } }) || "";
}
function recorder(stream) {
  const mimeType = kind();
  try { return new MediaRecorder(stream, { ...(mimeType && { mimeType }), audioBitsPerSecond: 32000 }); } catch { return new MediaRecorder(stream); }
}
const buzz = (ms) => { try { navigator.vibrate?.(ms); } catch { /* Not everywhere. */ } };
function tone(f) {
  const d = desk();
  if (!d) return;
  const { ac, sfx } = d, t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain();
  o.frequency.value = f;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.16, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
  o.connect(g).connect(sfx);
  o.start(t);
  o.stop(t + 0.1);
}

// now: what the game says of itself, see game.js. send(note): see notebox.js.
export function createNote({ now = () => ({}), send, first }) {
  // Whatever is wrong with the game, he is heard.
  const here = () => { try { return now() || {}; } catch { return {}; } };
  const layer = document.createElement("div");
  layer.id = "note";
  layer.innerHTML = '<button type="button" tabindex="-1" aria-label="Зажмите и скажите, что не нравится" aria-pressed="false"><i></i>' + MIC + DONE + '<b></b></button><p role="status" hidden></p>';
  const sign = layer.firstChild, line = layer.lastChild, ring = sign.querySelector("i"), clock = sign.querySelector("b");
  // talk: the recording that is going on, or is about to. hand: the finger on the sign. mic: the microphone as long as it is at hand.
  // errors: what has gone wrong in the page since he has the sign. tapped: when his finger last only tapped it, wait: until it has stayed long enough.
  // last: the newest note until it has been put away.
  let state = "", talk = null, hand = null, mic = null, last = null, near = 0, waits = 0, sent = 0, told = 0, tapped = -1e9, wait = 0;
  const errors = [], gone = new AbortController(), on = (to, type, f, more) => to.addEventListener(type, f, { signal: gone.signal, ...more });
  const err = (text) => { errors.push(Math.round(performance.now() / 1000) + " s: " + String(text).slice(0, 300)); if (errors.length > 5) errors.shift(); };
  on(window, "error", (e) => e.message && err(e.message + (e.filename ? " @ " + e.filename.split("/").pop() + ":" + e.lineno : "")));
  on(window, "unhandledrejection", (e) => err(e.reason?.stack?.split("\n").slice(0, 2).join(" ") || e.reason?.message || e.reason));

  // Where it lies is up to note.css: in the corner beside the camera, the same one in every scene. A phone without such a strip has no room there.
  const place = () => layer.classList.toggle("corner", parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--sl")) >= STRIP);
  on(window, "resize", place);
  function show(to = state) {
    state = to;
    place();
    sign.className = [state || (wait && "held"), waits && "waits", sent && !state && "sent"].filter(Boolean).join(" ");
    sign.setAttribute("aria-pressed", state === "rec");
    if (state !== "rec") { clock.textContent = ""; ring.style.transform = ""; }
  }
  function say(text, bad = false) {
    clearTimeout(told);
    line.textContent = text;
    line.hidden = !text;
    line.className = bad ? "bad" : "";
    if (text) told = setTimeout(say, 3500, "");
  }
  const box = createBox({ send, first, signal: gone.signal, name: KEY + ".notes", tell(n, arrived) {
    waits = n;
    if (arrived) { clearTimeout(sent); sent = setTimeout(() => { sent = 0; show(); }, 1100); }
    show();
  } });

  // ---------- his finger ----------
  // Nothing of a touch on it gets to the game: no blow, no shot, no step. The browser makes no click while another finger is down, so it
  // is not waited for.
  for (const t of ["pointerdown", "pointermove", "pointerup", "pointercancel", "touchstart", "touchmove", "touchend", "touchcancel", "mousedown", "mouseup", "click", "dblclick", "contextmenu"]) on(sign, t, (e) => { e.stopPropagation(); if (e.cancelable) e.preventDefault(); }, { passive: false });
  // The finger belongs to the sign until it is lifted, wherever on the glass it wanders meanwhile.
  on(sign, "pointerdown", (e) => {
    if (hand || e.button > 0) return;
    // When he touched it, not when the page got round to it: a tap stays a tap while the picture stutters.
    hand = { id: e.pointerId, from: e.timeStamp, free: e.timeStamp - tapped < PAIR };
    tapped = -1e9;
    try { sign.setPointerCapture(e.pointerId); } catch { /* It has been lifted again already. */ }
    wake();
    // It listens without his finger: this touch is the end of it, and nothing more.
    if (talk?.rec) { hand.free = false; hand.ends = true; return stop(); }
    if (hand.free) return begin();
    wait = setTimeout(begin, Math.max(30, HOLD - (performance.now() - e.timeStamp)));
    show();
  });
  function begin() {
    clearTimeout(wait); wait = 0;
    if (!hand) return;
    hand.talk = talk || start();
    hand.talk.missed = false;
  }
  const lift = (e) => {
    if (e.pointerId !== hand?.id) return;
    const { from, free, ends, talk: t } = hand, short = e.type === "pointerup" && e.timeStamp - from < HOLD;
    hand = null;
    clearTimeout(wait); wait = 0;
    wake();
    // A tap by itself is nothing. Perhaps the second one comes.
    if (short && !free && !ends) tapped = e.timeStamp;
    if (!t) return show();
    // It has ended already: after three minutes, or because a call came. Or it goes on without him.
    if (t !== talk || (free && e.type === "pointerup")) return;
    // The page was late, and it has begun with what was only a tap.
    if (short) t.drop = true;
    if (t.rec) stop(); else if (short) { talk = null; show(""); keep(); } else t.missed = true;
  };
  for (const t of ["pointerup", "pointercancel", "lostpointercapture"]) on(sign, t, lift);

  // ---------- the microphone ----------
  let may = null;
  try { navigator.permissions?.query({ name: "microphone" }).then((p) => (may = p), () => {}); } catch { /* Not every browser can be asked that. */ }
  const fine = () => mic?.getTracks().every((q) => q.readyState !== "ended" && !q.muted);
  async function open() {
    clearTimeout(near);
    if (mic && fine()) return mic;
    release();
    const got = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    if (gone.signal.aborted) { silence(got); throw new Error("gone"); }
    mic = got;
    // A call takes it away: for good, or it only brings nothing any more.
    const lost = () => mic === got && (talk?.rec ? stop() : release());
    for (const q of got.getTracks()) { q.onended = lost; q.onmute = () => setTimeout(() => q.muted && lost(), 700); }
    return mic;
  }
  // The phone stops showing that it could listen, and the game gets its sound back.
  function release() {
    clearTimeout(near);
    if (!mic) return;
    silence(mic);
    mic = null;
    whisper(false);
  }
  const keep = () => { clearTimeout(near); if (document.hidden) release(); else near = setTimeout(() => talk || release(), NEAR); };

  // ---------- his voice ----------
  function start() {
    const t = (talk = { parts: [], size: 0 }), from = performance.now(), sure = may?.state === "granted";
    say("");
    clearTimeout(sent); sent = 0;
    show("ask");
    open().then(() => {
      if (talk !== t) return keep();
      // His phone has asked him first, or his finger was faster than the microphone: nothing of what he has said is there. Now it is ready.
      if (document.hidden || t.missed || (hand?.talk !== t && !sure && performance.now() - from > ASKED)) { talk = null; show(""); keep(); return void (document.hidden || say(READY)); }
      listen(t);
    }).catch((e) => {
      if (talk !== t) return;
      talk = null;
      release();
      show("");
      if (["NotAllowedError", "SecurityError", "PermissionDeniedError"].includes(e?.name)) say(REFUSED, true);
      sign.classList.add("no");
      setTimeout(() => sign.classList.remove("no"), 500);
    });
    return t;
  }
  function listen(t) {
    const rec = recorder(mic), g = here();
    rec.ondataavailable = (e) => { if (!e.data?.size) return; t.parts.push(e.data); t.size += e.data.size; if (t.size > HEAVY) stop(); };
    rec.onstop = () => put(t);
    rec.onerror = () => stop();
    // In pieces, so that it is known how large it gets. Most notes are shorter than one of them.
    rec.start(10000);
    buzz(20);
    tone(740);
    Object.assign(t, { stream: mic, rec, at: Date.now(), from: performance.now(), loud: 0, levels: [], whole: -1, trail: [[0, scene(g)]], first: picture(g) });
    const kept = (last = new Promise((r) => (t.safe = r)).then(() => { if (last === kept) last = null; }));
    try { t.save = JSON.stringify(g.s) || null; } catch { t.save = null; }
    t.tale = tale(g);
    setTimeout(() => { try { Object.assign(t.tale, read(g)); } catch (e) { err(e.message); } }, 90);
    whisper(true);
    hear(t);
    pace(t);
    show("rec");
    t.beat = setInterval(beat, 80);
    beat();
  }
  // The same desk the game mixes its sounds on, nothing of his voice goes to the loudspeaker. Without it the ring breathes by itself.
  function hear(t) {
    try {
      const ac = desk()?.ac;
      if (!ac) return;
      t.source = ac.createMediaStreamSource(t.stream);
      t.ear = ac.createAnalyser();
      // As long as from one beat to the next, so that nothing he says falls in between.
      t.ear.fftSize = 4096;
      t.source.connect(t.ear);
      t.wave = new Uint8Array(t.ear.fftSize);
    } catch { t.ear = null; }
  }
  // How many pictures a second he sees: counted for two seconds.
  function pace(t) {
    const from = performance.now();
    let n = 0;
    const count = () => { const s = (performance.now() - from) / 1000; if (s < 2 && talk === t) { n++; requestAnimationFrame(count); } if (s > 0.2) t.fps = Math.round(n / s); };
    requestAnimationFrame(count);
  }
  // Twelve times a second, the rest is done by the style sheet: nothing of it lies in the loop of the game.
  function beat() {
    const t = talk;
    if (!t?.rec) return;
    const s = (performance.now() - t.from) / 1000, whole = Math.floor(s);
    if (t.ear) {
      let sum = 0;
      t.ear.getByteTimeDomainData(t.wave);
      for (const v of t.wave) sum += (v - 128) ** 2;
      // Nothing at all for a second: the phone has put the desk to sleep. Then the ring breathes by itself, see note.css.
      t.still = sum ? 0 : (t.still || 0) + 1;
      const now = Math.sqrt(sum / t.wave.length);
      t.levels.push(now);
      t.loud = Math.max(Math.min(1, now / 30), t.loud * 0.75);
      // Wider than his thumb, or he would not see it.
      ring.style.transform = t.still > 12 ? "" : "scale(" + (1.5 + t.loud).toFixed(2) + ")";
    }
    if (whole !== t.whole) {
      t.whole = whole;
      clock.textContent = Math.floor(whole / 60) + ":" + String(whole % 60).padStart(2, "0");
      if (!t.ear) hear(t);
      const at = scene(here());
      if (at !== t.trail[t.trail.length - 1][1]) t.trail.push([whole, at]);
    }
    if (s >= LONG) stop();
  }
  // It ends here for him, the rest happens behind his back: he may begin the next one at once, and nothing of it is lost.
  function stop() {
    const t = talk;
    if (!t?.rec) return;
    over(t);
    buzz(12);
    tone(520);
    t.last = document.hidden ? null : picture(here());
    // Some phones forget to say that it has ended.
    t.late = setTimeout(() => put(t), 2000);
    try { if (t.rec.state !== "inactive") t.rec.stop(); else put(t); } catch { put(t); }
  }
  function over(t) {
    t.long = (performance.now() - t.from) / 1000;
    clearInterval(t.beat);
    try { t.source?.disconnect(); } catch { /* It never was. */ }
    if (talk === t) { talk = null; show(""); }
  }
  async function put(t) {
    if (t.put) return;
    t.put = true;
    // It has stopped by itself.
    if (t.long === undefined) over(t);
    clearTimeout(t.late);
    // The game can be heard again. The microphone stays at hand for a while: the next note begins with its first word.
    if (!talk) { keep(); whisper(false); }
    try {
      const mime = t.rec.mimeType || t.parts[0]?.type || "audio/mp4", voice = new Blob(t.parts, { type: mime.split(";")[0] });
      if (t.drop || t.long < SHORT || !voice.size) return;
      // Nobody has said anything, and he learns it at once. Only where it has been measured all the time: rather a silent note too many than one of his words lost.
      if (t.levels.length > t.long * 8 && t.levels.some(Boolean) && !voiced(t.levels)) return say(NOBODY, true);
      const pictures = (await Promise.all([t.first, t.last])).filter(Boolean);
      await box.add({ id: t.at + "-" + Math.random().toString(36).slice(2), at: t.at, mime, seconds: Math.round(t.long * 10) / 10, audio: await bytes(voice), info: finish(t.tale, { errors, fps: t.fps, trail: t.trail }), save: t.save, pictures: await Promise.all(pictures.map(bytes)) });
    } catch (e) { err("note: " + (e?.message || e)); } finally { t.safe?.(); }
  }
  // Out of sight nobody is listened to: what there is goes off, and the microphone is let go.
  const hide = () => { if (talk?.rec) stop(); else release(); };
  on(document, "visibilitychange", () => document.hidden && hide());
  on(window, "pagehide", hide);

  show();
  document.body.append(layer);
  box.flush();
  return {
    layer,
    get state() { return state; },
    // Before the page is left: null, or a promise that what he is just saying has been put away.
    end() { if (talk?.rec) stop(); return last; },
    away() { const t = talk; talk = null; clearInterval(t?.beat); release(); gone.abort(); layer.remove(); },
  };
}
