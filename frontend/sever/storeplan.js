// What lies where in the storehouse at home. Everything he owns has its own place there and is shown as itself: weapons, tools and
// clothes one by one, all the rest as a pile that grows with its number. Two walls are the show, the ones he sees from above: clothes to
// the west, tools in the corner, weapons in the north, food beside them. What is low stands in the middle and on the near side, so that it
// never hides him. Measures and rules without a screen, so that tests can cover them. How it looks: storeroom.js and storegoods.js.
import { ITEMS, WEARS } from "./data.js";
import { SIZE as ONHIM, sizeOf } from "./inhand.js";

const P = Math.PI, E = P / 2, { ceil, cos, floor, max, min, round, sin, sqrt } = Math;

// ---------- who belongs where ----------
// The order in every line is the order in which the things stand there.
export const SORTS = {
  arms: "bat nailbat machete wrench sledge knife armyknife carbine sabre crossbow minigun rifle shotgun smg pistol zipgun spear fork",
  tools: "axe pick crowbar titanpick chainsaw cutter disc bluecard redcard",
  // The five sets one after the other, then what belongs to none.
  wear: "jacket jeans cloak softpants leather chaps platevest greaves platecarrier tacpants flightjacket vest armor titanarmor suit pads boots wraps highboots ironboots assault berets cap hood goggles mask nvhelmet helmet visor pack bigpack armypack",
  food: "gourd potato cabbage apple corn water soda egg berry meat can stew jam honey roast bandage med kit choco crackers skewer broth ragout porridge pie omelet soup",
  wood: "log birchlog oaklog maplelog plank birchplank oakplank mapleplank beam",
  metal: "stone iron copper coal titan lead sulfur plate ingot copperbar steel titanbar dural",
  iron: "section armorplate cararmor",
  soft: "rope cloth fiber hide kevlar plastic rubber",
  parts: "nails bolts tape spring tube receiver powder seeds chip nightglass silencer longbarrel laser foregrip bigmag wire bulb fuse plug gold gem gasket spoke lever hose bearing belt filter jet float valve cog piston",
  big: "fuel motor engine battery wheel chain bikeframe bikebar bikeseat pedals carrier frame gastank tyre block v8 radiator gearbox pump bigwheel airradio plan plan2 plan3 gnome flamingo owl",
};
const HOME = Object.fromEntries(Object.entries(SORTS).flatMap(([id, l]) => l.split(" ").map((k, i) => [k, [id, i]])));
export const sortOf = (k) => HOME[k]?.[0] || "parts";
// Weapons, tools and clothes are shown one by one, each of them where it hangs.
export const single = (k) => !!ITEMS[k]?.slot || k === "cutter";
// What his hand means before them: the tab of the window, see pack.js, its name and its sign.
const TABS = { arms: ["arms", "Оружие", "gun"], tools: ["tools", "Инструменты", "craft"], wear: ["wear", "Одежда", "shirt"], food: ["food", "Еда", "food"] };
const signOf = (tab) => TABS[tab]?.[2] || "";

// ---------- how much is to be seen ----------
// A pile: so many pieces at most, and how many of the thing that is. Small numbers are shown as they are, then every piece stands for more.
const HEAP = {
  log: [13, 80], plank: [24, 100], beam: [6, 12], stone: [12, 80], plate: [9, 40], ingot: [15, 80], dural: [12, 60], section: [4, 8], armorplate: [6, 12], cararmor: [2, 2],
  rope: [5, 40], cloth: [9, 60], fiber: [7, 60], hide: [6, 40], kevlar: [6, 20], plastic: [9, 40], rubber: [7, 40],
  can: [12, 30], stew: [12, 30], jam: [9, 30], honey: [9, 30], water: [12, 30], soda: [12, 30], egg: [12, 40], berry: [14, 60], apple: [13, 40], corn: [11, 40], potato: [14, 60], cabbage: [7, 30], gourd: [5, 10], meat: [6, 20], roast: [6, 20], choco: [9, 30], crackers: [8, 40],
  bandage: [9, 30], med: [6, 10], kit: [4, 6], dish: [4, 8], small: [6, 40], big: [4, 6], one: [2, 2], disc: [5, 20], seeds: [6, 20],
};
const LIKE = { birchlog: "log", oaklog: "log", maplelog: "log", birchplank: "plank", oakplank: "plank", mapleplank: "plank", iron: "stone", copper: "stone", coal: "stone", titan: "stone", lead: "stone", sulfur: "stone", copperbar: "ingot", steel: "ingot", titanbar: "ingot" };
const DISHES = ["skewer", "broth", "ragout", "porridge", "pie", "omelet", "soup"];
const heapOf = (k) => HEAP[k] || HEAP[LIKE[k]] || (DISHES.includes(k) ? HEAP.dish : sortOf(k) === "big" ? (ITEMS[k].max > 1 ? HEAP.big : HEAP.one) : HEAP.small);
// So many pieces of a pile are to be seen when he has n of it. small: on a narrow board.
export function pieces(k, n, small = false) {
  if (!(n > 0)) return 0;
  const [all, full] = heapOf(k), most = small ? max(2, ceil(all * 0.6)) : all, exact = min(5, most);
  return n <= exact ? n : min(most, exact + floor(((n - exact) * (most - exact)) / max(1, full - exact)));
}
export const mostOf = (k, small) => pieces(k, 1e6, small);
// All he has of every kind.
export function amounts(list) {
  const all = {};
  for (const o of list || []) if (o && ITEMS[o.k]) all[o.k] = (all[o.k] || 0) + (single(o.k) ? 1 : max(0, o.n || 0));
  return all;
}

// ---------- the room of every level ----------
// How large the things on the walls are: [how wide on the wall, how far below and above his hand], in the size in which they are drawn.
export const SIZE = {
  bat: [0.11, 0.14, 0.8], nailbat: [0.21, 0.14, 0.8], machete: [0.14, 0.18, 0.75], wrench: [0.24, 0.19, 0.75], sledge: [0.4, 0.14, 0.89], knife: [0.13, 0.15, 0.62], armyknife: [0.15, 0.14, 0.6], sabre: [0.18, 0.18, 1.05], spear: [0.13, 0.13, 1.61], fork: [0.33, 0.38, 1.63],
  crowbar: [0.23, 0.22, 0.85], axe: [0.47, 0.14, 0.84], pick: [0.55, 0.14, 0.81], titanpick: [0.98, 0.14, 0.85], chainsaw: [0.4, 0.14, 1.08], cutter: [0.61, 0.17, 0.98],
  rifle: [0.37, 0.45, 1], shotgun: [0.31, 0.44, 0.89], smg: [0.46, 0.47, 0.81], crossbow: [0.65, 0.37, 0.78], carbine: [0.3, 0.42, 0.99], minigun: [0.57, 0.39, 0.94], pistol: [0.34, 0.11, 0.39], zipgun: [0.34, 0.18, 0.6],
};
// What he fights with is as large there as in his hand, he stands right beside it. Everything else is as large as its place has it.
export const largeOf = (k, p) => (Object.hasOwn(ONHIM, k) ? sizeOf(k) : p.k || 1);
const sum = (l) => l.reduce((a, v) => a + v, 0);
// Inside of its walls, from this level on a room of its own. deck: how far the board or the gallery over the show reaches into the room.
const ROOMS = {
  2: { in: [-1.5, -15.1, 4.9, -11.1], deck: 0.42, top: 2.34, scale: 0.78, tools: 0.86, food: 1.72, wearTo: -12.36 },
  3: { in: [-3.9, -17.4, 4.9, -11.1], deck: 0.5, top: 2.42, scale: 0.9, tools: 1.1, food: 2.5, wearTo: -12.36 },
  4: { in: [-3.9, -17.4, 4.9, -11.1], deck: 0.85, top: 2.42, scale: 0.9, tools: 1.02, food: 2.5, wearTo: -12.74 },
};
export const roomOf = (level) => ROOMS[level] || null;

// A unit is a piece of furniture with its back to a wall or with room around it. x, z: the middle of its back, turn: where it looks, w and
// d: how wide and how deep. In it u runs along it to its right, v away from its back.
const unit = (id, x, z, turn, w, d, h, more) => ({ id, tab: TABS[id]?.[0] || "all", name: TABS[id]?.[1] || "Склад", x, z, turn, w, d, h, ...more });
export const spotIn = (q, u, v) => [q.x + u * cos(q.turn) + v * sin(q.turn), q.z - u * sin(q.turn) + v * cos(q.turn)];
// The ground it takes: [left, top, right, bottom].
export function groundOf(q) {
  const a = spotIn(q, -q.w / 2, 0), b = spotIn(q, q.w / 2, q.d);
  return [min(a[0], b[0]), min(a[1], b[1]), max(a[0], b[0]), max(a[1], b[1])];
}

function plan(level) {
  const units = [], own = new Map(), free = {};
  const add = (...a) => { const q = unit(...a); units.push(q); return q; };
  // A place: for one thing, or for a pile. form: how it hangs, see storegoods.js. k: how large it is there, see largeOf(). room: so long it may be.
  const place = (q, u, v, y, more = {}) => { const [x, z] = spotIn(q, u, v); return { unit: q.id, x, y, z, turn: q.turn + (more.yaw || 0), k: 1, w: 0.42, d: 0.42, ...more }; };
  const give = (id, p) => own.set(id, p), spare = (sort, p) => (free[sort] ??= []).push(p);
  // Side by side on a board, all of them with the same air between them. rows: [how high their feet are, [thing, ...]].
  const hung = (q, mid, wide, v, k, rows) => {
    const seen = {};
    for (const [y, list] of rows) {
      const width = list.map((t) => SIZE[t][0] * largeOf(t, { k })), gap = (wide - sum(width)) / list.length;
      let u = mid - wide / 2 + gap / 2;
      list.forEach((t, i) => { seen[t] ??= 0; give(t + "#" + seen[t]++, place(q, u + width[i] / 2, v, y + SIZE[t][1] * largeOf(t, { k }), { form: t === "fork" ? "front" : "up", k })); u += width[i] + gap; });
    }
  };
  // Lying on pegs, the muzzle to the right, each in the middle of its place. rows: [how high, [thing, ...]]. The bow lies with its back to the wall, so its grip needs some room there.
  const rows = (q, mid, wide, v, k, list) => {
    for (const [y, names] of list) {
      const long = names.map((id) => { const t = id.split("#")[0]; return (SIZE[t][1] + SIZE[t][2]) * largeOf(t, { k }); }), gap = (wide - sum(long)) / names.length;
      let u = mid - wide / 2 + gap / 2;
      names.forEach((id, i) => { const t = id.split("#")[0], bow = t === "crossbow"; give(id, place(q, u + long[i] / 2, v + (bow ? 0.05 : 0), y, { form: bow ? "flat" : "along", k, room: long[i] + gap * 0.86 })); u += long[i] + gap; });
    }
  };
  // Boards with piles, from left to right.
  const piles = (q, list, v, y, d, more = {}, from = -q.w / 2, wide = q.w) => list.forEach((t, i) => { const w = wide / list.length, p = place(q, from + w * (i + 0.5), v, y, { w: w * 0.94, d, ...more }); if (t) give(t, p); else spare(more.sort || q.id, p); });
  const named = (sort, a = 0, b = 99) => SORTS[sort].split(" ").slice(a, b);

  if (level < 2) {
    // In the hall of the old house: the shelf that came with it, beside it on the floor the wood, and a few hooks.
    const first = add("shelf", -3.3, -10.86, 0, 1.04, 0.44, 1.5, { main: true }), boards = [[0.09, 0.3], [0.5, 0.32], [0.92, 0.5]];
    boards.forEach(([y, h]) => piles(first, [0, 0, 0], 0.22, y, 0.36, { sort: "board", small: true, h }, -0.47, 0.94));
    if (level) { const two = add("shelf", -2.14, -10.86, 0, 1.2, 0.42, 1.5, { fresh: true }); boards.forEach(([y, h]) => piles(two, [0, 0, 0], 0.21, y, 0.34, { sort: "board", small: true, h }, -0.55, 1.1)); }
    // Where the second shelf comes later there is room for it at first.
    const floor2 = level ? add("ground", -3.86, -9.74, E, 1.28, 0.76, 0.6) : add("ground", -2.14, -10.86, 0, 1.08, 0.76, 0.6);
    piles(floor2, [0, 0, 0], 0.38, 0.1, 0.7, { sort: "floor", small: true });
    // Hooks for what he strikes and works with, a rail for what he wears, a barrel for what finds no hook.
    const pegs = level ? 8 : 5, rack = add("hooks", level ? -3.86 : 2.42, level ? -9.72 : -10.86, level ? E : 0, level ? 1.16 : 0.92, 0.16, 2, { tab: "arms", name: "Оружие" });
    for (let i = 0; i < pegs; i++) { const u = -rack.w / 2 + (rack.w * (i + 0.5)) / pegs; spare("hook", place(rack, u, 0.1, 1.02, { form: "up", k: 0.84, w: 0.2 })); }
    const cloth = add("rail", level ? 3.01 : 3.41, -10.86, 0, level ? 1.76 : 0.98, 0.62, 2);
    Object.assign(cloth, { tab: "wear", name: "Одежда" });
    for (let i = 0; i < (level ? 7 : 3); i++) { const n = level ? 7 : 3; spare("hanger", place(cloth, -cloth.w / 2 + (cloth.w * (i + 0.5)) / n, 0.3, 1.72, { form: "worn", k: 0.9, yaw: 0.5 })); }
    for (let i = 0; i < (level ? 5 : 2); i++) { const n = level ? 5 : 2; spare("foot", place(cloth, -cloth.w / 2 + (cloth.w * (i + 0.5)) / n, 0.34, 0.08, { form: "stood", k: 1, yaw: 0.45 })); spare("head", place(cloth, -cloth.w / 2 + (cloth.w * (i + 0.5)) / n, 0.16, 1.98, { form: "stood", k: 1, yaw: 0.5 })); }
    const keg = add("barrel", level ? 1.9 : 2.68, -10.72, 0, 0.4, 0.4, 0.62, { tab: "arms", name: "Оружие" });
    bunch(keg, place, (p) => spare("keg", p), 13);
    // What finds no hanger lies folded on a box.
    const box = add("stool", level ? 1.48 : 2.26, -10.8, 0, 0.4, 0.4, 0.3, { tab: "wear", name: "Одежда" });
    for (let i = 0; i < (level ? 10 : 12); i++) spare("fold", place(box, 0, 0.2, 0.3 + i * 0.06, { form: "folded", k: 0.9, yaw: (i % 3) * 0.12 - 0.12 }));
    return { level, units, own, free, room: null };
  }

  const R = ROOMS[level], [x0, z0, x1, z1] = R.in, fx = x0 + R.deck, fz = z0 + R.deck, k = R.scale, big = level > 2;
  // ---------- the north wall: tools, weapons, food ----------
  const right = x1 - R.food - 0.06, arms = add("arms", (fx + R.tools + right) / 2, fz, 0, right - fx - R.tools, 0.16, 2.3, { back: z0 }), tools = add("tools", fx + R.tools / 2, fz, 0, R.tools, 0.16, 2.3, { back: z0 }), side = add("tools", fx, fz + R.tools / 2, E, R.tools, 0.16, 2.3, { back: x0, side: true });
  const v = 0.1, W = arms.w, pole = big ? 0.46 : 0.3, third = (W - pole) / 3, L = -W / 2 + pole;
  // Long ones stand at the edge. Then blades and bats, in the middle what is best and rarest, and the guns in rows.
  Object.assign(arms, { third, pole });
  for (let i = 0; i < (big ? 2 : 1); i++) { give("spear#" + i, place(arms, -W / 2 + 0.09 + i * 0.1, v, 0.2, { form: "up", k: k * 1.04 })); give("fork#" + i, place(arms, -W / 2 + (big ? 0.32 : 0.2) + i * 0.05, v + 0.03 + i * 0.07, 0.43, { form: "front", k: k * 0.86 })); }
  hung(arms, L + third / 2, third * 0.97, v, k, big ? [[1.42, ["machete", "machete", "bat", "bat", "nailbat", "wrench"]], [0.5, ["sledge", "knife", "armyknife", "wrench", "nailbat"]]] : [[1.42, ["machete", "bat", "nailbat", "wrench"]], [0.58, ["sledge", "knife", "bat", "armyknife"]]]);
  rows(arms, L + third * 1.5, third, v, k, big ? [[2.08, ["carbine#0"]], [1.74, ["sabre#0"]], [1.52, ["sabre#1"]], [1.16, ["crossbow#0"]], [0.6, ["minigun#0"]]] : [[2, ["carbine#0"]], [1.68, ["sabre#0"]], [1.28, ["crossbow#0"]], [0.66, ["minigun#0"]]]);
  rows(arms, L + third * 2.5, third, v, k, big ? [[2.12, ["rifle#0"]], [1.83, ["rifle#1"]], [1.57, ["shotgun#0"]], [1.34, ["shotgun#1"]], [1.1, ["smg#0"]], [0.73, ["pistol#0", "pistol#1", "pistol#2"]]] : [[2.03, ["rifle#0"]], [1.74, ["shotgun#0"]], [1.47, ["smg#0"]], [1.08, ["zipgun#0", "pistol#0"]], [0.78, ["pistol#1", "pistol#2"]]]);
  if (big) rows(arms, L + third * 2.5, third, v, k, [[0.46, ["zipgun#0", "zipgun#1"]]]);
  hung(tools, 0, R.tools * 0.96, v, k, big ? [[1.42, ["titanpick"]], [0.5, ["axe", "axe", "crowbar"]]] : [[1.36, ["titanpick"]], [0.5, ["axe", "crowbar", "crowbar"]]]);
  hung(side, 0, R.tools * 0.96, v, k, big ? [[1.44, ["pick", "chainsaw"]], [0.5, ["cutter", "crowbar"]]] : [[1.44, ["pick", "crowbar"]], [0.5, ["cutter"]]]);
  // Small things on hooks of their own, between the others.
  give("disc", place(side, R.tools * 0.3, v, big ? 1.14 : 1.1, { form: "pile", w: 0.3, small: true })); give("bluecard", place(side, -R.tools * 0.34, v, 1.3, { form: "pile", w: 0.3 })); give("redcard", place(side, -R.tools * 0.14, v, 1.3, { form: "pile", w: 0.3 }));
  // In the corner they stand in a stand, in front of the weapons in a barrel and in a long crate.
  // The stand reaches from one board to the clothes: nobody gets caught in the corner.
  const stand = add("stand", fx + 0.44, fz + 0.2, 0, 0.56, R.tools - 0.13, 0.5);
  bunch(stand, place, (p) => spare("stand", p), big ? 10 : 7);
  Object.assign(stand, { tab: "tools", name: "Инструменты" });
  const keg = add("barrel", arms.x + L + third * 0.5 + (big ? 0 : 0.29), fz + 0.2, 0, 0.44, 0.44, 0.62);
  Object.assign(keg, { tab: "arms", name: "Оружие" });
  bunch(keg, place, (p) => spare("keg", p), big ? 11 : 8);
  const crate = add("crate", arms.x + L + third * 2.5, fz + 0.2, 0, third * 0.92, 0.42, 0.26);
  Object.assign(crate, { tab: "arms", name: "Оружие" });
  for (let i = 0; i < (big ? 8 : 5); i++) spare("gun", place(crate, (i % 2) * 0.06 - 0.03, 0.07 + (i % 4) * 0.095, 0.2 + floor(i / 4) * 0.12, { form: "lying", k: k * 0.8 }));

  // ---------- food: a stall with steps, so that from above everything is seen ----------
  const food = add("food", right + 0.06 + R.food / 2, z0, 0, R.food, big ? 1.62 : 1.05, 2.2), FW = R.food - 0.1;
  const steps = big ? [[1.98, 0.16, 0.26, ["skewer", "broth", "ragout", "porridge", "pie", "omelet", "soup"]], [1.56, 0.46, 0.28, ["bandage", "med", "kit", "choco", "crackers"]], [1.12, 0.76, 0.28, ["can", "stew", "jam", "honey", "roast"]], [0.68, 1.06, 0.28, ["water", "soda", "egg", "berry"]], [0.12, 1.42, 0.36, ["gourd", "potato", "cabbage", "apple", "corn"]]] : [[1.6, 0.14, 0.24, [0, 0, 0, 0]], [1.14, 0.38, 0.24, [0, 0, 0, 0]], [0.66, 0.62, 0.24, [0, 0, 0, 0]], [0.12, 0.88, 0.32, [0, 0, 0, 0]]];
  food.steps = steps.map(([y, v2, d]) => [y, v2, d]);
  for (const [y, v2, d, list] of steps) piles(food, list, v2, y, d, { sort: "food" }, -FW / 2, FW);
  // Raw meat hangs on hooks over all of it.
  give("meat", place(food, big ? 0.02 : 0, 0.2, big ? 2.5 : 2.12, { form: "hooked", w: FW * 0.86 }));

  // ---------- the west wall: clothes ----------
  const from = fz + R.tools + 0.1, wear = add("wear", fx, (from + R.wearTo) / 2, E, R.wearTo - from, 0.78, 2.3, { back: x0 }), w2 = wear.w, half = w2 / 2;
  // Along the rail from the corner towards him: u runs to the north there. Body and legs of a set hang side by side. In the small room there are not
  // so many hangers, whoever comes first gets one.
  const of = (...slots) => named("wear").filter((t) => slots.includes(ITEMS[t].slot)), rail = w2 - 0.24, wide = (t) => (ITEMS[t].slot === "legs" ? 0.82 : 1), line = of("body", "legs"), cell = rail / sum(line.map(wide));
  const hanger = (u) => place(wear, u, 0.36, 1.86, { form: "worn", k: big ? 1 : 0.92, yaw: -E + 0.34 }), along = (n, i) => half - 0.08 - ((w2 - 0.16) * (i + 0.5)) / n, shoe = (u) => place(wear, u, 0.62, 0.3, { form: "stood", k: 1, yaw: -0.5 }), peg = (u) => place(wear, u, 0.16, 2.02, { form: "stood", k: 1, yaw: -0.5 });
  let u = half - 0.12;
  if (big) for (const t of line) { give(t + "#0", hanger(u - wide(t) * cell * 0.5)); u -= wide(t) * cell; }
  else for (let i = 0; i < 8; i++) spare("hanger", hanger(u - (rail * (i + 0.5)) / 8));
  // What he puts on his feet stands in a row below, his bags lean beside it, caps and helmets have pegs above.
  const low = [...of("feet"), ...of("back")], high = of("head");
  if (big) { low.forEach((t, i) => give(t + "#0", shoe(along(low.length, i)))); high.forEach((t, i) => give(t + "#0", peg(along(high.length, i)))); }
  else for (let i = 0; i < 6; i++) { spare("foot", shoe(along(6, i))); spare("head", peg(along(6, i))); }
  // What finds no hanger any more lies folded on a stool at the end of the rail. In the big storehouse a ladder leads up to the gallery there.
  // Before that it is a low bench that fills the room between the clothes and the near side.
  const near = z1 - (big ? 0.68 : 0.74), stool = level > 3 ? add("stool", x0, -11.52, E, 0.42, 0.44, 0.46) : add("stool", x0, (R.wearTo + near) / 2, E, near - R.wearTo - 0.08, big ? 1.26 : 1.18, 0.46);
  Object.assign(stool, { tab: "wear", name: "Одежда" });
  for (let i = 0; i < 12; i++) { const n = level > 3 ? 1 : 3; spare("fold", place(stool, 0, 0.22 + (i % n) * 0.4, 0.46 + floor(i / n) * 0.07, { form: "folded", k: 1, yaw: (i % 3) * 0.12 - 0.12 })); }
  if (level > 3) add("ladder", ...spotIn(wear, -half - 0.47, -0.77), E, 0.9, 0.5, 2.4);

  // ---------- the near side and the middle ----------
  if (big) {
    const wood = add("wood", -0.4, -14.82, 0, 1.8, 1.7, 0.7, { main: true });
    piles(wood, named("wood", 0, 4), 0.47, 0.1, 0.92); piles(wood, named("wood", 4), 1.3, 0.1, 0.72);
    const metal = add("metal", 2.87, -14.76, 0, 2.1, 1.7, 0.6);
    piles(metal, named("metal", 0, 4), 0.26, 0.08, 0.48); piles(metal, named("metal", 4, 8), 0.8, 0.08, 0.48); piles(metal, named("metal", 8), 1.36, 0.14, 0.52);
    const bench = add("parts", level > 3 ? -1.58 : -1.82, z1, P, level > 3 ? 3.6 : 4.08, 0.68, 0.8), list = named("parts");
    piles(bench, list.slice(0, 14), 0.5, 0.86, 0.28); piles(bench, [...list.slice(14), 0], 0.19, 0.78, 0.28);
    const soft = add("soft", 3.18, z1, P, 2.5, 0.62, 0.6);
    piles(soft, named("soft"), 0.31, 0.42, 0.5);
    const iron = add("iron", x1, -11.68, -E, 1.16, 0.42, 1);
    piles(iron, named("iron"), 0.2, 0.06, 0.36);
    // Over the show: a board on brackets in the barn, a gallery in the big storehouse.
    const north = right - x0 - 0.1, west = R.wearTo - fz, two = level > 3, deep = R.deck - 0.1, list2 = named("big");
    const deck = add("deck", x0 + north / 2, z0, 0, north, R.deck, 0.2, { air: R.top }), wing = add("deck", x0, (fz + R.wearTo) / 2, E, west, R.deck, 0.2, { air: R.top });
    const shelf = (q, names, v2, d) => piles(q, names, v2, R.top + 0.05, d, { sort: "big" }, -q.w / 2 + 0.06, q.w - 0.12);
    if (two) { shelf(deck, list2.slice(0, 13), 0.24, deep / 2); shelf(wing, list2.slice(13), 0.24, deep / 2); shelf(deck, Array(11).fill(0), 0.62, deep / 2); shelf(wing, Array(9).fill(0), 0.62, deep / 2); } else { shelf(deck, list2.slice(0, 15), 0.25, deep); shelf(wing, list2.slice(15), 0.25, deep); }
  } else {
    // The store room behind the hall: a low stack in the middle, a bench with boxes under the near wall, a board above the show.
    const wood = add("wood", x1, -12.91, -E, 2.22, 0.84, 0.6, { main: true });
    piles(wood, [0, 0, 0, 0, 0], 0.42, 0.1, 0.78, { sort: "floor" });
    const more = add("wood", -0.6, z1, P, 1.66, 0.74, 0.6);
    piles(more, [0, 0, 0, 0], 0.38, 0.1, 0.66, { sort: "floor" });
    const bench = add("parts", 3.4, z1, P, 2.84, 0.66, 0.8);
    piles(bench, Array(9).fill(0), 0.48, 0.86, 0.28, { sort: "parts" }); piles(bench, Array(9).fill(0), 0.18, 0.78, 0.28, { sort: "parts" });
    const deck = add("deck", (x0 + right) / 2, z0, 0, right - x0, R.deck, 0.16, { air: R.top });
    piles(deck, Array(9).fill(0), 0.21, R.top + 0.05, 0.36, { sort: "big" }, -deck.w / 2 + 0.06, deck.w - 0.12);
  }
  return { level, units, own, free, room: R };
}
// Handles that stick out of a barrel: around its middle, each of them leaning to its own side.
function bunch(q, place, put, n) {
  for (let i = 0; i < n; i++) { const a = i * 2.4 + 0.5, r = q.w * 0.3 * sqrt((i + 0.4) / n); put(place(q, cos(a) * r, q.d / 2 + sin(a) * r * (q.d / q.w), q.h * 0.34, { form: "stuck", k: 0.82, tip: 0.1 + r * 0.9, lean: a, yaw: a * 1.3 })); }
}
const PLANS = new Map();
export function planOf(level) { const l = max(0, min(4, floor(level) || 0)); if (!PLANS.has(l)) PLANS.set(l, plan(l)); return PLANS.get(l); }
// What stops somebody there: boxes on the ground, [middle, half of its size]. Over a board one walks no less than under it. Behind the two
// boards in the corner there is no room for anybody.
export const solidsOf = (level) => planOf(level).units.filter((q) => q.id !== "deck").map((q) => { const [u, b, c, d] = groundOf(q.back === undefined ? q : { ...q, ...behind(q) }), a = q.id === "tools" && !q.side ? roomOf(level).in[0] - 0.1 : u; return { id: q.id, tab: q.tab, name: q.name, sign: signOf(q.tab), main: !!q.main, x: (a + c) / 2, z: (b + d) / 2, hw: (c - a) / 2, hd: (d - b) / 2, tall: q.h > 1.3 }; });
// What stands before a board stands before all that is under it, up to the wall.
const behind = (q) => (q.turn ? { x: q.back - 0.1, d: q.x - q.back + 0.1 + q.d } : { z: q.back - 0.1, d: q.z - q.back + 0.1 + q.d });

// ---------- who stands where just now ----------
// Where a thing may lie when its own place is not there on this level, or is taken: what suits it best comes first.
const ELSE = { arms: ["hook", "keg"], tools: ["hook", "stand", "keg"], food: ["food", "board", "parts", "big", "floor"], wood: ["floor", "board", "big"], metal: ["floor", "board", "parts", "big"], iron: ["floor", "big", "board"], soft: ["board", "parts", "big", "food", "floor"], parts: ["parts", "board", "big", "food", "floor"], big: ["big", "floor", "board", "parts"] };
const GUNS = ["rifle", "shotgun", "smg", "crossbow", "carbine", "minigun", "pistol", "zipgun"];
const wants = (k) => { const { slot } = ITEMS[k]; return slot === "feet" || slot === "back" ? ["foot", "fold"] : slot === "head" ? ["head", "fold"] : WEARS.includes(slot) ? ["hanger", "fold"] : single(k) && GUNS.includes(k) ? ["hook", "gun", "keg", "stand"] : ELSE[sortOf(k)]; };
// A thing keeps its place as long as it is there, and whoever comes later takes what is free: nothing ever moves because of something else.
// of(k, i): the place of the i-th piece of a single kind, or the one of a whole pile. Nothing when there is no room for one more: then those
// beside it stand for it as well.
export function createPlaces(level) {
  const { own, free } = planOf(level), at = new Map(), used = new Set();
  return {
    of(k, i = 0) {
      const id = single(k) ? k + "#" + i : k;
      if (at.has(id)) return at.get(id);
      let p = own.get(id);
      if (!p) for (const sort of wants(k)) {
        const list = free[sort] || [], n = list.length, first = single(k) ? 0 : (HOME[k]?.[1] || 0) % (n || 1);
        for (let j = 0; j < n && !p; j++) { const q = list[(first + j) % n]; if (!used.has(q)) p = q; }
        if (p) break;
      }
      // So many kinds that no board is free any more: two of them share one.
      if (!p && !single(k)) { const list = Object.values(free).flat().filter((q) => !q.form); p = list[(HOME[k]?.[1] || 0) % (list.length || 1)]; }
      if (!p) return null;
      if (!own.has(id)) used.add(p);
      at.set(id, p);
      return p;
    },
    leave(k, i = 0) { const id = single(k) ? k + "#" + i : k; used.delete(at.get(id)); at.delete(id); },
  };
}
// Everything that is to be seen of these things: [kind, which piece of it, its place], in the order of the walls.
export const ORDER = Object.values(SORTS).flatMap((l) => l.split(" "));
export function scene(list, level, places = createPlaces(level)) {
  const all = amounts(list), out = [];
  for (const k of [...ORDER, ...Object.keys(all).filter((v) => !HOME[v])]) {
    if (!all[k]) continue;
    if (single(k)) { for (let i = 0; i < all[k]; i++) { const p = places.of(k, i); if (!p) break; out.push([k, i, p]); } continue; }
    const p = places.of(k), n = p ? pieces(k, all[k], p.small) : 0;
    for (let i = 0; i < n; i++) out.push([k, i, p]);
  }
  return out;
}
