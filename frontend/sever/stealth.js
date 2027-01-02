// Quiet work. Whoever goes crouched and has not been noticed takes one of the many with a single blow, from behind or from the side, and
// nobody hears it. First the rules, without a screen, so that tests can cover them: how much such a blow takes, whom it can take, from how
// near he is noticed, and how those stand and stroll who have noticed nothing. Then the small blade that says: now.
import { flank } from "./blows.js";
import { HEED } from "./den.js";
import { classOf } from "./haul.js";

const { sin, cos, atan2, hypot, min, max, random, round, ceil } = Math, turned = (a) => atan2(sin(a), cos(a));
// ---------- the blow ----------
// This part of his health it takes: from one of the many all of it, then from one who asks for care, from a strong one and from a boss.
// BARE: with nothing but his hands half of it. NEAR: whoever stands so near to him notices, nobody else. MORE: so much more he learns by
// it. LONG: how long it takes him, whatever he holds. DAZED: whoever survives it reels for so long.
export const SHARE = [1, 0.6, 1 / 3, 0.1], BARE = 0.5, NEAR = 1.5, MORE = 1.5, LONG = 0.5, DAZED = 1;
// lone: he keeps his post by himself and looks the other way, see sentry.js.
export const share = (f, bare = false, boss = !!f.spec.boss) => (f.spec.lone ? 1 : SHARE[boss ? 3 : classOf(f.spec)]) * (bare ? BARE : 1);
export const takes = (f, bare, boss) => max(1, ceil(f.spec.hp * share(f, bare, boss) - 1e-6));
// Can he be taken like this from there? o: who wants to. A deer runs from everybody, so with a deer it does not matter where he comes from.
export const ready = (f, o) => !f.alert && !f.act && !f.sleep && f.hp > 0 && !(f.stand < 1) && (!!f.spec.timid || flank(f, o));

// ---------- what they notice ----------
// From how near he is seen. Upright: from behind a little later. low: crouched, from before him at less than half of it, and from behind or
// from the side only by whoever he almost touches. Who is busy has his eyes on something else.
export const TOUCH = 1.15;
export function eyes(f, o, low) {
  const front = cos(atan2(o.x - f.x, o.z - f.z) - f.dir), far = f.spec.sight * (f.busy ? HEED : 1);
  return low ? (f.busy || front < 0.5 ? min(TOUCH, far * 0.2) : far * 0.45) : far * (f.busy || front < -0.15 ? 0.7 : 1);
}

// ---------- how they stand ----------
// Together are those who stand so near to each other. They look about the same way, more or less, and mostly away from where he comes
// from: in the first places nobody stands in a ring in which everybody sees what happens behind the back of the other.
export const KNOT = 4.5;
export function muster(list, from, dice = random) {
  const free = list.filter((f) => !f.spec.animal && !f.alert && !f.gaze && !f.lured && !f.siege && !f.post && !f.keeps), seen = new Set();
  for (const f of free) {
    if (seen.has(f)) continue;
    const knot = [f];
    seen.add(f);
    for (const a of knot) for (const b of free) if (!seen.has(b) && (a.l || 0) === (b.l || 0) && hypot(a.x - b.x, a.z - b.z) < KNOT) { seen.add(b); knot.push(b); }
    const x = knot.reduce((v, o) => v + o.x, 0) / knot.length, z = knot.reduce((v, o) => v + o.z, 0) / knot.length, way = dice() < 0.7 ? atan2(x - from[0], z - from[1]) + (dice() - 0.5) * 1.8 : dice() * 6.3;
    for (const o of knot) Object.assign(o, { watch: way + (dice() - 0.5) * 0.9, think: 3 + dice() * 5 }, { dir: way + (dice() - 0.5) * 0.9 });
  }
}
// Who has noticed nothing: he stands and looks, now and then he turns round, and sometimes he goes a few steps. TURN: in one second he
// turns so far, slowly enough that one can wait for it. Returns where he goes, or nothing.
export const TURN = 1.15, PAUSE = [3.5, 8], ROUND = 0.16, WALKS = 0.4;
export function stroll(f, dt, dice = random) {
  f.watch ??= f.dir;
  if ((f.think -= dt) < 0) {
    f.think = PAUSE[0] + dice() * (PAUSE[1] - PAUSE[0]);
    f.goal = null;
    const u = dice();
    if (u < WALKS) {
      const a = dice() * 6.3, r = f.guard ? 1.2 : 3.5;
      f.goal = { x: f.home.x + cos(a) * r, z: f.home.z + sin(a) * r };
      f.still = 0;
    } else f.look2 = f.watch + (u < WALKS + ROUND ? 3.14 : 0) + (dice() - 0.5) * 1.6;
  }
  const g = f.goal, l = g ? hypot(g.x - f.x, g.z - f.z) : 0, to = g ? atan2(g.x - f.x, g.z - f.z) : f.look2;
  // There he is, or something is in his way: he looks where he always looks.
  if (g && (l < 0.3 || f.still > 0.5)) { f.goal = null; f.look2 = f.guard ? f.watch : (f.watch = f.dir); return null; }
  if (to === undefined) return null;
  const off = turned(to - f.dir);
  f.dir += max(-TURN * dt, min(TURN * dt, off));
  return g && Math.abs(off) < 0.4 ? [(g.x - f.x) / l, (g.z - f.z) / l] : null;
}

// ---------- the sign ----------
// A dagger, pointing down, on the grid of 24 units like all the signs.
const DAGGER = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10.500 1.500h3v5.300h4v2.400h-11V6.800h4ZM9.500 10.400h5v6.400L12 23l-2.500-6.200Z"/></svg>';
export const HINT = "Пригнитесь и зайдите сзади: один удар";
// g: what it needs of the game, see game.js. reach(): how far what he would strike with goes, or 0: with that it cannot be done.
export function createStealth(g) {
  const { s } = g, el = document.createElement("i"), near = (f) => g.dist(f) <= g.reach() + f.spec.size * 0.45 - 0.12;
  el.id = "blade";
  el.innerHTML = DAGGER;
  el.hidden = true;
  g.host.append(el);
  let shown = null, look = 0;
  // Whom his next blow would take, or nobody.
  function prey() {
    if (!g.sneaking || g.busy || !g.reach()) return null;
    let best = null;
    for (const f of g.foes) if (ready(f, s) && near(f) && !g.hidden(f) && (!best || g.dist(f) < g.dist(best)) && !g.parted(f)) best = f;
    return best;
  }
  // The first time that somebody is near who knows nothing of him: one line at the button, and that glows until he has done it.
  function tell(dt) {
    if (s.count["once:sly"] || (look -= dt) > 0) return;
    look = 0.3;
    if (g.busy || g.fights || !s.count.kill || !g.reach()) return;
    if (!g.foes.some((f) => !f.spec.animal && !f.alert && !f.sleep && !g.hidden(f) && f.g.visible && g.dist(f) < 8.5 && g.dist(f) > 3 && g.onScreen(f) && !g.parted(f))) return;
    s.count["once:sly"] = 1;
    g.hint(HINT, 5);
  }
  return {
    prey,
    get shown() { return shown; },
    step(dt) { shown = prey(); tell(dt); g.button.classList.toggle("sly", !!shown); },
    // In every picture: over his head.
    show() {
      if (el.hidden !== !shown || (shown && !g.foes.includes(shown))) el.hidden = !shown || !g.foes.includes(shown);
      if (!el.hidden) g.project(el, shown.x, g.foot(shown) + (shown.spec.low || shown.spec.animal ? 1.45 : 2.2 * shown.spec.size) + 0.12 * Math.abs(sin(g.time * 3.2)), shown.z);
    },
    clear() { shown = null; el.hidden = true; g.button.classList.remove("sly"); },
  };
}
export const xpOf = (f) => round(f.spec.xp * (f.quiet ? MORE : 1));
