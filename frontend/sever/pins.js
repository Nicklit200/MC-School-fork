// What he has pinned: one recipe, one part of the house or one of his vehicles. On the left under the task it says all the time
// what is still missing for it, wherever he is, and whatever he finds of it says so. As soon as it is made the pin is gone.
// Rules and words only: the button is drawn by the windows, the list by the screen, both with what stands here.
import { BUILDS, FOLK, FROM, ITEMS, RECIPES } from "./data.js";
import { enough, staffed, sumOf } from "./inventory.js";
import { lives } from "./people.js";
import { IDS, PARTS, levelOf, needs, next, partOf } from "./estate.js";
import { lists } from "./cycle.js";
import { KIT, hung, priceOf, runs } from "./grom.js";
import * as outfit from "./outfit.js";
import { many } from "./stock.js";
import * as rig from "./rig.js";
import { standOf, unknown } from "./works.js";

// Wherever something of his lies, at home and with him. Outside he sees the same numbers as at home.
export const owned = (s, k) => lists(s).reduce((a, l) => a + sumOf(l, k), 0);
const low = (t) => t.replace(/^[А-ЯЁ](?![А-ЯЁ])/, (c) => c.toLowerCase());
// Where he goes as soon as he has everything.
const TO = { bench: "к верстаку", loom: "к ткацкому станку", gunbench: "к верстаку", saw: "к столярному столу", furnace: "к печи", stove: "к плите", garage: "в гараж", smeltery: "в плавильню", smithy: "в кузницу", sawmill: "на лесопилку" };
const lacking = (r) => (r.who ? "Нужен " + FOLK[r.who].job : "");
// The node of motorcycle or car that lacks least, see aim() in rig.js: its name, what is not in it yet, and what is.
const within = (s, k, i) => (rig.aim(s, k) ? rig.into(s, k, rig.aim(s, k), i) : 0), owing = (s, k) => { const id = rig.aim(s, k); return id ? Object.fromEntries(Object.entries(rig.nodeOf(k, id).need).map(([i, n]) => [i, n - rig.into(s, k, id, i)]).filter(([, n]) => n > 0)) : {}; };
const node = (s, k) => { const id = rig.aim(s, k); return rig.RIG[k].name + (id ? ": " + low(rig.nameOf(k, id)) : ""); };

// ok: is there such a thing, cost: what it takes, no: what stands in the way besides, so far: how often it was made.
const KINDS = {
  craft: {
    ok: (s, k) => Object.hasOwn(RECIPES, k), name: (s, k) => ITEMS[k].name, art: (k) => k, cost: (s, k) => RECIPES[k].cost,
    no: (s, k) => (unknown(s, k) ? "Нужен чертёж" : !staffed(s, RECIPES[k]) && RECIPES[k].who && !lives(s, RECIPES[k].who) ? lacking(RECIPES[k]) : ""),
    to: (s, k) => TO[standOf(s, k)] || "можно делать",
    // Of what lies on the shelves by the dozen he may find some: that is not yet the one he wants to make.
    so: (s, k) => (s.count["craft:" + k] || 0) + (many(k) ? 0 : owned(s, k) + Object.values(s.gear).filter((o) => o?.k === k).length),
  },
  build: {
    ok: (s, k) => Object.hasOwn(BUILDS, k) && !partOf(k), name: (s, k) => (rig.noded(k) ? node(s, k) : BUILDS[k].name), art: (k) => k,
    // The bicycle is put together part by part: what is on the stand already is not looked for any more. Of the motorcycle he sees the
    // node he is after, all of it at once would be a list as long as his arm.
    cost: (s, k) => (rig.noded(k) ? owing(s, k) : rig.has(k) ? rig.rest(s, k) : BUILDS[k].cost), on: (s, k, i) => (rig.noded(k) ? within(s, k, i) : rig.has(k) ? rig.on(s, k, i) : 0),
    no: (s, k) => (BUILDS[k].who && !lives(s, BUILDS[k].who) ? lacking(BUILDS[k]) : ""), to: (s, k) => (rig.has(k) ? (k === "bike" ? "к велосипеду" : "к подставке") : TO[BUILDS[k].at] || "можно строить"),
    so: (s, k) => s.built.filter((b) => b.t === k).length, over: (s, k) => enough(s, k),
  },
  part: {
    ok: (s, k) => Object.hasOwn(PARTS, k), name: (s, k) => { const l = levelOf(s, k), n = next(s, k); return !n ? PARTS[k].name : n.name === PARTS[k].name && l ? n.name + ", уровень " + (l + 1) : n.name; }, art: () => "", cost: (s, k) => next(s, k)?.cost || {},
    no: (s, k) => needs(s, k).find((q) => !q.ok)?.text || "", to: () => "нажмите «База»",
    so: (s, k) => levelOf(s, k) + (s.site?.id === k ? 1 : 0), over: (s, k) => !next(s, k),
  },
  // The node of the old car he is after, and what can be hung on it.
  car: { ok: (s, k) => k === "grom", name: (s) => node(s, "grom"), art: () => "grom", cost: (s) => owing(s, "grom"), on: (s, k, i) => within(s, "grom", i), no: () => "", to: () => "в гараж", so: (s) => +!!runs(s), over: (s) => !!runs(s) },
  kit: { ok: (s, k) => Object.hasOwn(KIT, k), name: (s, k) => KIT[k].name, art: (k) => "kit-" + k, cost: (s, k) => priceOf(s, k), no: () => "", to: () => "в гараж", so: (s, k) => +!!hung(s, k), over: (s, k) => !!hung(s, k) },
  // What can be hung on his motorcycle.
  gear: { ok: (s, k) => Object.hasOwn(outfit.KIT, k), name: (s, k) => outfit.KIT[k].name, art: (k) => "moto-" + k, cost: (s, k) => outfit.KIT[k].cost, no: () => "", to: () => "в гараж", so: (s, k) => +!!outfit.hung(s, k), over: (s, k) => !!outfit.hung(s, k) },
};
const split = (id) => { const i = id.indexOf(":"), q = id.slice(0, i); return [Object.hasOwn(KINDS, q) ? KINDS[q] : null, id.slice(i + 1)]; };
const valid = (s, id) => { if (typeof id !== "string" || !id.includes(":")) return false; const [q, k] = split(id); return !!q && !!q.ok(s, k); };

// What a card in a window is called here: the car, what is hung on it, a building, a recipe. Nothing for what cannot be pinned.
export const idOf = (k) => (k === "grom" ? "car:grom" : k.startsWith("moto-") ? "gear:" + k.slice(5) : KIT[k] ? "kit:" + k : RECIPES[k] ? "craft:" + k : BUILDS[k] && !partOf(k) ? "build:" + k : IDS.includes(k) ? "part:" + k : "");
export const isPinned = (s, id) => !!id && s.pin?.id === id;
// Is there anything to look for? Not for what stands already.
export const mayPin = (s, id) => { if (!valid(s, id)) return false; const [q, k] = split(id); return !q.over?.(s, k) && Object.keys(q.cost(s, k)).length > 0; };
export function toggle(s, id) {
  if (isPinned(s, id)) { s.pin = null; return false; }
  if (!mayPin(s, id)) return null;
  const [q, k] = split(id);
  s.pin = { id, so: q.so(s, k) };
  return true;
}
// What is pinned: { id, name, art, no, to, need: [[thing, has, needs]] }, what is missing first. Nothing if nothing is. What already
// sits on a vehicle counts as his, or the numbers would fall with every piece he puts on: 2/5 on the tile is 2/5 here.
export function pinned(s) {
  if (!s.pin) return null;
  const [q, k] = split(s.pin.id), need = Object.entries(q.cost(s, k)).map(([i, n]) => { const on = q.on?.(s, k, i) || 0; return [i, owned(s, i) + on, n + on]; }).sort((a, b) => (a[1] >= a[2]) - (b[1] >= b[2]));
  return { id: s.pin.id, name: q.name(s, k), art: q.art(k), no: q.no(s, k), to: q.to(s, k), need, lack: need.filter(([, has, n]) => has < n) };
}
// It has been made in the meantime: the pin comes off. Returns the name of what it was.
export function done(s) {
  if (!s.pin) return "";
  const [q, k] = split(s.pin.id);
  if (!q.over?.(s, k) && q.so(s, k) <= s.pin.so) return "";
  // A part of the house is one level further already.
  const name = s.pin.name || q.name(s, k);
  s.pin = null;
  return name;
}
// Is this one still missing for it? And what is said when he picks one up: " 3/8".
export const wants = (s, k) => !!k && !!pinned(s)?.lack.some(([i]) => i === k);
// n: so many of it he has just taken. Nothing is said of what he had enough of before.
export const tally = (s, k, n = 0) => { const q = pinned(s)?.need.find(([i]) => i === k); return q && q[1] - n < q[2] ? ", " + Math.min(q[1], q[2]) + "/" + q[2] : ""; };
// A save knows only what this version knows.
export const check = (s) => { if (!s.pin || !valid(s, s.pin.id)) s.pin = null; else s.pin = { id: s.pin.id, so: Number.isFinite(+s.pin.so) ? +s.pin.so : 0 }; return s; };

// ---------- what is drawn ----------
// glyph, art: pictures. open: he has tapped it and wants to read the names and where it lies.
export function html(s, { glyph, art, open = false }) {
  const p = pinned(s);
  if (!p) return "";
  // Its own kind of picture: a plain i is the little diamond before a task.
  const pic = (k) => art(k).replace(/<(\/?)i\b/g, "<$1u");
  const list = p.lack.map(([k, has, n]) => (open ? "<li>" + pic(k) + "<span>" + ITEMS[k].name + " <em>" + has + "/" + n + "</em>" + (from(k) ? "<small>" + from(k) + "</small>" : "") + "</span></li>" : "<li>" + pic(k) + "<em>" + has + "/" + n + "</em></li>")).join("");
  return '<div class="wish' + (open ? " open" : "") + (p.lack.length ? "" : " full") + '"><b>' + glyph("pin") + p.name + "</b>" + (list ? "<ul>" + list + "</ul>" : '<span class="ok">' + glyph("check") + "Всё есть: " + p.to + "</span>") + (p.no ? '<span class="no">' + glyph("lock") + p.no + "</span>" : "") + "</div>";
}
const MADE = { bench: "верстак", loom: "ткацкая", saw: "столярный стол", furnace: "печь", gunbench: "верстак", garage: "гараж", stove: "плита", smeltery: "плавильня", smithy: "кузница", sawmill: "лесопилка" };
const from = (k) => (RECIPES[k] ? (RECIPES[k].at ? "делают: " + MADE[RECIPES[k].at] : "можно сделать руками") : FROM[k] || "");
// The button for a window. small: only the sign and one word.
export const button = (s, id, { glyph }) => (!isPinned(s, id) && !mayPin(s, id) ? "" : '<button data-op="pin:' + id + '" class="pinner' + (isPinned(s, id) ? " on" : "") + '" aria-label="' + (isPinned(s, id) ? "Закреплено" : "Закрепить") + '" aria-pressed="' + isPinned(s, id) + '">' + glyph("pin") + "<span>" + (isPinned(s, id) ? "Закреплено" : "Закрепить") + "</span></button>");
export const said = (name) => "Закреплено: " + low(name);
