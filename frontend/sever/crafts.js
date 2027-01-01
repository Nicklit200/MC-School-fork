// He smelts, saws and weaves himself, through his own eyes: the one door to these games. open(t): the station in the yard. One log, one crucible
// or one picture on the loom stands for the whole order: how well he does it decides how many come out of it, see yieldOf() in labor.js. What he makes is his at once,
// piece by piece, and what the rest of the game has to hear of it is told when he has gone.
// The eyes, the hands and the thumb: handiwork.js, the furnace: foundry.js and melt.js, the saw: sawing.js and rip.js,
// the loom: weaving.js and weave.js.
import { tempo } from "./deeds.js";
import { createHandiwork } from "./handiwork.js";
import * as labor from "./labor.js";
import { foundry } from "./foundry.js";
import { sawing } from "./sawing.js";
import { more } from "./sets.js";
import { brisk } from "./skills.js";
import { clean, counted, mastered, paceOf, timesOf } from "./table.js";
import { weaving } from "./weaving.js";

// Where he stands: the wing, the one thing in it that the deed takes apart, and the deed. top: how many looks that wing has, sun: where it stands.
const FURNACE = { id: "smeltery", only: "furnace", deed: foundry }, SAW = { id: "carpentry", only: "sawtable", deed: sawing }, LOOM = { id: "tailor", only: "loom", deed: weaving, top: 3, sun: [-78, 21, -78, 21] };
const SHOP = { furnace: FURNACE, smeltery: FURNACE, saw: SAW, sawmill: SAW, loom: LOOM };
// So long the coals stay hot. So often he has done it until nothing is written there any more, and until he does it in his sleep.
const HOT = 90, READS = 2, DEFT = 4;

// g: what handiwork.js wants, and fail(text), say(text), nowhere(), made(k, n): counts as his work, after({ t, k, n, top, spent, end, goes, sure, line, lost }), and
// alone(t): this device cannot show it, so it is made as it was before there was a game for it. keep(): writes the game down.
export function createCrafts(g) {
  const { s } = g, warm = {}, eyes = createHandiwork({ ...g, flow(dt) { s.time += dt; spent += dt; } });
  let spent = 0, broken = false, fresh = false;
  // What his hands know is there at once: all that is left of it, and as good as his clean work.
  function swift(t, k) {
    let n = 0, top = 0, end = "";
    while (labor.mineOf(s, t) && labor.fits(s, k)) { const r = labor.piece(s, t); end = r.end; for (const v of r.got) if (v.top) top += v.n; else n += v.n; if (!r.got.length) break; }
    for (let lots = n / labor.batch(k), i = labor.yieldOf(lots, 1) - lots; i > 0; i--) n += labor.gift(s, k).n;
    if (n) { g.made(k, n); counted(s, labor.knack(t, k)); }
    return { n, top, end };
  }
  function open(t) {
    const q = labor.mineOf(s, t), shop = SHOP[t];
    if (eyes.on || !shop || !q || !labor.played(t, q.k)) return false;
    const { k } = q, key = "go:" + shop.id, hand = labor.knack(t, k);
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
      t, k, all, nth: timesOf(s, hand), first: !(s.count["by:" + k] > 0), talk: goes < READS || !(s.count["by:" + k] > 0), deft: goes >= DEFT, hot: s.time - (warm[t] ?? -HOT) < HOT,
      // With every time everything goes faster, as at the table.
      brief: (1 - brisk(s)) / paceOf(s, hand),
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
        // Work without a mistake, or with a small one, see table.js.
        if (skill >= 0) clean(s, hand);
        s.count[key] = goes + 1; counted(s, hand); warm[t] = s.time; sure = mastered(s, hand); fresh = true;
        return { good: laid - had[0], bad: lost - had[1], more: won - had[2], third: third - had[3], line };
      },
    };
    broken = true;
    tempo.of = paceOf(s, hand);
    const ok = eyes.open(shop.id, Math.min(shop.top || 2, Math.max(1, s.estate?.[shop.id] || 1)), {
      script: { shift: true, room: { only: [shop.only] }, sun: shop.sun || [96, 12, 96, 12], from: 0.55, deeds: { job: (k2) => shop.deed(k2, job) }, rounds: [{ do: [["job"]] }] },
      done: () => {
        tempo.of = 1;
        if (broken) return;
        // A picture nobody has finished is no cloth: the grass for it lies on the shelves again.
        if (shop === LOOM && labor.mineOf(s, t)) labor.drop(s, t);
        g.after({ t, k, n, top, spent, end, sure, line, lost, goes: s.count[key] || 0 });
      },
    });
    broken = false;
    if (!ok) { tempo.of = 1; g.alone(t); }
    return ok;
  }
  return { open, get on() { return eyes.on; }, get now() { return eyes.now; }, 
    // What is ready is written down in the same picture: the page may go away without a word.
    frame(dt) { eyes.frame(dt); if (fresh) { fresh = false; g.keep?.(); } }, close: () => eyes.close() };
}
