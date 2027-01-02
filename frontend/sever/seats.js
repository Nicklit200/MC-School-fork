// Where one can sit: every chair, stool, bench, armchair and sofa that is put somewhere tells it here, and every table how high it is.
// Measures and rules without a screen, so that tests can use them as well. How somebody sits there: sitting.js.
const P = Math.PI, { abs, atan2, cos, floor, hypot, max, min, sin } = Math;

// So many places side by side along a thing, each `step` from the next.
const row = (n, step, z, y, more) => Array.from({ length: n }, (_, i) => ({ u: (i - (n - 1) / 2) * step, v: z, y, ...more }));
// Of every thing: where on it one sits. u: along it, v: away from its back, y: how high the seat is, soft: one sinks in and leans back,
// free: it has no back, so one sits as one likes, back: one can lean on it, face: where he looks, if not away from its back.
export const SEATS = {
  chair: (o) => [{ u: 0, v: 0.02, y: o.pad ? 0.52 : 0.47, back: true }],
  seat: () => [{ u: 0, v: 0.02, y: 0.46, back: true }],
  stool: () => [{ u: 0, v: 0, y: 0.48, free: true }],
  barstool: () => [{ u: 0, v: 0, y: 0.77, free: true, high: 0.27 }],
  office: () => [{ u: 0, v: 0.04, y: 0.54, back: true }],
  armchair: () => [{ u: 0, v: 0.08, y: 0.5, back: true, soft: true }],
  sofa: (o) => { const w = o.w || 2, n = w > 1.7 ? 3 : 2; return row(n, (w - 0.5) / n, 0.1, 0.52, { back: true, soft: true }); },
  seats: (o) => row(o.n || 4, 0.5, 0.05, 0.45, { back: true }),
  chairs: () => row(2, 0.6, 0, 0.47, { back: true }),
  bench: () => row(3, 0.52, 0.04, 0.48, { back: true }),
  wheelchair: () => [{ u: 0, v: 0, y: 0.47, back: true }],
  rocker: () => [{ u: 0, v: 0.02, y: 0.45, back: true }],
  deck: () => [{ u: 0, v: -0.02, y: 0.34, back: true, soft: true }],
  stump: (o) => (o.axe ? [] : [{ u: 0, v: 0, y: 0.48, free: true }]),
  // Out in the town, in the cinema of the bunker, in the bus and in the plane. A seat that is folded up, or torn out, is none.
  seat8: () => [{ u: 0, v: 0, y: 0.48, free: true }],
  bench7: (o) => row((o.w || 1.8) > 1.6 ? 3 : 2, 0.56, 0.03, 0.465, { free: true }),
  chairs7: (o) => row(o.n || 4, 0.56, 0.04, 0.46, { back: true }).filter((_, i) => (i * 7 + (o.k || 0)) % 3),
  busseat: () => row(2, 0.43, 0.02, 0.45, { back: true }),
  buscab: () => [{ u: 0, v: -0.18, y: 0.44, back: true }],
  planeseat: (o) => (o.gone ? [] : [-1, 1].map((s) => ({ u: -0.06, v: s * 0.26, y: 0.46, back: true, face: -P / 2 }))),
  ringseat: () => Array.from({ length: 6 }, (_, i) => ({ u: sin(i * P / 3) * 0.92, v: cos(i * P / 3) * 0.92, y: 0.46, face: i * P / 3 })),
  // Tables that have their seats with them.
  diner: () => [-1, 1].flatMap((s) => row(2, 0.84, s * 0.6, 0.45, { face: s < 0 ? 0 : P })),
  messtable: (o) => [-1, 1].flatMap((s) => row(floor(((o.w || 3) - 0.3) / 0.66), 0.66, s * 0.68, 0.47, { face: s < 0 ? 0 : P })),
  picnic: () => [-1, 1].flatMap((s) => row(2, 0.8, s * 0.68, 0.465, { face: s < 0 ? 0 : P })),
  // By a fire: a log, and a bench without a back. l: how long.
  log: (o) => row((o.l || 1.8) > 1.4 ? 2 : 1, 0.8, 0, o.y || 0.4, {}),
  plank: (o) => row((o.l || 1.8) > 1.4 ? 2 : 1, 0.8, 0, 0.455, {}),
};
// How high the top of a table is, and how far it reaches: half of it along and across, if that is less than what stands there.
export const TOPS = { table: [0.77], round: [0.76], desk: [0.76], parasol: [0.755], picnic: [0.785, 0.9, 0.39], diner: [0.76, 0.5, 0.38], messtable: [0.77, 9, 0.4], chess: [0.78], sewing: [0.775], coffeebar: [0.95], bar: [1.0] };

// One thing was put somewhere: its places in the world. turn: as it stands there, lift: how high above the ground of its storey.
export function seatsOf(name, x, z, turn, o = {}, l = 0) {
  const list = SEATS[name]?.(o) || [], c = cos(turn), n = sin(turn);
  return list.map(({ u, v, y, face = 0, ...more }, i) => ({ t: "seat", kind: name, x: x + u * c + v * n, z: z + v * c - u * n, l, y, dir: turn + face, i, top: 0, edge: 0, ...more }));
}
// A top is a round or a rectangle that may be turned.
const over = (t, x, z) => { if (t.r) return hypot(x - t.x, z - t.z) < t.r; const dx = x - t.x, dz = z - t.z, c = cos(t.turn), n = sin(t.turn); return abs(dx * c - dz * n) < t.hw && abs(dx * n + dz * c) < t.hd; };
// Which of them stand at a table: then his forearms lie on it. Who has no back behind him turns to the nearest one. A chair that is pushed
// in far leaves no room for his chest: then he sits further back on it, until he leans on it.
const CHEST = 0.13;
export function pair(seats, tops) {
  for (const q of seats) {
    const near = tops.filter((t) => t.l === q.l && hypot(t.x - q.x, t.z - q.z) < 1.9 && t.y - q.y > 0.12 && t.y - q.y < 0.48);
    if (!near.length) continue;
    const ahead = (dir) => { for (let d = 0; d < 0.62; d += 0.02) { const t = near.find((v) => over(v, q.x + sin(dir) * d, q.z + cos(dir) * d)); if (t) return { top: t.y, edge: max(0.06, d), dir }; } return null; };
    let best = ahead(q.dir);
    if (!best && q.free) for (let i = 0; i < 16; i++) { const a = ahead((i / 16) * 2 * P); if (a && (!best || a.edge < best.edge)) best = a; }
    if (!best) continue;
    const on = (d) => near.some((v) => over(v, q.x + sin(best.dir) * d, q.z + cos(best.dir) * d));
    let d = 0;
    if (on(0)) while (d > -0.3 && on(d)) d -= 0.02; else while (d < 0.62 && !on(d)) d += 0.02;
    const aft = min(max(0, CHEST - d), q.back ? 0.09 : 0.05);
    Object.assign(q, best, { x: q.x - sin(best.dir) * aft, z: q.z - cos(best.dir) * aft, edge: max(0.06, d + aft) });
  }
  return seats;
}
// Who has no back behind him does not sit with his knees in a wall. parted(a, b, l): whether one stands between both points.
export function turnAway(seats, parted) {
  const at = (q, d) => ({ x: q.x + sin(q.dir) * d, z: q.z + cos(q.dir) * d });
  for (const q of seats) if (q.free && !q.top && parted(q, at(q, 0.62), q.l) && !parted(q, at(q, -0.62), q.l)) q.dir += P;
  return seats;
}
// Around a seat: where somebody can stand who wants to sit down there or has just got up. The best first: before it, beside it, behind it.
// fits: whether a body has room at a point, open: whether nothing like a wall is between it and the seat.
const STAND = [[0, 0.62], [0.36, 0.62], [-0.36, 0.62], [0.6, 0.1], [-0.6, 0.1], [0.52, -0.4], [-0.52, -0.4], [0, -0.62], [0.3, -0.62], [-0.3, -0.62], [0, 0.85], [0.85, 0], [-0.85, 0], [0.62, 0.62], [-0.62, 0.62], [0, -0.9], [0, 1.1], [1.05, 0.3], [-1.05, 0.3]];
export function spots(q, fits, open = () => true) {
  const c = cos(q.dir), n = sin(q.dir);
  return STAND.map(([u, v], i) => ({ x: q.x + u * c + v * n, z: q.z + v * c - u * n, l: q.l, u, v, cost: i < 3 ? 0 : i < 5 ? 0.1 : i < 7 ? 0.25 : 0.4 })).filter((p) => fits(p) && open(p, q));
}
// What sitting is good for. So much health in a second: on a sofa at home he really rests, and everywhere it is more than standing about.
export const REST = { sofa: 4, home: 2, out: 1.2 }, TASTE = 1.2, CALM = 0.6;
export const restOf = (q, home) => (q.soft && home ? REST.sofa : home ? REST.home : REST.out);
// What one of them says who has sat down beside him. One line at most.
export const WORDS = {
  any: ["Хорошо сидим.", "Вот так бы весь вечер.", "Ноги гудят, а тут благодать.", "Чаю бы сейчас."],
  fire: ["Огонь сегодня добрый.", "У огня и думается легче.", "Тепло. Почти как раньше."],
  gunsmith: ["Тихо. Даже непривычно.", "Посижу немного, и обратно к верстаку."],
  carpenter: ["Крепко сколочено. Одобряю.", "Дерево тёплое, на нём и сидеть приятно."],
  smelter: ["После печи тут прямо прохлада.", "Руки остынут, и пойду."],
  mechanic: ["Пять минут, и снова к железкам.", "Вот бы ещё радио с музыкой."],
  farmer: ["Посидим, как люди.", "Урожай никуда не убежит."],
};
export const wordOf = (k, q, dice = Math.random) => { const all = [...(WORDS[k] || []), ...WORDS[["log", "plank"].includes(q.kind) ? "fire" : "any"]]; return all[floor(dice() * all.length)]; };
