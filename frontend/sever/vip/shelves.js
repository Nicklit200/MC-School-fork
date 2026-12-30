// The shelves of the storehouse at home. They are the racks of the stores and the shelves of the living rooms, drawn by the
// same lines as there (props.js), only in the materials of the yard. What lies on them shows how full the storehouse is.
import { Batch } from "./batch.js";
import { PROPS, kit } from "./props.js";
import { apart, rand } from "./dice.js";

const { pick, wob } = kit, BLACK = 0x24272c, RED = 0xb8281c, RUST = 0x9a4f2a, OLIVE = 0x55603a, STEEL = 0xb4bec4;
const mix = (list) => { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

// ---------- what can lie there ----------
// Bigger than life, because he looks at them from far above. Every one is good from all sides: a rack has no back.
// q: how wide its place is. Each returns how high it is when something else can stand on it.
const D = 0.4, GOODS = {
  // A hard case with a lid, two clasps and a handle.
  case(b, q, hex = pick([BLACK, BLACK, RED]), h = 0.24) {
    const w = Math.min(0.44, q * 0.95), pale = hex === BLACK ? 0x565e66 : 0xe08a70;
    b.soft("*plain", hex, 0, 0, 0, w, h * 0.6, D * 0.94, 0.025).soft("*plain", hex, 0, h * 0.63, 0, w, h * 0.37, D * 0.94, 0.025).box("*plain", pale, 0, h, 0, w * 0.42, 0.022, 0.05);
    for (const x of [-1, 1]) b.box("*plain", STEEL, x * w * 0.3, h * 0.42, 0, 0.045, 0.09, D * 0.96);
    return h;
  },
  // Canisters side by side, three bars as a handle and a cap.
  can(b, q) {
    const n = Math.max(1, Math.floor(q / 0.18)), hexes = mix([RED, BLACK, RED, OLIVE, RUST]);
    for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) / 2) * 0.19, z = wob(0.05), dark = hexes[i] === BLACK ? 0x4a5158 : 0x5e1812;
      b.soft("*plain", hexes[i], x, 0, z, 0.165, 0.36, 0.3, 0.03).box("*plain", dark, x, 0.36, z - 0.03, 0.11, 0.035, 0.16).cyl("*plain", 0xd8b060, x, 0.35, z + 0.1, 0.034, 0.05, 8);
    }
  },
  // Steel boxes for cartridges with a yellow band.
  ammo(b, q) {
    const n = Math.max(1, Math.floor(q / 0.19)), hex = pick([OLIVE, OLIVE, BLACK]);
    for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * 0.2, z = wob(0.04); b.box("*plain", hex, x, 0, z, 0.17, 0.2, 0.34).box("*plain", 0xe0b440, x, 0.07, z, 0.174, 0.05, 0.344).box("*plain", hex, x, 0.2, z, 0.184, 0.035, 0.354).box("*plain", STEEL, x, 0.235, z, 0.03, 0.02, 0.14); }
    return 0.24;
  },
  // Tins on a tray of cardboard.
  tins(b, q) {
    const n = Math.max(1, Math.floor((q - 0.02) / 0.145)), hexes = mix([0xc23a24, 0xd8902c, 0x8a2f22, 0xc23a24, 0x4a6a3f]);
    b.box("*plain", 0xb08655, 0, 0, 0, n * 0.145 + 0.02, 0.05, 0.32);
    for (let i = 0; i < n * 2; i++) { const x = ((i % n) - (n - 1) / 2) * 0.145, z = i < n ? 0.075 : -0.075; b.cyl("*plain", hexes[(i + (i >= n)) % 5], x, 0.02, z, 0.066, 0.15, 9).cyl("*plain", STEEL, x, 0.17, z, 0.06, 0.02, 9); }
    return 0.19;
  },
  // The cardboard boxes of the town.
  carton(b, q) {
    const h = 0.22 + rand() * 0.1, w = Math.min(0.4, q * 0.9);
    b.box("*plain", pick([0xb58a5c, 0xa67c50, 0x9a7048]), 0, 0, 0, w, h, D * 0.9, 0, wob(0.12)).box("*plain", 0xe0cc9c, 0, h, 0, 0.06, 0.005, D * 0.9);
    return h;
  },
  // A rusty drum with two rings.
  drum(b, q) {
    const r = Math.min(0.17, q * 0.46), hex = pick([RUST, RUST, RED]);
    b.cyl("*plain", hex, 0, 0, 0, r, 0.37, 13).cyl("*plain", 0x5e3524, 0, 0.37, 0, r * 0.86, 0.008, 13).cyl("*plain", STEEL, r * 0.4, 0.37, 0, 0.03, 0.03, 7);
    for (const y of [0.11, 0.24]) b.cyl("*plain", 0x6e3a22, 0, y, 0, r * 1.06, 0.022, 13, r * 1.06);
    return 0.4;
  },
  // The red box for tools with a black handle.
  tools(b, q) {
    const w = Math.min(0.44, q * 0.95);
    b.box("*plain", RED, 0, 0, 0, w, 0.17, D * 0.6).box("*plain", 0x8a1d14, 0, 0.17, 0, w * 1.02, 0.03, D * 0.64).bar("*plain", BLACK, -w * 0.3, 0.27, 0, w * 0.3, 0.27, 0, 0.035);
    for (const x of [-1, 1]) b.box("*plain", BLACK, x * w * 0.3, 0.2, 0, 0.03, 0.08, 0.03).box("*plain", STEEL, x * w * 0.26, 0.1, 0, 0.04, 0.07, D * 0.62);
  },
  // What still fits on top of the others: under the next board something flat, in the open anything that stands well.
  lid(b, q) { return GOODS.case(b, q * 0.85, pick([BLACK, RED, OLIVE]), 0.16); },
  more(b, q) { return GOODS[pick(["lid", "lid", "ammo", "tins"])](b, q * 0.9); },
  // Two bottles of gas.
  gas(b, q) {
    const n = Math.max(1, Math.floor(q / 0.21));
    for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * 0.22, z = wob(0.1); b.lathe("*plain", i % 2 ? 0x3a6a8a : RED, [[0.098, 0], [0.1, 0.24], [0.07, 0.31], [0.03, 0.34], [0, 0.34]], x, 0, z, 11).cyl("*plain", BLACK, x, 0.33, z, 0.036, 0.07, 7); }
  },
};
// Black and red ones come most often, so that he sees them on the wood at once, and the first thing of all is one of them.
// On the board on top stand such as can carry another one.
const DECK = ["case", "can", "case", "ammo", "tins", "case", "drum", "carton", "can", "tools", "gas", "case", "carton", "tins"], LOUD = ["case", "can", "tools", "drum"], FLAT = ["case", "case", "case", "tins", "carton", "ammo", "drum"];

// ---------- the shelves themselves ----------
// boards, from below: height, width that can be used, how many places beside each other, and how much air is above it.
const HIGH = 9, rows = (n, fn) => Array.from({ length: n }, (_, i) => fn(i));
const rack = (w, n) => ({ draw: (b) => PROPS.rack[3](b, { w }), boards: rows(4, (i) => [0.21 + i * 0.56, w - 0.1, n, i < 3 ? 0.45 : HIGH]) });
const low = (w, n, top, old) => ({ boards: rows(3, (i) => [i ? i * 0.42 + 0.035 : 0.065, w - 0.1, i < 2 ? n : top, i < 2 ? 0.37 : HIGH]), draw(b) {
  PROPS.bookshelf[3](b, { w, n: 2, step: 0.42, d: 0.44, hex: old ? 0x9c968c : 0xd8b48c, open: true, goods: [] });
  // The one that came with the house has turned grey, and somebody mended it with fresh wood.
  if (old) b.on({ dark: 1.25 }, () => b.box("wood", 0xffe8c0, w * 0.1, 0.62, -0.23, w * 0.84, 0.1, 0.022, 0, 0, 0.08).box("wood", 0xffe8c0, w / 2 + 0.01, 0.2, 0.06, 0.026, 0.4, 0.12).box("wood", 0xffe8c0, -w * 0.14, 0.375, 0.23, w * 0.56, 0.085, 0.022, 0, 0, -0.07));
} });
export const SHELVES = { smallbox: low(0.74, 2, 3), chest: low(1.04, 3, 3, true), box: rack(1.04, 3), wardrobe: rack(1.7, 4) };

// Everything that stands on a full shelf, in the order in which it comes. All boards fill together, the one on top always a
// little ahead: from above he sees that one best, so with every stage something is added there.
function load({ boards }) {
  const list = boards.flatMap(([y, w, n, air], i) => mix(rows(n, (j) => j)).map((j, r) => ({ x: -w / 2 + (w * (j + 0.5)) / n, y, air, q: w / n - 0.02, when: (r + (air === HIGH ? 0 : [0.7, 0.3, 0.5][i])) / n }))).sort((a, b) => a.when - b.when), deck = mix(DECK), flat = mix(FLAT);
  while (!LOUD.includes(deck[0])) deck.push(deck.shift());
  return list.map((o, i) => ({ ...o, draw: GOODS[i && o.air === HIGH ? flat.pop() : deck[i % deck.length]], z: wob(0.05), turn: wob(0.16), dice: 1 + Math.floor(rand() * 1e6) }));
}
// So many things stand there at a stage: 0 none, then a quarter, half, three quarters and all of them.
export const things = (t, stage) => Math.ceil((SHELVES[t].boards.reduce((a, v) => a + v[2], 0) * Math.min(4, stage)) / 4);
// Draws a shelf. At stage 4 it is crammed: a second layer lies wherever there is air. seed: the same one always gives the
// same shelf, and a higher stage only adds something. ends: up to which corner the shelf reaches, and then every thing.
export function shelf(t, stage = 0, seed = 1) {
  const b = new Batch(), ends = [], type = SHELVES[t], done = () => ends.push(b.squares.get("shelf").solid.v);
  Object.assign(b, { name: "shelf", bare: true });
  // What does not fit under the next board is a little smaller there. Each thing has dice of its own.
  const put = ({ draw, x, y, z, q, air, turn, dice }) => apart(dice, () => { const k = Math.min(1, air / 0.42), h = draw(b.at(x, z, turn, y, k), q / k) * k; done(); return h; });
  apart(1 + (seed % 2147483646), () => {
    // Seeds that lie close together begin alike.
    for (let i = 0; i < 3; i++) rand();
    type.draw(b);
    done();
    const flat = [];
    load(type).slice(0, things(t, stage)).forEach((o) => { const h = put(o); if (h && o.air - h > 0.2) flat.push({ ...o, y: o.y + h, air: o.air - h, turn: o.turn + 0.12, dice: o.dice + 1, draw: o.air === HIGH ? GOODS.more : GOODS.lid }); });
    if (stage > 3) flat.forEach(put);
  });
  return { b, ends };
}

// ---------- new things ----------
const FALL = 0.2, SPRING = 0.14, HEIGHT = 0.45;
const height = (t) => (t < 0 ? -9 : t < FALL ? HEIGHT * (1 - (t / FALL) ** 2) : t < FALL + SPRING ? 0.24 * ((t - FALL) / SPRING) * (1 - (t - FALL) / SPRING) : 0);
// They fall onto their boards one after the other, and each springs up once. Until then they wait under the ground. g: the
// shelf as it looks in the end, first: the first of them. Returns what has to be called in every frame, true when all lie
// still. Their corners are moved where they are, so it takes no other model.
export function tumble(g, first) {
  const parts = g.children.map(({ geometry }) => { geometry.computeBoundingSphere(); const { position } = geometry.attributes; return { position, own: position.array.slice(), ends: geometry.userData.ends }; }), n = parts[0].ends.length - 1 - first, now = [], gap = Math.min(0.07, 0.6 / n);
  let t = 0;
  const move = (dt) => {
    t += dt;
    for (let i = 0; i < n; i++) {
      const y = height(t - i * gap);
      if (y === now[i]) continue;
      now[i] = y;
      for (const { position, own, ends } of parts) for (let c = ends[first + i] * 3 + 1; c < ends[first + i + 1] * 3; c += 3) position.array[c] = own[c] + y;
    }
    for (const { position } of parts) position.needsUpdate = true;
    return t > (n - 1) * gap + FALL + SPRING;
  };
  move(0);
  return move;
}
