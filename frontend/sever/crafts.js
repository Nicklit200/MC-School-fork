// He smelts and saws himself, through his own eyes: the one door to both games. open(t): the station in the yard. What he makes is his
// at once, piece by piece, see piece() in labor.js, and what the rest of the game has to hear of it is told when he has gone.
// The eyes, the hands and the thumb: handiwork.js, the furnace: foundry.js and melt.js, the saw: sawing.js and rip.js.
import { createHandiwork } from "./handiwork.js";
import * as labor from "./labor.js";
import { foundry } from "./foundry.js";
import { sawing } from "./sawing.js";
import { brisk } from "./skills.js";
import { CLEANS, clean, mastered } from "./table.js";

// Where he stands: the wing, the one thing in it that the deed takes apart, and the deed.
const FURNACE = { id: "smeltery", only: "furnace", deed: foundry }, SAW = { id: "carpentry", only: "sawtable", deed: sawing };
const SHOP = { furnace: FURNACE, smeltery: FURNACE, saw: SAW, sawmill: SAW };
// So long the coals stay hot. So often he has done it until nothing is written there any more, and until he does it in his sleep.
const HOT = 90, READS = 2, DEFT = 4;

// g: what handiwork.js wants, and fail(text), say(text), nowhere(), made(k, n): counts as his work, after({ t, k, n, spent, end, goes }), and
// alone(t): this device cannot show it, so it is made as it was before there was a game for it. keep(): writes the game down.
export function createCrafts(g) {
  const { s } = g, warm = {}, eyes = createHandiwork({ ...g, flow(dt) { s.time += dt; spent += dt; } });
  let spent = 0, broken = false, fresh = false;
  function open(t) {
    const q = labor.mineOf(s, t), shop = SHOP[t];
    if (eyes.on || !shop || !q || !labor.played(t, q.k)) return false;
    const { k } = q, key = "go:" + shop.id;
    if (!labor.reach(s, t)) { labor.piece(s, t); g.fail("Материал кончился"); return false; }
    if (!labor.fits(s, k)) { g.play("full"); g.say(g.nowhere()); return false; }
    // What he has done three times without a mistake goes on without him looking at it.
    if (mastered(s, k)) { g.alone(t); return true; }
    let n = 0, end = "", top = 0, sure = false;
    spent = 0;
    // top: what his trained hand has got out of it besides, it is no work of his.
    const credit = (v) => { n += v.n; if (v.top) { top += v.n; fresh = true; return; } fresh = true; g.made(v.k, v.n); s.count["by:" + v.k] = (s.count["by:" + v.k] || 0) + v.n; }, goes = s.count[key] || 0;
    const job = {
      t, k, first: !(s.count["by:" + k] > 0), talk: goes < READS || !(s.count["by:" + k] > 0), deft: goes >= DEFT, hot: s.time - (warm[t] ?? -HOT) < HOT, brief: 1 - brisk(s),
      // So many he can still make, and the same in words, as the plate over the station says it.
      // Once his hands know it he need not stay: what is left goes on without him looking at it.
      get left() { return sure ? 0 : labor.reach(s, t); },
      words: () => { const m = labor.mineOf(s, t); return m ? labor.count(m) : ""; },
      piece() { const r = labor.piece(s, t); r.got.forEach(credit); end = r.end; return r.got.length > 0; },
      gift() { credit(labor.gift(s, k)); },
      // One go without a mistake: it is counted, see table.js.
      clean() { fresh = true; if (clean(s, k) >= CLEANS) sure = true; },
      // One go is over.
      went() { s.count[key] = (s.count[key] || 0) + 1; warm[t] = s.time; },
    };
    broken = true;
    const ok = eyes.open(shop.id, Math.min(2, Math.max(1, s.estate?.[shop.id] || 1)), {
      script: { shift: true, room: { only: [shop.only] }, sun: [96, 12, 96, 12], from: 0.55, deeds: { job: (k2) => shop.deed(k2, job) }, rounds: [{ do: [["job"]] }] },
      done: () => { if (broken) return; g.after({ t, k, n, top, spent, end, sure, goes: s.count[key] || 0 }); if (sure) g.alone(t); },
    });
    broken = false;
    if (!ok) g.alone(t);
    return ok;
  }
  return { open, get on() { return eyes.on; }, get now() { return eyes.now; }, 
    // What is ready is written down in the same picture: the page may go away without a word.
    frame(dt) { eyes.frame(dt); if (fresh) { fresh = false; g.keep?.(); } }, close: () => eyes.close() };
}
