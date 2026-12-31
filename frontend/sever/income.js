// What the base brings by itself while he plays: the pump of the strong house, the mine in the yard. It goes to the
// shelves without him. What finds no room there waits at its source, and only so much can wait.
import { BUILDS, FOLK, ORES } from "./data.js";
import { built, sumOf } from "./inventory.js";
import { guest, lives } from "./people.js";
import { knows, stow } from "./stock.js";
import { giving, idle, pace, sound } from "./village.js";
import { fit } from "./field.js";
import { sane } from "./works.js";

// every: seconds of play for one piece. most: so many can wait. what: which piece is the next one. full: enough of it
// lies at home. trip: so many between two trips, then it rests, so that nobody farms by standing at home.
// away: so many of them at most while he is out, the others come up before his eyes.
export const SOURCES = {
  pump: { every: 720, most: 1, runs: (s) => s.home.grade > 0, what: () => "water", full: (s) => sumOf(s.chest, "water") >= 4 },
  mine: { every: 90, most: 8, trip: 8, away: 5, first: true, runs: (s) => !!built(s, "mine"), what: (n) => ORES[n % ORES.length] },
};
// How long one piece takes now: happy people make everything run faster, hungry ones leave the mine alone, see village.js.
// Nobody goes down into the mine but the miner: without him it stands still.
export const manned = (s) => lives(s, BUILDS.mine.hands);
export const everyOf = (s, id) => (id === "mine" && (idle(s) || !manned(s)) ? Infinity : SOURCES[id].every / pace(s));
// Returns what has come to the shelves now, for every source: { mine: { iron: 2 } }. Away from home it only counts.
export function income(s) {
  const got = {};
  for (const [id, { most, runs, what, full, trip = 1e9, away = 1e9, first }] of Object.entries(SOURCES)) {
    if (!runs(s)) { delete s.income[id]; continue; }
    const every = everyOf(s, id);
    // t: up to here everything is counted, wait: ready and not fetched yet, n: how many there have been, go: the trip it was
    // last filled on, of: how many since then.
    const q = (s.income[id] ??= { t: s.time, wait: +!!first, n: 0, go: s.trips, of: +!!first }), more = Math.floor((s.time - q.t) / every);
    if (q.go !== s.trips) { q.go = s.trips; q.of = q.wait; }
    // While nobody works no time passes for it, and nothing has to be caught up afterwards.
    if (every === Infinity) q.t = s.time;
    if (more > 0) { const add = Math.max(0, Math.min(more, most - q.wait, (s.zone ? Math.min(trip, away) : trip) - q.of)); q.wait += add; q.of += add; q.t += more * every; }
    while (q.wait > 0 && knows(s) && !full?.(s) && !stow(s, what(q.n), 1)) {
      const k = what(q.n);
      q.wait--;
      q.n++;
      (got[id] ??= {})[k] = (got[id][k] || 0) + 1;
    }
  }
  return got;
}
// When he comes home, everybody who lives there may have made something for him: one small thing, and not every time. It lies on the shelves already. Returns [who, thing, how many].
export function presents(s) {
  const got = [];
  for (const k of Object.keys(s.folk)) if (!guest(s, k)) {
    const { gifts, pause } = FOLK[k], made = s.count["parts:" + k] || 0, [part, n] = gifts[made % gifts.length];
    // Whoever is happy thinks of him twice as often, whoever is not has nothing for him.
    const often = giving(s, k);
    if (!knows(s) || !often || s.time - (s.count["part:" + k] ?? -pause) < pause / often) continue;
    // As much of it as there is room for on the shelves.
    const rest = stow(s, part, n);
    if (rest === n) continue;
    s.count["part:" + k] = s.time;
    s.count["parts:" + k] = made + 1;
    got.push([k, part, n - rest]);
  }
  return got;
}
// Whatever a game says about it, only what makes sense is used.
export function settled(s) {
  const fine = (v) => Number.isFinite(v) && v >= 0;
  s.income = Object.fromEntries(Object.entries(s.income && typeof s.income === "object" ? s.income : {}).filter(([id, q]) => SOURCES[id] && fine(q?.t) && fine(q.wait) && fine(q.n)).map(([id, q]) => [id, { t: Math.min(q.t, s.time), wait: Math.min(SOURCES[id].most, Math.floor(q.wait)), n: Math.floor(q.n), go: fine(q.go) ? q.go : 0, of: fine(q.of) ? q.of : 0 }]));
  return sane(sound(fit(s)));
}
