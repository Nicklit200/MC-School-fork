// What the base brings by itself while he plays: the pump of the strong house, the mine in the yard. It goes to the
// shelves without him. What finds no room there waits at its source, and only so much can wait.
import { FOLK, ORES, REGROW } from "./data.js";
import { built, sumOf } from "./inventory.js";
import { knows, stow } from "./stock.js";

// every: seconds of play for one piece. most: so many can wait. what: which piece is the next one. full: enough of it
// lies at home.
export const SOURCES = {
  pump: { every: 480, most: 3, runs: (s) => s.home.grade > 0, what: () => "water", full: (s) => sumOf(s.chest, "water") >= 6 },
  mine: { every: 75, most: 10, runs: (s) => !!built(s, "mine"), what: (n) => ORES[n % ORES.length] },
};
// Returns what has come to the shelves now, for every source: { mine: { iron: 2 } }. Away from home it only counts.
export function income(s) {
  const got = {};
  for (const [id, { every, most, runs, what, full }] of Object.entries(SOURCES)) {
    if (!runs(s)) { delete s.income[id]; continue; }
    // t: up to here everything is counted, wait: ready and not fetched yet, n: how many there have been.
    const q = (s.income[id] ??= { t: s.time, wait: 0, n: 0 }), more = Math.floor((s.time - q.t) / every);
    if (more > 0) { q.wait = Math.min(most, q.wait + more); q.t += more * every; }
    while (q.wait > 0 && knows(s) && !full?.(s) && !stow(s, what(q.n), 1)) {
      const k = what(q.n);
      q.wait--;
      q.n++;
      (got[id] ??= {})[k] = (got[id][k] || 0) + 1;
    }
  }
  return got;
}
// When he comes home, everybody who lives there may have made something for him: one small thing, not oftener than things
// grow again. It lies on the shelves already. Returns [who, thing, how many].
export function presents(s) {
  const got = [];
  for (const k of Object.keys(s.folk)) {
    const { gifts } = FOLK[k], made = s.count["parts:" + k] || 0, [part, n] = gifts[made % gifts.length];
    if (!knows(s) || s.time - (s.count["part:" + k] ?? -REGROW) < REGROW || stow(s, part, n)) continue;
    s.count["part:" + k] = s.time;
    s.count["parts:" + k] = made + 1;
    got.push([k, part, n]);
  }
  return got;
}
// Whatever a game says about it, only what makes sense is used.
export function settled(s) {
  const fine = (v) => Number.isFinite(v) && v >= 0;
  s.income = Object.fromEntries(Object.entries(s.income && typeof s.income === "object" ? s.income : {}).filter(([id, q]) => SOURCES[id] && fine(q?.t) && fine(q.wait) && fine(q.n)).map(([id, q]) => [id, { t: Math.min(q.t, s.time), wait: Math.min(SOURCES[id].most, Math.floor(q.wait)), n: Math.floor(q.n) }]));
  return s;
}
