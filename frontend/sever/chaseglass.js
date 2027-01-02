// What is on the glass while they are after him, what his thumbs do there, and what he hears. Nothing new to press: his thumbs only steer. The edge of
// the glass glows on the side where somebody is, and the arrow turns gold that leads him past the next thing so closely that he is torn off.
// The rules: chase.js, the picture: chaseview.js, the clock: runner.js.
import { LIE, at, closing, lead } from "./chase.js";
import { gravel } from "./fogsound.js";
import { glyph } from "./icons.js";
import "./chase.css";

const { abs, min, max, sign, sin, random } = Math;
// A finger that got him up again steers only after so long, if it has stayed on the glass.
const REST = 0.32;

// say, teach, lose, slowly: what runner.js does with them: a short line, one that is said once, the number that goes off his health, and a slow
// moment.
export function createGlass({ run, view, box, play, say, teach, lose, slowly, onHurt, engine }) {
  const ride = view.ride, sides = [-1, 1], el = { "-1": {}, 1: {} }, risen = new Map();
  let tap = false, steps = 0, breath = 0, hoofs = { "-1": 0, 1: 0 }, told = false, rose = false;
  for (const s of sides) {
    const pad = box.querySelector(s < 0 ? ".pad.l" : ".pad.r"), edge = document.createElement("i");
    edge.className = "edge " + (s < 0 ? "l" : "r");
    box.prepend(edge);
    el[s] = { pad, edge, on: "", red: -1 };
  }
  // Only on the very first one: a hand that shows what to do.
  const hint = document.createElement("i");
  hint.className = "hint";
  hint.innerHTML = glyph("hand");
  hint.hidden = true;
  box.append(hint);

  // ---------- his thumbs ----------
  // A finger has come down. While he lies there it gets him up again, wherever it is.
  function down(id) { if (run.off) { tap = true; risen.set(id, null); } else risen.delete(id); }
  const up = (id) => risen.delete(id);
  // Does this finger steer? Not the one that has just got him up, for a moment.
  function steers(id) {
    if (!risen.has(id)) return true;
    if (run.off) return false;
    if (risen.get(id) === null) risen.set(id, run.t + REST);
    return run.t >= risen.get(id);
  }

  // ---------- what happens ----------
  const side = (e, f) => e.side || sign((f?.x ?? 0) - run.x) || 1;
  // True when nobody else has to care about it.
  function event(e, f) {
    const s = side(e, f), pan = s * 0.75;
    switch (e.t) {
      case "cry": play("cry", 1, undefined, max(-0.9, min(0.9, (f.x - run.x) / 9))); return true;
      case "wake": if (random() < 0.5) play("howl", 0.5, undefined, max(-0.9, min(0.9, (f.x - run.x) / 9))); return true;
      case "reach": play("snarl", 0.9, undefined, pan); if (f.do === "reach") teachSide(s); return true;
      case "off": play("shed", 0.8, undefined, pan * 0.6); return true;
      case "grip":
        ride.grip(s); play("bar", 1, undefined, pan * 0.6); slowly(0.12);
        if (e.n) { play("hurt"); onHurt?.(run.hp); lose(e.n); }
        teach("hang", "Скиньте его о преграду, пока не упали!");
        return true;
      case "claw": ride.grip(s); play("attack", 0.8, undefined, pan * 0.5); play("hurt"); onHurt?.(run.hp); lose(e.n); return true;
      case "wrecked":
        ride.wreck(f, e.o); play("smash", 0.9, undefined, pan * 0.6); play("die", 1, undefined, pan * 0.6); hint.hidden = true;
        if (abs(f.z - run.m) < 3) slowly(0.42);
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
  function teachSide(s) { if (told) return; told = true; if (teach("scrape", "Проедьте впритирку к преграде: он слетит", 3.4)) { hint.hidden = false; hint.classList.toggle("r", s > 0); } }

  // ---------- for every picture ----------
  function hud(over) {
    const lies = !over && run.off && run.off.t >= LIE.least;
    if (lies && !rose) { rose = true; teach("up", "Коснитесь экрана, чтобы встать", 2); }
    // Whoever hangs there comes first. way: where he has to steer to get rid of him.
    const held = over || lies ? 0 : sides.find((s) => at(run, s)?.do === "hang") || sides.find((s) => at(run, s)?.do === "reach") || 0, way = held && lead(run, held);
    if (!hint.hidden && way) hint.classList.toggle("r", way > 0);
    for (const s of sides) {
      const q = el[s], f = over ? null : at(run, s), u = over ? null : closing(run, s), on = lies ? "rise" : way === s ? "lure" : "";
      if (q.on !== on) { q.on = on; q.pad.classList.remove("lure", "rise"); if (on) q.pad.classList.add(on); }
      const red = f ? (u === null ? 0.7 + 0.2 * sin(run.t * 9) : 0.2 + 0.45 * u) : 0;
      if (abs(q.red - red) > 0.02) { q.red = red; q.edge.style.opacity = red.toFixed(2); }
    }
    if (!hint.hidden && !at(run, -1) && !at(run, 1)) hint.hidden = true;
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
    // Has he tapped since the last step?
    get tap() { return tap; },
    done() { tap = false; },
    // Everything was let go: a pause, or the phone was turned. Nothing of it is left over for later.
    drop() { tap = false; risen.clear(); },
  };
}
