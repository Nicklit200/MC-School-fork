// What grows in the yard and who lays the eggs: up to four beds with one crop each, and five hens. How far it is, what it
// brings and who brings it in. Rules and words without a screen, so that tests can cover them. How it looks: beds.js, what
// the hero does there: plots.js, what Галина does there all day: farmwork.js.
import { ITEMS } from "./data.js";
import { count, take } from "./inventory.js";
import { lives } from "./people.js";
import { arrange, stow } from "./stock.js";

// ---------- the numbers ----------
// A crop needs one day of the settlement from the seed to the shelf, the same as DAY in village.js.
export const RIPE = 600;
// So many of them one bed gives in a day as long as Галина looks after it: about sixteen units of food whatever it is, so
// four beds feed three people. What she needs to sow again she has kept back already.
export const CROPS = { potato: { day: 8 }, cabbage: { day: 8 }, corn: { day: 16 }, gourd: { day: 5 } };
// Whoever digs without her gets half of it, and has to put a new seed into the ground himself: what is left is a third.
const HALF = 0.5;
export const unit = (k) => Math.max(1, Math.round(ITEMS[k].food / 10));
// Something ripe waits so many seconds for her, so that he sees her bring it in. After that it counts as brought in.
export const WAIT = 58;
// So many seconds one of the infected has to stamp about on a bed until nothing stands there any more.
export const TREAD = 2.4;
// The hens: eggs a day with her, corn they eat for that, and how many eggs lie in the nest when nobody fetches them. They
// come for the corn he puts there when he builds their house: that is enough for the first two days.
export const EGGS = 5, FEED = 2, NEST = 5, FLOCK = 5;

export const beds = (s) => s.built.filter((b) => b.t === "field");
export const coopOf = (s) => s.built.find((b) => b.t === "coop") || null;
export const hers = (s) => lives(s, "farmer");
export const ripe = (b) => !!b.crop && b.grown >= 1;
// Under the glass of the greenhouse it is warm: everything grows half as fast again, see estate.js.
export const glass = (s) => (s.estate?.farm > 2 ? 1.5 : 1);
// What can be seen of it: 0 bare earth, 1 green, 2 tall, 3 ripe.
export const stepOf = (b) => (!b.crop ? 0 : ripe(b) ? 3 : b.grown >= 0.5 ? 2 : b.grown >= 0.12 ? 1 : 0);
// The same for the picture, with the crop.
export const seen = (b) => ({ crop: b.crop || "", step: stepOf(b), flat: b.flat && !b.crop ? b.was || "potato" : "" });
export const yieldOf = (k, mine) => (mine ? Math.round(CROPS[k].day * HALF) : CROPS[k].day);

// ---------- sowing ----------
// A seed is the thing itself: one potato, one cabbage, one cob, one pumpkin. Or it comes out of a packet, and that can become any of them.
export const packets = (s) => count(s, "seeds");
export const seeds = (s, k) => count(s, k) + packets(s);
const clean = (b) => { for (const k of ["was", "next", "left", "flat", "hurt", "bare"]) delete b[k]; };
export function sow(s, b, k) {
  if (!CROPS[k] || !take(s, count(s, k) > 0 ? k : "seeds", 1)) return false;
  arrange(s);
  clean(b);
  Object.assign(b, { crop: k, grown: 0, at: s.time });
  return true;
}
// What he taps in the window. Where nothing grows it is sown at once. What grows already is never lost with her: she sows
// the new crop when the old one is in. Without her he digs it over. Returns what has come of it, or nothing.
export function choose(s, b, k) {
  if (!CROPS[k]) return "";
  if (!b.crop || !hers(s)) return b.crop === k && !ripe(b) ? "" : sow(s, b, k) ? "sown" : "";
  if (b.crop === k) { if (!b.next) return ""; delete b.next; return "kept"; }
  b.next = k;
  return "next";
}

// ---------- bringing it in ----------
// mine: by the hands of the hero. What finds no room on the shelves stays on the bed, and nothing new grows there until it is
// gone. She sows again at once. Returns how many lie on the shelves now.
export function reap(s, b, mine = !hers(s)) {
  if (!ripe(b)) return 0;
  const { crop, next } = b, n = b.left ?? yieldOf(crop, mine), rest = stow(s, crop, n);
  if (rest) { b.left = rest; return n - rest; }
  // The time it has waited for her is not lost.
  const over = b.grown - 1;
  clean(b);
  if (mine) Object.assign(b, { was: crop, crop: "", grown: 0 });
  else Object.assign(b, { crop: next && take(s, next, 1) ? next : crop, grown: over });
  if (next) arrange(s);
  return n;
}
export function collect(s, b) {
  const n = b.eggs || 0, rest = n ? stow(s, "egg", n) : 0;
  b.eggs = rest;
  b.wait = 0;
  return n - rest;
}
// They run over it: it has to be sown again. Returns true at the moment when it is lost.
export function tread(b, dt) {
  if (!b.crop) return false;
  if ((b.hurt = (b.hurt || 0) + dt) < TREAD) return false;
  const { crop } = b;
  clean(b);
  Object.assign(b, { was: crop, crop: "", grown: 0, flat: 1 });
  return true;
}

// ---------- time passes ----------
// Called again and again at home, and once when he comes home. speed: happy people are a quarter faster, see pace() in
// village.js. She never lets a crop rot because the people are hungry: then it is needed most. Returns what has come to the
// shelves without him: { potato: 8 }.
export function tend(s, speed = 1) {
  const got = {}, she = hers(s), add = (k, n) => { if (n) got[k] = (got[k] || 0) + n; };
  for (const b of beds(s)) {
    const sec = Math.max(0, s.time - (b.at ?? s.time));
    b.at = s.time;
    if (b.hurt) b.hurt = Math.max(0, b.hurt - sec / 20);
    // An empty bed that had something on it once she sows again with the same, if there is one of it left.
    if (!b.crop) {
      const seed = b.next || b.was;
      if (!she || !seed || (b.bare = (b.bare || 0) + sec) < WAIT) continue;
      const late = b.bare - WAIT;
      if (!sow(s, b, seed)) continue;
      b.grown = (late / RIPE) * speed * glass(s);
    } else if (b.left === undefined) b.grown += (sec / RIPE) * speed * glass(s);
    if (!she) { b.grown = Math.min(1, b.grown); continue; }
    // A long outing may be more than one crop.
    while (b.grown >= 1 + WAIT / RIPE) { const { crop } = b; add(crop, reap(s, b)); if (b.left !== undefined) { b.grown = 1 + WAIT / RIPE; break; } }
  }
  const b = coopOf(s);
  if (b) {
    const sec = Math.max(0, s.time - (b.at ?? s.time));
    b.at = s.time;
    b.feed ??= 2;
    // feed: so many days the corn in the trough still lasts. A new cob comes from the shelves.
    let rest = she || (b.eggs || 0) < NEST ? sec / RIPE : 0, fed = 0;
    while (rest > 1e-9) {
      if (b.feed < 1e-9) { if (!cob(s)) break; b.feed = 1 / FEED; }
      const d = Math.min(rest, b.feed);
      b.feed -= d;
      rest -= d;
      fed += d;
    }
    b.egg = (b.egg || 0) + fed * EGGS * (she ? speed : HALF);
    const n = Math.floor(b.egg + 1e-9);
    b.egg = Math.max(0, b.egg - n);
    b.eggs = she ? (b.eggs || 0) + n : Math.min(NEST, (b.eggs || 0) + n);
    if (she && b.eggs && (b.wait = (b.wait || 0) + sec) > WAIT * 2) add("egg", collect(s, b));
  }
  return got;
}
function cob(s) {
  const i = s.chest.findIndex((o) => o?.k === "corn");
  if (i < 0) return false;
  if (!--s.chest[i].n) s.chest[i] = null;
  arrange(s);
  return true;
}
// The hens have nothing to eat.
export const starving = (s) => { const b = coopOf(s); return !!b && b.feed < 1e-9 && !s.chest.some((o) => o?.k === "corn"); };
// What nobody eats up as soon as there is a bed: the last one of everything that can be sown, and the corn of the hens for two
// days.
export const kept = (s, k) => +(!!CROPS[k] && beds(s).length > 0) + (k === "corn" && coopOf(s) ? FEED * 2 : 0);

// ---------- in numbers ----------
// A bed whose harvest finds no place on the shelves makes nothing.
// Who makes how much, in units of food a day: [{ id, name, what, units, n }]. The corn of the hens is taken off already.
export function made(s, speed = 1) {
  const she = hers(s), list = [];
  for (const k of Object.keys(CROPS)) {
    const n = beds(s).filter((b) => b.crop === k && b.left === undefined && (she || !ripe(b))).length;
    if (n) list.push({ id: k, name: ITEMS[k].name, what: k, n, units: Math.round(n * unit(k) * (she ? CROPS[k].day * speed * glass(s) : yieldOf(k, true) - 1)) });
  }
  if (coopOf(s) && !starving(s)) list.push({ id: "coop", name: "Куры", what: "egg", n: 1, units: Math.round(EGGS * unit("egg") * (she ? speed : HALF)) - FEED * unit("corn") });
  return list;
}
// Seconds until it is ripe.
export const until = (b, speed = 1) => Math.max(0, ((1 - b.grown) * RIPE) / speed);

// ---------- in words ----------
const min = (sec) => (sec < 50 ? "меньше минуты" : Math.round(sec / 60) + " мин");
const low = (k) => ITEMS[k].name.toLowerCase();
// "she": they are all feminine, so one form will do. Beside the button with the hand.
export function label(s, b, speed = 1) {
  if (b.t === "coop") {
    const n = b.eggs || 0;
    return starving(s) ? "Курятник: курам нужна кукуруза" : n ? "Курятник: собрать яйца, " + n : hers(s) ? "Курятник: Галина соберёт яйца" : "Курятник: яиц пока нет";
  }
  if (!b.crop) return b.flat ? "Грядку затоптали: посеять заново" : "Грядка: что посеять?";
  if (b.left !== undefined) return "Склад полон, на грядке ждёт " + low(b.crop) + ", " + b.left;
  if (ripe(b)) return hers(s) ? ITEMS[b.crop].name + " созрела, Галина соберёт" : "Собрать урожай: " + low(b.crop);
  const rest = until(b, speed * glass(s));
  return ITEMS[b.crop].name + (rest < 50 ? " вот-вот созреет" : ": созреет через " + min(rest));
}
export const WHEN = min;

// ---------- older and damaged games ----------
export function fit(s) {
  const fine = Number.isFinite, food = (k) => (CROPS[k] ? k : undefined), num = (v, most, or = 0) => (fine(v) ? Math.min(most, Math.max(0, v)) : or);
  const tidy = (b, o) => { for (const [k, v] of Object.entries(o)) if (v === undefined) delete b[k]; else b[k] = v; };
  for (const b of beds(s)) tidy(b, { crop: food(b.crop) || "", grown: food(b.crop) ? num(b.grown, 1 + WAIT / RIPE) : 0, at: num(b.at, s.time, s.time), was: food(b.was), next: food(b.next), left: fine(b.left) && b.left > 0 && food(b.crop) ? Math.min(20, Math.floor(b.left)) : undefined, flat: b.flat ? 1 : undefined, hurt: b.hurt ? num(b.hurt, TREAD * 0.9) : undefined, bare: b.bare ? num(b.bare, WAIT) : undefined });
  const c = coopOf(s);
  if (c) tidy(c, { at: num(c.at, s.time, s.time), feed: num(c.feed, 9, 2), egg: num(c.egg, 1), eggs: Math.floor(num(c.eggs, 40)), wait: num(c.wait, WAIT * 2) });
  return s;
}
