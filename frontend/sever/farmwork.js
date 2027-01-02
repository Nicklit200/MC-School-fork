// What Галина does all day: she hoes and weeds, fetches water from the well with two buckets on a yoke, sows, feeds the hens,
// and what is ripe she carries in a basket to the shelves. One thing leads to the other, so every place says what comes after
// it. Where she goes and how she moves; what it brings is a rule, see field.js. The walking itself is life.js.
import { Kit, ball, box, cyl, torus } from "./models.js";
import { hers, ripe, stepOf } from "./field.js";
import { more } from "./sound.js";

const P = Math.PI;
more(({ tone, hiss, rnd, sfx }) => ({
  // The old winch of the well.
  winch(t, v = 1) { const f = rnd(300, 360); tone(f, t, 0.22, 0.05 * v, "triangle", sfx(), 0.04, 1.22); hiss(t, 0.2, 1500, 0.05 * v, { q: 5, attack: 0.05 }); },
}));

// ---------- what her hands do ----------
const soft = (u) => { const v = Math.max(0, Math.min(1, u)); return v * v * (3 - 2 * v); };
const HOE = 1.5, blow = (t) => { const u = (t % HOE) / HOE; return t % 12 > 9.4 ? 0.12 : u < 0.5 ? soft(u / 0.5) : u < 0.64 ? 1 - soft((u - 0.5) / 0.14) : 0; };
// hold: both arms, first the left one, then back and head, see life.js.
export const arms = (hold) => ({
  // One hand on her hip.
  farmer() { hold(0.32, 0, -0.62, -1.3, 0, 0.95, 0.06, 0, 0.15, -0.34, 0, 0, 0, 0); },
  hoe(t) { const up = blow(t); hold(-0.86 - up * 0.85, 0, -0.16, -0.5 - up * 0.3, 0, 0.4, -0.62 - up * 1.0, 0, 0.08, -0.62 - up * 0.5, 0, -0.1, 0.46 - up * 0.42, 0.06); },
  // Deep down to the ground, and up again with something in the hand.
  weed(t) { const v = Math.sin(t * 3.7) * 0.16, u = t % 6 > 4.7 ? 0.45 : 0; hold(-1.1 + v, 0, 0.05, -0.15, 0, 0, -1.1 - v, 0, -0.05, -0.15 - u, 0, 0, 0.98 - u, -0.25); },
  pull(t) { const u = (t % 1.1) / 1.1, up = u > 0.45 && u < 0.85 ? Math.sin(((u - 0.45) / 0.4) * P) : 0; hold(-1.12, 0, 0.12, -0.1 - up * 0.6, 0, 0, -1.12, 0, -0.12, -0.1 - up * 0.6, 0, 0, 0.98 - up * 0.42, -0.2); },
  // Out of the bag at her belt, in a wide throw.
  sow(t) { const u = (t % 1.9) / 1.9, out = u < 0.45 ? 0 : Math.sin(((u - 0.45) / 0.55) * P); hold(-0.42, 0, 0.32, -1.62, 0, 0.72, -0.4 - out * 0.75, 0, -0.18 + out * 0.75, -1.5 + out * 1.15, 0, -0.35 * (1 - out), 0.16, 0.2); },
  feed(t) { const u = (t % 1.6) / 1.6, out = u < 0.4 ? 0 : Math.sin(((u - 0.4) / 0.6) * P); hold(-0.5, 0, 0.3, -1.5, 0, 0.6, -0.45 - out * 0.6, 0, -0.16 + out * 0.5, -1.45 + out * 1.1, 0, -0.3 * (1 - out), 0.26, 0.24); },
  // She turns the winch with both hands.
  draw(t) { const a = t * 3.4; hold(-1.05 + Math.sin(a) * 0.28, 0, -0.08, -0.75 + Math.cos(a) * 0.34, 0, 0, -1.05 + Math.sin(a) * 0.28, 0, 0.08, -0.75 + Math.cos(a) * 0.34, 0, 0, 0.2 + Math.sin(a) * 0.1, 0.1); },
  water(t) { const v = Math.sin(t * 1.9) * 0.1; hold(-0.95 + v, 0, 0.22, -0.5, 0, 0.1, -1.05 + v, 0, -0.1, -0.62, 0, 0, 0.42, 0.12); },
  // On the way: both hands on the yoke, or around the basket.
  yoke() { hold(-0.5, 0, -1.05, -1.25, 0, 0.35, -0.5, 0, 1.05, -1.25, 0, -0.35, 0.05, -0.04); },
  basket() { hold(-0.52, 0, 0.16, -1.02, 0, 0.2, -0.52, 0, -0.16, -1.02, 0, -0.2, -0.05, 0.05); },
});

// ---------- what she holds, and what she carries ----------
const SEED = [0xe8cf8a, 0xd8b860], FILL = { potato: [0xe2ac64, 0xf0c078], cabbage: [0xc6e59a, 0x9fcf86], corn: [0xffcf33, 0xf6bb22], gourd: [0xff8418, 0xf5730e], egg: [0xfdf3e2, 0xe8c09a],
  // What she brings home from outside the yard, see burden.js. none: she has only just set out.
  none: [], berry: [0xb01c38, 0x7a1f4a], apple: [0xc8342a, 0xe0802e], hide: [0x9a6a40, 0x7a5032], fiber: [0xd8c87a, 0xb8b060], meat: [0xb8483e, 0xd88a78], seeds: [0xe8d8b0, 0xc8502c], honey: [0xe0a02c, 0xf0c050] };
function bucket(g, x, y, z, full = 0) {
  g.add("metal", cyl, 0xa9b6bb, [x, y, z], [0.27, 0.26, 0.27]).add("shiny", torus, 0x7f8d93, [x, y + 0.13, z], [0.26, 0.26, 0.22], [P / 2, 0, 0]);
  if (full) g.add("shiny", cyl, 0x4a9ab8, [x, y + 0.115, z], [0.23, 0.012, 0.23]);
}
const bag = () => new Kit().add("canvas", ball, 0xc8b48c, [-0.13, 0.03, 0.2], [0.25, 0.27, 0.17]).add("plain", ball, 0xe8cf8a, [-0.13, 0.13, 0.2], [0.19, 0.06, 0.12]).add("plain", box, 0x5a4028, [0.02, 0.26, 0.05], [0.035, 0.5, 0.29], [0, 0.2, -0.6]);
export const tools = {
  hoe: () => new Kit().add("wood", cyl, 0xe0bc88, [0, 0.3, 0], [0.036, 1.36, 0.036]).add("shiny", box, 0x59666e, [0, 0.97, 0.05], [0.05, 0.06, 0.12]).add("shiny", box, 0xaeb9bd, [0, 0.93, 0.14], [0.17, 0.2, 0.02], [0.35, 0, 0]),
  water: () => { const g = new Kit(); bucket(g, 0, 0.2, 0.05, 1); return g.add("shiny", torus, 0x59666e, [0, 0.36, 0.05], [0.26, 0.2, 0.2], [0, P / 2, 0]); },
  sow: bag, feed: bag,
  yoke() {
    const g = new Kit().add("wood", cyl, 0xd2a874, [0, 0.52, -0.03], [0.07, 1.5, 0.07], [0, 0, P / 2]);
    for (const i of [-1, 1]) { g.add("plain", cyl, 0xe0cfa0, [i * 0.7, 0.2, -0.03], [0.014, 0.66, 0.014]); bucket(g, i * 0.7, -0.25, -0.03, 1); g.add("shiny", torus, 0x59666e, [i * 0.7, -0.1, -0.03], [0.25, 0.2, 0.2]); }
    return g;
  },
};
// A basket for everything that grows: basket_corn and so on.
for (const [k, tint] of Object.entries(FILL)) tools["basket_" + k] = () => {
  const g = new Kit().add("wood", cyl, 0xd8ae74, [0, 0.1, 0.36], [0.44, 0.22, 0.34]).add("wood", torus, 0xb98a54, [0, 0.21, 0.36], [0.43, 0.33, 0.35], [P / 2, 0, 0]).add("wood", torus, 0xb98a54, [0, 0.21, 0.36], [0.4, 0.44, 0.25]), big = { gourd: 0.27, cabbage: 0.22, corn: 0.13, potato: 0.12, egg: 0.09, berry: 0.07, apple: 0.12, hide: 0.2, fiber: 0.14, meat: 0.15, seeds: 0.1, honey: 0.13 }[k], n = { none: 0, gourd: 2, cabbage: 3, hide: 3, meat: 4, honey: 3, berry: 14 }[k] ?? 7;
  for (let i = 0; i < n; i++) { const a = (i / n) * P * 2, r = i || n < 4 ? 0.1 : 0; g.add(k === "gourd" || k === "egg" ? "shiny" : "plain", ball, tint[i % 2], [Math.cos(a) * r * 1.2, 0.25 + (i ? 0 : 0.03), 0.36 + Math.sin(a) * r], k === "corn" ? [big, big, big * 2.4] : [big * 1.15, big, big], [0, a, 0]); }
  return g;
};
// These hang on her and not in her hand.
export const WORN = ["sow", "feed", "yoke", ...Object.keys(FILL).map((k) => "basket_" + k)];
export const hang = { hoe: P * 0.82, water: P / 2 };
// What can be heard and seen of it, see workshop.js.
const dirt = [0x5f4231, 0x7a5742, 0x4a3125];
export const strokes = {
  hoe: { every: HOE, at: 0.62, pause: (n) => ((n + 0.62) * HOE) % 12 > 9.2, hit(g, m) { g.play("hoe", m.loud * 0.45); if (m.near) g.burst(m.x, 0.2, m.z, dirt, 5, 0.7, 0.055); } },
  weed: { every: 1.7, at: 0.5, pause: (n) => n % 4 === 3, hit(g, m) { g.play("pluck", m.loud * 0.3); if (m.near) g.burst(m.x, 0.25, m.z, [0x7fc055, 0x5f4231], 3, 0.6, 0.05); } },
  pull: { every: 1.1, at: 0.55, pause: () => false, hit(g, m) { g.play("pluck", m.loud * 0.5); if (m.near) g.burst(m.x, 0.3, m.z, [0x7fc055, ...dirt], 5, 0.8, 0.06); } },
  sow: { every: 1.9, at: 0.7, pause: () => false, hit(g, m) { if (m.near) g.burst(m.x, 0.7, m.z, SEED, 6, 0.6, 0.03); } },
  feed: { every: 1.6, at: 0.7, pause: () => false, hit(g, m) { if (m.near) g.burst(m.x, 0.7, m.z, [0xffcf33, 0xf6bb22], 6, 0.7, 0.03); if (Math.random() < 0.4) g.play("cluck", m.loud * 0.5); } },
  draw: { every: 1.85, at: 0.4, pause: () => false, hit: (g, m) => g.play("winch", m.loud * 0.6) },
  water: { every: 1.2, at: 0.3, pause: () => false, hit(g, m) { g.play("pour", m.loud * 0.5); if (m.near) g.burst(m.x, 0.55, m.z, [0x6fc0e0, 0x9fdcf0], 6, 0.5, 0.035); } },
};

// ---------- where she goes ----------
const at = (o, x, z) => { const c = Math.cos(o.rot || 0), n = Math.sin(o.rot || 0); return { x: o.x + x * c + z * n, z: o.z + z * c - x * n }; };
// Beside a bed, at the fence of the hens, around the well, before a shelf. long: for so many seconds.
const BED = [[0.45, 1.32], [-0.5, 1.32], [0.1, -1.32], [1.72, 0.2], [-1.72, -0.1], [-0.7, -1.32]], FENCE = [[0.2, 1.72], [-0.5, 1.72], [2.02, 0.3], [-2.02, 0.4]], SHELF = [[0, 0.98], [0.3, 0.98], [-0.35, 0.98], [1.05, 0], [-1.05, 0], [0, -0.98]];
const around = (o, list, more, first = 0) => list.map((_, i) => list[(i + first) % list.length]).map(([x, z]) => ({ ...at(o, x, z), look: at(o, x * 0.35, z * 0.35), bench: o, ...more }));
const words = { hoe: "Рыхлит грядку", weed: "Полет грядку", sow: "Сеет", pull: "Собирает урожай", draw: "Набирает воду", water: "Поливает грядку", feed: "Кормит кур" };
const spot = (o, list, hands, long, more = {}, first = 0) => around(o, list, { hands, long, tells: words[hands], ...more }, first);
// Everything that could be done now, the most urgent first. n: how many times she has gone to work. take(o): brings it in,
// see plots.js. Every place may have a then(): what she carries from there, and the places where she takes it.
export function chores(world, s, n, take = () => null) {
  const beds = world.objects.filter((o) => o.t === "field" && o.built), hens = world.objects.find((o) => o.t === "coop" && o.built), well = world.objects.find((o) => o.t === "well");
  if (!beds.length && !hens) return [];
  // From there to the nearest shelf, with all that was ripe in her basket.
  const home = (o) => () => {
    const got = take(o), all = world.objects.filter((v) => v.store === "chest").sort((a, b) => Math.hypot(a.x - o.x, a.z - o.z) - Math.hypot(b.x - o.x, b.z - o.z));
    return got && { carry: "basket_" + got[0], list: all.flatMap((v) => around(v, SHELF, { long: 2.2, tells: "Кладёт урожай на полку" })) };
  };
  // With full shelves there is nowhere to go with it: she lets it stand and does something else.
  const list = beds.filter((o) => ripe(o.built) && o.built.left === undefined).flatMap((o) => spot(o, BED, "pull", 5.2, { then: home(o) }, n));
  // What has been trampled, or has been empty for a while: she sows it again.
  list.push(...beds.filter((o) => !o.built.crop && (o.built.was || o.built.next)).flatMap((o) => spot(o, BED, "sow", 14, {}, n)));
  if (hens && hens.built.eggs > 2 && hens.built.eggs < 9) list.push(...spot(hens, FENCE, "feed", 7, { then: home(hens) }, n));
  const green = beds.filter((o) => o.built.crop && !ripe(o.built)), o = green[n % Math.max(1, green.length)], young = green.find((v) => !stepOf(v.built));
  const pot = o && well && [0, 1, 2, 3, 4, 5, 6].map((i) => { const a = n + i * 0.9; return { x: well.x + Math.cos(a) * 1.4, z: well.z + Math.sin(a) * 1.4, look: well, bench: well, hands: "draw", long: 7, tells: words.draw, then: () => ({ carry: "yoke", list: spot(o, BED, "water", 8, {}, n) }) }; });
  const turns = [() => o && spot(o, BED, "hoe", 16, {}, n), () => pot, () => o && spot(o, BED, "weed", 12, {}, n), () => hens && spot(hens, FENCE, "feed", 8, { then: hens.built.eggs ? home(hens) : undefined }, n), () => young && spot(young, BED, "sow", 9, {}, n)];
  for (let i = 0; i < turns.length; i++) list.push(...(turns[(n + i) % turns.length]() || []));
  return list;
}
// Something waits for her that will not wait long.
export const urgent = (s) => hers(s) && s.built.some((b) => b.t === "field" && ripe(b) && b.left === undefined);
