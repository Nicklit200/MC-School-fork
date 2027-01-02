// With a full backpack he does not give up while he works by himself, see advanceAuto() in game.js: he carries what he has gathered to what he has
// come on, puts it into its box and goes on where he was. What goes into it and what he keeps: putAll() and keeps() in stock.js.
import { came } from "./cycle.js";
import { keeps, lighter, putAll } from "./stock.js";

const { abs, atan2, hypot, max, min, sign } = Math;
// In words: to what he goes, beside what somebody stands, into what he puts it, and where it lies then.
const WORDS = {
  bike: { to: "велосипеду", at: "велосипеда", into: "багажник", lies: "багажнике" },
  moto: { to: "мотоциклу", at: "мотоцикла", into: "сумки", lies: "сумках" },
  grom: { to: "«Грому»", at: "«Грома»", into: "багажник", lies: "багажнике" },
};
// So long he stands at it.
export const LONG = 0.8;

// g: what it needs of the game, see game.js. shuns(o): does somebody stand there whom he had better leave alone?
export function createFerry(g) {
  const { s } = g, kind = () => (s.zone && came(s)) || "", box = () => { const k = kind(); return k === "grom" ? g.cars.trunk() : k ? g.saddle.trunk(k) : null; };
  // to: his place at the box, back: the stairs he has come over, the last ones at the end. Over them he goes back to where he was.
  let to = null, back = [];
  const level = () => s.l || 0, leads = ({ x, z, l = 0 }) => [s, ...g.world.path(s, { x, z, l })].some((q) => hypot(q.x - x, q.z - z) < 1);
  // How often he has not got there, see passBy() in game.js. Over the stairs it goes stretch by stretch, and on every storey he begins anew.
  const failed = (o) => { if (o.from !== level()) Object.assign(o, { from: level(), vain: 0 }); return o.vain; };
  // One stretch of the way to o, as far as p. False: he has tried it twice.
  function walk(o, p, then) {
    if (failed(o) > 1) return false;
    g.walkTo(p, o);
    if (g.way) g.way.then = then;
    return true;
  }
  // The stairs towards the ground that he can get to. In a town every house has its own.
  function stairs() {
    const l = level(), n = l - sign(l), far = ([q]) => hypot(q.x - s.x, q.z - s.z), all = g.world.place.stairs.filter((f) => min(f.a, f.b) === min(l, n) && max(f.a, f.b) === max(l, n));
    return all.map((f) => g.world.ends(f, l)).sort((a, b) => far(a) - far(b)).find(([q]) => leads({ x: q.x, z: q.z, l }));
  }
  // Behind it, or aside when something stands there or he has not got there before. It may stand at the border with its box beyond: so far he may go,
  // see rim() in game.js.
  function stand(b) {
    const free = b.stand.filter((q) => max(abs(q.x), abs(q.z)) < g.world.edge + 1.1 && !g.world.blocked(q.x, q.z, 0.27, "hero", 0));
    return free.find((q, i) => i >= min(failed(to), free.length - 1) && leads(q));
  }
  function carry() {
    const b = box(), l = level();
    if (!b) return end();
    const ends = l ? stairs() : null, at = l ? ends?.[1] : stand(b);
    if (ends) back = [...back.filter((q) => q.l !== l), { ...ends[0], r: 0, size: 1 }];
    Object.assign(to, l ? b.stand[0] : at);
    if (!at || !walk(to, l ? at : to, lay)) g.stop("Рюкзак полон, к " + WORDS[kind()].to + " не пройти");
    return true;
  }
  // He stands at it: the lid goes up, and a moment later everything lies in it.
  function lay() {
    const b = box(), { into, lies } = WORDS[kind()] || {};
    if (!b) return;
    g.facing = atan2(b.x - s.x, b.z - s.z);
    if (b.open) b.open(); else g.play("crate");
    g.job = { o: to, t: 0, long: LONG, word: "Складываю в " + into, done() {
      to = null;
      putAll(s, b.list, keeps(s));
      g.play("drop");
      g.changed();
      g.say("Вещи в " + lies + ", собираю дальше");
    } };
  }
  function climb() {
    while (back.at(-1)?.l === level()) back.pop();
    const q = back.at(-1);
    if (q && walk(q, q, () => {})) return true;
    back = [];
    return false;
  }
  function end() { to = null; back = []; return false; }
  return {
    box, end,
    // True: he is under way with it, or back from there, and everything else waits.
    step: () => (to ? carry() : climb()),
    // His backpack when he comes back from there, or nothing when that would not help him, or when somebody is there.
    light() { const b = box(); return b && !g.shuns(b) ? lighter(s, b.list) : null; },
    // First he carries off what he has.
    go() {
      to = { t: "spot", x: 0, z: 0, l: 0, r: -0.78, size: 1 };
      back = [];
      carry();
      if (to) g.say("Рюкзак полон, иду к " + WORDS[kind()].to);
    },
    // Why he stops although not everything here is his yet.
    why() {
      const { at, into } = WORDS[kind()];
      return g.shuns(box()) ? "Рюкзак полон, у " + at + " опасно" : lighter(s, Array(99).fill(null)) ? "Рюкзак и " + into + " полны" : "В рюкзаке только нужное, места нет";
    },
  };
}
