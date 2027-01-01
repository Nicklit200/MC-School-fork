// ORDER CHANGED by the developer who joins the parts (01.01.2027, 16:25 UTC), for whoever builds "microphone": read the end of /tmp/claude-0/s/282074435299/scratchpad/check43/note.md before you go on (he wants to HOLD a small button right above the button of the blow while he talks; no dragging any more). Then delete this line.
// He plays his own game and says aloud what he does not like: one tap on the small sign, he talks and plays on, another tap, and his
// voice is on its way to the developer, with what he saw at that moment (notesight.js). No window and nothing to read.
// Only he ever has this sign, see notes.js: nobody else is recorded, and for nobody else this file is even loaded.
import { createBox } from "./notebox.js";
import { finish, picture, read, scene, tale } from "./notesight.js";
import { KEY } from "./saves.js";
import { desk, wake, whisper } from "./sound.js";

// Three minutes, then it goes off by itself. So much fits into one note. What is shorter was a tap too many. So far a thumb slips that
// is in a hurry: that is still a tap.
const LONG = 180, HEAVY = 1.7e6, SHORT = 0.6, SIZE = 30, SLIP = 12;
// On the right, a third of the way down: between the map and the button with the house, and beside every window. It lies in nobody's way there.
const PLACE = [1, 0.32], REFUSED = "Разрешите микрофон для этого сайта";
const MIC = '<svg class="mic" viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.500 11.500a6.500 6.500 0 0 0 13 0M12 18v3"/></svg>';
const DONE = '<svg class="done" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.500 10 17.500 19 7.500"/></svg>';
const clamp = (v) => Math.max(0, Math.min(1, v));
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
  layer.innerHTML = '<button type="button" tabindex="-1" aria-label="Сказать, что не нравится" aria-pressed="false"><i></i>' + MIC + DONE + '<b></b></button><p role="status" hidden>' + REFUSED + "</p>";
  const sign = layer.firstChild, line = layer.lastChild, ring = sign.querySelector("i"), clock = sign.querySelector("b");
  // talk: the recording that is going on. errors: what has gone wrong in the page since he has the sign.
  let state = "", talk = null, hand = null, waits = 0, sent = 0, told = 0;
  const errors = [], gone = new AbortController(), on = (to, type, f, more) => to.addEventListener(type, f, { signal: gone.signal, ...more });
  const err = (text) => { errors.push(Math.round(performance.now() / 1000) + " s: " + String(text).slice(0, 300)); if (errors.length > 5) errors.shift(); };
  on(window, "error", (e) => e.message && err(e.message + (e.filename ? " @ " + e.filename.split("/").pop() + ":" + e.lineno : "")));
  on(window, "unhandledrejection", (e) => err(e.reason?.stack?.split("\n").slice(0, 2).join(" ") || e.reason?.message || e.reason));

  function show(to = state) {
    state = to;
    sign.className = [state, waits && "waits", sent && !state && "sent"].filter(Boolean).join(" ");
    sign.setAttribute("aria-pressed", state === "rec");
    if (state !== "rec") { clock.textContent = ""; ring.style.transform = ""; }
  }
  const box = createBox({ send, first, signal: gone.signal, name: KEY + ".notes", tell(n, arrived) {
    waits = n;
    if (arrived) { clearTimeout(sent); sent = setTimeout(() => { sent = 0; show(); }, 1100); }
    show();
  } });

  // ---------- where it lies ----------
  // Two numbers from 0 to 1 within the safe part of the glass, one pair for each way he holds the phone. So it never gets out of it, however
  // large the glass is, and no one has to count anything again when he turns it.
  let places = {};
  try { places = JSON.parse(localStorage.getItem(KEY + ".note")) || {}; } catch { /* Storage may be blocked. */ }
  const way = () => (innerWidth >= innerHeight ? "wide" : "high"), good = (p) => Array.isArray(p) && p.length === 2 && p.every((v) => v >= 0 && v <= 1);
  function lay(p = places[way()]) {
    const [x, y] = good(p) ? p : PLACE;
    layer.style.setProperty("--x", x);
    layer.style.setProperty("--y", y);
    layer.classList.toggle("left", x < 0.5);
  }
  on(window, "resize", () => lay());

  // ---------- his finger ----------
  // Nothing of a touch on it gets to the game: no shot, no step. The browser makes no click while another finger is down, so it is not waited for.
  for (const t of ["pointerdown", "pointermove", "pointerup", "pointercancel", "touchstart", "touchmove", "touchend", "touchcancel", "mousedown", "mouseup", "click", "dblclick", "contextmenu"]) on(sign, t, (e) => { e.stopPropagation(); if (e.cancelable) e.preventDefault(); }, { passive: false });
  on(sign, "pointerdown", (e) => {
    if (hand || e.button > 0) return;
    const r = sign.getBoundingClientRect();
    hand = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: e.clientX - r.left, dy: e.clientY - r.top, far: false };
    try { sign.setPointerCapture(e.pointerId); } catch { /* It has been lifted again already. */ }
  });
  on(sign, "pointermove", (e) => {
    if (e.pointerId !== hand?.id || (!hand.far && Math.hypot(e.clientX - hand.x, e.clientY - hand.y) < SLIP)) return;
    hand.far = true;
    sign.classList.add("held");
    const r = layer.getBoundingClientRect();
    hand.at = [clamp((e.clientX - hand.dx - r.left) / Math.max(1, r.width - SIZE)), clamp((e.clientY - hand.dy - r.top) / Math.max(1, r.height - SIZE))];
    lay(hand.at);
  });
  const lift = (e) => {
    if (e.pointerId !== hand?.id) return;
    const { far, at } = hand;
    hand = null;
    sign.classList.remove("held");
    if (!far) return void (e.type === "pointerup" && tap());
    places[way()] = at.map((v) => Math.round(v * 1000) / 1000);
    try { localStorage.setItem(KEY + ".note", JSON.stringify(places)); } catch { /* Then it lies there until the page is closed. */ }
  };
  on(sign, "pointerup", lift);
  on(sign, "pointercancel", lift);

  // ---------- his voice ----------
  function tap() {
    wake();
    if (state === "rec") return stop();
    // He has thought better of it while the phone was still asking.
    if (state === "ask") { talk = null; return show(""); }
    if (!talk) start();
  }
  function refuse(e) {
    show("");
    if (["NotAllowedError", "SecurityError", "PermissionDeniedError"].includes(e?.name)) {
      line.hidden = false;
      clearTimeout(told);
      told = setTimeout(() => (line.hidden = true), 3500);
    }
    sign.classList.add("no");
    setTimeout(() => sign.classList.remove("no"), 500);
  }
  async function start() {
    const t = (talk = { parts: [], size: 0 });
    line.hidden = true;
    clearTimeout(sent); sent = 0;
    show("ask");
    buzz(20);
    tone(740);
    let stream = null;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
      // Gone in the meantime, or the page is no longer seen: then nobody is listened to.
      if (talk !== t || document.hidden) { silence(stream); if (talk === t) { talk = null; show(""); } return; }
      listen(t, stream);
    } catch (e) {
      silence(stream);
      if (talk !== t) return;
      talk = null;
      whisper(false);
      refuse(e);
    }
  }
  function listen(t, stream) {
    const rec = recorder(stream), g = here();
    rec.ondataavailable = (e) => { if (!e.data?.size) return; t.parts.push(e.data); t.size += e.data.size; if (t.size > HEAVY) stop(); };
    rec.onstop = () => put(t);
    rec.onerror = () => stop();
    // A call takes the microphone away: for good, or it only brings nothing any more.
    for (const q of stream.getTracks()) { q.onended = () => stop(); q.onmute = () => setTimeout(() => q.muted && talk === t && stop(), 700); }
    // In pieces, so that it is known how large it gets. Most notes are shorter than one of them.
    rec.start(10000);
    Object.assign(t, { stream, rec, at: Date.now(), from: performance.now(), loud: 0, whole: -1, trail: [[0, scene(g)]], first: picture(g) });
    t.kept = new Promise((r) => (t.safe = r));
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
      t.ear.fftSize = 512;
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
    if (!t?.rec || t.over) return;
    const s = (performance.now() - t.from) / 1000, whole = Math.floor(s);
    if (t.ear) {
      let sum = 0;
      t.ear.getByteTimeDomainData(t.wave);
      for (const v of t.wave) sum += (v - 128) ** 2;
      // Nothing at all for a second: the phone has put the desk to sleep. Then the ring breathes by itself, see note.css.
      t.still = sum ? 0 : (t.still || 0) + 1;
      t.loud = Math.max(Math.min(1, Math.sqrt(sum / t.wave.length) / 30), t.loud * 0.75);
      ring.style.transform = t.still > 12 ? "" : "scale(" + (1.1 + t.loud * 0.8).toFixed(2) + ")";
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
  function stop() {
    const t = talk;
    if (!t?.rec || t.over) return;
    over(t);
    buzz(12);
    tone(520);
    t.last = document.hidden ? null : picture(here());
    try { if (t.rec.state !== "inactive") t.rec.stop(); else put(t); } catch { put(t); }
    // Some phones forget to say that it has ended.
    t.late = setTimeout(() => put(t), 2000);
  }
  function over(t) {
    t.over = true;
    t.long = (performance.now() - t.from) / 1000;
    clearInterval(t.beat);
    show("away");
  }
  async function put(t) {
    if (t.put) return;
    t.put = true;
    // It has stopped by itself.
    if (!t.over) over(t);
    clearTimeout(t.late);
    // The phone stops showing that it listens, and the game can be heard again.
    silence(t.stream);
    try { t.source?.disconnect(); } catch { /* It never was. */ }
    whisper(false);
    if (talk === t) { talk = null; show(""); }
    try {
      const mime = t.rec.mimeType || t.parts[0]?.type || "audio/mp4", voice = new Blob(t.parts, { type: mime.split(";")[0] });
      if (t.long < SHORT || !voice.size) return;
      const pictures = (await Promise.all([t.first, t.last])).filter(Boolean);
      await box.add({ id: t.at + "-" + Math.random().toString(36).slice(2), at: t.at, mime, seconds: Math.round(t.long * 10) / 10, audio: await bytes(voice), info: finish(t.tale, { errors, fps: t.fps, trail: t.trail }), save: t.save, pictures: await Promise.all(pictures.map(bytes)) });
    } catch (e) { err("note: " + (e?.message || e)); } finally { t.safe?.(); }
  }
  // Out of sight nobody is listened to: what there is goes off.
  on(document, "visibilitychange", () => document.hidden && stop());
  on(window, "pagehide", () => stop());

  lay();
  show();
  document.body.append(layer);
  box.flush();
  return {
    layer,
    get state() { return state; },
    // Before the page is left: null, or a promise that what he is just saying has been put away.
    end() { const t = talk; if (!t?.rec) return null; stop(); return t.kept; },
    away() { const t = talk; talk = null; if (t?.rec) { clearInterval(t.beat); silence(t.stream); whisper(false); } gone.abort(); layer.remove(); },
  };
}
