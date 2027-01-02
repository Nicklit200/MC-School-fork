// What he does with his guns at the bench: which of them he has and where they lie, what he puts on and takes off again, and how one that has
// jammed shoots again. Rules with his things, without a picture: what each part does is in gunmods.js, the scene is gunshop.js.
import { built, count, missing, note, slotCount, take } from "./inventory.js";
import { arrange, boxes, grant } from "./stock.js";
import { rank, solid } from "./skills.js";
import { HANDS } from "./inhand.js";
import { CARE, MODS, SCRAP, canTune, equipped, fitsOn, fullOf, has, inPlace, jammed, looks, modsOf, nextOf, spent, timesOf, wantsCare } from "./gunmods.js";

// Only at his own gun bench, or in the smithy that stands in its place.
export const atBench = (s) => !s.zone && !!built(s, "gunbench");
// Every gun of his on which something can be put: in his hands, the one in front first, in the backpack, in the boxes of what he rides, on the shelves. Each as
// { list, i }: where it lies.
export function guns(s) {
  const out = [], look = (list, i) => { if (canTune(list[i]?.k)) out.push({ list, i }); };
  for (const p of HANDS) look(s.gear, p);
  s.bag.slice(0, slotCount(s)).forEach((_, i) => look(s.bag, i));
  for (const list of Object.values(boxes(s))) list?.forEach((_, i) => look(list, i));
  s.chest.forEach((_, i) => look(s.chest, i));
  return out;
}
export const gunAt = (at) => at?.list[at.i] || null;
// The one he means when he only says "a pistol": what has jammed comes first, then the one in his hand, then the next. k: nothing for any gun.
export const pick = (s, k) => { const l = guns(s).filter((at) => !k || gunAt(at).k === k); return l.find((at) => jammed(gunAt(at))) || l[0] || null; };
// The gun that waits for his hands at the bench: its page comes first when he steps up to it.
export const waiting = (s) => { const o = gunAt(pick(s)); return jammed(o) ? o.k : ""; };
// The one for a part that lies ready: what has it already needs no second one.
export const pickFor = (s, id) => guns(s).find((at) => fitsOn(gunAt(at).k, id) && !has(gunAt(at), id)) || null;
// Two guns of the same kind, equally worn and with the same things on them, are one as good as the other.
const twin = (a, b) => a?.k === b.k && a.w === b.w && timesOf(a) === timesOf(b) && looks(a) === looks(b);
// Another gun lies where this one was. off: what came off it, that goes to the shelves. Returns where the gun is now.
function put(s, { list, i }, q, off) {
  list[i] = q;
  if (off) grant(s, off);
  if (list !== s.chest) return { list, i };
  // On the shelves everything has its order.
  arrange(s);
  return { list, i: s.chest.findIndex((o) => twin(o, q)) };
}
// He has screwed it on: the part is taken from where it lies, and what was in its place is his again. Nothing when that is not possible.
export function mount(s, at, id) {
  const o = gunAt(at);
  if (!o || !fitsOn(o.k, id) || has(o, id) || count(s, id) < 1) return null;
  const old = inPlace(o, MODS[id].at);
  take(s, id, 1);
  note(s, "fit");
  note(s, "fit:" + id);
  return put(s, at, equipped(o, [...modsOf(o).filter((v) => v !== old), id]), old);
}
// He takes it off again. Nothing is lost by that: it lies on his shelves for another gun.
export function unmount(s, at, id) {
  const o = gunAt(at);
  return o && has(o, id) ? put(s, at, equipped(o, modsOf(o).filter((v) => v !== id)), id) : null;
}
// From the third time on his hands know how it is done: then it goes quickly.
export const QUICK = 2;
export const knowsFit = (s) => (s.count?.fit || 0) >= QUICK;
export const knowsCare = (s) => (s.count?.care || 0) >= QUICK;

// ---------- once more ----------
// What it takes. A master needs nothing but the rag.
export const careOf = (s, k) => (rank(s, "smith") >= 10 ? { cloth: CARE[k].cloth } : CARE[k]);
export const canCare = (s, o) => wantsCare(o) && !missing(s, careOf(s, o.k)).length;
export function care(s, at) {
  const o = gunAt(at);
  if (!o || !canCare(s, o)) return null;
  for (const [k, n] of Object.entries(careOf(s, o.k))) take(s, k, n);
  note(s, "care");
  return put(s, at, { ...o, w: Math.round(fullOf(o) * nextOf(o) * solid(s)), fix: timesOf(o) + 1 });
}
// One that has served he takes apart: everything on it goes to the shelves, and with it what is still good. Returns what that was, { thing: how many }.
export const partsOf = (o) => ({ ...Object.fromEntries(modsOf(o).map((id) => [id, 1])), ...SCRAP[o.k] });
export function strip(s, { list, i }) {
  const o = list[i];
  if (!spent(o)) return null;
  const all = partsOf(o);
  list[i] = null;
  for (const [k, n] of Object.entries(all)) grant(s, k, n);
  note(s, "strip");
  if (list === s.chest) arrange(s);
  return all;
}
