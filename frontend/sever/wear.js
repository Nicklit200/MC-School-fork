// Clothes and armour wear out. One blow hits one place of his body, what he wears there takes it, and when nothing of it is left it
// is gone. How much is left of everything he has with him he sees by colour in a small row under the round map. First the rules
// and the words without a screen, so that tests can cover them, then the row.
import { ITEMS, RAGS, SEWN } from "./data.js";
import { findTool, leftOf, slotCount } from "./inventory.js";
import { spareGun } from "./guns.js";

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
// One blow reaches him. Nothing when it met bare skin, else { slot, k, gone, rags }: where it was and what he wears there, gone: that
// was the last one, rags: now one can see it.
export function tear(s, n = 1, dice = Math.random()) {
  const slot = placeOf(dice), o = s.gear[slot];
  if (!ITEMS[o?.k]?.wear) return null;
  const was = ragged(o), rest = (o.w ?? ITEMS[o.k].wear) - n;
  o.w = Math.max(0, rest);
  if (rest <= 0) s.gear[slot] = null;
  return { slot, k: o.k, gone: rest <= 0, rags: !was && ragged(o) };
}

// ---------- words ----------
// What becomes of it when nothing is left, in its own gender, and how that sounds: cloth rips, a shell cracks, plates give way.
const ENDS = { cap: "порвалась", jacket: "порвалась", flightjacket: "порвалась", jeans: "порвались", pads: "порвались", boots: "развалились", berets: "развалились", helmet: "раскололась", visor: "раскололся", vest: "пробит", armor: "пробит", suit: "пробит", titanarmor: "пробита" };
export const endOf = (k) => ITEMS[k].name + " " + ENDS[k];
export const soundOf = (k) => (SEWN.includes(k) || ["boots", "berets"].includes(k) ? "rend" : ["helmet", "visor"].includes(k) ? "shell" : "plates");
export const mendWord = (k) => (SEWN.includes(k) ? "Зашить" : "Починить");

// ---------- the row under the map ----------
// Eight signs at most: first the four places of his body, then what he has with him, in his hand or in the backpack.
export const MOST = 8;
const TOOLS = ["axe", "pick", "crowbar"], KIND = { axe: "axe", pick: "pick", titanpick: "pick", crowbar: "crowbar" };
export function carried(s) {
  const hand = s.gear.weapon, bag = s.bag.slice(0, slotCount(s)), arms = bag.filter((o) => o && ITEMS[o.k].slot === "weapon" && !KIND[o.k] && !ITEMS[o.k].power).sort((a, b) => ITEMS[b.k].dmg - ITEMS[a.k].dmg);
  const blade = hand ? (KIND[hand.k] ? arms[0] : hand) : arms[0], gun = s.gear.gun || s.bag[spareGun(s)];
  const list = [["weapon", blade], ["gun", gun], ...TOOLS.map((k) => { const o = findTool(s, k); return [k, KIND[o?.k] === k ? o : null]; })].filter(([, o]) => o).map(([sign, o]) => ({ sign, o }));
  // More than there is room for: his weapon has a ring of its own round its button, that says the same.
  const worn = Object.keys(BODY).length;
  if (list.length > MOST - worn && list[0].sign === "weapon") list.shift();
  return [["cap", "head"], ["jacket", "body"], ["trousers", "legs"], ["boots", "feet"]].map(([sign, slot]) => ({ sign, slot, o: s.gear[slot] })).concat(list.slice(0, MOST - worn));
}
// The signs, on the grid of 24 units like all the others: simple and full, so that one knows them at the size of a finger nail. With
// each of them where it begins and where it ends, from above: between the two it is filled.
const SIGNS = {
  cap: ["M12 2.500a2.300 2.300 0 0 1 1.900 3.600c3.700.9 5.900 3.900 5.900 8.400H4.200c0-4.500 2.200-7.500 5.900-8.400A2.300 2.300 0 0 1 12 2.500ZM3 15.800h18V21H3Z", 2.5, 21],
  jacket: ["M8.300 2.200h7.400l3.600 2.100c1.300.8 2 2 2.200 3.600L23 18.200h-4l-1-6.700v10.300h-5.200V6.300L12 7.100l-.8-.8v15.500H6V11.500l-1 6.700H1l1.500-10.300c.2-1.600.9-2.800 2.200-3.600Z", 2.2, 21.8],
  trousers: ["M5.500 2.200h13l.2 2.300H5.300ZM5.200 5.800h13.600L20.600 22h-6L12 10.200 9.400 22h-6Z", 2.2, 22],
  boots: ["M5.500 2h8.200v8.600c.9 2 3 2.800 5.200 3.600 2.300.8 3.300 2.200 3.300 4.500H5.500ZM5.500 20h16.700v2.200H5.500Z", 2, 22.2],
  weapon: ["M20.900 3.100c1.700 1.700 1.600 3.600.3 5.100L11 18.400 5.600 13 15.800 2.800c1.500-1.300 3.400-1.400 5.100.3ZM4.600 14l5.400 5.400-1.600 1.600L3 15.600ZM2.700 17.300l4 4-1.500 1.500-4-4Z", 2, 22.8],
  gun: ["M1.500 5h21v5.600h-8.600l-.9 3.600h-3L7.800 21H2l2.600-9.600H1.500Zm9.700 6.200-.5 1.700h1l.5-1.700Z", 5, 21],
  axe: ["M8.800 2.500h4v1.700c2.700-.3 5.100-1.100 7.400-2.700 1.900 4.300 1.900 8.700 0 13-2.300-1.800-4.700-2.800-7.400-3.100v11.100h-4V11H5V4.700h3.800Z", 1.5, 22.5],
  pick: ["M10 7.400c-3.300.4-6 1.900-8.500 4.600C2.500 5.600 6.600 2 12 2s9.500 3.600 10.500 10c-2.500-2.700-5.200-4.200-8.500-4.600v15h-4Z", 2, 22.4],
  crowbar: ["M7.700 22.500V6.400C7.700 3.500 9.500 1.700 12.400 1.700h4.200l3.400 3-1.300 2.100-3.200-1.300h-2.300c-1 0-1.500.5-1.500 1.500v14Z", 1.7, 22.5],
};
const svg = (path) => '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill-rule="evenodd" d="' + path + '"/></svg>', EMPTY = { head: "голова", body: "тело", legs: "ноги", feet: "обувь" };
// One of them: the whole of it pale, and over it as much as is left. On bare skin only its outline.
export function signOf({ sign, slot = "", o }) {
  const [path, top, end] = SIGNS[sign], u = leftOf(o);
  return '<i class="sign ' + (o ? toneOf(u) + (u < LAST ? " last" : "") : "none") + '" data-s="' + (slot || sign) + '">' + svg(path) + (o ? '<u style="height:' + ((100 * (24 - end + u * (end - top))) / 24).toFixed(1) + '%">' + svg(path) + "</u>" : "") + "</i>";
}
export const rowOf = (s) => { const list = carried(s); return '<span class="row' + (list.length > 7 ? " many" : "") + '">' + list.map(signOf).join("") + "</span>"; };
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
