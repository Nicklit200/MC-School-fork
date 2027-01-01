// What is on the glass while they are after him, what his thumbs do there, and what he hears. The round button on the side where somebody is turns into
// an elbow, a thin ring closes around it, and the edge of the glass on that side glows. Nothing new to press: the same place, the same thumb.
// The rules: chase.js, the picture: chaseview.js, the clock: runner.js.
import { LIE, closing, elbow, ripe } from "./chase.js";
import { gravel } from "./fogsound.js";
import { glyph } from "./icons.js";
import "./chase.css";

const { abs, min, max, sign, sin, random } = Math;
// An arm that is bent, and what it meets: for the left button, mirrored for the right one.
const ARM = '<svg class="joint" viewBox="0 0 24 24" aria-hidden="true"><path class="a" d="M22.500 6.300 9.300 7.700 15.700 17.200"/><path class="c" d="M14 16.800a3.700 3.700 0 0 1 5-1.100l1.200.9a3.300 3.300 0 0 1 .6 4.500l-1 1.300a3.500 3.500 0 0 1-4.800.7l-1-.8a3.500 3.500 0 0 1-.6-4.700Z"/><path class="b" d="M5 3.300 3.300 1M4 7.600.8 7.500M5.100 11.800 2.700 13.700"/></svg>';
// A finger that has struck steers again only after so long, if it has stayed on the glass.
const REST = 0.32;

// say, teach, lose, slowly: what runner.js does with them: a short line, one that is said once, the number that goes off his health, a slow
// moment, and the share that lights up.
export function createGlass({ run, view, box, play, say, teach, lose, slowly, onHurt, engine, mouse }) {
  const c = run.chase, ride = view.ride, sides = [-1, 1], el = { "-1": {}, 1: {} }, struck = new Map();
  let blow = 0, tap = false, steps = 0, breath = 0, hoofs = { "-1": 0, 1: 0 }, last = { "-1": null, 1: null }, told = false, rose = false;
  for (const s of sides) {
    const pad = box.querySelector(s < 0 ? ".pad.l" : ".pad.r"), edge = document.createElement("i");
    pad.insertAdjacentHTML("beforeend", ARM + '<b class="hoop"></b>');
    edge.className = "edge " + (s < 0 ? "l" : "r");
    box.prepend(edge);
    el[s] = { pad, edge, hoop: pad.querySelector(".hoop"), u: -1, on: "", red: -1 };
  }
  // Only on the very first one: a hand that shows what to do.
  const hint = document.createElement("i");
  hint.className = "hint";
  hint.innerHTML = glyph("hand");
  hint.hidden = true;
  box.append(hint);

  // ---------- his thumbs ----------
  // A finger has come down, s: on which side. True when it was no steering.
  function down(id, s) {
    if (run.off) { tap = true; struck.set(id, { s, free: null }); return true; }
    if (!s) return false;
    // Two quick thumbs are two blows, whatever the other one is doing.
    if (elbow(run, s)) { blow |= s < 0 ? 1 : 2; struck.set(id, { s, free: null }); return true; }
    struck.delete(id);
    return false;
  }
  const up = (id) => struck.delete(id);
  // Does this finger steer? Not as long as its button is an elbow, unless it did so before, and not for a moment after a blow.
  function steers(id, s) {
    if (elbow(run, s)) return run.chase.held[s] && !struck.has(id);
    const q = struck.get(id);
    if (!q) return true;
    if (run.off) return false;
    q.free ??= run.t + REST;
    return run.t >= q.free;
  }

  // ---------- what happens ----------
  const side = (e, f) => e.side || sign((f?.x ?? 0) - run.x) || 1;
  // True when nobody else has to care about it.
  function event(e, f) {
    const s = side(e, f), pan = s * 0.75;
    switch (e.t) {
      case "cry": play("cry", 1, undefined, max(-0.9, min(0.9, (f.x - run.x) / 9))); return true;
      case "wake": if (random() < 0.5) play("howl", 0.5, undefined, max(-0.9, min(0.9, (f.x - run.x) / 9))); return true;
      case "reach": play("snarl", 0.9, undefined, pan); if (f.look !== "leaper") teachElbow(s); return true;
      case "elbow":
        ride.blow(s, "elbow", f, e.crack); play(e.crack ? "crack" : "elbow", 1, undefined, pan * 0.6); slowly(e.crack ? 0.34 : 0.2);
        pulse(s, e.crack ? "best" : "good"); hint.hidden = true;
        return true;
      case "early":
        // He has met him all the same and pushed him back.
        if (e.push) { ride.blow(s, "pound", f); play("pound", 1, undefined, pan * 0.7); pulse(s, "good"); hint.hidden = true; return true; }
        ride.blow(s, "early", f); play("whoosh", 1, undefined, pan); pulse(s, "bad");
        return true;
      case "pound": ride.blow(s, "pound", f); play("pound", 1, undefined, pan * 0.7); pulse(s, "good"); return true;
      case "off": play("elbow", 0.7, undefined, pan * 0.6); return true;
      case "domino": play("bonk", 0.7, undefined, pan); return true;
      case "grip":
        ride.grip(s); play("bar", 1, undefined, pan * 0.6); play("hurt"); onHurt?.(run.hp); lose(e.n); slowly(0.12);
        teach("hang", "Сбейте его, пока не упали!");
        return true;
      case "claw": ride.grip(s); play("attack", 0.8, undefined, pan * 0.5); play("hurt"); onHurt?.(run.hp); lose(e.n); return true;
      case "wrecked":
        ride.wreck(f, e.o); play("smash", 0.9, undefined, pan * 0.6); play("die", 1, undefined, pan * 0.6);
        if (abs(f.z - run.m) < 3) { slowly(0.42); teach("wreck", "Прижимайте их к обломкам"); }
        return true;
      case "spent": play("wheeze", 0.7, undefined, pan * 0.5); return true;
      case "seat": ride.grip(s); play("leap", 0.9); play("bar", 0.7); say("Он сзади! Влево, вправо, влево", 2.4); return true;
      case "shake": play("whoosh", 0.7, undefined, pan); return true;
      case "bump": play("bonk", 0.7, undefined, pan); return true;
      case "calm": return true;
      case "thrown": if (!e.tip) return false; play("crash"); play("slide"); onHurt?.(run.hp); if (e.n) lose(e.n); slowly(0.25); return true;
      case "mount": play("ring", 0.5); return !engine;
      default: return false;
    }
  }
  function teachElbow(s) { if (told) return; told = true; if (teach("elbow", "Он рядом. Бейте его локтем!", 3.2)) { hint.hidden = false; hint.classList.toggle("r", s > 0); } }
  // The button answers: gold when it was right, pale when it was too soon.
  function pulse(s, how) { const { hoop } = el[s], m = hoop.cloneNode(); m.className = "hoop burst " + how; hoop.parentNode.append(m); setTimeout(() => m.remove(), 420); }

  // ---------- for every picture ----------
  function hud(over) {
    for (const s of sides) {
      const q = el[s], f = over ? null : elbow(run, s), u = over ? null : closing(run, s), lies = !over && run.off && run.off.t >= LIE.least, on = f ? (ripe(run, s) || !u && u !== 0 ? "elbow ripe" : "elbow") : lies ? "rise" : "";
      if (q.on !== on) { q.on = on; q.pad.classList.remove("elbow", "ripe", "rise"); if (on) q.pad.classList.add(...on.split(" ")); }
      // A thin ring that gets smaller. Whoever hangs there already needs none: simply strike.
      if (lies && !rose) { rose = true; teach("up", "Коснитесь экрана, чтобы встать", 2); }
      const size = u === null ? 0 : 2.25 - 1.25 * u;
      if (q.u !== size) { q.u = size; q.hoop.style.transform = "scale(" + size.toFixed(3) + ")"; q.hoop.style.opacity = u === null ? 0 : min(1, 0.35 + u); }
      const red = f ? (u === null ? 0.75 + 0.2 * sin(run.t * 11) : 0.25 + 0.75 * u) : 0;
      if (abs(q.red - red) > 0.02) { q.red = red; q.edge.style.opacity = red.toFixed(2); }
    }
    if (!hint.hidden && !elbow(run, -1) && !elbow(run, 1)) hint.hidden = true;
  }
  // Steps and breath behind him, left and right, nearer and nearer. His own breath when it gets tight.
  function hear() {
    if (run.off) return;
    gravel(run.pace * (engine ? 0.6 : 1), abs(run.vx) / run.feel.strafe);
    let n = 0;
    for (const s of sides) {
      let best = null, least = 1e9;
      for (const f of run.near) { if (!["come", "chase", "reach"].includes(f.do) || sign(f.x - run.x) !== s) continue; n++; const d = Math.hypot(f.x - run.x, f.z - run.m); if (d < least) { least = d; best = f; } }
      if (!best || least > 15 || run.t < hoofs[s]) continue;
      hoofs[s] = run.t + 0.155 + random() * 0.03;
      play("paw", min(1, 2.6 / (1 + least * 0.55)), undefined, s * 0.8);
      if (least < 5 && (steps = (steps + 1) % 5) === 0) play("pant", min(1, 1.3 - least * 0.16), undefined, s * 0.85);
    }
    if (!engine && n && run.t > breath) { breath = run.t + 0.86 - min(0.3, n * 0.06); play("huff", 0.6 + n * 0.12); }
  }
  return {
    down, up, steers, event, hud, hear,
    // What his thumbs have done since the last step.
    get blow() { return blow; }, get tap() { return tap; },
    done() { blow = 0; tap = false; },
    // Everything was let go: a pause, or the phone was turned. Nothing of it is left over for later.
    drop() { blow = 0; tap = false; struck.clear(); },
  };
}
