// Clothes and armour wear out. One blow hits one place of his body, what he wears there takes it, and when nothing of it is left it
// is gone. How much is left of it he sees by colour in a small column to the left of the round map. First the rules and the words
// without a screen, so that tests can cover them, then the column.
import { ITEMS, RAGS, SEWN, STAYS } from "./data.js";
import { leftOf } from "./inventory.js";
import { jammed } from "./gunmods.js";
import { glyph } from "./icons.js";

// ---------- what a blow does ----------
// Of a hundred blows so many hit each place of his body.
export const BODY = { body: 40, legs: 25, head: 20, feet: 15 };
export function placeOf(dice = Math.random()) { let v = dice * 100; return Object.keys(BODY).find((k) => (v -= BODY[k]) < 0) || "body"; }
// How much one blow takes off. n: how hard it was before anything has softened it, great: 1 it came from one of the big ones, 2 from
// one who rules a place.
export const harm = (n, great = 0) => (great > 1 || n >= 50 ? 3 : great || n >= 20 ? 2 : 1);
// Less than the last bit of it is left: its sign breathes.
export const LAST = 0.15;
export const ragged = (o) => !!o && leftOf(o) < RAGS;
// Green, yellow, red: the same limits wherever it is shown.
export const toneOf = (u) => (u >= 0.6 ? "good" : u >= 0.3 ? "worn" : "bad");
export const share = (o) => Math.ceil(100 * leftOf(o));
// How much of a thing is left is never a number on the glass, only a line: its length and its colour. A gun that has jammed waits for him at
// the bench, and says so with a sign of its own.
export const lineOf = (o) => (jammed(o) ? '<em class="bad jam"><i style="width:100%"></i></em><i class="jam">' + glyph("craft") + "</i>" : ITEMS[o?.k]?.wear ? '<em class="' + toneOf(leftOf(o)) + '"><i style="width:' + Math.max(3, share(o)) + '%"></i></em>' : "");
// One blow reaches him. Nothing when it met bare skin, else { slot, k, gone, rags }: where it was and what he wears there, gone: that
// was the last one, rags: now one can see it.
export function tear(s, n = 1, dice = Math.random()) {
  const slot = placeOf(dice), o = s.gear[slot];
  if (!ITEMS[o?.k]?.wear) return null;
  const was = ragged(o), rest = (o.w ?? ITEMS[o.k].wear) - n;
  o.w = Math.max(0, rest);
  // What there is only once in the whole game hangs on him in rags until he mends it.
  const gone = rest <= 0 && !STAYS.includes(o.k);
  if (gone) s.gear[slot] = null;
  return { slot, k: o.k, gone, rags: !was && ragged(o) };
}

// ---------- words ----------
// What becomes of it when nothing is left, in its own gender, and how that sounds: cloth rips, a shell cracks, plates give way.
const ENDS = { cap: "порвалась", jacket: "порвалась", flightjacket: "порвалась", jeans: "порвались", pads: "порвались", boots: "развалились", berets: "развалились", helmet: "раскололась", visor: "раскололся", vest: "пробит", armor: "пробит", suit: "пробит", titanarmor: "пробита", hood: "порвался", cloak: "порвалась", softpants: "порвались", wraps: "развалились", goggles: "разбились", leather: "порвалась", chaps: "порвались", highboots: "развалились", mask: "раскололась", platevest: "пробит", greaves: "пробиты", ironboots: "развалились", nvhelmet: "раскололся", platecarrier: "пробита", tacpants: "порвались", assault: "развалились" };
export const endOf = (k) => ITEMS[k].name + " " + ENDS[k];
export const soundOf = (k) => (SEWN.includes(k) || ["boots", "berets", "highboots", "ironboots", "assault"].includes(k) ? "rend" : ["helmet", "visor", "mask", "nvhelmet", "goggles"].includes(k) ? "shell" : "plates");
export const mendWord = (k) => (SEWN.includes(k) ? "Зашить" : "Починить");

// ---------- the column beside the map ----------
// Only what he wears, from his head to his feet, one below the other. His weapon has a ring of its own round its button.
export const carried = (s) => [["cap", "head"], ["jacket", "body"], ["trousers", "legs"], ["boots", "feet"]].map(([sign, slot]) => ({ sign, slot, o: s.gear[slot] }));
// The signs, on the grid of 24 units like all the others: simple and full, so that one knows them at the size of a finger nail.
const SIGNS = {
  cap: "M10.900 3.400a1.500 1.500 0 0 1 2.200 0c5 .5 7.900 4 7.900 9.100v1.300H3v-1.300c0-5.100 2.900-8.600 7.900-9.100ZM3 15h13.500c3.300 0 5.600 1.400 6.500 4.200-3.600-1.300-7-1.700-10.800-1.500L3 18.200Z",
  jacket: "M8.300 2.200h7.400l3.600 2.100c1.300.8 2 2 2.200 3.600L23 18.200h-4l-1-6.700v10.300h-5.200V6.300L12 7.100l-.8-.8v15.500H6V11.500l-1 6.700H1l1.500-10.300c.2-1.600.9-2.800 2.200-3.600Z",
  trousers: "M5.500 2.200h13l.2 2.300H5.300ZM5.200 5.800h13.600L20.600 22h-6L12 10.200 9.400 22h-6Z",
  boots: "M5.500 2h8.200v8.600c.9 2 3 2.800 5.200 3.600 2.300.8 3.300 2.200 3.300 4.500H5.500ZM5.500 20h16.700v2.200H5.500Z",
};
const EMPTY = { head: "голова", body: "тело", legs: "ноги", feet: "обувь" };
// One of them: the whole of it in one colour, that is all he has to see. On bare skin only its outline.
export function signOf({ sign, slot, o }) {
  const u = leftOf(o);
  return '<i class="sign ' + (o ? toneOf(u) + (u < LAST ? " last" : "") : "none") + '" data-s="' + slot + '"><svg viewBox="0 0 24 24" aria-hidden="true"><path fill-rule="evenodd" d="' + SIGNS[sign] + '"/></svg></i>';
}
export const rowOf = (s) => '<span class="row">' + carried(s).map(signOf).join("") + "</span>";
// The same in words, for whoever cannot see it.
export const readOut = (s) => "Рюкзак. " + carried(s).map(({ slot, o }) => (o ? ITEMS[o.k].name + " " + share(o) + "%" : EMPTY[slot] + ": ничего")).join(", ");
// el: the button it lies in, open: what a tap on it opens. It is drawn anew only when something about it has changed.
export function createWear({ s, el, open }) {
  let now = "";
  el.onclick = open;
  const draw = () => { const html = rowOf(s); if (html === now) return; now = html; el.innerHTML = html; el.setAttribute("aria-label", readOut(s)); };
  return {
    draw,
    // The piece that was hit: it jumps and is bright for a moment.
    flash(slot) {
      draw();
      const e = el.querySelector('[data-s="' + slot + '"]');
      if (!e) return;
      e.classList.remove("hit");
      void e.offsetWidth;
      e.classList.add("hit");
    },
  };
}
