// His two hands, and the third place beside them that he has to learn: what may lie there, where a thing goes by itself, and what each of his
// buttons does with it. Every one of them takes anything he can use on the way: what he strikes with, a gun, what heals, what feeds, a tool.
// Rules without a screen, so that tests can cover them. How all of it looks on him: gearup.js.
import { ITEMS } from "./data.js";
import { third } from "./skills.js";

// The first hand, the second one, the third place. In a saved game they have the names from the time when each of them took one kind of thing only.
export const HANDS = ["weapon", "gun", "quick"];
const slot = (k) => ITEMS[k]?.slot;
export const wields = (k) => slot(k) === "weapon";
// What kind of thing it is for a hand, or nothing: clothes he puts on, materials he carries on his back, and the knife has its own place on his belt.
export const kindOf = (k) => { const it = ITEMS[k] || {}; return wields(k) || it.slot === "gun" ? it.slot : it.slot ? "" : it.quick ? "cure" : it.food || it.water ? "food" : it.carry ? "tool" : ""; };
// With this one he fights.
export const fights = (k) => ["weapon", "gun"].includes(slot(k));
export const opened = (s, p) => p !== "quick" || third(s);
export const takes = (s, p, k) => HANDS.includes(p) && opened(s, p) && !!kindOf(k);
// All he has at hand, in this order: what comes first of its kind is in front.
export const inHands = (s) => HANDS.map((p) => s.gear?.[p]).filter(Boolean);
export const holding = (s, k) => inHands(s).some((o) => o.k === k);

// ---------- how large it is on him ----------
// Every weapon is drawn at the size that table and windows need, and that is larger than life: the pistol as long as half his leg. In a hand and on a body it has
// the size that fits somebody of a metre and three quarters, still a little generous, so that one knows it from above.
export const SIZE = { pistol: 0.58, zipgun: 0.56, smg: 0.72, shotgun: 0.76, rifle: 0.78, carbine: 0.73, crossbow: 0.76, minigun: 0.85, knife: 0.5, armyknife: 0.52, machete: 0.78, sabre: 0.85, axe: 0.88, bat: 0.93, nailbat: 0.93, crowbar: 0.83, wrench: 0.7 };
// k: what it is, or a gun with what is on it: "pistol+silencer".
export const sizeOf = (k) => SIZE[String(k).split("+", 1)[0]] || 1;
// So far under its barrel his fist closes around the grip of a gun, at the size it is drawn.
const GRIP = { pistol: 0.1, zipgun: 0.1, smg: 0.1, shotgun: 0.09, rifle: 0.09, carbine: 0.08, crossbow: 0.06 };
// Makes what item() has drawn fit into a hand. m: that drawing.
export function fitted(m, k) { const u = sizeOf(k); m.scale.multiplyScalar(u); if (slot(String(k).split("+", 1)[0]) === "gun") m.position.z += (GRIP[String(k).split("+", 1)[0]] || 0) * u; return m; }

// ---------- what is in front ----------
// The gun he shoots with: the first one that still fires. The weapon he strikes with. What heals him.
const fires = (o) => slot(o?.k) === "gun" && (o.w ?? 1) > 0, cures = (o) => !!ITEMS[o?.k]?.quick, first = (s, fine) => HANDS.find((p) => fine(s.gear?.[p])) || "";
export const gunPlace = (s) => first(s, fires);
export const gunOf = (s) => s.gear?.[gunPlace(s)] || null;
export const bladePlace = (s) => first(s, (o) => wields(o?.k));
export const bladeOf = (s) => s.gear?.[bladePlace(s)] || null;
export const curePlace = (s) => first(s, cures);
// What lies in this place comes to the front: it changes places with the first one of its kind.
export function front(s, p) {
  const o = s.gear[p], at = !o ? "" : wields(o.k) ? bladePlace(s) : gunPlace(s);
  if (!at || at === p || !fights(o.k)) return false;
  [s.gear[at], s.gear[p]] = [o, s.gear[at]];
  return true;
}

// ---------- which hand holds what ----------
// A short gun he holds with one hand, every other one takes both.
export const SHORT = ["pistol", "zipgun"];
export const longGun = (k) => slot(k) === "gun" && !SHORT.includes(k);
// His right hand holds the first thing he fights with, his left one the next that one hand can carry. All the rest hangs on him, and so does the
// second thing as long as the first one takes both of his hands.
export function grips(gear) {
  const own = HANDS.filter((p) => gear?.[p]), right = own.find((p) => fights(gear[p].k)) || "", k = gear?.[right]?.k;
  return { right, left: longGun(k) || ITEMS[k]?.power ? "" : own.find((p) => p !== right && ["weapon", "food", "tool"].includes(kindOf(gear[p].k))) || "" };
}

// ---------- where a thing goes by itself ----------
// A weapon into the first hand and a gun into the second one, if he has the choice. What he does not fight with leaves him both as long as it can.
const ORDER = { weapon: HANDS, gun: ["gun", "weapon", "quick"] }, LATE = ["quick", "gun", "weapon"];
const ways = (s, k) => (kindOf(k) ? (ORDER[kindOf(k)] || LATE).filter((p) => opened(s, p)) : []), room = (k) => (o) => o?.k === k && o.n < (ITEMS[k].max || 1);
// The one that has room for more of the same, or is empty. Nothing when both are full: and one pile of bandages at hand is enough.
export const freeFor = (s, k) => { const list = ways(s, k), more = list.find((p) => room(k)(s.gear[p])); return more || (kindOf(k) === "cure" && holding(s, k) ? "" : list.find((p) => !s.gear[p])) || ""; };
// A gun that has jammed does nothing in his hand, so this is the first one that lets go of what it has.
const stuck = (o) => slot(o?.k) === "gun" && !fires(o);
// Where he takes it when he wants it in his hands: if none is free in exchange for a gun that has jammed, for its own kind, or for something he does
// not fight with.
export const handFor = (s, k) => { const list = ways(s, k); return freeFor(s, k) || list.find((p) => stuck(s.gear[p])) || list.find((p) => kindOf(s.gear[p].k) === kindOf(k)) || list.find((p) => !fights(s.gear[p].k)) || list[0] || ""; };

// At home and with time to choose a gun that fires takes the place of one that has jammed also when his other hand is free, and so does whatever else
// he fights with when it is not. Which hand that is, or nothing.
export function relief(s, o) {
  const p = HANDS.find((v) => opened(s, v) && stuck(s.gear[v]));
  return p && !stuck(o) && (slot(o.k) === "gun" || (fights(o.k) && !freeFor(s, o.k))) ? p : "";
}

// ---------- what his buttons do ----------
// Which place each of them serves. The large one strikes, the one above it shoots. Whatever else he has at hand has a round one of its own: what
// heals in the place of the heart, all the rest beside it. What does nothing by itself, like a disc for the saw, has none. A gun that does not fire
// any more keeps its button only as long as there is no other one.
export function buttons(s) {
  const at = { hit: bladePlace(s), fire: gunPlace(s) || first(s, (o) => slot(o?.k) === "gun"), off: "", quick: "", more: "" };
  const rest = HANDS.filter((p) => { const o = s.gear[p]; return o && p !== at.hit && p !== at.fire && kindOf(o.k) !== "tool" && (slot(o.k) !== "gun" || fires(o)); });
  at.quick = rest.find((p) => cures(s.gear[p])) || "";
  for (const p of rest) if (p !== at.quick) at[!at.off ? "off" : !at.quick ? "quick" : "more"] = p;
  return at;
}

// Why something does not go there, as one line for him. Nothing: it does.
export const SHUT = "Третье место откроет навык «Ловкие руки»";
export const refuses = (s, p, k) => (!HANDS.includes(p) ? "" : !opened(s, p) ? SHUT : kindOf(k) || slot(k) === "knife" ? "" : slot(k) ? "Одежду надевают, а не держат" : "Материалы в руках не носят");
