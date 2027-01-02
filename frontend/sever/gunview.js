// What the windows say about his guns: the card at the gun bench that leads to them, the row on the page of one he has already, and what is
// told about one of them over his finger. Words and buttons only, the scene at the bench is gunshop.js.
import { ITEMS } from "./data.js";
import { glyph } from "./icons.js";
import { FITS, isMod, jammed, lasts, looks, modsOf, nextOf, specOf, spent } from "./gunmods.js";
import { jamOf } from "./guns.js";
import { atBench, gunAt, pick, pickFor } from "./gunwork.js";

const low = (k) => ITEMS[k].name.toLowerCase();
const button = (op, text, cls) => '<button data-op="tune:' + op + '" class="' + cls + '">' + text + "</button>";
// On which guns a part can be put, in words.
export const fitting = (id) => Object.keys(FITS).filter((k) => FITS[k].includes(id)).map(low);
// What can be put on this one, in words.
export const parts = (k) => (FITS[k] || []).map(low);
// This very one: whether it has jammed, whether it can still be mended, and what he has put on it.
export const told = (s, o) => (jammed(o) ? "<b>" + jamOf(s, o) + ".</b> " : lasts(o.k) && !nextOf(o) ? "<b>Чинить больше нельзя.</b> " : "") + (modsOf(o).length ? "<b>Стоит:</b> " + modsOf(o).map(low).join(", ") + ". " : "");
// What is said about it. With a silencer on it nobody hears it any more.
export const noteOf = (o) => { const { note, quiet } = ITEMS[o.k]; return !quiet && specOf(o).quiet ? note.replace(/\s?[^.]*(?:шум|слыш|гром)[^.]*\./i, "") : note; };
// Over everything that can be made at the gun bench: his own guns, one tap leads to them.
export function card(s, t, art) {
  const o = ["gunbench", "smithy"].includes(t) && atBench(s) ? gunAt(pick(s)) : null;
  return o ? button("", art(looks(o)) + "<span>Ваше оружие</span>" + (jammed(o) ? "<u>" + glyph("craft") + "</u>" : ""), "card up ready yours" + (jammed(o) ? " jam" : "")) : "";
}
// The page of a gun he has already, or of a part that lies ready for one of his guns. art draws, have: how many of it he has.
export function row(s, k, art, have = 0) {
  const part = isMod(k), o = atBench(s) && (!part || have) ? gunAt(part ? pickFor(s, k) : pick(s, k)) : null, bad = !part && jammed(o);
  if (!o || (!part && !FITS[k]?.length)) return "";
  return '<div class="yours' + (bad ? " jam" : "") + '">' + art(looks(o)) + "<span>" + (part ? "Подходит: " + low(o.k) : bad ? ITEMS[o.k].name + (spent(o) ? ": " + (ITEMS[o.k].she ? "отслужила" : "отслужил") : ": заклинило") : (ITEMS[o.k].she ? "Ваша " : "Ваш ") + low(o.k)) + "</span>" +
    (part ? button(o.k + ":" + k, "Поставить", "gold") : button(o.k, spent(o) ? "Разобрать" : bad ? "Починить" : "Улучшить", "gold")) + "</div>";
}
