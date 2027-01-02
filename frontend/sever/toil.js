// How work at a station looks: the hero saws, hammers or turns the spanner while he stands at it, chips and sparks fly, and
// over every station with something under way hangs a small plate: the thing, how many of them are ready and a bar. Over the
// fire it runs on alone, what he has begun with his hands waits there until he comes back. How long it all takes: labor.js.
import { gesture, strokeOf, toolOf } from "./life.js";
import * as labor from "./labor.js";
import * as works from "./works.js";
import { ITEMS, forged } from "./data.js";
import { glyph } from "./icons.js";
import { due, left, part, span, titleOf } from "./site.js";

// What his hands do, by the station and by the thing.
const AT = { saw: "saw", sawmill: "saw", bench: "nail", loom: "sew", smithy: "nail", gunbench: "file", garage: "turn" };
const FOR = { powder: "stir", fuel: "stir", bigpack: "sew", armypack: "sew", pads: "sew", berets: "sew", chainsaw: "turn", cutter: "turn", blade: "file" };
export const moveOf = (t, k) => (forged(k) ? "nail" : FOR[k] || AT[t] || "nail");
// On a bench of steel it rings.
const METAL = (t, k) => forged(k) || t === "smithy" || t === "gunbench" || (t === "bench" && !["cutter"].includes(k));
// How high the plate hangs over the ground, and what is ready flies up from there.
export const HIGH = { furnace: 2.75, stove: 1.75, saw: 1.75, bench: 1.85, loom: 2.05, gunbench: 1.95, garage: 1.9, smeltery: 2.3, smithy: 2.1, sawmill: 2.2, site: 1.75 };
// So near he has to be to see a plate of his own, and one of a master.
const NEAR = 15, CLOSE = 8;

// g: what the game lends it. station(t): where it stands, spot(x, y, z): where that is on the screen, panes(): what stands there
// already on the left side, top(): the plate of the settlement, art(k): a small picture, dist(o), play, burst, floor().
export function createToil(g) {
  const { s } = g, plates = new Map(), host = document.createElement("div");
  host.id = "toils";
  // Under everything else: buttons, tasks and what flies up.
  document.getElementById("hud")?.prepend(host);
  let tool = null, at = null, w = 0, n = 0;

  // ---------- the hero at work ----------
  // Laid over the pose of somebody who just stands there. job: { o, t, k }, or nothing when he does not work.
  function pose(hero, job, dt) {
    const name = job ? moveOf(job.o.t, job.k) : "";
    if (tool && (tool.hero !== hero || tool.name !== name)) { tool.m?.removeFromParent(); tool = null; }
    if (!job) { at = null; w = 0; return; }
    if (at !== job) { at = job; n = 0; }
    w = Math.min(1, w + dt * 6);
    if (!tool) { const m = toolOf(name); if (m) { m.g = m.make(hero.hold); m.g.rotation.x = m.hang; } tool = { hero, name, m: m?.g || null }; }
    gesture(hero, name, job.t, w);
    const k = strokeOf(name), i = k ? Math.floor(job.t / k.every - k.at) : -1;
    if (!k || i <= n) return;
    n = i;
    if (k.pause(i)) return;
    const { x, z } = { x: s.x + Math.sin(g.facing) * 0.6, z: s.z + Math.cos(g.facing) * 0.6 }, y = g.floor() + 1.02;
    if (k.hit) return k.hit({ play: g.play, burst: g.burst }, { x, y: y - 0.2, z, loud: 1, near: true });
    const metal = name === "nail" && METAL(job.o.t, job.k);
    g.play(metal ? "anvil" : k.sound, name === "saw" ? 0.75 : metal ? 0.9 : 0.6);
    if (k.n) g.burst(x, y, z, metal ? k.metal : k.chips, k.n + 2, metal ? 0.9 : 0.6, metal ? 0.03 : k.size);
  }

  // ---------- the plates ----------
  // What hangs over a station: his own work first, then what its master has in his hands. Of a single thing it says the name.
  function plateOf(t, busy) {
    // A part of the house that is being built.
    if (t === "site") return { k: "site", art: glyph("craft"), cls: "his", text: titleOf(s.site), small: due(s) ? "готово" : span(left(s)), full: part(s) * 100, far: 60 };
    const q = labor.mineOf(s, t);
    if (q) {
      const fire = labor.burns(t, q), own = labor.ownOf(q.k), done = q.done * labor.batch(q.k), all = q.n * labor.batch(q.k);
      return { k: q.k, cls: (fire ? "fire" : busy ? "own" : "idle") + (q.full !== undefined ? " full" : ""), text: (fire || busy ? "" : "Начато" + (all > 1 ? ": " : "")) + (all > 1 ? done + " из " + all : fire || busy ? ITEMS[q.k].name : ""), small: q.full !== undefined ? "нет места" : fire || busy ? labor.secs(labor.rest(q, s)) : "", full: (100 * (q.done + q.t / own)) / q.n, far: NEAR };
    }
    const who = works.masterOf(t);
    if (!who || !works.active(s, t)) return null;
    const job = works.hands(s, who), all = job.n * labor.batch(job.k);
    return { k: job.k, cls: "his", text: job.keep ? "запас" : all > 1 ? job.done * labor.batch(job.k) + " из " + all : ITEMS[job.k].name, small: "", full: (100 * (job.done + job.now.t / job.now.all)) / job.n, far: CLOSE };
  }
  // In every picture. on: the plates can be seen now. job: what he works at himself.
  let clock = 0;
  function show(dt, on, job) {
    host.hidden = !on || !!s.zone;
    if (host.hidden) return;
    const slow = (clock -= dt) < 0;
    if (slow) {
      clock = 0.1;
      const seats = new Set([...labor.all(s).map(([t]) => t), ...Object.keys(s.orders || {}).map((w) => works.busyAt(s, w)).filter(Boolean), ...(s.site ? ["site"] : [])]);
      for (const [t, p] of plates) if (!seats.has(t)) { p.el.remove(); plates.delete(t); }
      for (const t of seats) {
        const o = g.station(t), v = o && plateOf(t, job?.o === o);
        let p = plates.get(t);
        if (!v || g.dist(o) > v.far) { if (p) { p.el.remove(); plates.delete(t); } continue; }
        if (!p || p.k !== v.k) {
          p?.el.remove();
          const el = document.createElement("div");
          el.innerHTML = (v.art || g.art(v.k)) + '<b></b><small></small><i class="line"><i></i></i>';
          host.append(el);
          plates.set(t, (p = { el, k: v.k, o, b: el.querySelector("b"), small: el.querySelector("small"), bar: el.querySelector(".line > i") }));
        }
        p.o = o;
        if (p.el.className !== "toil " + v.cls) p.el.className = "toil " + v.cls;
        if (p.b.textContent !== v.text) p.b.textContent = v.text;
        if (p.small.textContent !== v.small) p.small.textContent = v.small;
        p.bar.style.width = v.full.toFixed(1) + "%";
      }
    }
    for (const [t, p] of plates) {
      const at = p.o.desk || p.o, [x0, y0] = g.spot(at.x, 0.5, at.z);
      // As long as the station itself can be seen its plate stays in the picture, and beside his tasks.
      p.el.hidden = x0 < 0 || x0 > innerWidth || y0 < 0 || y0 > innerHeight;
      if (p.el.hidden) continue;
      if (slow || !p.w) { p.w = p.el.offsetWidth; p.h = p.el.offsetHeight; }
      let [x, y] = g.spot(at.x, at.high ?? HIGH[t] ?? 1.9, at.z);
      y = Math.max(p.h + 6, y);
      for (const b of g.panes()) if (y > b.top - 2 && y - p.h < b.bottom + 2) x = Math.max(x, b.right + p.w / 2 + 6);
      // Under the plate of the settlement, not over it.
      const b = g.top();
      if (b && y - p.h < b.bottom + 3 && x + p.w / 2 > b.left - 4 && x - p.w / 2 < b.right + 4) y = b.bottom + p.h + 4;
      p.el.style.transform = "translate(" + x.toFixed(1) + "px," + y.toFixed(1) + "px) translate(-50%,-100%)";
    }
  }
  return { pose, show, get plates() { return plates; } };
}
