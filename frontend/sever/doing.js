// What the hero is busy with. Over his head stands what it is, under his feet a small white line fills as long as he searches, opens
// something or helps somebody up, and lights up when he is done. Whoever breaks off sees both go.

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
  const line = document.createElement("div"), name = document.createElement("div");
  line.className = "doing";
  line.innerHTML = "<b><i></i></b>";
  name.className = "does";
  host.append(line, name);
  const fill = line.querySelector("i").style, put = (el, [x, y], more = "") => { el.style.transform = "translate(" + x.toFixed(1) + "px," + y.toFixed(1) + "px)" + more; };
  let on = false, at = 0;
  const draw = (v) => { at = v; fill.transform = "translateX(" + ((v - 1) * 100).toFixed(1) + "%)"; };
  function shut(full) {
    name.classList.remove("on");
    if (!on) return;
    on = false;
    if (full) draw(1);
    line.classList.toggle("full", full);
    line.classList.remove("on");
  }
  return {
    // now: null when his hands are free. share: see above, word: what he does, feet, head: where they are on the screen. Without them both stay
    // where the page has put them.
    tick(now, dt) {
      const { share = null, word = "", feet, head } = now || {};
      if (share === null) shut(false);
      if (word) {
        if (name.textContent !== word) name.textContent = word;
        if (head) put(name, head, " translate(-50%,-100%)");
        name.classList.add("on");
      } else name.classList.remove("on");
      if (share === null) return;
      if (feet) put(line, feet);
      if (!on) { on = true; draw(share); line.classList.remove("full"); line.classList.add("on"); return; }
      // Blow by blow it glides to the next mark. The next piece begins at the left end again.
      draw(share < at ? share : at + (share - at) * Math.min(1, dt * 16));
    },
    end() { shut(true); },
    drop() { shut(false); },
  };
}
