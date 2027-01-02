// What he does about the dead while he works by himself, see advanceAuto() in game.js. With an axe he is no hero: whoever has not noticed him
// he takes from behind, one after the other, from those who are too much for him he keeps away, he steps back from a blow, and when it gets
// dangerous he hands over while there is still time.
import { NEAR, ready } from "./stealth.js";
import { classOf } from "./haul.js";
import { guard, maxHp } from "./inventory.js";
import { quick, reach } from "./blows.js";

const { sin, cos, atan2, hypot, min, max, ceil } = Math, gap = (a, b) => hypot(a.x - b.x, a.z - b.z), turned = (a) => atan2(sin(a), cos(a));
// FAR: whom he reckons with. HUNT: so far he goes for somebody who knows nothing of him. SLIPS: this part of their blows still gets him when he
// steps back from them, and from the quick ones there is no stepping back. MOST:
// more than this part of his health he does not risk, EASY: and for so little of it he does not go down on his knees.
export const FAR = 7.5, HUNT = 12, SLIPS = 0.35, MOST = 0.5, EASY = 0.05;
// What a fight against all of these would cost him, by and large: how long he needs for one after the other, and what those who are still on
// their feet do to him meanwhile. blow, beat: what one of his takes off and how long it lasts, shell: out of a hundred so much never arrives.
export function cost(list, blow, beat, shell = 0) {
  let t = 0, sum = 0;
  const left = (f) => min(f.hp, f.spec.hp);
  for (const f of [...list].sort((a, b) => left(a) - left(b))) {
    t += ceil(left(f) / max(1, blow * (1 - (f.spec.armor || 0)))) * beat;
    sum += ((f.spec.hit * (1 - shell / 100)) / (f.spec.delay * 0.9)) * t * (quick(f) ? 1 : SLIPS);
  }
  return sum;
}

// g: what it needs of the game, see game.js. blow(), beat(): what he holds now, with all he has learnt.
export function createWary(g) {
  const { s } = g, fits = (f) => !f.spec.timid && !f.sleep && !g.hidden(f) && f.hp > 0;
  const price = (list) => cost(list, g.blow(), g.beat(), guard(s)) * (g.mate ? 0.5 : 1), awake = () => g.foes.filter((f) => fits(f) && f.alert && g.dist(f) < FAR && !(g.pressed(f) && g.dist(f) > g.reach() + 0.3));
  // Who stands so near to him that he would notice, or come along.
  const around = (f) => g.foes.filter((o) => fits(o) && gap(o, f) < 5 && (o.l || 0) === (f.l || 0)), feared = (f) => price(around(f)) > s.hp * MOST * 0.8;
  // Back, away from all of them, where there is room for it.
  function back(list) {
    if (g.way?.back) return;
    let x = 0, z = 0;
    for (const f of list) { const d = max(0.3, gap(f, s)); x += (s.x - f.x) / (d * d); z += (s.z - f.z) / (d * d); }
    const a = atan2(x, z);
    for (const u of [0, 0.5, -0.5, 1, -1, 1.5, -1.5]) for (const r of [2.8, 1.8]) { const to = { x: s.x + sin(a + u) * r, z: s.z + cos(a + u) * r, l: s.l || 0 }; if (!g.world.blocked(to.x, to.z, 0.3, "hero", to.l) && g.straight(s, to, 0.25)) { g.walkTo(to); if (g.way) g.way.back = true; return; } }
  }
  function fight(list) {
    const f = list.reduce((a, o) => (g.dist(o) < g.dist(a) ? o : a)), d = g.dist(f);
    if (g.sneaking) g.setSneak(false);
    // Whoever follows him he goes for, rather than have him at his back all the time. Is there no getting at him he lets him be until he is near.
    if (d > 4.2 && !g.way?.back && g.time - (f.met ??= g.time) > 8) return false;
    // The blow has begun: now nobody can take it back any more, and right after it is the moment. As long as somebody only takes aim he lets
    // him come, unless that one stands on his toes already. From a quick one nobody gets away like that: against him only blow after blow helps.
    const close = list.filter((o) => !quick(o) && g.dist(o) < reach(o.spec) + 1.2), begun = close.some((o) => o.act > 0 && o.act < 0.5), aims = close.filter((o) => !o.act && o.aim > 0);
    if (begun || aims.some((o) => g.dist(o) < 1.6 * o.spec.size)) { if (!g.swings) back(list); return true; }
    if (aims.length) { g.way = null; return true; }
    if (g.way?.back) g.way = null;
    if (d <= g.reach() + 0.3) { g.way = null; g.attack(); } else if (!(g.way?.o === f)) g.walkTo(f, f);
    return true;
  }
  // From behind, in an arc that keeps out of his eyes. Returns whether there is somebody he can take like that.
  function hunt() {
    const f = g.mate ? null : g.foes.filter((o) => fits(o) && !o.alert && !o.spec.animal && !o.siege && g.dist(o) < HUNT && classOf(o.spec) === 0 && around(o).filter((q) => q !== o && gap(q, o) < NEAR + 0.3).length < 1 && !(o.vain > g.time) && price([o]) > s.hp * EASY).sort((a, b) => g.dist(a) - g.dist(b))[0];
    if (!f) { if (g.sneaking) g.setSneak(false); return false; }
    if (g.sneaking === false) { g.setSneak(true); f.since1 = g.time; }
    // He cannot get at him: he leaves him alone for a while.
    if (g.time - (f.since1 ?? (f.since1 = g.time)) > 16) { f.vain = g.time + 40; f.since1 = undefined; return false; }
    if (g.prey() === f) { g.way = null; g.attack(); return true; }
    if (g.way?.hunt === f && g.way.age < 0.35) return true;
    const side = turned(atan2(s.x - f.x, s.z - f.z) - f.dir), d = g.dist(f), at = (a, r) => ({ x: f.x + sin(a) * r, z: f.z + cos(a) * r, l: f.l || 0 }), turn = side > 0 ? 0.7 : -0.7;
    // Behind him already: straight up to him. Else around him, and only on a way that does not lead through before his eyes.
    const dark = () => !!g.way && g.way.list.every((p) => gap(p, f) > f.spec.sight * 0.45 + 0.4 || cos(atan2(p.x - f.x, p.z - f.z) - f.dir) < 0.45);
    if (Math.abs(side) > 1.9 || (ready(f, s) && d < 2.6)) g.walkTo(at(f.dir + 3.14, 1.3));
    else if (![turn, -turn].some((k) => { g.walkTo(at(f.dir + side + k, max(4.4, min(d, 5.4)))); return dark(); })) { f.vain = g.time + 20; g.way = null; return false; }
    if (g.way) g.way.hunt = f;
    return true;
  }
  return {
    // True: he has to do with them now, and everything else waits.
    step() {
      const list = awake(), near = list.filter((f) => g.dist(f) < 4.2);
      if (list.length) {
        // Nothing left to heal him with, and they strike hard: from here on he needs his own hands.
        if (near.length && s.hp < maxHp(s) * 0.4) { if (g.cure()) g.heal(); else if (s.hp < maxHp(s) * 0.3) { g.stop("Мало здоровья: бейте и уходите сами"); return true; } }
        if (near.length && !g.yields()) { g.stop("Рядом зомби: держите кнопку удара"); return true; }
        // A single one of the many he takes on rather than let him have his back.
        if (price(list) > s.hp * (list.length === 1 && classOf(list[0].spec) === 0 ? 0.9 : MOST)) { g.stop("Слишком опасно: дальше сами"); return true; }
        return fight(list);
      }
      if (g.busy) return false;
      return hunt();
    },
    // What lies beside somebody he had better leave alone, he leaves alone.
    shuns: (o) => g.foes.some((f) => fits(f) && gap(f, o) < 6 && feared(f)),
  };
}
