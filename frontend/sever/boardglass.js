// What is on the glass while they hang on «Гром», and what he hears. Nothing new to press: his thumbs only steer. The edge of the glass glows on the side
// where they are, the more the nearer the car is to tipping over, and the arrow there turns gold as long as something stands ahead that would take them
// along. The rules: boarders.js, the picture: view.board, the clock: runner.js.
import { aboard, lead, many } from "./boarders.js";
import "./fogsound.js";
import "./chase.css";

const { abs, max, min, sin, random } = Math;

// say, teach, slowly, dent, row, letGo: what runner.js does with them: a short line, one that is said once, a slow moment, what goes off the car, several
// at once, and no finger steers any more.
export function createBoardGlass({ run, view, box, play, say, teach, slowly, dent, row, letGo }) {
  const sides = [-1, 1], el = {};
  let creaks = 0, growls = 0;
  for (const s of sides) {
    const pad = box.querySelector(s < 0 ? ".pad.l" : ".pad.r"), edge = document.createElement("i");
    edge.className = "edge " + (s < 0 ? "l" : "r");
    box.prepend(edge);
    el[s] = { pad, edge, on: false, red: 0 };
  }
  // True when nobody else has to care about it.
  function event(e, f) {
    const s = e.side || 1, pan = s * 0.7;
    switch (e.t) {
      case "crouch8": play("snarl", 0.55, undefined, pan); break;
      case "leap8": play("leap", 0.8, undefined, pan); break;
      case "missed8": play("thud", 0.6, undefined, pan); break;
      case "knock8": play("bonk", 0.8, undefined, pan); row(); break;
      case "aboard":
        play("bar", 1, undefined, pan); play("thud", 1, undefined, pan); view.dash?.bump?.(s, 0.8);
        teach("board", "Прыгают на машину! Проедьте впритирку к преграде", 3.4);
        if (e.n > 2) teach("board3", "Трое с одного бока перевернут машину", 2.6);
        break;
      case "bang8": play("bonk", 0.45, undefined, pan); if (random() < 0.5) play("attack", 0.5, undefined, pan); dent(e.n, true); break;
      case "torn8": play("smash", 0.6, undefined, pan); play("die", 0.9, undefined, pan); if (!many(run) && abs(run.board?.tilt || 0) > 0.35) slowly(0.3); break;
      case "shed8": play("shed", 0.9, undefined, pan); break;
      case "tipped": letGo(); play("crash"); play("slide"); play("smash", 0.9); dent(e.n, false); slowly(0.5); say("«Гром» перевернулся! Дальше пешком", 3.4); break;
      default: return false;
    }
    view.board?.event?.(e, f);
    return true;
  }
  // For every picture. inside: he sits in the car and it goes.
  function hud(inside) {
    const tilt = run.board?.tilt || 0, way = inside ? lead(run) : 0;
    for (const s of sides) {
      const q = el[s], n = inside ? aboard(run, s).length : 0, u = max(0, tilt * s), on = way === s, red = n ? min(1, 0.22 + 0.1 * n + 0.5 * u + (u > 0.6 ? 0.16 * sin(run.t * 11) : 0)) : 0;
      if (q.on !== on) { q.on = on; q.pad.classList.toggle("lure", on); }
      if (abs(q.red - red) > 0.02 || (!red && q.red)) { q.red = red; q.edge.style.opacity = red.toFixed(2); }
    }
  }
  // The body groans the more it leans, and whoever hangs there breathes at the window.
  function hear() {
    const b = run.board;
    if (!b) return;
    const u = abs(b.tilt);
    if (u > 0.22 && run.t > creaks) { creaks = run.t + 1.25 - 0.7 * u; play("groan", 0.35 + 0.65 * u, undefined, (b.tilt > 0 ? 1 : -1) * 0.5); }
    const n = many(run);
    if (n && run.t > growls) { growls = run.t + (1.6 + random()) / n; const s = aboard(run, 1).length > aboard(run, -1).length ? 1 : -1; play("pant", 0.9, undefined, s * 0.8); }
  }
  return { event, hud, hear };
}
