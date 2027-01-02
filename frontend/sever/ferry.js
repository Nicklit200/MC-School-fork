// With a full backpack he does not give up while he works by himself, see advanceAuto() in game.js: he carries what he has gathered to what he has
// come on, puts it into its box and goes on where he was. First what he keeps, rules without a screen, so that tests can cover them, then the way
// there and back.
import { came } from "./cycle.js";
import { ITEMS } from "./data.js";
import { FIELD, lit as lit12 } from "./flight.js";
import { jammed } from "./gunmods.js";
import { leftOf, slotCount } from "./inventory.js";
import { MALL, lit as lit8 } from "./mall.js";
import { TOOLS, worth } from "./pack.js";
import { rareOf } from "./rarity.js";
import { held, isLoot, putAll } from "./stock.js";
import { OBJECT, lit as lit7 } from "./vault.js";

// ---------- what he keeps ----------
// As long as the generator of a place does not run he keeps his petrol: without any the mark leads him to where it stood, and there is none any more.
const LIT = { [OBJECT]: lit7, [MALL]: lit8, [FIELD]: lit12 }, dark = (s) => !!LIT[s.zone] && !LIT[s.zone](s);
// All his tools, what opens a door, and of everything he had taken along for himself as much as that was. Of the weapons he has found only what is
// better than his own, and a gun also when it is a rarer one: the one that is good for most hits and the strongest are not always the same. He always
// has something that heals, something to eat and something to drink. Everything else goes.
export function keeps(s) {
  const left = { ...s.took }, own = new Set(), bag = s.bag.slice(0, slotCount(s)).filter(Boolean), keep = (o) => { own.add(o); left[o.k] = (left[o.k] || 0) - o.n; };
  for (const o of held(s)) left[o.k] = (left[o.k] || 0) - o.n;
  for (const o of bag) if (TOOLS.includes(o.k) || ITEMS[o.k].carry || (!isLoot(o.k) && left[o.k] > 0)) keep(o);
  // good: how good a thing is for something, 0: not at all. more: only the best one will do, else he is content with what he has.
  const most = (good, more) => {
    const has = Math.max(0, ...[...Object.values(s.gear), ...own].map((o) => (o && good(o)) || 0)), best = bag.reduce((a, o) => (good(o) > (a ? good(a) : has) ? o : a), null);
    if (best && (more || !has)) keep(best);
  }, arm = (slot, good) => most((o) => (ITEMS[o.k].slot === slot ? good(o) : 0), true);
  arm("weapon", (o) => worth(s, o));
  arm("gun", (o) => worth(s, o));
  // One that is nearly used up counts for less, and one that has jammed for nothing: it waits in the box until he is at his bench.
  arm("gun", (o) => (jammed(o) ? 0 : rareOf(o.k) + (leftOf(o) > 0.35 ? 0.5 : 0)));
  arm("knife", (o) => o.w || 1);
  most(({ k }) => (ITEMS[k].quick ? ITEMS[k].hp : 0));
  most(({ k }) => (ITEMS[k].hp < 0 ? 0 : ITEMS[k].food || 0));
  most(({ k }) => ITEMS[k].water || 0);
  if (dark(s)) most(({ k }) => +(k === "fuel"));
  return (o) => own.has(o);
}
// His backpack as it would be then, or nothing if that would not change it. Nothing is moved by this.
export function lighter(s, list) {
  const copy = (l) => l.map((o) => o && { ...o }), t = { ...s, bag: copy(s.bag) }, was = JSON.stringify(t.bag);
  putAll(t, copy(list), keeps(t));
  return JSON.stringify(t.bag) === was ? null : t.bag.slice(0, slotCount(s));
}

// ---------- the way there and back ----------
const { abs, atan2, hypot, max, min, sign } = Math, gap = (a, b) => hypot(a.x - b.x, a.z - b.z);
// In words: to what he goes, beside what somebody stands, into what he puts it, and where it lies then.
const WORDS = {
  bike: { to: "велосипеду", at: "велосипеда", into: "багажник", lies: "багажнике" },
  moto: { to: "мотоциклу", at: "мотоцикла", into: "сумки", lies: "сумках" },
  grom: { to: "«Грому»", at: "«Грома»", into: "багажник", lies: "багажнике" },
};
// So long he stands at it. So near to the end of a flight of stairs he may step onto it.
export const LONG = 0.8;
const NEAR = 1;

// g: what it needs of the game, see game.js. shuns(o): does somebody stand there whom he had better leave alone?
export function createFerry(g) {
  const { s } = g, level = () => s.l || 0, kind = () => (s.zone && came(s)) || "", box = () => { const k = kind(); return k === "grom" ? g.cars.trunk() : k ? g.saddle.trunk(k) : null; };
  // now: "out" on his way to the box, "home" on his way back from there. to: the end of this stretch of the way. back: the flights of stairs he has
  // come over, or the lift, each with the end on his side and the one he came down to. Over them he goes back to where he was.
  let now = "", to = null, back = [];
  function end() { now = ""; to = null; back = []; return false; }
  // Is this beside him, or at the end of a way of his, and no wall between?
  const beside = (p, q = s) => gap(p, q) < NEAR && !g.world.place?.parted(p, q, level());
  const leads = (p) => beside(p, g.wayTo({ x: p.x, z: p.z, l: level() }).at(-1));
  // One stretch of the way, as far as q, and what he does there. False: twice already he has got no further on this storey, see passBy() in game.js.
  function walk(q, then) {
    if (to?.on !== level()) to = { t: "spot", on: level(), r: -0.78, size: 1, vain: 0 };
    if (to.vain > 1) return false;
    g.walkTo(Object.assign(to, { x: q.x, z: q.z, l: q.l || 0 }), to);
    if (g.way) g.way.then = then;
    return true;
  }
  // At either end of the stairs there is nothing to be done.
  const rest = () => {};
  // Does nothing stand on these stairs? Half way up he changes from the lower storey to the other one, see step() in places.js.
  function clear({ a, b, x0, z0, x1, z1 }) {
    for (let t = 0; t <= 1; t += 0.05) for (const l of [a, b]) if ((l === a ? t < 0.6 : t > 0.4) && g.world.blocked(x0 + (x1 - x0) * t, z0 + (z1 - z0) * t, 0.24, "hero", l)) return false;
    return true;
  }
  // The stairs towards the ground that he can get to, with their two ends: free ones if there are any. In a town every house has its own. Before them
  // the lift, where one runs: whoever has come with it has doors before the stairs that are still shut.
  function stairs(b) {
    const lift = g.lift();
    if (lift && !lift[1].l && leads(lift[0])) return lift;
    const l = level(), n = l - sign(l), all = g.world.place.stairs.filter((f) => min(f.a, f.b) === min(l, n) && max(f.a, f.b) === max(l, n));
    const list = all.map((f) => { const [q, p] = g.world.ends(f, l); return { ends: [q, p], far: gap(q, s) + gap(p, b) + (clear(f) ? 0 : 1e3) }; });
    return list.sort((p, q) => p.far - q.far).find(({ ends: [q] }) => leads(q))?.ends;
  }
  // Behind it, or aside when something stands there or he has not got there before, never with a wall between. It may stand at the border with its box
  // beyond: so far he may go, see rim() in game.js.
  function stand(b) {
    const cut = (q) => { const w = g.world.between({ ...q, l: 0 }, { x: b.x, z: b.z, l: 0 }); return w && w.t !== "truck"; };
    const free = b.stand.filter((q) => max(abs(q.x), abs(q.z)) < g.world.edge + 1.1 && !g.world.blocked(q.x, q.z, 0.27, "hero", 0) && !cut(q));
    return free.find((q, i) => i >= min(to?.on === 0 ? to.vain : 0, free.length - 1) && leads(q));
  }
  const danger = () => "Рюкзак полон, у " + WORDS[kind()].at + " опасно";
  function carry() {
    const b = box(), l = level();
    if (!b) return end();
    if (g.shuns(b)) { g.stop(danger()); return true; }
    // First to the near end of these very stairs, then over them: the game itself only knows which ones are the nearest.
    const f = l ? stairs(b) : null, over = !!f && beside(f[0]), q = l ? f?.[+over] : stand(b);
    if (over) back = [...back.filter(([p]) => p.l !== l), f];
    if (over && f[0].deed) g.use(f[0]);
    else if (!q || !walk(q, l ? rest : lay)) g.stop("Рюкзак полон, к " + WORDS[kind()].to + " не пройти");
    return true;
  }
  // He stands at it: the lid goes up, and a moment later everything lies in it.
  function lay() {
    const b = box(), { into, lies } = WORDS[kind()] || {};
    if (!b) return;
    g.facing = atan2(b.x - s.x, b.z - s.z);
    if (b.open) b.open(); else g.play("crate");
    g.job = { o: to, t: 0, long: LONG, word: "Складываю в " + into, done() {
      now = "home";
      to = null;
      // He has filled it up himself in the meantime, see panel.js.
      if (!lighter(s, b.list)) return;
      putAll(s, b.list, keeps(s));
      g.play("drop");
      g.changed();
      g.say("Вещи в " + lies + ", собираю дальше");
    } };
  }
  function climb() {
    const l = level();
    while (back.at(-1)?.[0].l === l) back.pop();
    const f = back.at(-1), over = f?.[1].l === l && beside(f[1]);
    if (over && f[1].deed) { g.use(f[1]); return true; }
    return (f?.[1].l === l && walk(f[+!over], rest)) || end();
  }
  return {
    box, end,
    // True: he is under way with it, or back from there, and everything else waits.
    step: () => (now === "out" ? carry() : now === "home" && climb()),
    // His backpack when he comes back from there, or nothing when that would not help him, or when somebody is there.
    light() { const b = box(); return b && !g.shuns(b) ? lighter(s, b.list) : null; },
    // First he carries off what he has.
    go() {
      end();
      now = "out";
      carry();
      if (now) g.say("Рюкзак полон, иду к " + WORDS[kind()].to);
    },
    // Why he stops although not everything here is his yet.
    why() {
      if (g.shuns(box())) return danger();
      // With all the room in the world: would he get rid of more than one thing?
      const most = lighter(s, Array(99).fill(null)) || [];
      return most.filter((o) => !o).length > 1 ? "Рюкзак и " + WORDS[kind()].into + " полны" : "В рюкзаке только нужное, места нет";
    },
  };
}
