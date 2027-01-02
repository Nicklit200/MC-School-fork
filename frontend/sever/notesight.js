// What goes along with a spoken note, see note.js: where he was, what was open and what stood there, how it was with his hero, and a
// picture of the glass. So whoever listens to him sees what he means by "this" and "here".
import { current, howFar, level, maxHp } from "./inventory.js";
import { spotOf } from "./atlas.js";
import { CHAPTERS, ZONES } from "./data.js";
import { parts } from "./open.js";

const MOST = 24 * 1024, WORDS = 1500, WIDE = 640;
// Whatever fills the glass, the topmost first. With none of them he stands in the yard or on a map.
const SCENES = { run: "#run", table: "#table", hands: "#hands", crafts: "#hands", rig: "#rig", base: "#base", window: "#overlay" };
// The name of what is open: a window goes by its own name, everything else by its scene.
export const scene = (g = {}) => (g.run ? "run" : g.scene || g.mode || (g.placing ? "placing" : "world"));

// What can be read there, without the gaps of the layout.
function words(g) {
  const at = g.run ? "run" : g.scene || (g.mode ? "window" : ""), root = document.querySelector(SCENES[at] || "#hud") || document.body;
  const said = document.querySelector("#toast.on"), text = (e) => (e?.innerText ?? e?.textContent ?? "").replace(/\s+/g, " ").trim();
  return [text(root), text(said)].filter(Boolean).join(" | ").slice(0, WORDS);
}
const thing = (o) => (o ? { k: o.k, ...(o.n > 1 && { n: o.n }), ...(o.w !== undefined && { w: Math.round(o.w) }), ...(o.mods && { mods: o.mods }), ...(o.fix && { fix: o.fix }) } : null);

// What the browser has to measure out first: the words on the glass and its edges. Asked a moment after all the rest, so that it does not
// fall into the same picture.
export function read(g = {}) {
  const css = getComputedStyle(document.documentElement);
  return { insets: ["--st", "--sr", "--sb", "--sl"].map((n) => parseFloat(css.getPropertyValue(n)) || 0), text: words(g) };
}
// g: what the game says of itself, see now() in game.js. Nothing in here may keep him from being heard: what cannot be told is left out.
export function tale(g = {}) {
  const out = { build: parts().map((v) => v.split("/").pop()), glass: [innerWidth, innerHeight, +(devicePixelRatio || 1).toFixed(2)], since: Math.round(performance.now() / 1000), agent: navigator.userAgent.slice(0, 200) };
  const tell = (f) => { try { Object.assign(out, f()); } catch (e) { out.missing = [...(out.missing || []), String(e?.message || e).slice(0, 120)].slice(0, 5); } };
  const s = g.s, round = (v) => Math.round((v || 0) * 10) / 10;
  // what: the thing that is on the table or on the stand, the part of the house he looks at.
  tell(() => ({ open: scene(g), ...(g.what && { what: g.what }) }));
  if (s) {
    tell(() => ({ place: (spotOf(s.spot) || ZONES[s.zone] || {}).name || "", zone: s.zone }));
    tell(() => { const c = current(s); return { story: { step: s.step, title: CHAPTERS[c?.chapter]?.title || "", tasks: (c?.tasks || []).map((t) => (t.text || t.goal || t.key) + " " + howFar(s, t)), track: s.track || "" } }; });
    tell(() => ({ hero: { x: round(s.x), z: round(s.z), floor: s.l || 0, hp: Math.ceil(s.hp), of: maxHp(s), level: level(s).l, food: Math.round(s.food), water: Math.round(s.water) } }));
    // What he holds, what he wears, what he sits on.
    tell(() => ({ gear: Object.fromEntries(Object.entries(s.gear || {}).filter(([, o]) => o).map(([k, o]) => [k, thing(o)])), rides: s.riding || "" }));
  }
  if (g.run) tell(() => ({ run: { road: g.run.road, by: g.run.by, m: Math.round(g.run.m), hp: Math.round(g.run.hp), back: !!g.run.back } }));
  return out;
}
// What is known only when he has finished. trail: every window and scene he has come through while he spoke, with the second.
// The server takes so much and no more: then the longest part goes, until the rest fits.
export function finish(tale, { errors = [], fps = 0, trail = [] } = {}) {
  const out = { ...tale, fps, ...(trail.length > 1 && { trail: trail.slice(-40) }), ...(errors.length && { errors: errors.slice(-5) }) };
  const size = (v) => new TextEncoder().encode(JSON.stringify(v) ?? "").length;
  while (size(out) > MOST) delete out[Object.keys(out).sort((a, b) => size(out[b]) - size(out[a]))[0]];
  return out;
}

// A picture of the glass. The game draws and then its canvas is empty again, so this waits for the next time it has drawn: whoever asks
// between two pictures comes right after the game in the same one. Behind a window the world is not drawn (only the big map is a world
// of its own), there only what the window shows on canvases is seen, and where it has none there is no picture: its words say it.
// wait: a phone that stutters may need a second for its next picture. It is made while he speaks, so nobody waits for it.
export const picture = (g, wait = 1500) => new Promise((done) => {
  const late = setTimeout(done, wait, null);
  requestAnimationFrame(() => {
    clearTimeout(late);
    try {
      const W = innerWidth, H = innerHeight, k = WIDE / Math.max(W, H), small = document.createElement("canvas"), c = small.getContext("2d", { willReadFrequently: true });
      small.width = Math.round(W * k); small.height = Math.round(H * k);
      const world = !g?.mode || g.mode === "map" ? document.querySelector("body > canvas") : null;
      if (world?.width) c.drawImage(world, 0, 0, small.width, small.height);
      let drawn = c.getImageData(small.width >> 1, small.height >> 1, 1, 1).data[3] > 0;
      for (const e of document.querySelectorAll("#overlay:not([hidden]) canvas")) {
        const r = e.getBoundingClientRect();
        if (r.width < 60 || r.height < 60) continue;
        c.drawImage(e, r.left * k, r.top * k, r.width * k, r.height * k);
        drawn = true;
      }
      if (!drawn) return done(null);
      // What is clear in it would be black in a JPEG.
      c.globalCompositeOperation = "destination-over";
      c.fillStyle = "#22302d";
      c.fillRect(0, 0, small.width, small.height);
      small.toBlob(done, "image/jpeg", 0.6);
    } catch { done(null); }
  });
});
