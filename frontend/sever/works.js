// Whoever lives here takes orders: one only says how many, and he makes them at his station while the hero does something
// else. From the first man on at the ordinary stations, and from the fifth on the yard is a settlement with four big buildings,
// where the same goes twice as fast and a fifth cheaper. When it begins, what is made where, how long it takes, what an order
// costs, and what the masters do while the hero is out. Rules and words without a screen, so that tests can cover them. How the
// buildings look and where one stands in them: halls.js and hallview.js, the windows: orders.js, the moment itself: founding.js,
// what he makes with his own hands: labor.js.
import { BUILDS, FOLK, ITEMS, LEVELS, RECIPES, STANDS, forged } from "./data.js";
import { built, count, levelOf, missing, nextLevel, note, pull, sumOf } from "./inventory.js";
import { form, lives } from "./people.js";
import { arrange, barnOf, isLoot, stow, times } from "./stock.js";
import { GLAD, idle, moodOf, souls } from "./village.js";
import { shotsOf, isGun } from "./guns.js";
import { burns, all as mines, played, reach, sane as sound, shelve, batch } from "./labor.js";
import { TIMES, learned } from "./table.js";
import { knows, seek } from "./prints.js";
import { ownOf } from "./gunmods.js";
import { AGAIN, APART, AWAY, HOME, LATE, SMALL, STAY, USUAL, besieged, find, gone, place, self, spare, tight, walks } from "./forage.js";

// ---------- the numbers ----------
// So many have to live here, and so far the border of the yard lies then: a third more room than before.
export const CROWD = 5, WIDE = 24.8;
// In a big building an order costs a fifth less, and at an ordinary station it takes twice as long. Happy masters are a fifth
// faster. So many orders in a row for each of them, so many pieces in one order, and so many of a thing lie ready if he does
// not say how many.
export const LESS = 0.8, SLOW = 2, SWIFT = 1.2, ROW = 3, MOST = 60, STOCK = 20;
// Seconds of play for one piece, or for one batch of it, in a big building, when all it takes lies there. Ten of a kind, from
// the ore on, are ready sooner than he could gather what they would cost him. Great things take their time: a pistol two
// minutes at an ordinary bench, a rifle three, a minigun eight. That is for the people, not for him.
const SEC = {
  plank: 2.5, birchplank: 2.5, oakplank: 4, mapleplank: 4, beam: 18, chainsaw: 60,
  ingot: 4, copperbar: 4, steel: 10, titanbar: 10, spring: 7, tube: 14, receiver: 18, plate: 7, disc: 10, armorplate: 18,
  machete: 20, crowbar: 16, vest: 30, helmet: 30, armor: 90, pads: 30, berets: 25, bigpack: 30, armypack: 45, cutter: 45, sledge: 30, armyknife: 20,
  powder: 5, pistol: 60, shotgun: 90, rifle: 90, crossbow: 90, smg: 120, minigun: 240, section: 18, titanarmor: 180, cararmor: 180,
  silencer: 40, longbarrel: 40, foregrip: 25, laser: 60, bigmag: 50,
  wrench: 20, fuel: 10, nails: 6, bolts: 8, gasket: 5,
  skewer: 7, omelet: 7, broth: 8, ragout: 10, porridge: 10, soup: 12, pie: 15,
};
// t: at this station, and without one in a big building.
export const secOf = (k, t) => (SEC[k] || 45) * (t && !isHall(t) ? SLOW : 1);
// Who works where.
export const WHO = { saw: "carpenter", sawmill: "carpenter", furnace: "smelter", smeltery: "smelter", bench: "gunsmith", gunbench: "gunsmith", smithy: "gunsmith", stove: "farmer", garage: "mechanic" };

// ---------- the settlement ----------
// Enough of them have a place of their own, and nobody has said it yet.
export const grown = (s) => !s.town && souls(s).length >= CROWD;
export const found = (s) => (s.town ||= { at: s.time });
export const edgeOf = (s, narrow) => (s.town ? WIDE : narrow);
// The big buildings in the order in which they are proposed. In three of them somebody works.
export const BIG = Object.keys(BUILDS).filter((k) => BUILDS[k].instead), HALLS = BIG.filter((k) => BUILDS[k].who);
export const isHall = (t) => HALLS.includes(t);
export const hall = (s, t) => s.built.find((b) => b.t === t) || null;
export const masterOf = (t) => WHO[t] || null;
export const hallOf = (k) => HALLS.find((t) => BUILDS[t].who === k) || null;
// In which of them something is made, whether it stands or not.
export const placeOf = (k) => { const at = RECIPES[k]?.at; return isHall(at) ? at : STANDS[at]?.[0] || null; };
// Where it is made as things stand now: at its station, or in the big building that has taken its place. Nothing for what he
// makes by hand out of the backpack.
export const standOf = (s, k) => { const at = RECIPES[k]?.at; return at ? built(s, at)?.t || at : null; };
// What a piece of work takes. own: one of the small things he makes at his own bench by himself, see forage.js. And where he does it.
const ruleOf = (job) => (job.own ? SMALL : RECIPES)[job.k], lotOf = (job) => ruleOf(job).n || 1;
export const seatAt = (s, job) => { const { at } = ruleOf(job); return at ? built(s, at)?.t || at : null; };
// The stove belongs to the house. Everything else has to be built first.
export const stands = (s, t) => t === "stove" || s.built.some((b) => b.t === t);
// The stations of somebody that stand, and the names of all of them.
export const seatsOf = (s, who) => Object.keys(WHO).filter((t) => WHO[t] === who && stands(s, t));
// All that is made there: things in the order of the recipes, those of the settlement first.
export const makes = (t) => Object.keys(RECIPES).filter((k) => placeOf(k) === t).sort((a, b) => !!RECIPES[b].order - !!RECIPES[a].order);
// What the old stations would have cost: the whole price, and what was spent on them later.
export function worth(b) {
  const back = { ...BUILDS[b.t].cost };
  for (const { cost } of (LEVELS[b.t] || []).slice(0, b.grade || 0)) for (const [k, n] of Object.entries(cost)) back[k] = (back[k] || 0) + n;
  return back;
}
// What stands there and would be taken down for it.
export const olds = (s, t) => s.built.filter((b) => BUILDS[t].instead?.includes(b.t));
// All of that together, as it comes back.
export const comes = (list) => { const back = {}; for (const b of list) for (const [k, n] of Object.entries(worth(b))) back[k] = (back[k] || 0) + n; return back; };
// The new building has all that the old ones could do. b: it stands already, list: they are gone already.
export function inherit(s, b, list) {
  for (const v of list) if (v.t === "gunbench" && v.grade > 1) b.grade = v.grade - 1;
  // For the story it is the same as if he had built the old ones.
  for (const t of BUILDS[b.t].instead) if (!(s.count["build:" + t] > 0)) note(s, "build:" + t);
  for (const v of list) if (v.store) for (const o of v.store) if (o) shelve(s, o.k, o.n, ownOf(o));
  // What lay half done at the old ones is his. The orders go on in the new building by themselves.
  for (const v of list) for (const [k, n] of Object.entries(held(v))) shelve(s, k, n, v.mine.worn?.[k]);
  arrange(s);
  const back = comes(list);
  for (const [k, n] of Object.entries(back)) shelve(s, k, n);
  return back;
}

// ---------- what an order takes ----------
// The masters take from the shelves, and while he is at home also what lies in his backpack. own: not
// for what they make by themselves.
const lists = (s, own) => [s.chest, ...(own && !s.zone ? [s.bag] : [])];
const lying = (s, k, own = true) => lists(s, own).reduce((a, l) => a + sumOf(l, k), 0);
const cut = (s, k, n, worn) => pull(lists(s, true), k, n, worn);
// So much of one thing for the i-th piece, the first is 0: all of them together cost a fifth less, rounded once.
const share = (n, i, many, less) => Math.round(n * (i + many) * less) - Math.round(n * i * less);
export const lessAt = (t) => (isHall(t) ? LESS : 1);
// The whole price of an order: t: at this station, and without one in a big building.
export const price = (k, n, t) => Object.fromEntries(Object.entries(RECIPES[k].cost).map(([q, c]) => [q, share(c, 0, n, t ? lessAt(t) : LESS)]));
// Is the station there, and good enough for it?
export const able = (s, k) => { const t = standOf(s, k), r = RECIPES[k]; return !!t && stands(s, t) && (isHall(r.at) || levelOf(s, r.at) >= (r.lvl || 1)) && (!r.who || lives(s, r.who)); };
// What one piece takes: from the shelves, and what is missing for it. What is made at the same station he makes himself as well,
// that takes its own time. more: what is left over of a batch. may: for who makes it without being asked: so much of a thing he may take.
function bill(s, t, cost, own, may, out = { take: {}, lack: {}, more: {}, sec: 0 }) {
  for (const [k, n] of Object.entries(cost)) {
    const there = Math.max(0, Math.min(n, (may ? may(k) : lying(s, k, own)) - (out.take[k] || 0))), rest = n - there, r = RECIPES[k];
    if (there) out.take[k] = (out.take[k] || 0) + there;
    if (rest <= 0) continue;
    if (!r || r.order || standOf(s, k) !== t || !able(s, k)) { out.lack[k] = (out.lack[k] || 0) + rest; continue; }
    const lots = Math.ceil(rest / (r.n || 1)), over = lots * (r.n || 1) - rest;
    if (over) out.more[k] = (out.more[k] || 0) + over;
    out.sec += secOf(k, t) * lots;
    bill(s, t, price(k, lots, t), own, may, out);
  }
  return out;
}
const piece = (s, t, job, many = 1, from = job.done) => bill(s, t, Object.fromEntries(Object.entries(ruleOf(job).cost).map(([q, c]) => [q, share(c, from, many, lessAt(t))])), !job.keep, job.usual && modestly(s, WHO[t]));
// What lies there and will go into the orders of all of them, and into what he has begun with his own hands.
function promised(s) {
  const all = {}, add = (list) => { for (const [k, n] of Object.entries(list)) all[k] = (all[k] || 0) + n; };
  for (const w of Object.keys(s.orders || {})) for (const job of jobsOf(s, w)) { const now = +!!job.now, left = job.n - job.done - now; if (left > 0) add(piece(s, standOf(s, job.k), job, left, job.done + now).take); }
  for (const [, q] of mines(s)) add(times(RECIPES[q.k].cost, Math.max(0, q.n - q.done - +!!q.took)));
  return all;
}
// So much of it somebody may take for what nobody has asked him for: he leaves some of everything for the hero, and all of what is promised.
const modestly = (s, w) => { let all; return (k) => Math.max(0, spare(s, k, w) - ((all ??= promised(s))[k] || 0)); };
// A whole order as it could be given now: seconds until it is ready, and what is missing for all of it.
export function plan(s, k, n) { const t = standOf(s, k), { sec, lack } = piece(s, t, { k, done: 0 }, n); return { sec: (sec + secOf(k, t) * n) / (speedOf(s, masterOf(t)) || 1), lack }; }

// ---------- giving orders ----------
// s.orders: for every one of them { at, jobs, extra, ready, made }, wherever he works: whoever has two benches is still one man.
// jobs: [{ k, n, done, now }]. n: so many pieces or batches, done: so many of them are ready, now: the one he is at:
// { t, all: seconds, took: what he took for it, worn: how much was left of what was not new, more }. extra: what he makes by himself, so that enough of it lies there.
// out: he is away for what his room works with, { at, till, load, far, here }: when he has set out, when it lies in the storehouse, [thing, how many],
// whether one has seen him go, and whether he is seen in the yard with it already. next: when he goes out again, walk: how often he has been out, found: what he has
// brought while the hero was out, like made.
// Whoever is asked for may be named by his station as well.
const who = (x) => WHO[x] || x, NONE = { jobs: [] };
export const dutyOf = (s, x) => s.orders?.[who(x)] || NONE;
export const jobsOf = (s, x) => dutyOf(s, x).jobs;
// Where the blueprint of a weapon has to be looked for, as long as he has not got it. Nothing for everything else.
export const unknown = (s, k) => (knows(s, k) ? "" : seek(k));
// What is taught by hand first: how often he has put this weapon together himself, and how often it takes.
// Titanium he melts himself once before anybody does it for him.
export const lesson = (s, k) => (k === "titanbar" ? (s.count["craft:titanbar"] > 0 ? null : [0, 1]) : isGun(k) && knows(s, k) && TIMES[k] && !learned(s, k) ? [s.hands?.[k] || 0, TIMES[k]] : null);
// Why it cannot be ordered now, or nothing.
export function refuses(s, k, n = 1) {
  const t = standOf(s, k), r = RECIPES[k], home = lives(s, masterOf(t));
  if (!t || !masterOf(t)) return "Это делают руками";
  if (!knows(s, k)) return "Нужен чертёж";
  if (!stands(s, t)) return "Сначала " + BUILDS[t].name.toLowerCase();
  if (!home) return "Нужен " + FOLK[masterOf(t)].job;
  if (!able(s, k)) return r.lvl > 1 ? "Сначала улучшите: " + BUILDS[t].name.toLowerCase() : "Этого здесь пока не делают";
  const own = lesson(s, k);
  if (own) return "Сначала " + (isGun(k) ? "соберите" : "выплавьте") + " сами: " + own[0] + " из " + own[1];
  return !grows(s, k, n) && jobsOf(s, t).length >= ROW ? "Уже три заказа, больше не взять" : "";
}
// The same thing twice in a row is one bigger order, as long as it does not get too big.
const grows = (s, k, n) => { const last = jobsOf(s, standOf(s, k)).at(-1); return last?.k === k && last.n + n <= MOST; };
const duty = (s, w) => ((s.orders ||= {})[w] ||= { at: s.time, jobs: [] });
export function order(s, k, n = 1) {
  if (!(n >= 1 && n <= MOST) || refuses(s, k, n)) return false;
  const more = grows(s, k, n), o = duty(s, masterOf(standOf(s, k)));
  // Whoever had nothing to do begins now, not when he had finished the last one.
  if (!o.jobs.length && !o.extra) o.at = s.time;
  if (more) o.jobs.at(-1).n += n; else o.jobs.push({ k, n, done: 0 });
  // Whoever is out comes home for it at once, with what he has, and who is in the yard with it already begins now: he only has to put it down.
  if (o.out?.here) lay(s, masterOf(standOf(s, k))); else if (o.out) o.out.till = Math.min(o.out.till, s.time + HOME);
  detain(s, standOf(s, k));
  return true;
}
// Nobody leaves in the moment in which he is asked for something, or as long as the hero stands in his window.
export function detain(s, x) { const o = s.orders?.[who(x)]; if (o?.next && !o.out) o.next = Math.max(o.next, s.time + AGAIN); }
// What he had taken for a piece lies on the shelves again.
const giveBack = (s, now) => { for (const [k, n] of Object.entries(now?.took || {})) shelve(s, k, n, now.worn?.[k]); arrange(s); };
export function cancel(s, x, i) {
  const [job] = jobsOf(s, x).splice(i, 1);
  if (job) giveBack(s, job.now);
  return !!job;
}
// Always so many of it on the shelves: only of what piles up, and as long as its master lives here.
export const piles = (k) => !!RECIPES[k]?.at && (ITEMS[k].max || 1) > 1 && (isLoot(k) || !!ITEMS[k].buff);
// What the hero has said counts, and only without a word from him what is usual. 0: he has said that there is to be none.
export const usual = (s, k) => { const w = WHO[standOf(s, k)]; return self(s, w) ? USUAL[w][k] || 0 : 0; };
export const kept = (s, k) => s.keep?.[k] ?? usual(s, k);
export function hoard(s, k, n) {
  if (!piles(k)) return false;
  const many = n > 0 ? Math.min(MOST, Math.floor(n)) : 0;
  // As many as he keeps by himself: then he does it by himself again, and leaves the hero some of what it takes.
  if (many !== usual(s, k)) (s.keep ||= {})[k] = many; else if (s.keep) delete s.keep[k];
  if (many) { const o = duty(s, masterOf(standOf(s, k))); if (!o.jobs.length && !o.extra) o.at = s.time; }
  return true;
}
// What lies at a station of his when it is taken apart. What a master had in his hands comes back by itself, see work().
export const held = (b) => ({ ...b.mine?.took });

// ---------- the work ----------
// Hungry ones do not work, happy ones are faster, see village.js.
export const speedOf = (s, k) => (!lives(s, k) || idle(s) ? 0 : moodOf(s, k) >= GLAD ? SWIFT : 1);
// What he would make by himself now, the emptiest first: what he has been told to keep ready, and from level two of his room on the usual
// things of his trade as well, see forage.js.
function low1(s, w) {
  const list = Object.keys(s.keep || {}).filter((k) => s.keep[k] > 0 && WHO[standOf(s, k)] === w && able(s, k)).map((k) => ({ k, keep: 1, all: s.keep[k] }));
  if (self(s, w)) for (const [k, all] of Object.entries(USUAL[w])) {
    const job = { k, keep: 1, usual: 1, ...(SMALL[k]?.who === w ? { own: 1 } : {}) };
    if (s.keep?.[k] === undefined && (job.own ? stands(s, seatAt(s, job)) : able(s, k))) list.push({ ...job, all });
  }
  return list.map((q) => [q, sumOf(s.chest, q.k) / q.all]).filter(([, u]) => u < 1).sort((a, b) => a[1] - b[1]).map(([{ all, ...job }]) => job);
}
const take1 = (s, job, bill1) => {
  const worn = {};
  for (const [k, n] of Object.entries(bill1.take)) cut(s, k, n, worn);
  arrange(s);
  const t = seatAt(s, job), { more, sec, take } = bill1;
  job.now = { t: 0, all: secOf(job.k, t) + sec, took: take, ...(Object.keys(worn).length ? { worn } : {}), ...(Object.keys(more).length ? { more } : {}) };
  return job;
};
// The first order that has everything it takes. He begins with the next one if there is nothing for the first, and with none of
// them he looks after the shelves. What he has begun for those waits as soon as there is an order he can be at.
function ordered(s, o) {
  for (const job of o.jobs) {
    if (!able(s, job.k)) continue;
    const all = piece(s, standOf(s, job.k), job);
    if (!Object.keys(all.lack).length) return take1(s, job, all);
  }
  return null;
}
function stocks(s, o, w) {
  for (const q of low1(s, w)) {
    const job = { ...q, n: 1, done: 0 }, all = piece(s, seatAt(s, job), job);
    if (!Object.keys(all.lack).length && !(job.usual && place(s, job.k) < lotOf(job))) return (o.extra = take1(s, job, all));
  }
  return null;
}
// Puts away what is ready. What finds no room waits with him. Returns true when all of it lies there.
function clear(s, o) {
  if (!o.ready) return true;
  o.ready = o.ready.map((q) => ({ ...q, n: stow(s, q.k, q.n, ownOf(q)) })).filter((q) => q.n);
  if (!o.ready.length) delete o.ready;
  return !o.ready;
}
const has1 = (o) => o.jobs.length || o.extra || o.ready;
// So many seconds at his bench. What becomes ready goes to got, see work().
function bench(s, o, w, sec, got) {
  const speed = speedOf(s, w);
  for (let i = 0; i < 999 && clear(s, o) && speed; i++) {
    const job = o.jobs.find((q) => q.now) || (sec > 0 && ordered(s, o)) || o.extra || (sec > 0 && stocks(s, o, w));
    if (!job) break;
    const rest = (job.now.all - job.now.t) / speed;
    if (rest > sec) { job.now.t += sec * speed; break; }
    sec -= rest;
    const t = seatAt(s, job), n = lotOf(job), shots = isGun(job.k) ? shotsOf(s, job.k) : undefined;
    o.ready = [{ k: job.k, n, ...(shots === undefined ? {} : { w: shots }) }, ...Object.entries(job.now.more || {}).map(([k, m]) => ({ k, n: m }))];
    delete job.now;
    job.done++;
    note(s, "craft:" + job.k, n);
    // What he has not seen he finds on the card when he comes home.
    if (s.zone) (o.made ??= {})[job.k] = (o.made[job.k] || 0) + n;
    const all = job.done >= job.n;
    if (job.keep) delete o.extra; else if (all) o.jobs.splice(o.jobs.indexOf(job), 1);
    got.push({ t, who: w, k: job.k, n, all: all && !job.keep, sum: job.n * n, ...(job.keep ? { keep: 1 } : {}), ...(job.usual ? { usual: 1 } : {}) });
  }
}
// What his orders wait for, one list for each of them that his station is good enough for. An empty one: he could be at it now.
const lacking = (s, o) => o.jobs.filter((job) => able(s, job.k)).map((job) => (job.now ? [] : Object.keys(piece(s, standOf(s, job.k), job).lack)));
// What is missing for all that is still to be made of them.
const short = (s, o) => o.jobs.filter((job) => able(s, job.k)).flatMap((job) => { const from = job.done + +!!job.now; return Object.keys(piece(s, standOf(s, job.k), job, job.n - from, from).lack); });
// He goes out when no order holds him and nothing waits for a place, never right behind somebody else, and of five no more than three are out.
// Nor does he look for what somebody at home is making for him already. First he brings what an order waits for, his own or that of anybody else.
function off(s, o, w, now) {
  const others = Object.entries(s.orders).filter(([k, q]) => k !== w && q.out).map(([, q]) => q.out), lacks = lacking(s, o), comes = lacks.length ? due(s) : {};
  if (besieged(s) || !speedOf(s, w) || o.ready || lacks.some((l) => l.every((k) => comes[k]))) return null;
  if (others.length + 1 > Math.ceil(souls(s).length / 2) || others.some((q) => Math.abs(now - q.at) < APART)) return null;
  return find(s, w, o.walk || 0, [...lacks.flat(), ...Object.values(s.orders).filter((q) => q !== o).flatMap((q) => short(s, q))]);
}
// Called again and again, wherever the hero is: only the clock of the game counts, never that of the world outside. Returns
// what has become ready since: [{ t, who, k, n, all }], t: at which station, all: that was the last piece of an order. out: he has brought it.
export function work(s) {
  const got = [], end = s.time;
  for (const w of Object.keys(FOLK)) {
    if (!s.orders?.[w] && !walks(s, w) && !low1(s, w).length) continue;
    const o = duty(s, w);
    let now = Math.min(o.at, end);
    o.at = end;
    // His station is gone: what he had in his hands lies on the shelves, and nothing more is made there.
    for (const job of [...o.jobs, ...(o.extra ? [o.extra] : [])]) if (!stands(s, seatAt(s, job))) { giveBack(s, job.now); if (job === o.extra) delete o.extra; else o.jobs.splice(o.jobs.indexOf(job), 1); }
    if (!has1(o) && !o.out && !walks(s, w) && !low1(s, w).length) continue;
    // One thing after the other: at his bench, out for what it needs, and at his bench again.
    for (let i = 0; i < 9999; i++) {
      if (o.out) {
        if (besieged(s) && !o.out.laid) { o.out.till = Math.max(o.out.till, end + HOME); break; }
        // What an order of his was waiting for lies there now: he comes home for it.
        if (lacking(s, o).some((l) => !l.length)) o.out.till = Math.min(o.out.till, end + HOME);
        // Whom one has seen go one sees come home as well: it waits until he puts it down, see life.js. An order does not wait for that.
        const due = o.out.till + ((o.out.far || o.out.here) && !s.zone && !o.jobs.length ? LATE : 0);
        if (due > end) break;
        now = Math.max(now, due);
        const { load } = o.out;
        o.ready = [...(o.ready || []), ...load.map(([k, n]) => ({ k, n }))];
        if (s.zone) for (const [k, n] of load) (o.found ??= {})[k] = (o.found[k] || 0) + n;
        delete o.out;
        o.next = now + STAY;
        clear(s, o);
        // n: so many of them have found a place, sum: so many he has brought. With the others he waits.
        for (const [k, sum] of load) got.push({ t: "", who: w, k, n: Math.max(0, sum - (o.ready || []).reduce((a, q) => a + (q.k === k ? q.n : 0), 0)), all: false, sum, out: 1 });
      }
      const go = walks(s, w) ? Math.max(now, (o.next ??= now + AGAIN / 2)) : Infinity, till = Math.min(end, go);
      bench(s, o, w, till - now, got);
      now = till;
      if (go > end) break;
      const load = off(s, o, w, go);
      if (!load) { o.next = go + AGAIN; continue; }
      o.walk = (o.walk || 0) + 1;
      o.out = { at: go, till: go + AWAY / speedOf(s, w), load };
    }
  }
  return got;
}
// Whoever is out. And he puts down what he has brought before our eyes: from now on it lies there, whoever has come to the house meanwhile.
export const outOf = (s, w) => s.orders?.[w]?.out || null;
export function lay(s, w) { const q = outOf(s, w); if (q) { Object.assign(q, { till: Math.min(q.till, s.time), laid: 1 }); delete q.far; delete q.here; } }
// Before he was through the gate somebody has come to the house: he has not been out, and tries again later.
export function stay(s, w) { const o = s.orders?.[w]; if (!o?.out) return; delete o.out; o.walk = Math.max(0, (o.walk || 0) - 1); o.next = s.time + AGAIN; }
// What was made and brought while he was out, for the card at home. Asked once: then it is told.
export function harvest(s) {
  return Object.keys(s.orders || {}).map((w) => { const o = s.orders[w], made = { ...o.found }; for (const [k, n] of Object.entries(o.made || {})) made[k] = (made[k] || 0) + n; delete o.made; delete o.found; const st = stateOf(s, w); return [w, Object.entries(made), st.stuck ? Object.entries(st.stuck) : [], st.full]; }).filter(([, made, stuck, full]) => made.length || stuck.length || full);
}

// ---------- how it stands with them ----------
// Seconds until an order is done, as far as it can be told now.
export function rest(s, job) {
  const t = standOf(s, job.k), speed = speedOf(s, masterOf(t)) || 1, now = job.now ? 1 : 0, left = job.n - job.done - now;
  return ((now ? job.now.all - job.now.t : 0) + (left ? piece(s, t, job, left, job.done + now).sec + left * secOf(job.k, t) : 0)) / speed;
}
// at: the order he is at, extra: what he makes by himself, stuck: what is missing for the first one that cannot go on, when he
// can do no other either, full: no room for what is ready, out: he is away, free: nothing is ordered, off: hungry. sum: seconds for all of it.
export function stateOf(s, x) {
  const w = who(x), o = dutyOf(s, w), jobs = o.jobs, at = jobs.find((q) => q.now) || null, off = !speedOf(s, w), extra = o.extra?.now && !o.out ? o.extra : null;
  const lacks = jobs.map((job) => { const { lack } = job === at ? { lack: {} } : piece(s, standOf(s, job.k), job); return Object.keys(lack).length ? lack : null; });
  const first = !at && jobs.length && !lacks.some((v) => !v) ? lacks[0] : null;
  return { who: w, home: lives(s, w), jobs, at, extra, lacks, stuck: o.ready || o.out ? null : first, full: !!o.ready, out: o.out || null, free: lives(s, w) && !jobs.length && !o.ready && !o.out, off, sum: jobs.reduce((a, q) => a + rest(s, q), jobs.length && o.out ? Math.max(0, o.out.till - s.time) : 0) };
}
// Somebody who works by himself has neither an order nor anything in his hands: what he waits for. "dead": they stand at the house and he would
// go out, "walk": he is about to, "lack": k is missing for what he keeps ready, something the hero has found before, "full": there is hardly any
// room, "done": enough of everything lies there. "": he is just free.
export function waits(s, x) {
  const w = who(x), met = (k) => k && (s.count["get:" + k] || s.count["craft:" + k]) > 0;
  if (!self(s, w) && !walks(s, w)) return { why: "" };
  if (walks(s, w) && find(s, w, dutyOf(s, w).walk || 0)) return { why: besieged(s) ? "dead" : "walk" };
  const row = Object.keys(USUAL[w]), low = low1(s, w).sort((a, b) => row.indexOf(a.k) - row.indexOf(b.k)), k = low.map((job) => Object.keys(piece(s, seatAt(s, job), { ...job, done: 0 }).lack)[0]).find(met);
  return k ? { why: "lack", k } : { why: tight(s, w) && (low.length || walks(s, w)) ? "full" : "done" };
}
// The station at which somebody has something in his hands right now, or nothing. Asked for every picture, so nothing is counted here.
export function busyAt(s, w) {
  const o = s.orders?.[w], job = o && !o.out && (o.jobs.find((q) => q.now) || o.extra);
  return job?.now && !o.ready && speedOf(s, w) > 0 ? seatAt(s, job) : null;
}
export const active = (s, t) => busyAt(s, WHO[t]) === t;
export const hands = (s, w) => { const o = dutyOf(s, w); return (!o.out && (o.jobs.find((q) => q.now) || o.extra)) || null; };
// What the small sign on the plate says: "short": something is missing or there is no room. Nobody is reminded of somebody without an order:
// whoever has a big building of his own works there by himself.
export function alarm(s) {
  const all = souls(s).filter((w) => (s.town ? seatsOf(s, w).some(isHall) : jobsOf(s, w).length || dutyOf(s, w).ready)).map((w) => stateOf(s, w));
  return all.some((q) => q.stuck || q.full) ? "short" : "";
}
// What is on its way: by order, and over his own fire. { plank: { n, who, t, sec } }. For the way to something, see want() in
// game.js: nobody has to fetch what somebody makes already.
export function due(s) {
  const out = {}, add = (k, n, more) => { const q = (out[k] ??= { n: 0, sec: 0, ...more }); q.n += n; q.sec = Math.max(q.sec, more.sec); };
  for (const w of Object.keys(s.orders || {})) if (lives(s, w)) for (const job of jobsOf(s, w)) if (job.now || !Object.keys(piece(s, standOf(s, job.k), job).lack).length) add(job.k, (job.n - job.done) * batch(job.k), { who: w, t: standOf(s, job.k), sec: rest(s, job) });
  for (const [t, q] of mines(s)) {
    if (burns(t, q)) add(q.k, (q.n - q.done) * batch(q.k), { who: "", t, sec: 0 });
    // own: metal and boards he has begun himself lie there and wait for him. Nobody has to fetch once more what is in his crucible.
    else if (played(t, q.k) && reach(s, t)) add(q.k, reach(s, t) * batch(q.k), { who: "", t, sec: 0, own: true });
  }
  return out;
}

// ---------- what comes next for him ----------
// Four big buildings, then the first order. Beside the wishes of the people it is a line of its own in the list of tasks.
const NEXT = { barn: "Построить амбар", smeltery: "Построить плавильню", smithy: "Построить кузницу", sawmill: "Построить лесопилку" };
// The first of them who could take an order, before he has ever given one: that is how he learns that he need not do it all himself.
const FIRST = { carpenter: "Заказать доски у Егора", smelter: "Заказать слитки у Тимура", gunsmith: "Заказать порох у Семёна", farmer: "Заказать обед у Галины", mechanic: "Заказать бензин у Михалыча" };
export const WANT = { carpenter: "plank", smelter: "ingot", gunsmith: "powder", farmer: "broth", mechanic: "fuel" };
export const pupil = (s) => (s.count["once:order"] || s.town ? null : souls(s).find((w) => able(s, WANT[w])) || null);
export function errand(s) {
  const w = pupil(s);
  if (w) return { line: "works", title: FOLK[w].name, who: w, id: "order", text: FIRST[w], goal: "hall:" + WANT[w] };
  if (!s.town) return null;
  const line = "works", title = "Посёлок", t = BIG.find((k) => !hall(s, k)), p = BIG.filter((k) => hall(s, k)).length;
  if (t) return { line, title, id: t, text: NEXT[t], p, n: BIG.length, goal: "build:" + t };
  if (!s.count["once:order"]) return { line, title, id: "order", text: "Сделать первый заказ мастеру", goal: "hall" };
  return nextLevel(barnOf(s)) ? { line, title, id: "barn2", text: "Улучшить большой склад", goal: "up:barn" } : null;
}

// ---------- in words ----------
export const span = (sec) => { const m = Math.max(1, Math.round(sec / 60)); return sec < 50 ? Math.max(5, Math.ceil(sec / 10) * 10) + "\u00a0с" : m + "\u00a0мин"; };
const low = (k) => { const { name } = ITEMS[k]; return name[0].toLowerCase() + name.slice(1); };
export const list = (o) => Object.entries(o).map(([k, n]) => low(k) + (n > 1 ? ", " + n : "")).join("; ");
// What a master does with his hands, in one word before the thing.
export const DOES = { smeltery: "Плавит", furnace: "Плавит", smithy: "Куёт", bench: "Куёт", gunbench: "Собирает", sawmill: "Пилит", saw: "Пилит", stove: "Готовит", garage: "Собирает", loom: "Шьёт" };
const WOOD = ["beam", "chainsaw", "gasket"], IRON = ["nails", "bolts", "spring", "tube"], SEWN = ["bigpack", "armypack", "pads", "berets"], MIXED = ["powder", "fuel"], PUT = ["pistol", "shotgun", "rifle", "crossbow", "smg", "minigun", "cutter", "chainsaw"];
export const doing = (t, k) => (PUT.includes(k) ? "Собирает" : SEWN.includes(k) ? "Шьёт" : MIXED.includes(k) ? "Смешивает" : WOOD.includes(k) ? "Делает" : forged(k) || (t === "gunbench" && IRON.includes(k)) ? "Куёт" : DOES[t]) + ": " + low(k);
// What he does there when nothing is ordered, or while something is missing.
export const TIDY = { smeltery: "Чистит печь", smithy: "Точит инструмент", sawmill: "Сметает опилки" };
// Beside the button with the hand, "" when there is nothing to tell. name: whose station it is.
export function label(s, t) {
  const name = t === "stove" ? "Кухонная плита" : BUILDS[t].name, q = stateOf(s, t);
  if (!q.home) return "";
  if (q.off && (q.jobs.length || isHall(t))) return name + ": никто не работает";
  if (q.full) return name + ": склад полон, готовое ждёт";
  if (q.out && isHall(t)) return name + ": " + FOLK[q.who].name + " " + gone(q.who).toLowerCase();
  if (q.at) return name + ": " + low(q.at.k) + (q.at.n > 1 ? ", готово " + q.at.done + " из " + q.at.n : "");
  if (q.stuck) return name + ": не хватает: " + low(Object.keys(q.stuck)[0]);
  return isHall(t) ? name + ": заказать или сделать" : "";
}
// What they say over their heads. took: an order was given, done: it is ready, lack: something is missing for it, and % is what.
export const SAYS = {
  smelter: { took: ["Принято. Разжигаю.", "Понял. Печь уже гудит."], done: ["Остывает. Забирай.", "Готово. Ещё горячее."], lack: ["Плавить нечего: %", "Стою. Нужно: %"] },
  gunsmith: { took: ["Сделаю. Ступай по делам.", "Принял. Не стой над душой."], done: ["Готово. Проверь.", "Сделано. Лежит на складе."], lack: ["Кончилось: %", "Нечем работать: %"] },
  carpenter: { took: ["Сделаем! Дело доброе.", "Добро! Пила уже поёт."], done: ["Готово! Ладно вышло.", "Готово, принимай работу!"], lack: ["Стою. Мне бы: %", "Скучаю. Нужно: %"] },
  farmer: { took: ["Сварю. Руки мыть!", "Уже на плите. Не подглядывай."], done: ["Готово. Ешь, пока горячее.", "Обед на складе, угощайся."], lack: ["Кастрюля пустая: %", "Варить не из чего: %"] },
  mechanic: { took: ["Сделаем! Мотор любит порядок.", "Принято. Где мой ключ?"], done: ["Готово! Как с завода.", "Сделал. Забирай на складе."], lack: ["Застрял. Нужно: %", "Без этого никак: %"] },
};
// There is some of it, and that stays for the hero: whoever works by himself says so, or nobody would understand what he is waiting for.
export const spares = (k) => "Последнее не беру. Нужно ещё: " + low(k);
export const says = (what, k, n = 0, lack = {}) => { const l = SAYS[k]?.[what], [thing] = Object.entries(lack); return l ? l[n % l.length].replace("%", thing ? low(thing[0]) + (thing[1] > 1 ? ", " + thing[1] : "") : "материал") : ""; };
// The moment itself: what one of them says, what another one says to that, and the hero after it.
export const SPOKEN = "Это уже не двор. Это посёлок.", REPLY = { gunsmith: "Тогда и забор нужен по росту.", carpenter: "Тогда и строить будем по-большому!", smelter: "Пятеро. Сходится. Работы хватит всем.", mechanic: "Вот это бригада! Заживём, братцы!", farmer: "Теперь нас много. Всех накормлю, цыплятки!" };
export const PLAN = "Теперь и строить можно по-крупному.";
export const busy = (k) => form(k, "занят", "занята");

// ---------- older and damaged games ----------
export function sane(s) {
  const fine = Number.isFinite, arr = (v) => (Array.isArray(v) ? v : []), obj = (o) => (o && typeof o === "object" && !Array.isArray(o) ? o : {}), bag = (o) => Object.fromEntries(Object.entries(obj(o)).filter(([k, n]) => ITEMS[k] && fine(n) && n > 0).map(([k, n]) => [k, Math.floor(n)]));
  if (s.town !== undefined && !(s.town && typeof s.town === "object")) delete s.town;
  if (s.town) s.town = { at: fine(s.town.at) ? s.town.at : s.time };
  sound(s);
  // The orders lay in the big buildings once.
  const old = {};
  for (const b of s.built) if (isHall(b.t)) { if (b.jobs || b.ready || b.made) old[WHO[b.t]] = { at: b.at, jobs: b.jobs, ready: b.ready, made: b.made }; for (const k of ["at", "jobs", "ready", "made"]) delete b[k]; }
  const now = (q) => (q && fine(q.t) && fine(q.all) && q.all > 0 ? { now: { t: Math.max(0, Math.min(q.t, q.all)), all: q.all, took: bag(q.took), ...(q.worn ? { worn: bag(q.worn) } : {}), ...(q.more ? { more: bag(q.more) } : {}) } } : {});
  const all = { ...old, ...obj(s.orders) };
  // What another one makes now goes over to him, and what had been taken for the piece in hand lies on the shelves again. What nobody makes
  // for him any more, like clothes since there is a loom, is no order any more either.
  for (const [w, o] of Object.entries(all)) for (const q of [...arr(o?.jobs)]) { const to = WHO[standOf(s, q?.k)]; if (!ITEMS[q?.k] || to === w || !FOLK[w]) continue; o.jobs.splice(o.jobs.indexOf(q), 1); for (const [k, n] of Object.entries(bag(q.now?.took))) shelve(s, k, n, q.now.worn?.[k]); if (!to) continue; const { now: _, ...rest } = q; (all[to] ||= { at: s.time, jobs: [] }).jobs = [...arr(all[to].jobs), rest]; }
  for (const o of Object.values(all)) if (o?.extra && ITEMS[o.extra.k] && !(o.extra.own && SMALL[o.extra.k]) && !WHO[standOf(s, o.extra.k)]) { for (const [k, n] of Object.entries(bag(o.extra.now?.took))) shelve(s, k, n, o.extra.now.worn?.[k]); delete o.extra; }
  s.orders = {};
  for (const [w, o] of Object.entries(all)) {
    if (!FOLK[w] || !o || typeof o !== "object") continue;
    const mine = (q) => q && (q.own ? SMALL[q.k]?.who : WHO[standOf(s, q.k)]) === w && fine(q.done) && q.done >= 0, ready = arr(o.ready).filter((q) => ITEMS[q?.k] && fine(q.n) && q.n > 0);
    const jobs = arr(o.jobs).filter((q) => mine(q) && fine(q.n) && q.n >= 1 && q.done < q.n).slice(0, ROW).map((q) => ({ k: q.k, n: Math.min(MOST, Math.floor(q.n)), done: Math.floor(q.done), ...now(q.now) }));
    const extra = mine(o.extra) && o.extra.now ? { k: o.extra.k, n: 1, done: 0, keep: 1, ...(o.extra.usual ? { usual: 1 } : {}), ...(o.extra.own ? { own: 1 } : {}), ...now(o.extra.now) } : null;
    // Whoever was out is out still, and nobody has to wait longer for him than for anybody who sets out now.
    const load = arr(o.out?.load).filter((q) => ITEMS[q?.[0]] && fine(q[1]) && q[1] >= 1).map(([k, n]) => [k, Math.min(20, Math.floor(n))]), out = load.length && fine(o.out.at) && fine(o.out.till) ? { at: Math.min(o.out.at, s.time), till: Math.min(o.out.till, s.time + AWAY), load } : null;
    s.orders[w] = { at: fine(o.at) ? Math.min(o.at, s.time) : s.time, jobs, ...(extra?.now ? { extra } : {}), ...(ready.length ? { ready } : {}), ...(o.made ? { made: bag(o.made) } : {}), ...(o.found ? { found: bag(o.found) } : {}), ...(out ? { out } : {}), ...(fine(o.next) ? { next: Math.min(o.next, s.time + AWAY + STAY) } : {}), ...(fine(o.walk) && o.walk > 0 ? { walk: Math.floor(o.walk) } : {}) };
  }
  // As many as he keeps by himself is no word of the hero's, see hoard(): the first version wrote it down when he switched it on again.
  s.keep = Object.fromEntries(Object.entries(obj(s.keep)).filter(([k, n]) => piles(k) && fine(n) && ((n >= 1 && Math.floor(n) !== usual(s, k)) || (n === 0 && Object.values(USUAL).some((q) => q[k])))).map(([k, n]) => [k, Math.min(MOST, Math.floor(n))]));
  return s;
}
// For the page about the work and for tests: what is missing for so many of it, at the price of an order.
export const wants = (s, k, n) => missing({ ...s, zone: 0 }, price(k, n));
export const has = (s, t) => !!built(s, t);
