// From the fifth inhabitant on the yard is a settlement: four big buildings instead of shelves and benches, and masters who
// work by order. When it begins, what is made where, how long it takes, what an order costs, and what the masters do while
// the hero is out. Rules and words without a screen, so that tests can cover them. How the buildings look and where one
// stands in them: halls.js and hallview.js, the windows: orders.js, the moment itself: founding.js.
import { BUILDS, FOLK, ITEMS, LEVELS, RECIPES, STANDS } from "./data.js";
import { built, levelOf, missing, nextLevel, note, put, sumOf } from "./inventory.js";
import { form, lives } from "./people.js";
import { arrange, barnOf, stow } from "./stock.js";
import { GLAD, idle, moodOf, souls } from "./village.js";
import { shotsOf, isGun } from "./guns.js";

// ---------- the numbers ----------
// So many have to live here, and so far the border of the yard lies then: a third more room than before.
export const CROWD = 5, WIDE = 24.8;
// An order costs a fifth less, happy masters are a fifth faster. So many orders in a row, so many pieces in one of them.
export const LESS = 0.8, SWIFT = 1.2, ROW = 3, MOST = 60;
// Seconds of play for one piece, or for one batch of it, when all it takes lies there. Ten of a kind, from the ore on, are
// ready sooner than he could gather what they would cost him by hand: only so an order is the better way for many at a time.
const SEC = {
  plank: 2.5, birchplank: 2.5, oakplank: 5, mapleplank: 5, beam: 18, chainsaw: 90,
  ingot: 4, copperbar: 4, steel: 10, titanbar: 10, spring: 7, tube: 16, receiver: 20, plate: 7, disc: 12, armorplate: 18,
  machete: 40, crowbar: 30, vest: 60, helmet: 60, armor: 120, pads: 60, berets: 40, bigpack: 60, cutter: 80, titanpick: 60, blade: 90,
  powder: 5, pistol: 60, shotgun: 80, rifle: 90, crossbow: 80, smg: 110, minigun: 240, section: 18, titanarmor: 180, cararmor: 180,
};
export const secOf = (k) => SEC[k] || 60;

// ---------- the settlement ----------
// Enough of them have a place of their own, and nobody has said it yet.
export const grown = (s) => !s.town && souls(s).length >= CROWD;
export const found = (s) => (s.town ||= { at: s.time });
export const edgeOf = (s, narrow) => (s.town ? WIDE : narrow);
// The big buildings in the order in which they are proposed. In three of them somebody works.
export const BIG = Object.keys(BUILDS).filter((k) => BUILDS[k].instead), HALLS = BIG.filter((k) => BUILDS[k].who);
export const isHall = (t) => HALLS.includes(t);
export const hall = (s, t) => s.built.find((b) => b.t === t) || null;
export const halls = (s) => s.built.filter((b) => isHall(b.t));
export const masterOf = (t) => BUILDS[t].who;
export const hallOf = (k) => HALLS.find((t) => BUILDS[t].who === k) || null;
// In which of them something is made, whether it stands or not.
export const placeOf = (k) => { const at = RECIPES[k]?.at; return isHall(at) ? at : STANDS[at]?.[0] || null; };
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
// Onto the shelves, and on top of them if they are full: what is his is never lost.
function shelve(s, k, n, w) {
  n = stow(s, k, n, w);
  while (n > 0) { s.chest.push(null); n = put(s.chest, s.chest.length, k, n, w); }
}
// The new building has all that the old ones could do. b: it stands already, list: they are gone already.
export function inherit(s, b, list) {
  for (const v of list) if (v.t === "gunbench" && v.grade > 1) b.grade = v.grade - 1;
  // For the story it is the same as if he had built the old ones.
  for (const t of BUILDS[b.t].instead) if (!(s.count["build:" + t] > 0)) note(s, "build:" + t);
  for (const v of list) if (v.store) for (const o of v.store) if (o) shelve(s, o.k, o.n, o.w);
  arrange(s);
  const back = comes(list);
  for (const [k, n] of Object.entries(back)) shelve(s, k, n);
  return back;
}

// ---------- what an order takes ----------
// The masters take from the shelves and out of the wardrobe, never out of his backpack.
const lying = (s, k) => sumOf(s.chest, k) + sumOf(s.closet, k);
function cut(s, k, n) {
  for (const list of [s.chest, s.closet]) for (let i = list.length - 1; i >= 0 && n > 0; i--) {
    const o = list[i];
    if (o?.k !== k) continue;
    const m = Math.min(n, o.n);
    n -= m;
    if (!(o.n -= m)) list[i] = null;
  }
}
// So much of one thing for the i-th piece, the first is 0: all of them together cost a fifth less, rounded once.
const share = (n, i, many = 1) => Math.round(n * (i + many) * LESS) - Math.round(n * i * LESS);
// The whole price of an order.
export const price = (k, n) => Object.fromEntries(Object.entries(RECIPES[k].cost).map(([q, c]) => [q, share(c, 0, n)]));
// Is the building there, and good enough for it?
export const able = (s, k) => { const t = placeOf(k), r = RECIPES[k]; return !!t && !!hall(s, t) && (isHall(r.at) || levelOf(s, r.at) >= (r.lvl || 1)) && (!r.who || lives(s, r.who)); };
// What one piece takes: from the shelves, and what is missing for it. What is made in the same house he makes himself as well,
// that takes its own time. more: what is left over of a batch.
function bill(s, t, cost, out = { take: {}, lack: {}, more: {}, sec: 0 }) {
  for (const [k, n] of Object.entries(cost)) {
    const there = Math.max(0, Math.min(n, lying(s, k) - (out.take[k] || 0))), rest = n - there, r = RECIPES[k];
    if (there) out.take[k] = (out.take[k] || 0) + there;
    if (rest <= 0) continue;
    if (!r || r.order || placeOf(k) !== t || !able(s, k)) { out.lack[k] = (out.lack[k] || 0) + rest; continue; }
    const lots = Math.ceil(rest / (r.n || 1)), over = lots * (r.n || 1) - rest;
    if (over) out.more[k] = (out.more[k] || 0) + over;
    out.sec += secOf(k) * lots;
    bill(s, t, price(k, lots), out);
  }
  return out;
}
const piece = (s, t, job, many = 1, from = job.done) => bill(s, t, Object.fromEntries(Object.entries(RECIPES[job.k].cost).map(([q, c]) => [q, share(c, from, many)])));
// A whole order as it could be given now: seconds until it is ready, and what is missing for all of it.
export function plan(s, k, n) { const { sec, lack } = piece(s, placeOf(k), { k, done: 0 }, n); return { sec: (sec + secOf(k) * n) / (speedOf(s, masterOf(placeOf(k))) || 1), lack }; }

// ---------- giving orders ----------
// jobs: [{ k, n, done, now }]. n: so many pieces or batches, done: so many of them are ready, now: the one he is at:
// { t, all: seconds, took: what he took for it, more }.
export const jobsOf = (b) => b?.jobs || [];
// Why it cannot be ordered now, or nothing.
export function refuses(s, k, n = 1) {
  const t = placeOf(k), b = t && hall(s, t), r = RECIPES[k];
  if (!b) return "Сначала " + (t ? BUILDS[t].name.toLowerCase() : "большое здание");
  if (!lives(s, masterOf(t))) return "Нужен " + FOLK[masterOf(t)].job;
  if (!able(s, k)) return r.lvl > 2 ? "Сначала улучшите кузницу" : "Этого здесь пока не делают";
  return !grows(b, k, n) && jobsOf(b).length >= ROW ? "Уже три заказа, больше не взять" : "";
}
// The same thing twice in a row is one bigger order, as long as it does not get too big.
const grows = (b, k, n) => { const last = jobsOf(b).at(-1); return last?.k === k && last.n + n <= MOST; };
export function order(s, k, n = 1) {
  if (!(n >= 1 && n <= MOST) || refuses(s, k, n)) return false;
  const b = hall(s, placeOf(k)), more = grows(b, k, n);
  b.jobs ||= [];
  // Whoever had nothing to do begins now, not when he had finished the last one.
  if (!b.jobs.length) b.at = s.time;
  if (more) b.jobs.at(-1).n += n; else b.jobs.push({ k, n, done: 0 });
  return true;
}
// Taken back: what he had taken for the piece he was at lies on the shelves again.
export function cancel(s, t, i) {
  const b = hall(s, t), job = jobsOf(b)[i];
  if (!job) return false;
  b.jobs.splice(i, 1);
  for (const [k, n] of Object.entries(job.now?.took || {})) shelve(s, k, n);
  arrange(s);
  return true;
}
// All that would be lost with the house: what he has in his hands, and what waits for a place on the shelves.
export function held(b) {
  const back = {}, add = (k, n) => (back[k] = (back[k] || 0) + n);
  for (const job of jobsOf(b)) for (const [k, n] of Object.entries(job.now?.took || {})) add(k, n);
  for (const o of b.ready || []) add(o.k, o.n);
  return back;
}

// ---------- the work ----------
// Hungry ones do not work, happy ones are faster, see village.js.
export const speedOf = (s, k) => (!lives(s, k) || idle(s) ? 0 : moodOf(s, k) >= GLAD ? SWIFT : 1);
// The first order that has everything it takes. He begins with the next one if there is nothing for the first.
function begin(s, b) {
  for (const job of b.jobs) {
    const { take, lack, more, sec } = piece(s, b.t, job);
    if (Object.keys(lack).length) continue;
    for (const [k, n] of Object.entries(take)) cut(s, k, n);
    arrange(s);
    job.now = { t: 0, all: secOf(job.k) + sec, took: take, ...(Object.keys(more).length ? { more } : {}) };
    return job;
  }
  return null;
}
// Puts away what is ready. What finds no room waits in the house, and he waits with it. Returns true when all of it lies there.
function clear(s, b) {
  if (!b.ready) return true;
  b.ready = b.ready.map((o) => ({ ...o, n: stow(s, o.k, o.n, o.w) })).filter((o) => o.n);
  if (!b.ready.length) delete b.ready;
  return !b.ready;
}
// Called again and again, wherever the hero is: only the clock of the game counts, never that of the world outside. Returns
// what has become ready since: [{ t, k, n, all }], all: that was the last piece of an order.
export function work(s) {
  const got = [];
  for (const b of halls(s)) {
    let sec = Math.max(0, s.time - (b.at ?? s.time));
    b.at = s.time;
    if (!b.jobs?.length && !b.ready) continue;
    b.jobs ||= [];
    // As long as the yard is attacked they hide behind their doors.
    const speed = s.wave ? 0 : speedOf(s, masterOf(b.t));
    for (let i = 0; i < 999 && clear(s, b) && speed; i++) {
      const job = b.jobs.find((q) => q.now) || (sec > 0 && begin(s, b));
      if (!job) break;
      const rest = (job.now.all - job.now.t) / speed;
      if (rest > sec) { job.now.t += sec * speed; break; }
      sec -= rest;
      const n = RECIPES[job.k].n || 1, w = isGun(job.k) ? shotsOf(s, job.k) : undefined;
      b.ready = [{ k: job.k, n, ...(w === undefined ? {} : { w }) }, ...Object.entries(job.now.more || {}).map(([k, m]) => ({ k, n: m }))];
      delete job.now;
      job.done++;
      note(s, "craft:" + job.k, n);
      // What he has not seen he finds on the card when he comes home.
      if (s.zone) (b.made ??= {})[job.k] = (b.made[job.k] || 0) + n;
      const all = job.done >= job.n;
      if (all) b.jobs.splice(b.jobs.indexOf(job), 1);
      got.push({ t: b.t, k: job.k, n, all, sum: job.n * n });
    }
  }
  return got;
}
// What was made while he was out, for the card at home. Asked once: then it is told.
export function harvest(s) {
  return halls(s).map((b) => { const made = b.made; delete b.made; const st = stateOf(s, b.t); return [masterOf(b.t), Object.entries(made || {}), st.stuck ? Object.entries(st.stuck) : [], st.full]; }).filter(([, made, stuck, full]) => made.length || stuck.length || full);
}

// ---------- how it stands with them ----------
// Seconds until an order is done, as far as it can be told now.
export function rest(s, t, job) {
  const speed = speedOf(s, masterOf(t)) || 1, now = job.now ? 1 : 0, left = job.n - job.done - now;
  return ((now ? job.now.all - job.now.t : 0) + (left ? piece(s, t, job, left, job.done + now).sec + left * secOf(job.k) : 0)) / speed;
}
// at: the order he is at, stuck: what is missing for the first one that cannot go on, when he can do no other either, full: no
// room for what is ready, free: nothing is ordered, off: hungry. sum: seconds for all of it.
export function stateOf(s, t) {
  const b = hall(s, t), jobs = jobsOf(b), at = jobs.find((q) => q.now) || null, off = !speedOf(s, masterOf(t));
  const lacks = jobs.map((job) => { const { lack } = job === at ? { lack: {} } : piece(s, t, job); return Object.keys(lack).length ? lack : null; });
  const first = !at && jobs.length && !lacks.some((v) => !v) ? lacks[0] : null;
  return { b, jobs, at, lacks, stuck: b?.ready ? null : first, full: !!b?.ready, free: !!b && !jobs.length && !b.ready, off, sum: jobs.reduce((a, q) => a + rest(s, t, q), 0) };
}
// Somebody is at it right now. Asked for every picture, so nothing is counted here.
export const active = (s, t) => { const b = hall(s, t); return jobsOf(b).some((q) => q.now) && speedOf(s, masterOf(t)) > 0; };
// What the small sign on the plate says: "short": something is missing or there is no room, "free": somebody could do more.
export function alarm(s) {
  if (!s.town) return "";
  const all = halls(s).map((b) => stateOf(s, b.t));
  return all.some((q) => q.stuck || q.full) ? "short" : all.some((q) => q.free) ? "free" : "";
}

// ---------- what comes next for him ----------
// Four big buildings, then the first order. Beside the wishes of the people it is a line of its own in the list of tasks.
const NEXT = { barn: "Построить большой склад", smeltery: "Построить плавильню", smithy: "Построить кузницу", sawmill: "Построить лесопилку" };
export function errand(s) {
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
export const DOES = { smeltery: "Плавит", smithy: "Куёт", sawmill: "Пилит" };
const WOOD = ["beam", "chainsaw"], SEWN = ["bigpack", "pads", "berets"], MIXED = ["powder"], PUT = ["pistol", "shotgun", "rifle", "crossbow", "smg", "minigun", "cutter", "chainsaw"];
export const doing = (t, k) => (PUT.includes(k) ? "Собирает" : SEWN.includes(k) ? "Шьёт" : MIXED.includes(k) ? "Смешивает" : WOOD.includes(k) ? "Делает" : DOES[t]) + ": " + low(k);
// What he does there when nothing is ordered, or while something is missing.
export const TIDY = { smeltery: "Чистит печь", smithy: "Точит инструмент", sawmill: "Сметает опилки" };
// Beside the button with the hand.
export function label(s, t) {
  const { name } = BUILDS[t], q = stateOf(s, t);
  if (q.off) return name + ": никто не работает";
  if (q.full) return name + ": склад полон, готовое ждёт";
  if (q.at) return name + ": " + low(q.at.k) + (q.at.n > 1 ? ", готово " + q.at.done + " из " + q.at.n : "");
  if (q.stuck) return name + ": не хватает: " + low(Object.keys(q.stuck)[0]);
  return name + ": заказать или сделать";
}
// What they say over their heads. took: an order was given, done: it is ready, lack: something is missing for it.
export const SAYS = {
  smelter: { took: ["Принято. Разжигаю.", "Понял. Печь уже гудит."], done: ["Остывает. Забирай.", "Готово. Ещё горячее."], lack: ["Плавить нечего. Печь скучает.", "Стою. Не хватает сырья."] },
  gunsmith: { took: ["Сделаю. Ступай по делам.", "Принял. Не стой над душой."], done: ["Готово. Проверь.", "Сделано. Лежит на складе."], lack: ["Железо кончилось. Жду.", "Нечем работать. Привези."] },
  carpenter: { took: ["Сделаем! Дело доброе.", "Добро! Пила уже поёт."], done: ["Готово! Ладно вышло.", "Готово, принимай работу!"], lack: ["Дерева бы ещё. Стою.", "Пилить нечего. Скучаю."] },
};
export const says = (what, k, n = 0) => { const l = SAYS[k]?.[what]; return l ? l[n % l.length] : ""; };
// The moment itself: what one of them says, what another one says to that, and the hero after it.
export const SPOKEN = "Это уже не двор. Это посёлок.", REPLY = { gunsmith: "Тогда и забор нужен по росту.", carpenter: "Тогда и забор раздвинем!", smelter: "Пятеро. Сходится. Двигаем забор.", mechanic: "Раздвигай забор, братцы!", farmer: "Тесно нам. Двигайте забор, цыплятки!" };
export const PLAN = "Теперь и строить можно по-крупному.";
export const busy = (k) => form(k, "занят", "занята");

// ---------- older and damaged games ----------
export function sane(s) {
  const fine = Number.isFinite, arr = (v) => (Array.isArray(v) ? v : []), bag = (o) => Object.fromEntries(Object.entries(o && typeof o === "object" ? o : {}).filter(([k, n]) => ITEMS[k] && fine(n) && n > 0).map(([k, n]) => [k, Math.floor(n)]));
  if (s.town !== undefined && !(s.town && typeof s.town === "object")) delete s.town;
  if (s.town) s.town = { at: fine(s.town.at) ? s.town.at : s.time };
  for (const b of halls(s)) {
    b.at = fine(b.at) ? Math.min(b.at, s.time) : s.time;
    const jobs = arr(b.jobs).filter((q) => q && placeOf(q.k) === b.t && fine(q.n) && q.n >= 1 && fine(q.done) && q.done >= 0 && q.done < q.n).slice(0, ROW).map(({ k, n, done, now }) => ({ k, n: Math.min(MOST, Math.floor(n)), done: Math.floor(done), ...(now && fine(now.t) && fine(now.all) && now.all > 0 ? { now: { t: Math.max(0, Math.min(now.t, now.all)), all: now.all, took: bag(now.took), ...(now.more ? { more: bag(now.more) } : {}) } } : {}) }));
    if (jobs.length) b.jobs = jobs; else delete b.jobs;
    const ready = arr(b.ready).filter((o) => ITEMS[o?.k] && fine(o.n) && o.n > 0);
    if (ready.length) b.ready = ready; else delete b.ready;
    if (b.made) b.made = bag(b.made);
  }
  return s;
}
// For the page about the work and for tests: what is missing for so many of it, at the price of an order.
export const wants = (s, k, n) => missing({ ...s, zone: 0 }, price(k, n));
export const has = (s, t) => !!built(s, t);
