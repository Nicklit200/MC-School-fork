// He smelts, saws, weaves, cooks and roasts himself, through his own eyes: the one door to these games. open(t): the station in the yard, or his stove, open("fire", n): so many pieces of meat over the
// campfire. One log, one crucible, one picture on the loom, one pan, one piece of meat stands for the whole order: how well he does it decides how many come out of it, see yieldOf() in labor.js. What he makes is his at once,
// and what the rest of the game has to hear of it is told when he has gone.
// The eyes, the hands and the thumb: handiwork.js, the furnace: foundry.js and melt.js, the saw: sawing.js and rip.js, the loom: weaving.js and weave.js, the fire: roasting.js and sear.js, the stove: cooking.js.
import * as pit from "./campfire.js";
import { cooking } from "./cooking.js";
import { tempo } from "./deeds.js";
import { createHandiwork } from "./handiwork.js";
import * as labor from "./labor.js";
import { foundry } from "./foundry.js";
import { roomOf } from "./kitchen.js";
import { FAR, openair } from "./openair.js";
import { roasting } from "./roasting.js";
import { sawing } from "./sawing.js";
import { more } from "./sets.js";
import { brisk } from "./skills.js";
import { clean, counted, mastered, paceOf, timesOf } from "./table.js";
import { weaving } from "./weaving.js";

// Where he stands: the wing, the one thing in it that the deed takes apart, and the deed. top: how many looks that wing has, sun: where it stands, from: the hour of the day. His stove is in the hall until
// he has a kitchen: at says where. whole: what he has not finished lies on the shelves again, as if he had never begun.
const FURNACE = { id: "smeltery", only: "furnace", deed: foundry }, SAW = { id: "carpentry", only: "sawtable", deed: sawing }, LOOM = { id: "tailor", only: "loom", deed: weaving, top: 3, sun: [-78, 21, -78, 21], whole: true }, STOVE = { id: "kitchen", only: "table", deed: cooking, at: roomOf, sun: [96, 22, 96, 22], from: 0.72, whole: true };
const SHOP = { furnace: FURNACE, smeltery: FURNACE, saw: SAW, sawmill: SAW, loom: LOOM, stove: STOVE };
// The fire in the yard, and the way he looks over it at home: to his house. In a camp he looks at the tents, and elsewhere he sits where he stood.
const FIRE = "fire", MEAT = "roast", HOME = -0.47;
// So long the coals stay hot. So often he has done it until nothing is written there any more, and until he does it in his sleep.
const HOT = 90, READS = 2, DEFT = 4;
// Somebody has seen him while he sits in a camp.
const COMING = "Сюда кто-то идёт";
// The two lamps of a place that are nearest to its fire, without the glow of the fire itself.
const lanterns = (all, o) => all.filter((q) => q !== o.lamp).map((q) => [Math.hypot(q.x - o.x, q.z - o.z), q]).filter(([d]) => d < 8).sort((a, b) => a[0] - b[0]).slice(0, 2).map(([, q]) => q);

// g: what handiwork.js wants, and fail(text), say(text), nowhere(), made(k, n): counts as his work, after({ t, k, n, top, spent, end, goes, sure, line, lost }), and
// alone(t, n): this device cannot show it, so it is made as it was before there was a game for it. keep(): writes the game down. lay(k, n): what he has no room for out there. At home the
// yard waits for him. Out there everything goes on around him: live(dt), false when he has to be in it again at once, and peril(): 1 somebody is coming, 2 he is here.
export function createCrafts(g) {
  const { s } = g, warm = {}, eyes = createHandiwork({ ...g, threat: () => g.threat?.() || (out && g.peril() > 1), flow(dt) {
    if (!out) { s.time += dt; spent += dt; return; }
    pit.tend(s);
    if (!g.live(dt)) return eyes.drop();
    const near = g.peril();
    if (near > seen) eyes.now?.k.line(COMING);
    seen = near;
    return true;
  } });
  let spent = 0, broken = false, fresh = false, out = false, seen = 0;
  // What his hands know of it by now. goes: so often he has done it. hand: under this name they know it, see knack() in labor.js. With every time everything goes faster, as at the table.
  const trained = (t, k, goes, hand = k) => ({ t, k, nth: timesOf(s, hand), first: !(s.count["by:" + k] > 0), talk: goes < READS || !(s.count["by:" + k] > 0), deft: goes >= DEFT, hot: s.time - (warm[t] ?? -HOT) < HOT, brief: (1 - brisk(s)) / paceOf(s, hand) });
  // He has done it once more. Work without a mistake, or with a small one, see table.js.
  function learns(t, k, key, skill) { if (skill >= 0) clean(s, k); s.count[key] = (s.count[key] || 0) + 1; counted(s, k); warm[t] = s.time; fresh = true; return mastered(s, k); }
  // Shows it to him. over(): he is through, or has gone. alone(): it cannot be shown.
  function shows(id, level, k, script, over, alone) {
    broken = true;
    tempo.of = paceOf(s, k);
    const ok = eyes.open(id, level, { script: { shift: true, rounds: [{ do: [["job"]] }], ...script }, done: () => { tempo.of = 1; if (!broken) over(); } });
    broken = false;
    if (!ok) { tempo.of = 1; alone(); }
    return ok;
  }
  // What his hands know is there at once: all that is left of it, and exactly that. More than he has asked for only comes out of work he does himself.
  function swift(t, k) {
    let n = 0, top = 0, end = "";
    while (labor.mineOf(s, t) && labor.fits(s, k)) { const r = labor.piece(s, t); end = r.end; for (const v of r.got) if (v.top) top += v.n; else n += v.n; if (!r.got.length) break; }
    if (n) { g.made(k, n); counted(s, labor.knack(t, k)); }
    return { n, top, end };
  }
  function open(t, many = 1) {
    if (t === FIRE) return grill(many);
    const q = labor.mineOf(s, t), shop = SHOP[t];
    if (eyes.on || !shop || !q || !labor.played(t, q.k)) return false;
    // Every dish is a thing of its own, and he is told what to do with it twice.
    const { k } = q, key = "go:" + (shop === STOVE ? k : shop.id), hand = labor.knack(t, k), [room, level] = shop.at?.(s) || [shop.id, Math.min(shop.top || 2, Math.max(1, s.estate?.[shop.id] || 1))];
    if (!labor.reach(s, t)) { labor.piece(s, t); g.fail("Материал кончился"); return false; }
    if (!labor.fits(s, k)) { g.play("full"); g.say(g.nowhere()); return false; }
    if (mastered(s, hand)) { g.after({ t, k, ...swift(t, k), spent: 0, goes: 0 }); return true; }
    // all: so many of it there is material for, third: what the loom gets out of it besides, laid: so many of them are his by now, lost: so many are spoilt, won: so many he has got on top.
    const all = labor.reach(s, t), goes = s.count[key] || 0, due = t === "loom" ? more(s, k, all, true) : 0;
    let n = 0, end = "", top = 0, sure = false, line = "", laid = 0, lost = 0, won = 0, third = 0;
    spent = 0;
    // top: what his trained hand has got out of it besides, it is no work of his.
    const credit = (v) => { fresh = true; if (v.third) third += v.n; if (v.top) { top += v.n; return; } n += v.n; g.made(v.k, v.n); s.count["by:" + v.k] = (s.count["by:" + v.k] || 0) + v.n; };
    const job = {
      ...trained(t, k, goes, hand), all,
      // Is there one more to be won, and so many of the order are gone when so much of it went wrong.
      prize: labor.yieldOf(all, 1) > all, costs: (skill) => Math.max(0, all - labor.yieldOf(all, skill)),
      // One of them, good or spoilt. Somebody may have taken the material from the shelves meanwhile: then there is none.
      piece(good = true) {
        const q = labor.mineOf(s, t), was = q?.done;
        if (!q) return false;
        const r = labor.piece(s, t, good);
        end = r.end; fresh = true; r.got.forEach(credit);
        if (q.done === was) return false;
        if (good) laid++; else lost++;
        return true;
      },
      gift() { credit(labor.gift(s, k)); won++; },
      // He is through with what he does himself, and the rest of the order comes out as well as that: so many good ones, spoilt ones, and more
      // than he has ordered. All of it is his before it is shown, he may leave at any moment. skill: see yieldOf(). line: what he reads.
      rest(skill) {
        // What is his by now nobody takes away again.
        const got = Math.max(laid, labor.yieldOf(all, skill)), had = [laid, lost, won, third];
        while (laid < Math.min(got, all) && job.piece());
        while (lost < all - got && job.piece(false));
        if (laid + lost === all) { while (won < got - all) job.gift(); line = labor.verdict(k, all + due, got + third, skill); }
        sure = learns(t, hand, key, skill);
        return { good: laid - had[0], bad: lost - had[1], more: won - had[2], third: third - had[3], line };
      },
    };
    return shows(room, level, hand, { room: { only: [shop.only] }, sun: shop.sun || [96, 12, 96, 12], from: shop.from || 0.55, deeds: { job: (k2) => shop.deed(k2, job) } },
      // A picture nobody has finished is no cloth, and raw eggs are no dish: what it was to be made of lies on the shelves again.
      () => { if (shop.whole && labor.mineOf(s, t)) labor.drop(s, t); g.after({ t, k, n, top, spent, end, sure, line, lost, goes: s.count[key] || 0 }); }, () => g.alone(t));
  }
  // The fire is no station: nothing lies there before he begins, and until he takes his piece off the iron nothing of it is used up, see campfire.js. So he may leave before that,
  // and has lost nothing. many: so many pieces he wants.
  function grill(many) {
    const t = FIRE, k = MEAT, key = "go:campfire", all = Math.min(Math.floor(many), pit.most(s)), goes = s.count[key] || 0, o = g.world?.()?.objects?.find((v) => v.t === FIRE);
    if (eyes.on || !(all >= 1)) return false;
    if (!pit.fits(s, all)) { g.play("full"); g.say(g.nowhere()); return false; }
    const makes = (got) => { const n = pit.serve(s, all, got, (rest) => g.lay?.(k, rest)); if (n) { fresh = true; g.made(k, n); } return n; };
    if (mastered(s, k)) { const n = makes(all); counted(s, k); g.after({ t, k, n, top: 0, spent: 0, end: "", goes: 0 }); return true; }
    let n = 0, sure = false, line = "", lost = 0;
    spent = 0;
    const job = {
      ...trained(t, k, goes), all, side: goes < READS || Math.random() < 0.5 ? -1 : 1,
      // He takes it off the fire: now all of it is his, before the cut shows how well it is done. As above. well: his hands have learned something from it. The first piece costs nothing, but
      // one that has gone to coal is no clean work for all that.
      rest(skill, well = skill >= 0) {
        const want = labor.yieldOf(all, skill);
        n = makes(want);
        if (n) { s.count["by:" + k] = (s.count["by:" + k] || 0) + n; line = labor.verdict(k, all, want, skill); }
        lost = Math.max(0, all - n); sure = learns(t, k, key, well ? skill : -1);
        return { good: Math.min(n, all), bad: lost, more: Math.max(0, n - all), line };
      },
    };
    if (!o) { g.alone(t, all); return false; }
    const world = g.world(), at = [o.x, o.g?.position.y || 0, o.z], not = [FIRE];
    // In a camp it is as light as it is there, the nearest lanterns burn, and the fire burns up as soon as he sits down.
    const place = o.camp ? { open: { at, turn: o.sits, not, far: FAR }, light: (scene) => openair(scene, world.mood, [o.x, o.z]), lamps: lanterns(world.place.W.lamps, o) } : { open: { at, turn: s.zone ? Math.atan2(s.x - o.x, s.z - o.z) : HOME, not }, sun: [0, 20, 0, 12], from: 0.94 };
    pit.tend(s);
    out = !!o.camp; seen = 0;
    return shows("campfire", 1, k, { ...place, deeds: { job: (k2) => roasting(k2, job) } },
      () => { out = false; g.after({ t, k, n, top: 0, spent, end: "", sure, line, lost, goes: s.count[key] || 0 }); }, () => { out = false; g.alone(t, all); });
  }
  return { open, get on() { return eyes.on; }, get now() { return eyes.now; },
    // What is ready is written down in the same picture: the page may go away without a word.
    frame(dt) { eyes.frame(dt); if (fresh) { fresh = false; g.keep?.(); } }, close: () => eyes.close() };
}
