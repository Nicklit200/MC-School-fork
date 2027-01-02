// The small white line under the hero's feet: it fills as long as he is busy, searches, opens something or helps somebody up, and lights up
// when he is done. Whoever breaks off sees it go.

// What is over before one has seen it has no line.
export const BRIEF = 0.5;
// How far he is with it, from 0 to 1, or null. job: see work() in game.js. blows: of a door that gives way blow by blow. piece: of what he
// makes at a bench.
export function shareOf(job, { blows = () => 0, piece = () => 0 } = {}) {
  if (!job) return null;
  if (job.o?.sill) return blows();
  if (job.craft) return piece();
  return job.long >= BRIEF && job.long < 1e8 ? Math.min(1, job.t / job.long) : null;
}

export function createDoing(host) {
  const el = document.createElement("div");
  el.className = "doing";
  el.innerHTML = "<b><i></i></b>";
  host.append(el);
  const fill = el.querySelector("i").style;
  let on = false, at = 0;
  const draw = (v) => { at = v; fill.transform = "translateX(" + ((v - 1) * 100).toFixed(1) + "%)"; };
  const shut = (full) => { if (!on) return; on = false; if (full) draw(1); el.classList.toggle("full", full); el.classList.remove("on"); };
  return {
    get on() { return on; },
    get at() { return at; },
    // feet: where he stands on the screen. Without it the line stays where the page has put it.
    tick(share, dt, feet) {
      if (share === null) return shut(false);
      if (feet) el.style.transform = "translate(" + feet[0].toFixed(1) + "px," + feet[1].toFixed(1) + "px)";
      if (!on) { on = true; draw(share); el.classList.remove("full"); el.classList.add("on"); return; }
      // Blow by blow it glides to the next mark. The next piece begins at the left end again.
      draw(share < at ? share : at + (share - at) * Math.min(1, dt * 16));
    },
    end() { shut(true); },
    drop() { shut(false); },
  };
}
