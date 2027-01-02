// What one outing has to give. It is worked out from one number before he opens the first box, so it is the same after a new start of the
// page: whose boxes stand there, a handful of small parts for his engines, one thing nobody expects, and of the special things none
// twice. What he brought home the last time lies there less often this time. Rules without a screen, so that tests can cover them.
import { BUILDS, LOOT, ITEMS } from "./data.js";
import { BOXES, PLACES } from "./boxes.js";
import { isWild } from "./atlas.js";
import { built, put } from "./inventory.js";
import { SPECIAL, hash, random } from "./loot.js";
import { nodesOf, usesOf } from "./nodes.js";
import { usesOf as hangs } from "./outfit.js";
import { RIG, whole as stands } from "./rig.js";
import { lockOf } from "./roads.js";
import { LIE } from "./wheels.js";

const special = (k) => SPECIAL.includes(k);
// How likely something is that he brought home last time.
export const AGAIN = 0.3;
const whole = (v, top) => Math.min(top, Math.max(0, Math.floor(+v) || 0)), some = (r, [k, a, b]) => ({ k, n: a + Math.floor(r() * (b - a + 1)) });
const sum = (o) => Object.values(o).reduce((a, n) => a + n, 0);
// One of them by weight: [thing, least, most, weight].
const any = (list, r) => { let v = r() * list.reduce((a, q) => a + q[3], 0); return list.find((q) => (v -= q[3]) < 0) || list.at(-1); };
const mix = (list, r) => { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

// ---------- he sets out ----------
// s.luck: seed: the number everything follows from, not: the special things that do not lie there this time, last: what he brought
// home from the outing before, sum: how many of each he had found in his life when he left, t: when he came to this place, gifts: the
// last surprises, home: he has been at home since.
const sums = (s) => Object.fromEntries(SPECIAL.map((k) => [k, s.count?.["get:" + k] || 0]));
const brought = (s, L) => SPECIAL.filter((k) => (s.count?.["get:" + k] || 0) > (L.sum?.[k] ?? 1e9));
// The story asks for three of them, so they lie there until he has found as many.
const must = (s, k) => k === "chip" && !(s.count?.["get:chip"] >= 3);
// He comes to a place. Between two places without his own door in between it is still the same outing. Called by setOut() in wild.js.
export function turn(s, zone, dice = Math.random) {
  const old = s.luck && typeof s.luck === "object" ? s.luck : {};
  if (!zone) return void (s.luck = { ...old, last: old.home ? old.last || [] : brought(s, old), home: 1 });
  const fresh = !old.seed || !!old.home, last = (fresh ? old.last : null) || [], seed = 1 + Math.floor(dice() * 2147483000), r = random(seed ^ 0x2f6b);
  const not = SPECIAL.filter((k) => !must(s, k) && (last.includes(k) ? r() >= AGAIN : !fresh && (old.not?.includes(k) || brought(s, old).includes(k))));
  s.luck = { seed, not, last, sum: fresh ? sums(s) : old.sum || sums(s), t: s.time || 0, gifts: old.gifts || [] };
}
// He died out there: the outing is over, and what he had found on it never came home. So it may lie there again the very next time.
export function fallen(s) { const L = luckOf(s); s.luck = { ...L, last: L.home ? L.last : [], home: 1 }; }
// Games from before do not know it: then it follows from what they do know, so that it stays the same until he leaves.
export function luckOf(s) {
  if (!s.luck?.seed) s.luck = { seed: 1 + (hash([s.zone, s.trips, s.xp].join()) % 2147483000), not: [], last: [], sum: sums(s), t: s.time || 0, gifts: [], ...(s.zone ? {} : { home: 1 }) };
  return s.luck;
}
// Whatever a game says about it, only what makes sense is used.
export function settleLuck(s) {
  const v = s.luck, kinds = (l) => (Array.isArray(l) ? l.filter(special) : []);
  if (!v || typeof v !== "object" || !(whole(v.seed, 2147483647) > 0)) { delete s.luck; return s; }
  s.luck = { seed: whole(v.seed, 2147483647), not: kinds(v.not), last: kinds(v.last), sum: v.sum && typeof v.sum === "object" ? Object.fromEntries(SPECIAL.map((k) => [k, whole(v.sum[k], 1e6)])) : sums(s), t: Number.isFinite(v.t) ? v.t : s.time || 0, gifts: (Array.isArray(v.gifts) ? v.gifts : []).filter((k) => ITEMS[k]).slice(-3), ...(v.home ? { home: 1 } : {}) };
  return s;
}

// ---------- the small parts ----------
// The same wood he comes back to still has what it had.
const seedOf = (s, zone) => (isWild(zone) && s.wild?.zone === zone && s.wild.seed ? s.wild.seed : luckOf(s).seed);
// So many of each this time: together about what the place is good for, but one time more of this and one time more of that.
export function parts(s, zone) {
  const { parts: all } = PLACES[zone], r = random(seedOf(s, zone) ^ 0x77a1), much = sum(all) * (0.92 + r() * 0.16), list = Object.entries(all).map(([k, n]) => [k, n * (0.45 + r() * 1.1)]), f = much / list.reduce((a, [, n]) => a + n, 0), got = {};
  let over = 0;
  for (const [k, n] of list) { const v = n * f + over; got[k] = Math.max(0, Math.round(v)); over = v - got[k]; }
  return got;
}
// Whose boxes stand there: every one of the three kinds comes at least once when there are enough of them, else two of them.
export function kinds(s, zone, n) {
  const r = random(seedOf(s, zone) ^ 0x31c7), all = mix(PLACES[zone].kinds, r).slice(0, n > 3 && r() < 0.6 ? 3 : 2);
  return mix(Array.from({ length: n }, (_, i) => all[i < all.length ? i : Math.floor(r() * all.length)]), r);
}
// Where they stand in a big place: some of the corners it has for them, never two of them close together. free: is there room today?
export function corners(s, zone, free) {
  const out = [];
  for (const q of mix(PLACES[zone].at || [], random(luckOf(s).seed ^ 0x2a4d))) if (out.length < PLACES[zone].n && free(...q) && out.every((o) => Math.hypot(o[0] - q[0], o[1] - q[1]) > 9)) out.push(q);
  return out;
}
// What lies in the boxes of a place whatever they are. The first ones of all, as long as the first road is not free: he needs
// something to shoot with, so its parts lie on top.
export const tableOf = (s, zone) => ({ 1: lockOf(s, 2) ? LOOT.field : LOOT.crate, 2: LOOT.army, 3: LOOT.depot, 9: LOOT.oak, 10: LOOT.deep, 11: LOOT.black })[zone] || {};

// ---------- the boxes ----------
// n boxes, and red: the red ones of the depot. held: who has which of the special things already, see share(). inside: so many
// of the small parts lie in houses. Returns { boxes: [{ kind, list }], reds: [list], odd: which special things there are now }.
// What lies in them on the whole is what always lay in them: every thing of the table is thrown for once for every box, only then it is
// put into the box where it belongs.
export function haul(s, zone, n, red = 0, { held = new Map(), inside = {} } = {}) {
  const L = luckOf(s), { gift, odd: more = {} } = PLACES[zone], seed = seedOf(s, zone), r = random(seed ^ 0x5bd1), table = tableOf(s, zone);
  const boxes = kinds(s, zone, n).map((kind) => ({ kind, list: Array(10).fill(null) })), reds = Array.from({ length: red }, () => Array(10).fill(null)), all = [...boxes, ...reds.map((list) => ({ kind: "red", list }))], odd = new Set(held.keys());
  const full = (b) => b.list.filter(Boolean).length, one = (list, r) => list[Math.floor(r() * list.length)];
  // What finds no room in it goes into the next one.
  const lay = (box, k, m, w) => { for (const b of [box, ...all]) if (b && m) m = put(b.list, 10, k, m, w); };
  // The box it belongs to, else any, and rather one that is not crammed already.
  const fits = (what, k, from = boxes) => { const own = from.filter((b) => (b.kind === "red" ? RED : BOXES[b.kind])[what].includes(k)), l = own.length ? own : from, room = l.filter((b) => full(b) < 6); return room.length ? room : l; };
  const free = (k) => !odd.has(k) && !L.not.includes(k);
  for (let i = 0; i < n; i++) for (const [k, [a, b, chance, ...left]] of Object.entries(table)) if (!special(k) && r() < chance) lay(one(fits("holds", k), r), k, a + Math.floor(r() * (b - a + 1)), left.length ? Math.max(1, Math.round(ITEMS[k].wear * (left[0] + r() * (left[1] - left[0])))) : undefined);
  for (let i = 0; i < red; i++) for (const [k, a, b, chance] of RED.items) if (r() < chance) lay({ list: reds[i] }, k, a + Math.floor(r() * (b - a + 1)));
  if (PLACES[zone].n) for (const box of boxes) for (const [k, a, b, chance] of BOXES[box.kind].has || []) if (r() < chance) lay(box, k, a + Math.floor(r() * (b - a + 1)));
  // Of the special things one at the most, as likely as with many boxes before.
  const rare = random(seed ^ 0x6e3d);
  for (const k of new Set([...Object.keys(table), ...Object.keys(more)])) {
    const own = table[k], chance = more[k] ?? 1 - (1 - own[2]) ** n;
    if (!special(k) && !more[k]) continue;
    if (rare() < chance && (!special(k) || free(k))) { lay(one(fits("holds", k), rare), k, special(k) ? 1 + (rare() < 0.35 && ITEMS[k].max > 5 ? 1 : 0) : 1 + Math.floor(rare() * 2)); if (special(k)) odd.add(k); }
  }
  // The boards: all that the story asks for in one of the red boxes.
  if (red && free("chip")) { lay({ list: one(reds, rare) }, "chip", must(s, "chip") ? 3 : 2); odd.add("chip"); }
  // The small parts by the handful, and first of all where there are none yet: whoever opens a box finds something for his engines in it.
  const small = random(seed ^ 0x19f5), rest = parts(s, zone), few = (b) => b.list.filter((o) => o && rest[o.k] >= 0).length;
  for (const [k, m] of Object.entries(rest)) {
    let left = m - (inside[k] || 0);
    const own = mix(fits("parts", k, all), small).sort((a, b) => few(a) - few(b)), two = left > 3 || (left > 1 && own[1] && !few(own[1]));
    for (let i = 0; left > 0 && i < 2; i++) { const now = i || !two ? left : Math.ceil(left / 2); lay(own[i % own.length], k, now); left -= now; }
  }
  // What nobody expects here. It waits where there is least to be had.
  if (boxes.length) {
    const luck = random(L.seed ^ 0x4b2f), list = gift.filter(([k]) => !L.gifts.includes(k) && (!special(k) || free(k))), v = list.length && any(list, luck);
    if (v) { const o = some(luck, v), wear = ITEMS[v[0]].wear, box = [...boxes].sort((a, b) => full(a) - full(b))[0]; lay(box, o.k, o.n, wear ? Math.max(1, Math.round(wear * (0.4 + luck() * 0.35))) : undefined); if (special(o.k)) odd.add(o.k); box.gift = o.k; }
  }
  // Nobody opens a box for nothing.
  for (const { list } of all) if (!list.some(Boolean)) put(list, 10, "cloth", 1);
  return { boxes, reds, odd };
}
// The red boxes of the depot: boards, and what else belongs to electricity. The same nuts, tape and bandages as ever.
export const RED = { holds: [], parts: ["wire", "fuse", "plug"], items: [["bolts", 1, 3, 0.8], ["tape", 1, 2, 0.6], ["bandage", 1, 2, 0.6]] };
// He has seen the surprise: it does not come again so soon.
export function noted(s, k) { const L = luckOf(s); if (k && L.gifts.at(-1) !== k) L.gifts = [...L.gifts.filter((v) => v !== k), k].slice(-3); }

// ---------- cupboards and shelves ----------
// A workbench, a boot, a heap of tyres: here small parts lie in the houses of the big places as well.
const WORKS = ["toolbox", "parts", "tires", "car", "wreck", "tools8", "kit8", "tech8", "store8", "aero12", "depot7", "lab", "lab7", "crate"];
// The houses of a place. rolled(f): what would lie in this one. Of every special thing only one keeps its handful, as big as there is
// much of it here, all the others have something else. Returns { held: Map of thing to { id, n }, inside: { part: n }, more: Map of id to stacks }.
export function share(s, zone, finds, rolled) {
  const L = luckOf(s), r = random(L.seed ^ 0x7c21), lots = {}, held = new Map(), inside = {}, more = new Map();
  for (const f of finds) for (const o of rolled(f)) if (o && special(o.k)) (lots[o.k] ??= []).push([f, o.n, !!f.sure?.[o.k]]);
  for (const [k, l] of Object.entries(lots)) {
    if (L.not.includes(k)) continue;
    const sure = l.filter((v) => v[2]), [f] = (sure.length ? sure : l)[Math.floor(r() * (sure.length || l.length))];
    held.set(k, { id: f.id, n: Math.max(1, Math.min(ITEMS[k].max, Math.round(Math.sqrt(l.reduce((a, v) => a + v[1], 0))))) });
  }
  if (PLACES[zone]?.n) {
    const spots = mix(finds.filter((f) => WORKS.includes(f.pool) && f.spots.length > 1), r).slice(0, 3), all = Object.entries(parts(s, zone)).filter(([, n]) => n > 1);
    spots.forEach((f, i) => { const [k, n] = all[(i + (L.seed % 7)) % all.length], m = Math.max(1, Math.round(n * 0.45)); if (inside[k]) return; inside[k] = m; more.set(f.id, [{ k, n: m }]); });
  }
  return { held, inside, more };
}
// ---------- pockets ----------
// How strong he was. 0: one of the many, 1: one who asks for care, 2: a strong one, 3: a boss.
export const classOf = (spec) => (spec.boss ? 3 : spec.animal ? 0 : spec.hp >= 250 || spec.big ? 2 : spec.hp >= 100 || spec.hue || spec.armor ? 1 : 0);
// Nothing jumps out of anybody: he opens the pockets of a dead one as he opens a box, and there is hardly anything in them. HAS: so many of a
// hundred have anything at all, one thing of their own kind. PART: with so many there is a part of an engine as well, that is what a strong one
// is worth. ARMED: and very rarely somebody still has a tool in his belt with which he once went out.
export const HAS = [0.45, 0.7, 0.9], PART = [0.01, 0.12, 0.35], ARMED = [0.004, 0.012, 0.03], HOME = 0.35;
// [thing, least, most, weight, worn from, to]
const PARTS = [["cog", 1, 1, 5], ["bolts", 1, 2, 5], ["spring", 1, 1, 3], ["tape", 1, 1, 3], ["plastic", 1, 1, 2], ["bearing", 1, 1, 2], ["belt", 1, 1, 2], ["hose", 1, 1, 2], ["plug", 1, 1, 2], ["powder", 1, 2, 2], ["filter", 1, 1, 1.5], ["med", 1, 1, 1], ["battery", 1, 1, 0.4]];
const BELT = [["knife", 1, 1, 4], ["axe", 1, 1, 4, 0.25, 0.6], ["bat", 1, 1, 3, 0.25, 0.6], ["crowbar", 1, 1, 2, 0.25, 0.6], ["nailbat", 1, 1, 1, 0.25, 0.6]];
// A gun on one of them is as rare as that.
const GUN = 0.1;
// What he has found once in a while for his first bed: until then it is a little less rare, from the third outing on.
const wanting = (s) => s.trips >= 3 && !(s.count?.["get:seeds"] > 0) && !["potato", "cabbage", "corn", "gourd"].some((k) => s.count?.["get:" + k] > 0);
// His pockets, ten of them. odd: special things that lie in this place already, none of them is there twice.
export function carries(s, spec, odd, r = Math.random) {
  const list = Array(10).fill(null), c = Math.min(2, classOf(spec)), L = luckOf(s), not = [...(odd || []), ...L.not, ...brought(s, L)], home = s.zone ? 1 : HOME;
  const own = Object.entries(spec.loot || {}).map(([k, v]) => { const [a, b, share, ...left] = Array.isArray(v) ? v : [1, 1, v]; return [k, a, b, share * (ITEMS[k].slot === "gun" ? GUN : 1), ...left]; });
  const piece = (pool, share) => {
    const free = pool.filter(([k]) => !not.includes(k));
    if (r() >= share * home || !free.length) return;
    const [k, a, b, , from = 0.25, to = 0.6] = any(free, r), { wear } = ITEMS[k];
    put(list, list.length, k, a + Math.floor(r() * (b - a + 1)), wear ? Math.max(1, Math.round(wear * (from + r() * (to - from)))) : undefined);
    if (special(k)) { not.push(k); odd?.add(k); }
  };
  // What he holds in his hands is there, whatever the dice say: [thing, how much is left of it, how often it has been mended], see posts.js.
  for (const [k, w, fix] of spec.gives || []) put(list, list.length, k, 1, { w, fix });
  piece(own, HAS[c]);
  piece(PARTS, PART[c]);
  piece(BELT, ARMED[c]);
  if (s.zone && r() < (wanting(s) ? 0.1 : 0.012)) put(list, list.length, "seeds", 1);
  return list;
}
// Whatever else is put into this place, the rucksack behind a door for one: draw(not) gives [[thing, how many]] without those it is told.
export function once(s, odd, draw) {
  const list = draw([...(odd || []), ...luckOf(s).not]);
  for (const [k] of list) if (special(k)) odd?.add(k);
  return list;
}

// ---------- what it is good for ----------
// He finds the small parts long before he knows what they are good for. That he sees as soon as there is a stand for the motorcycle at
// home, or a room for the car.
export const sees = (s, kind) => stands(s, kind) || !!built(s, RIG[kind].at);
// One of the big parts in one piece: nobody can count on where it lies.
export const windfall = (k) => !!LIE[k];
const VEHICLE = { moto: "мотоцикл", grom: "«Гром»" }, low = (t) => t[0].toLowerCase() + t.slice(1);
// One line on the page of a thing: "мотоцикл, двигатель", what most of them go into, or that nobody knows yet, or nothing at all for
// what no vehicle needs. What drives already is no longer of interest. others: it is good for something else besides, and that he knows.
export function goesInto(s, k, others = 0) {
  // One of the big ones is a whole node, and what it belongs to anybody can see.
  if (windfall(k)) { const v = LIE[k].car ? "grom" : "moto"; return [VEHICLE[v] + ", " + low((nodesOf(v).find((q) => q.id === k) || ITEMS[k]).name)]; }
  const all = usesOf(k), known = Object.keys(VEHICLE).filter((v) => sees(s, v) && all.some((q) => q.kind === v)), now = known.filter((v) => !stands(s, v));
  if (!all.length || (others && !now.length)) return [];
  if (!known.length) return ["пока непонятно"];
  // Everything stands: only what can still be hung on the motorcycle wants some of it, see aims().
  if (!now.length) return others ? [] : ["всё уже собрано"];
  const list = now, most = all.filter((q) => q.kind === list[0]).sort((a, b) => b.n - a.n)[0];
  return [list.map((v) => VEHICLE[v]).join(" и ") + (others || list.length > 1 ? "" : ", " + low(most.name))];
}
// What a thing is good for, the vehicle he is after first. others: the names of all it is needed for besides. The motorcycle is told by its
// nodes alone, or its name would stand there before he has seen its stand.
export const aims = (s, k, others) => { const l = [...(stands(s, "moto") ? hangs(k, s).map((q) => low(q.name)) : []), ...others.filter((v) => v !== BUILDS.moto.name).map(low)]; return [...goesInto(s, k, l.length), ...l]; };
// One line of that page has room for so many letters, the word before them and the full stop among them: measured on the glass.
export const room = () => (globalThis.innerWidth < 720 ? 39 : 43);
// As many of them as fit into it, the most important one first and always. more: what is said when not all of them do.
export function inLine(word, list, more = "") {
  let text = "", n = 0;
  for (const v of list) { const next = text + (n ? ", " : "") + v; if (n && (word + ": " + next + (n + 1 < list.length ? more : "") + ".").length > room()) break; text = next; n++; }
  return "<b>" + word + ":</b> " + text + (n < list.length ? more : "") + ".";
}
// What he says when he holds one of them for the first time in his life.
export const WONDER = {
  gasket: "Резиновые кольца. От чего они?", rubber: "Кусок покрышки. Протектор ещё живой.", spoke: "Спицы. Ровные, без ржавчины.", wire: "Провод. Внутри ещё медь.", bulb: "Лампочка. И целая, надо же.", fuse: "Предохранитель. Откуда он тут?", lever: "Рычаг с ручкой. Тормоз, что ли?",
  hose: "Шланг на хомутах. Что по нему текло?", bearing: "Подшипник. Щёлкнешь, и не остановить.", belt: "Зубчатый ремень. Крутил что-то большое.", filter: "Фильтр. Через него дышал мотор.", plug: "Свеча. Ей бы искру, и оживёт.", jet: "Латунный винтик с дыркой. Тонкая работа.", float: "Латунный бочонок. Лёгкий, внутри пусто.", valve: "Стальной грибок. Такие стучат в моторе.", cog: "Шестерня. Все зубья на месте.", piston: "Поршень! Настоящий, с кольцами.",
};
