// The dead at his own house. Every time he comes home some of them are there: without a fence they bang at his doors, behind one they stand
// in a crowd and push. Here are the rules, without a screen, so that tests can cover them: when they come, how many and who, where they
// stand, how long a fence and a door hold, who of his people fights, and what of it is written down. How they move and what one sees of it:
// siegers.js, those who fight for him: guards.js.
import { FOES, STEPS } from "./data.js";
import { ROADS, isClear } from "./roads.js";
import { LINE, YARD, inside } from "./plot.js";

const { min, max, round, floor, ceil, hypot, abs, random } = Math, within1 = (v) => max(0, min(1, v));

// ---------- when they come ----------
// As long as he is alone with a bat nobody comes: first he has to have cleared the road to the wood. LATE: the chapter of the fence.
const at = (key) => STEPS.findIndex((v) => v.tasks[0].key === key);
export const FIRST = at("clear:bor"), LATE = at("build:fort");
export const begun = (s) => s.step > FIRST || isClear(s, ROADS.bor);
// How far the game has come, from the first free road to the chapter in which he builds his fence.
export const grown = (s) => within1((s.step - FIRST - 1) / (LATE - FIRST - 1));
// Seconds: who is back sooner than SOON, or so shortly after the last one has fallen, finds nobody new. USUAL: for a game from before there
// were any. LONG: from here on it makes no difference any more how long he was away.
export const SOON = 120, PAUSE = 240, USUAL = 300, LONG = 900;
// Never more than so many at once.
export const MOST = 12;

// What is written down of them. false: never, that is for tests and pictures. left: when he set out, clear: when the last one of them fell.
// list: who is there: { n, k, v, hp, x, z, in }, n: his number, v: how he looks, in: he has got in. no: the next number, more: how many his
// noise can still call, heat: how much of it they have heard, spots: the pieces of the fence they stand at, doors: how much is gone of one.
// won: how many crowds have fallen at his fence, every one of them to the last man.
export function stateOf(s) {
  if (s.siege === false) return null;
  const q = s.siege && typeof s.siege === "object" && !Array.isArray(s.siege) ? s.siege : (s.siege = {}), num = (v) => (Number.isFinite(v) ? v : undefined), map = (v) => (v && typeof v === "object" && !Array.isArray(v) ? v : {});
  for (const k of ["left", "clear", "heat", "more", "no", "done", "won"]) if (q[k] !== undefined && num(q[k]) === undefined) delete q[k];
  q.list = (Array.isArray(q.list) ? q.list : []).filter((v) => v && FOES[v.k] && num(v.n) !== undefined).slice(0, MOST);
  q.spots = (Array.isArray(q.spots) ? q.spots : []).filter((i) => LINE[i]);
  q.doors = map(q.doors);
  return q;
}
// He sets out.
export function leaves(s) { const q = stateOf(s); if (q) q.left = s.time; }
// He is home again. Returns whether somebody is there. Who was there when he left is there still, and nobody is there twice.
export function comes(s, dice = random) {
  const q = stateOf(s);
  if (!q || !begun(s)) return false;
  const away = q.left === undefined ? USUAL : max(0, s.time - q.left), rest = q.clear === undefined ? Infinity : s.time - q.clear, back = away < SOON || rest < PAUSE;
  delete q.left;
  // His people have driven out whoever had got in, and nobody stands where he stood.
  q.list = q.list.map(({ n, k, v, hp }) => ({ n, k, v, ...(hp > 0 ? { hp } : {}) }));
  q.doors = {};
  q.spots = [];
  if (!back) {
    const all = strength(s, away, dice), had = q.list.length;
    team(s, all, dice).slice(had).forEach((k) => q.list.push(one(q, k, dice)));
    Object.assign(q, { heat: 0, more: ceil(all / 2) + 1, done: 0 });
  }
  if (!q.list.length) return false;
  return true;
}
// One more of them on the list.
export const one = (q, k, dice = random) => ({ n: (q.no = (q.no || 0) + 1), k, v: floor(dice() * 5) });
// The more of them have fallen at his fence, the more come: for every STEP crowds one more, and somebody new among them, in the place of
// a slow one. First those who burst, then those who leap and spit, and at last the one who calls.
export const STEP = 3;
const NEW = [[[3, "bloater"]], [[10, "bloater"], [6, "leaper"], [7, "spitter"]], [[1, "screamer"]]];
export const victories = (s) => s.siege?.won || 0;
export const rank = (s) => min(NEW.length, floor(victories(s) / STEP));
// Two or three after the first outings, more the longer he was away and the further the game has come.
export const strength = (s, away, dice = random) => { const far = grown(s), long = within1(away / LONG); return min(MOST, floor(2 + far * 4 + long * (0.7 + far * 2.1) + rank(s) + dice() * 0.9)); };
// Who they are: the slow ones, every third one a runner, now and then a strong one.
export function team(s, n, dice = random) {
  const far = grown(s), list = Array.from({ length: n }, (_, i) => (i % 3 === 2 ? "runner" : "walker"));
  for (const [i, k] of NEW.slice(0, rank(s)).flat()) if (list[i] === "walker") list[i] = k;
  const big = (i) => { if (list[i]) list[i] = far > 0.7 && dice() < 0.2 ? "brute" : "heavy"; };
  if (n > 3 && dice() < 0.25 + far * 0.35) big(n - 1);
  if (n > 8 && dice() < 0.5) big(4);
  return list;
}

// ---------- the fence ----------
// Is there one, and is it whole? Through a gap they are inside before he has looked.
export const level = (s) => s.estate?.fence || 0;
export const whole = (s) => level(s) > 0 && !s.ruins.some((v) => v.mod === "fence");
export const indoors = (o, m = 0) => inside(o.x, o.z, YARD, m);
// Which way is outward from a piece of it.
export const outward = (i) => { const q = LINE[i]; return q.along ? [0, q.z < 0 ? -1 : 1] : [q.x < 0 ? -1 : 1, 0]; };
// How far from the middle of the fence the first row stands, and how far one row stands behind the other.
export const FRONT = 0.47, ROW = 0.46;
// Where they stand at one piece of it: shoulder to shoulder, the best places first, and who comes later stands behind them. u: how far
// along, row: 0 stands at the bars. slit: there is a gap before him for his arms: at the wall only every second one has one, and at its gate
// of steel nobody.
export function slots(i, lvl) {
  const q = LINE[i], [nx, nz] = outward(i), stone = lvl > 2 && !q.gate, slit = q.half / 2, gap = !stone ? 0.54 : slit < 1 ? slit : slit / 2, far = stone ? q.half - gap : q.half - (q.gate ? 0.3 : 0.5), many = max(1, floor((far * 2) / gap + 0.01) + 1), list = [];
  for (let row = 0; row < 4; row++) for (let k = 0; k < many - (row % 2); k++) {
    const u = (k - (many - 1 - (row % 2)) / 2) * gap, d = FRONT + row * ROW;
    list.push({ u, row, slit: !row && !(lvl > 2 && q.gate) && (!stone || abs(round(u / slit) * slit - u) < 0.01), x: q.x + nx * d + (q.along ? u : 0), z: q.z + nz * d + (q.along ? 0 : u), look: Math.atan2(-nx, -nz) });
  }
  // A crowd is a heap and no line: first the middle of the first row, then those behind them, and only then its ends.
  return list.sort((a, b) => abs(a.u) + a.row * 1.15 - abs(b.u) - b.row * 1.15);
}
// Where they gather: at one or two places, and at a gate. room(i): how many of them find room at that piece, near(i): how well he can get at
// it from inside, and see them, from 0 to 1. Returns [[piece, how many]].
export function gather(n, room, near, dice = random) {
  const fit = LINE.map((q, i) => ({ i, q, worth: near(i) + dice() * 0.45, many: room(i) })).filter((v) => v.many > 2), good = fit.filter((v) => v.worth > 0.45), all = good.length ? good : fit, list = [];
  // Never two places side by side.
  const add = (gate) => { const v = all.filter((o) => !!o.q.gate === gate && !list.some((w) => hypot(w.q.x - o.q.x, w.q.z - o.q.z) < 11)).sort((a, b) => b.worth - a.worth)[0]; if (v) list.push(v); };
  add(n > 5 || dice() < 0.35);
  if (n > 5 || !list.length) add(false);
  if (n > 9) add(false);
  if (!list.length) add(true);
  // The gate is never where most of them are.
  if (list.length > 1 && list[0].q.gate) list.splice(1, 0, list.shift());
  // One of them is a real crowd, at the others there are fewer.
  const share = list.map((v, k) => (k ? 0.5 : 1)), sum = share.reduce((a, b) => a + b, 0);
  let left = n;
  return list.map((v, k) => { const m = k === list.length - 1 ? left : min(left, max(1, round((n * share[k]) / sum))); left -= m; return [v.i, m]; }).filter(([, m]) => m > 0);
}
// So many seconds a whole piece of every level holds out against five of them: he has to do something within some minutes, not within
// seconds. Returns how much of it goes in one second, from 0 to 1.
export const HOLDS = [0, 300, 480, 720];
export const pressure = (lvl, n) => (n < 1 || !HOLDS[lvl] ? 0 : min(1.7, 0.3 + 0.14 * n) / HOLDS[lvl]);
// With more than this left of it it is straight again as soon as they are gone.
export const BENT = 0.85;
// What goes through between the bars, and over the top of the logs. An axe or a sledge needs room for its swing.
export const SLIM = ["spear", "machete", "bat", "nailbat", "crowbar", "fork", "sabre", "wrench"];
// Their own arms reach so far through it. Whoever stands nearer gets scratched, and with half of a blow.
export const ARM = 1.14, SCRATCH = 0.5;

// ---------- what calls more of them ----------
// As long as they stand at his fence every noise he makes brings more: an axe, a pick, a saw, a shot. r: as loud as noise() in game.js. True
// when another one has heard enough of it.
export const LOUD = 5.5, CALL = 72;
export function hears(q, r) {
  if (r < LOUD || !(q.more > 0) || q.list.length >= MOST) return false;
  q.heat = (q.heat || 0) + r;
  if (q.heat < CALL) return false;
  q.heat = 0;
  q.more--;
  return true;
}

// ---------- the doors ----------
// So many of them stand at one door, and one at a window.
export const CROWD = 3;
// They hold as long as this against three of them, the better the house the longer, see pressure().
export const LATCH = [60, 150, 210, 270];
export const batter = (lvl, n) => (n < 1 ? 0 : min(1.3, 0.25 + 0.25 * n) / (LATCH[lvl] ?? LATCH[3]));
// When a door has given way one comes in at once, and the next one only after so many seconds.
export const NEXT = 16;
// Where they stand before a door or a window. o: { x, z, w, along, out: [x, z] outward }. Returns places like slots().
export function stands(o, n) {
  const gap = 0.62, far = 0.5;
  return Array.from({ length: n }, (_, k) => { const u = n === 1 ? 0 : n === 2 ? (k - 0.5) * gap : [0, -gap, gap][k] ?? 0, d = far + (k % 3 ? 0.1 : 0); return { u, row: 0, x: o.x + o.out[0] * d + (o.along ? u : 0), z: o.z + o.out[1] * d + (o.along ? 0 : u), look: Math.atan2(-o.out[0], -o.out[1]) }; });
}

// ---------- who of his people fights ----------
// Those who are the best at it first. The others stay inside and call.
export const ORDER = ["gunsmith", "carpenter", "smelter", "mechanic", "farmer"];
export const fighters = (people, n) => ORDER.filter((k) => people.includes(k)).slice(0, n < 1 ? 0 : n < 4 ? 1 : n < 8 ? 2 : 3);
// From here on he falls back and gets his breath, and with so much he comes out again. Nobody of them ever dies.
export const WEARY = 32, FIT = 78;
// How hard they strike: as long as he only watches they just keep them off, and beside him they fight as well as he does.
export const MIGHT = [0.2, 0.5];

// ---------- what is said ----------
export const SAID = { fence: "У забора стоят мертвецы", doors: "Ломятся в двери!", yard: "По двору ходят мертвецы", door: "Дверь выломали!", over: ["Тихо. Двор снова мой.", "Тихо. Двор снова наш."] };
