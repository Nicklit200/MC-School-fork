// Everything of the estate that lies under the open sky: the court and the ways, the garden, the yard behind the kitchen, the
// fence with its gates and its tower. All of it grows with the house: at first trodden earth, weeds and the overgrown walls of an
// old manor, in the end paving, hedges, lanterns and a wall. Where everything is: plot.js, what it costs: estate.js.
import { rand } from "./dice.js";
import { Batch, LOW, setCut } from "./batch.js";
import { kit, tree } from "./props.js";
import { AT, BAGS, CHAMBERS, FARM, FIRE, GARDEN, GATES, LINE, NOOKS, PASSAGES, PIT, WINGS, YARD, passages } from "./plot.js";
import { TONE } from "./roofs.js";
import { BENT } from "./siege.js";
import { planter } from "./wings.js";

const P = Math.PI, E = P / 2, { pick, wob } = kit, IRON = TONE.iron, OAK = TONE.oak, BEAM = TONE.beam;
const STONE = [0xc8c0b4, 0xb4aca2, 0xd6cec2, 0xa8a098], BLOOM = [0xe05a4a, 0xf4e4c8, 0xf0b83c, 0xd878a8, 0x8a7ad8];

// stage: how far the whole estate is, from 0 to 5. What is painted comes first, then what stands there.
export function paintGround(paint, st, stage) {
  const stone = stage > 2, hard = stone ? 0 : 1, soil = (pts, w, soft = 1.2) => paint.road(2, pts, w, soft);
  // Two ruts with grass between them, where a car has come in for years.
  const ruts = (pts) => { for (const s of [-1, 1]) paint.road(2, pts.map(([x, z], i) => { const [a, b] = pts[Math.max(0, i - 1)], [c, d] = pts[Math.min(pts.length - 1, i + 1)], l = Math.hypot(c - a, d - b) || 1; return [x + (s * 0.8 * (d - b)) / l, z - (s * 0.8 * (c - a)) / l]; }), 0.4, 0.28); };
  // The way to the door and the court.
  if (stage > 1) { paint.road(hard, [[0.5, 18.4], [0.5, -1.6]], stone ? 1.9 : 1.7, stone ? 0.05 : 0.5); paint.area(hard, -9.6, stone ? -1.6 : -1.4, 11, stone ? 6.2 : 5.8, 1); if (!stone) for (const [x, z, r] of [[-7, 6.4, 1.6], [3, 6.2, 1.8], [8.6, 5.8, 1.6]]) paint.blob(1, x, z, r); }
  else { soil([[6.6, 14.2], [5, 9], [0.8, 5], [0.5, -2.4]], 0.7, 1.1); soil([[0.5, 18.5], [0.9, 8], [0.6, 4]], 0.8, 1); paint.blob(2, 0.4, 0.6, 2.9, 0.75); if (stage) { paint.blob(1, 0.5, 2, 5, 0.9); paint.blob(1, -4.4, 5.6, 3, 0.8); } }
  // Around the fire, and from every wing that has a gate of its own.
  paint.disc(stage > 1 ? hard : 2, FIRE[0], FIRE[1], stage > 1 ? 3.7 : 2.7, 1);
  if (st.workshop) soil([[-7.5, -3.8], [-6.4, 1], [-4, 3]], 1.8);
  if (st.smeltery) soil([[-9.8, -2], [-6, 0.6], [-3, 2]], 2.2);
  if (st.carpentry) soil([[-9.8, 4.9], [-6, 5]], 2.4);
  if (st.mine) { soil([[-9.6, 6.6], [-10.6, 10], [-12, 13.4]], 1.9); paint.blob(1, -13.2, 13.4, 3.4); }
  if (st.garage) { if (stage > 2) paint.area(0, 12.7, 4, 16.9, 18.6, 1); else paint.road(1, [[14.8, 18.6], [14.8, 1]], 3.4, 0.7); paint.road(stage > 2 ? 0 : 1, [[13, 6.4], [9, 4.6]], 2.4, 0.4); } else ruts([[14.8, 18.6], [13.4, 11], [8.4, 5.4], [3.4, 3]]);
  if (st.farm) { paint.area(2, 6.2, -18.3, 13.5, -12.4, 0.9); soil([[6.6, -11], [6, -14], [9.8, -15.4]], 1.3); if (st.farm > 1) soil([[12, -12], [15.6, -12.2], [16.4, -7.4]], 1.4); }
  if (st.store > 2) soil([[5, -14.6], [6.6, -12.2], [16, -12]], 1.6);
  // What nobody has walked on for years lies bare where the old wings were.
}

export function grounds(W, paint, st, stage) {
  const c = { W, b: W.batch, st, stage, put: W.put };
  relics(c);
  court(c);
  camp(c);
  garden(c);
  back(c);
  works(c);
  fence(c);
  if (Object.keys(st.folk || {}).length > 3 || st.town) festive(c);
}
// Flags on the gates and garlands across the court: since five people live here it is a settlement. They are a drawing of
// their own, so that they can rise when that happens, see founding.js.
function festive({ b }) {
  const cloth = [0xd8452e, 0xf0b83c, 0x3f8fb8, 0xf0e8d8, 0x4f9a5a];
  b.on({ name: "town" }, () => {
    [[GATES.path.x - 1.5, 18], [GATES.path.x + 1.5, 18], [GATES.drive.x - 2.7, 18], [GATES.drive.x + 2.7, 18]].forEach(([x, z], i) => { b.at(x, z).rod("*metal", 0xd8dce0, 0, 0, 0, 0, 5, 0, 0.045, 7).ball("*metal", 0xe8b840, 0, 5.06, 0, 0.09, 0.09, 0.09, 8, 6); const wave = (k) => [0.05 + k * 0.27, Math.sin(k * 1.25) * 0.12]; for (let k = 0; k < 5; k++) { const [x0, z0] = wave(k), [x1, z1] = wave(k + 1), y = 4.05 - k * 0.03, q = [[x0, y, z0], [x1, y - 0.03, z1], [x1, y + 0.75, z1], [x0, y + 0.8, z0]]; b.face("fabric", cloth[i % 2 ? 2 : 0], q).face("fabric", cloth[i % 2 ? 2 : 0], [...q].reverse()); } });
    // From the house to the garage and over the fire.
    for (const [x, y, z, X, Y, Z] of [[-9.8, 3.1, 1.2, -3.6, 3.2, -1.6], [4.8, 3.2, -1.7, 10.9, 3, 4.3], [-3.6, 3.2, -1.6, 4.8, 3.2, -1.7]]) { const n = Math.round(Math.hypot(X - x, Z - z) / 0.42); let was = null; for (let k = 0; k <= n; k++) { const u = k / n, p = [x + (X - x) * u, y + (Y - y) * u - Math.sin(u * P) * 0.55, z + (Z - z) * u]; b.at(0, 0); if (was) b.rod("plain", 0x2a2624, ...was, ...p, 0.008, 3); if (k && k < n) { b.at(p[0], p[2], Math.atan2(Z - z, X - x) * -1, p[1]); b.face("fabric", cloth[k % 5], [[-0.13, 0, 0], [0.13, 0, 0], [0, -0.32, 0]], 0, 1).face("fabric", cloth[k % 5], [[0.13, 0, 0], [-0.13, 0, 0], [0, -0.32, 0]], 0, 1); } was = p; } }
  });
}

// ---------- what the old manor has left ----------
// Where nothing has been built yet the low walls of the old wings lie in the grass: from the first day one sees what it once was.
function relics({ W, b, st, stage }) {
  const over = [...Object.entries(WINGS).filter(([k]) => st[k] || k === "house").map(([, r]) => r), ...passages(st, st.site?.id).map((k) => PASSAGES[k]), ...(st.garage ? [] : [NOOKS[st.kitchen ? "kitchen" : "house"]])];
  for (const [id, [x0, z0, x1, z1]] of Object.entries(WINGS)) {
    // Where something is being built they have been carried away.
    if (st[id] || id === "house" || st.site?.id === id) continue;
    for (const [ax, az, bx, bz] of [[x0, z0, x1, z0], [x0, z1, x1, z1], [x0, z0, x0, z1], [x1, z0, x1, z1]]) {
      const l = Math.hypot(bx - ax, bz - az), n = Math.round(l / 0.62), turn = Math.abs(bz - az) > 0.1 ? E : 0;
      for (let i = 0; i < n; i++) {
        const t = (i + 0.5) / n, x = ax + (bx - ax) * t, z = az + (bz - az) * t;
        // Not where another wing stands by now, and with gaps.
        if (rand() < 0.42 || over.some((r) => x > r[0] - 0.3 && x < r[2] + 0.3 && z > r[1] - 0.3 && z < r[3] + 0.3)) continue;
        const h = 0.1 + rand() * 0.2 + (rand() < 0.12 ? 0.3 : 0);
        b.at(x, z, turn + wob(0.16)).box("rock", pick(STONE), 0, -0.04, 0, 0.6 + wob(0.16), h, 0.34 + wob(0.08), wob(0.1), 0, wob(0.08));
        if (rand() < 0.3) b.plant("fern", 0xc8d8a8, 0.1, 0.3, 0.6, 0.45, rand() * 3, 2, 0.4);
      }
    }
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    if (stage < 3) { b.at(cx + wob(2), cz + wob(2), rand() * 3).mark("rubble", 0xffffff, 0, 0, 2.6, 2.2, rand() * 6, 0.9); for (let i = 0; i < 3; i++) b.at(cx + wob(3.6), cz + wob(3.6), rand() * 3).box("wood", 0x8a7a68, 0, 0, 0, 1.1 + rand() * 1.2, 0.09, 0.14, wob(0.1), 0, wob(0.05)); }
  }
}

// ---------- the court ----------
const bulb = (b, x, y, z, r = 0.055) => b.ball("!plain", 0xf0a848, x, y, z, r, r * 1.15, r, 6, 4);
// A small lantern on a post beside the way.
function lantern({ W, b }, x, z, stage) {
  b.at(x, z);
  if (stage < 4) b.box("wood", 0xb89068, 0, 0, 0, 0.1, 1.15, 0.1).box("wood", 0xb89068, 0, 1.08, 0.1, 0.06, 0.06, 0.26).box("!plain", 0xd8822c, 0, 0.84, 0.2, 0.11, 0.16, 0.11).lathe("*metal", IRON, [[0.1, 0], [0.02, 0.08], [0, 0.08]], 0, 1, 0.2, 4, 0, P / 4);
  else b.box("*metal", IRON, 0, 0, 0, 0.16, 0.08, 0.16).box("*metal", IRON, 0, 0, 0, 0.07, 1.25, 0.07).box("!plain", 0xe0923c, 0, 1.12, 0, 0.17, 0.24, 0.17).lathe("*metal", IRON, [[0.17, 0], [0.03, 0.12], [0, 0.12]], 0, 1.36, 0, 4, 0, P / 4).box("*metal", IRON, 0, 1.08, 0, 0.2, 0.04, 0.2);
  W.solids.push({ x, z, hw: 0.08, hd: 0.08, turn: 0 });
  W.lamp(x, 1.3, z, 0xffb050, 7, 5);
}
function court(c) {
  const { W, b, st, stage, put } = c;
  // A border of brick around the paving.
  if (stage > 2) {
    const edge = (x0, z0, x1, z1) => { const flat = z0 === z1, l = Math.max(Math.abs(x1 - x0), Math.abs(z1 - z0)); b.at((x0 + x1) / 2, (z0 + z1) / 2).box("brick", 0xd8b8a8, 0, -0.02, 0, flat ? l : 0.2, 0.06, flat ? 0.2 : l); };
    edge(-9.6, 6.25, -7.7, 6.25); edge(-1.3, 6.25, -0.45, 6.25); edge(1.45, 6.25, 11, 6.25); edge(-0.5, 6.25, -0.5, 17.6); edge(1.5, 6.25, 1.5, 17.6);
    if (st.garage) { edge(12.6, 7.7, 12.6, 17.6); edge(17, 4.2, 17, 17.6); }
  } else if (stage) for (let i = 0; i < 9; i++) b.at(wob(0.3) + 0.5, 5 + i * 1.35, wob(0.3)).box(stage > 1 ? "rock" : "wood", stage > 1 ? pick(STONE) : 0xb09070, 0, -0.03, 0, 1.0 + wob(0.2), 0.07, 0.42);
  // Lanterns along the way, further apart at first.
  if (stage > 1) for (const [x, z] of stage > 2 ? [[-0.75, 8.6], [1.75, 11.2], [-0.75, 13.8], [1.75, 16.28]] : [[-0.7, 9], [1.7, 14.5]]) lantern(c, x, z, stage);
  // Beds of flowers under the windows, hedges at the end.
  if (st.house > 1) for (const [x0, x1] of [[-3.9, -0.9], [2, 4.9]]) for (let x = x0 + 0.35; x < x1; x += 0.5) b.at(x, -1.32 + wob(0.1)).on({ vary: 0.2 }, () => (rand() < 0.55 ? b.plant("bloom", pick(BLOOM), 0, 0, 0.55, 0.5, rand() * 3, 2, 0.3) : b.tuft("clump", pick([0x7aa050, 0x90b868]), 0, 0.18, 0, 0.5, 0.42, 2, 0.12)));
  if (stage > 3) {
    W.hedge(-1.05, 7.5, -1.05, 11.6, { h: 0.55, w: 0.5 }); W.hedge(2.05, 7.5, 2.05, 9.8, { h: 0.55, w: 0.5 }); W.hedge(-1.05, 13.1, -1.05, 16.8, { h: 0.55, w: 0.5 }); W.hedge(2.05, 12.28, 2.05, 15.2, { h: 0.55, w: 0.5 });
    // As long as his old car lies where he has found it there is no room for the hedge beside the drive. It ends at the tower.
    if (st.garage && W.state.built?.some((b) => b.t === "carbay" && b.car)) W.hedge(12, 9, 12, st.fence > 2 ? 15.98 : 16.6, { h: 0.7, w: 0.55 });
  }
  // Tubs with flowers left and right of the door, a bench in the sun.
  if (stage > 2) for (const [x, z] of [[-0.9, -1.34], [1.9, -1.34]]) { b.at(x, z).lathe("claytile", 0xd89a78, [[0.24, 0], [0.34, 0.42], [0.37, 0.44], [0.33, 0.44], [0.3, 0.36], [0, 0.36]], 0, 0, 0, 12); for (let i = 0; i < 5; i++) b.plant("bloom", pick(BLOOM), wob(0.3), wob(0.3), 0.42, 0.42, rand() * 3, 2, 0.3, 0.4); W.solids.push({ x, z, hw: 0.32, hd: 0.32, turn: 0 }); }
  if (stage > 1) put("bench", 3.35, 0.2, 0.15);
  if (stage > 2) { put("parasol", 6.3, 5.3, 0, { solid: 1 }); }
}
// ---------- the fire ----------
function camp(c) {
  const { W, b, st, stage, put } = c, [fx, fz] = FIRE;
  // Something to sit on: two logs, later benches in a half circle, open towards the door of the house.
  if (stage < 3) for (const [a, l] of [[2.4, 1.9], [4.1, 1.7]]) { const x = fx + Math.sin(a) * 2.1, z = fz + Math.cos(a) * 2.1; b.at(x, z, a).rod("bark", 0xe0b494, -l / 2, 0.2, 0, l / 2, 0.2, 0, 0.2, 9); for (const s of [-1, 1]) b.cyl("plain", 0xeac890, s * (l / 2 + 0.004), 0.2, 0, 0.18, 0.012, 9, 0.18, 0, 0, E); W.solids.push({ x, z, hw: l / 2, hd: 0.2, turn: a }); W.seat("log", x, z, a + P, { l }); }
  else {
    for (let i = 0; i < 26; i++) { const a = (i / 26) * P * 2; b.at(fx + Math.sin(a) * 1.18, fz + Math.cos(a) * 1.18, a).box("rock", pick(STONE), 0, -0.02, 0, 0.27, 0.13, 0.2); }
    for (const a of [1.35, 3.05, 4.3]) { const x = fx + Math.sin(a) * 2.3, z = fz + Math.cos(a) * 2.3; b.at(x, z, a).box("grain", 0xc08c58, 0, 0.36, 0, 1.75, 0.09, 0.44); for (const s of [-1, 1]) b.box("rock", 0xc8c0b4, s * 0.62, 0, 0, 0.26, 0.36, 0.4); W.solids.push({ x, z, hw: 0.88, hd: 0.22, turn: a }); W.seat("plank", x, z, a + P, { l: 1.75 }); }
  }
  // Lights on strings over it.
  if (stage > 3) {
    const posts = [[fx - 3.1, fz - 2.5], [fx + 3, fz - 2.7], [fx + 2.98, fz + 2.9], [fx - 3.1, fz + 2.9]];
    for (const [x, z] of posts) { b.at(x, z).on({ tall: true }, () => b.box("grain", OAK, 0, 0, 0, 0.12, 2.7, 0.12)); W.solids.push({ x, z, hw: 0.07, hd: 0.07, turn: 0 }); }
    b.at(0, 0).on({ tall: true }, () => posts.forEach(([x, z], i) => { for (const j of i < 2 ? [(i + 1) % 4, i + 2] : [(i + 1) % 4]) { const [X, Z] = posts[j], n = 8; let was = null; for (let k = 0; k <= n; k++) { const t = k / n, p = [x + (X - x) * t, 2.62 - Math.sin(t * P) * 0.5, z + (Z - z) * t]; if (was) b.rod("plain", 0x1c1a18, ...was, ...p, 0.009, 3); if (k && k < n) bulb(b, p[0], p[1] - 0.06, p[2]); was = p; } } }));
  }
  // Who has no wing of his own yet sleeps here.
  for (const k of Object.keys(st.folk || {})) {
    const { part } = CHAMBERS[k] || {}, [x, z, turn] = BAGS[k] || BAGS.gunsmith;
    if (part && !st[part]) put("bag", x, z, turn, { hex: BED[k] });
  }
}
const BED = { gunsmith: 0x7a4a34, smelter: 0x8a5a3a, carpenter: 0xb8553c, mechanic: 0x3c5a7a, farmer: 0xc87a8a };
// A sleeping bag: a mat, a pillow, a blanket turned back at one corner.
export const YARDS = {
  bag: [0, 0, 0, (b, o) => { b.box("fabric", 0x6a7a5a, 0, 0, 0, 0.8, 0.05, 1.9).soft("fabric", o.hex ?? 0x7a5a3a, 0, 0.04, 0.2, 0.74, 0.16, 1.4, 0.07).soft("fabric", 0xeee4d0, 0, 0.04, -0.74, 0.5, 0.14, 0.32, 0.06).soft("fabric", 0xe8dcc0, 0, 0.13, -0.42, 0.72, 0.07, 0.2, 0.03).soft("canvas", 0x9a7a50, 0.62, 0, -0.6, 0.34, 0.38, 0.26, 0.1).box("*metal", IRON, -0.6, 0, -0.55, 0.12, 0.04, 0.12).box("!plain", 0xe09038, -0.6, 0.04, -0.55, 0.09, 0.15, 0.09); }],
};

// ---------- the garden ----------
// The red tree with the bench around it, an arm's length from where his old car lies. And what is round stops somebody as a round thing.
const RED = [7.45, 13.75], round = (x, z, r) => ({ x, z, hw: r, hd: r, turn: 0, round: r, test: (X, Z, m) => Math.hypot(X - x, Z - z) < r + m });
function garden(c) {
  const { W, b, st, stage, put } = c;
  // Trees that belong to the house: they get out of the way when somebody stands behind them.
  if (stage > 0) tree(b, -7.4, 12.2, { kind: "round", tone: "gold", k: 1.05 + stage * 0.03, h: 2.2 });
  if (stage > 1) tree(b, ...RED, { kind: "round", tone: "red", k: 1.1, h: 2.3 });
  if (stage > 3) { tree(b, -16.8, -12.4, { kind: "birch", tone: "gold", k: 1.05 }); tree(b, -13.4, -14.6, { kind: "birch", tone: "gold", k: 1.15 }); }
  if (stage > 0) W.solids.push({ x: -7.4, z: 12.2, hw: 0.24, hd: 0.24, turn: 0 }); if (stage > 1) W.solids.push(stage > 2 ? round(...RED, 0.86) : { x: RED[0], z: RED[1], hw: 0.24, hd: 0.24, turn: 0 });
  if (stage > 2) {
    // Round the tree a bench, and beds in the lawn.
    for (let i = 0; i < 6; i++) { const a = (i * P) / 3; b.at(RED[0] + Math.sin(a) * 0.72, RED[1] + Math.cos(a) * 0.72, a).box("wood", 0xc89868, 0, 0.36, 0, 0.8, 0.06, 0.3).box("wood", 0x9a7450, 0, 0, 0, 0.07, 0.36, 0.2); W.seat("plank", RED[0] + Math.sin(a) * 0.74, RED[1] + Math.cos(a) * 0.74, a, { l: 0.8 }); }
    for (const [x, z, r] of [[-4.1, 13.4, 1.15], [5.4, 11.6, 1.05]]) {
      for (let i = 0; i < 16; i++) { const a = (i / 16) * P * 2; b.at(x + Math.sin(a) * r, z + Math.cos(a) * r, a).box("rock", pick(STONE), 0, -0.03, 0, 0.42, 0.18, 0.2); }
      b.at(x, z).cyl("dirt", 0x9a8878, 0, 0, 0, r * 0.95, 0.09, 16);
      for (let i = 0; i < 26; i++) { const a = i * 2.4, q = r * 0.86 * Math.sqrt((i + 0.5) / 26); b.at(x + Math.sin(a) * q, z + Math.cos(a) * q).on({ vary: 0.2 }, () => b.plant("bloom", BLOOM[Math.floor((i / 26) * 4)], 0, 0, 0.5, 0.46 + (1 - i / 26) * 0.25, rand() * 3, 2, 0.35, 0.06)); }
      W.solids.push(round(x, z, r * 0.96));
    }
  }
  // Right at the fence, beside the small gate.
  if (stage > 0) put("mailbox", 1.96, 17.58, 0);
  void st; void GARDEN;
}

// ---------- behind the kitchen ----------
export function back(c) {
  const { W, b, st, put } = c, l = st.farm;
  if (!l) { b.at(9.9, -15.3).mark("rubble", 0xffffff, 0, 0, 5, 4, 1, 0.8); put("scarecrow", 9.9, -15.6, 0.3); return; }
  if (l < 3) {
    // A low fence around the beds, its gate open to the kitchen.
    const post = (x, z) => b.at(x, z).box("wood", 0xd8b890, 0, 0, 0, 0.1, 0.72, 0.1), rail = (x0, z0, x1, z1) => { const n = Math.round(Math.hypot(x1 - x0, z1 - z0) / 1.5); for (let i = 0; i <= n; i++) post(x0 + ((x1 - x0) * i) / n, z0 + ((z1 - z0) * i) / n); for (const y of [0.28, 0.56]) b.at(0, 0).bar("wood", 0xc8a47c, x0, y + 0.03, z0, x1, y + 0.03, z1, 0.05, 0.08); };
    rail(6.3, -18.4, 13.6, -18.4); rail(13.6, -18.4, 13.6, -12.3); rail(7.6, -12.3, 13.6, -12.3); put("scarecrow", 9.85, -15.4, 0.2);
  } else greenhouse(c);
  put("barrow", 13.96, -15.2, 0); if (l > 1) { put("hive", 15.2, -18.48, 0.04, { hex: 0xe8c468 }); put("hive", 16.8, -18.48, -0.04, { hex: 0x8ab0b8 }); put("bale", 17.5, -10.88, 0); put("picnic", 16.8, -15.2, 0.1, { solid: 1 }); }
  for (let i = 0; i < 3; i++) b.at(6.5 + i * 0.36, -11.7).lathe("*metal", 0x8fb0b8, [[0.1, 0], [0.13, 0.26], [0.11, 0.26], [0, 0.04]], 0, 0, 0, 9);
  W.lamp(7.2, 1.9, -11.8, 0xffb860, 10, 7);
  void FARM;
}
// Glass over all four beds: white ribs, a ridge, lamps in a row.
function greenhouse(c) {
  const { W, b } = c, [x0, z0, x1, z1] = [6.35, -18.7, 13.45, -12.25], cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, w = x1 - x0, d = z1 - z0, h = 1.9, rise = 1.35, white = 0xe8ece4, door = 0.75;
  const wall = (x, z, turn, long, gap) => b.at(x, z, turn).on({ tall: true }, () => {
    for (const [a, e] of gap ? [[-long / 2, -door], [door, long / 2]] : [[-long / 2, long / 2]]) { const l = e - a, m = (a + e) / 2; b.box("brick", 0xe0c4b4, m, 0, 0, l, 0.42, 0.16).box("grain", white, m, 0.42, 0, l, 0.06, 0.2).glass(m, 0.48, 0, l, h - 0.5, 0, 0xd8f0ea, 0.13); const n = Math.max(1, Math.round(l / 1.05)); for (let i = 0; i <= n; i++) b.box("*metal", white, a + (l * i) / n, 0.42, 0, 0.055, h - 0.42, 0.07); }
    b.box("*metal", white, 0, h - 0.04, 0, long, 0.09, 0.1);
  });
  wall(cx, z0, 0, w); wall(cx, z1, 0, w, true); wall(x0, cz, E, d); wall(x1, cz, E, d);
  for (const [x, z, hw, hd] of [[cx, z0, w / 2, 0.08], [x0, cz, 0.08, d / 2], [x1, cz, 0.08, d / 2], [(x0 + cx - door) / 2, z1, (cx - door - x0) / 2, 0.08], [(x1 + cx + door) / 2, z1, (x1 - cx - door) / 2, 0.08]]) W.solids.push({ x, z, hw, hd, turn: 0 });
  W.cover("greenhouse", [x0, z0, x1, z1], h + rise, (q) => {
    q.at(cx, cz);
    const a = Math.atan2(rise, d / 2), long = d / 2 / Math.cos(a);
    for (const s of [1, -1]) q.frame(0, h + rise, 0, a, s > 0 ? 0 : P, 0, () => {
      q.frame(0, 0, 0, E, 0, 0, () => q.glass(0, 0, 0, w, long, 0, 0xdcf4ee, 0.12));
      for (let i = 0; i <= 7; i++) q.box("*metal", white, -w / 2 + (w * i) / 7, 0, long / 2, 0.055, 0.06, long);
      q.box("*metal", white, 0, 0, long, w + 0.1, 0.08, 0.1).box("*metal", white, 0, 0, long / 2, w, 0.04, 0.05);
    });
    q.box("*metal", white, 0, h + rise, 0, w + 0.1, 0.1, 0.12);
    for (const e of [-1, 1]) for (const v of [-0.5, 0, 0.5]) q.box("*metal", white, e * (w / 2), h, v * d * 0.5, 0.06, rise * (1 - Math.abs(v)) , 0.06);
    for (const x of [-2.2, 0, 2.2]) q.box("*metal", IRON, x, h - 0.12, 0, 1.2, 0.05, 0.12).box("!plain", 0xd890d0, x, h - 0.135, 0, 1.1, 0.012, 0.08);
  });
  W.lamp(cx - 1.6, 1.6, cz, 0xffc8e8, 12, 6); W.lamp(cx + 1.6, 1.6, cz, 0xffc8e8, 12, 6);
  b.at(cx - door - 0.5, z1 + 0.3); planter(b, 0.7); b.at(cx + door + 0.5, z1 + 0.3); planter(b, 0.7);
}

// ---------- what the wings need outside ----------
function works(c) {
  const { b, st, stage, put } = c;
  if (st.carpentry) { put("woodpile", -13.3, 8.05, P); if (st.carpentry > 1) { put("logs", -15.5, 8.11, 0, { n: 4 }); put("stump", -10.9, 9.25, 0, { solid: 1 }); } }
  // Behind its back wall, so that the way around the house stays free.
  if (st.smeltery > 1) put("orebins", -13.6, -7.56, P, { n: 3 });
  if (st.mine) for (let i = 0; i < 8; i++) b.at(PIT[2] - 0.4 - i * 0.1 + wob(2.4), 10.6 + wob(1.2) + i * 0.75, rand() * 3).box("rock", pick([0xc88a68, 0x8a8a8c, 0xb8a090]), 0, -0.05, 0, 0.3 + rand() * 0.3, 0.24, 0.3, wob(0.4), 0, wob(0.4));
  // The board with the plan of the house: what he will build next, drawn with chalk.
  if (stage < 5) void 0;
  void AT;
}

// ---------- the fence ----------
// Every section is a part of its own: it sinks before whoever stands behind it, and it is as high as it is whole. What it goes
// through is told in s.built, see section() in estate.js. W.palings: [{ id, line }], by its number.
const TALL = [0, 1.95, 1.9, 2.1];
// all: with the leaves of its gates, for a picture.
export function fence(c, all) {
  const { W, b, st } = c, level = st.fence, high = TALL[level] || 0;
  if (!level) return void broken(c);
  W.palings = LINE.map((q, i) => {
    const id = W.part(), line = { id, dir: q.along ? "h" : "v", at: q.along ? q.z : q.x, from: (q.along ? q.x : q.z) - q.half, to: (q.along ? q.x : q.z) + q.half, high, full: high, now: high, spans: [] };
    line.spans.push({ from: line.from, to: line.to, th: 0.12 });
    b.at(q.x, q.z, q.along ? 0 : E).on({ part: id, sinks: 0 }, () => (q.gate ? gateway(c, q, level) : PIECE[level](b, q.half, i)));
    if (all && q.gate) { const g = leaves(q, level); g.position.set(q.x, 0, q.z); W.root.add(g); }
    return { id, line, q };
  });
  W.houses.push({ id: "fence", tower: "fence", l: 0, y: 0, name: "", box: [999, 999, 999, 999], rooms: [], lines: W.palings.map((p) => p.line), tops: [], own: [], high, shown: true });
  // The posts at the corners.
  const [x0, z0, x1, z1] = YARD;
  for (const [x, z] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1]]) { b.at(x, z); pillar(b, level, 1.15); W.solids.push({ x, z, hw: 0.26, hd: 0.26, turn: 0 }); }
  if (level > 2) watchtower(c);
}
// What stands there on the first day: posts that lean, a few planks.
function broken({ b }) {
  for (const q of LINE) { if (q.gate) continue; for (let i = 0; i < 3; i++) { const t = (i / 3) * 2 - 1, u = t * q.half; if (rand() < 0.35) continue; b.at(q.x + (q.along ? u : 0), q.z + (q.along ? 0 : u), q.along ? 0 : E).box("wood", 0xa8967e, 0, 0, 0, 0.12, 0.7 + rand() * 0.7, 0.12, wob(0.24), 0, wob(0.24)); if (rand() < 0.5) b.box("wood", 0xb8a488, 0.7, 0.3 + rand() * 0.4, 0, 1.5, 0.1, 0.04, wob(0.1), 0, wob(0.4)); } }
}
function pillar(b, level, k = 1) {
  if (level < 2) return b.rod("bark", 0xe4b890, 0, 0, 0, 0, 2.15 * k, 0, 0.19 * k, 8).lathe("wood", 0xf0cf98, [[0.2 * k, 0], [0, 0.22]], 0, 2.15 * k, 0, 8);
  const h = level > 2 ? 2.3 : 2.05, w = level > 2 ? 0.56 : 0.46;
  return b.box(level > 2 ? "rock" : "brick", level > 2 ? 0xf0e8dc : 0xe4ccc0, 0, 0, 0, w * k, h, w * k).box("concrete", 0xd8d0c4, 0, h, 0, (w + 0.14) * k, 0.1, (w + 0.14) * k).box("concrete", 0xc8c0b4, 0, h + 0.1, 0, w * 0.7 * k, 0.09, w * 0.7 * k);
}
const PIECE = [null,
  // Split logs, pointed, with two rails behind them and a gap here and there to shoot through.
  (b, half, i) => {
    const n = Math.round((half * 2) / 0.31), step = (half * 2) / n;
    b.frame(-half, 0, 0, 0, 0, 0, () => pillar(b, 1));
    for (let k = 1; k < n; k++) { const h = 1.55 + wob(0.2) - (k % 6 === 3 ? 0.42 : 0); b.lathe("bark", pick([0xe8b890, 0xd8a47c, 0xf0c8a0, 0xc8966e]), [[0.145, 0], [0.135, h], [0, h + 0.3]], -half + k * step, 0, wob(0.03), 5, wob(0.03), rand() * 6, wob(0.03)); }
    for (const y of [0.45, 1.15]) b.box("wood", 0xb8946c, 0, y, 0.15, half * 2, 0.14, 0.07);
    if (i % 4 === 2) b.bar("wood", 0xc8a47c, 0, 1.3, -0.12, 0, 0, -0.9, 0.12);
  },
  // A low wall of brick, bars of steel, a cap on every post.
  (b, half) => {
    const n = Math.round((half * 2) / 0.235), step = (half * 2) / n;
    b.frame(-half, 0, 0, 0, 0, 0, () => pillar(b, 2));
    b.box("brick", 0xdcc0b2, 0, 0, 0, half * 2, 0.52, 0.24).box("concrete", 0xd0c8bc, 0, 0.52, 0, half * 2, 0.07, 0.32);
    for (const y of [0.74, 1.6]) b.box("*metal", 0x3b464c, 0, y, 0, half * 2, 0.06, 0.06);
    for (let k = 1; k < n; k++) b.box("*metal", 0x3b464c, -half + k * step, 0.58, 0, 0.045, 1.24, 0.045).lathe("*metal", 0xc89a48, [[0.045, 0], [0, 0.13]], -half + k * step, 1.82, 0, 4);
  },
  // Stone up to his chest, slits, a coping, lamps on every second post.
  (b, half, i) => {
    b.frame(-half, 0, 0, 0, 0, 0, () => { pillar(b, 3); if (i % 2) b.box("*metal", IRON, 0, 2.48, 0, 0.2, 0.05, 0.2).box("!plain", 0xe0923c, 0, 2.53, 0, 0.2, 0.26, 0.2).lathe("*metal", IRON, [[0.2, 0], [0.03, 0.14], [0, 0.14]], 0, 2.79, 0, 4, 0, P / 4); });
    b.box("rock", 0xf0e8dc, 0, 0, 0, half * 2, 1.12, 0.34).box("rock", 0xd8d0c4, 0, 0, 0, half * 2, 0.24, 0.46);
    // Between the slits stand merlons.
    const n = 4, step = (half * 2) / n; for (let k = 0; k < n; k++) b.box("rock", pick([0xf4ece0, 0xe4dcd0]), -half + (k + 0.5) * step, 1.12, 0, step - 0.34, 0.66, 0.34).box("concrete", 0xd8d0c4, -half + (k + 0.5) * step, 1.78, 0, step - 0.24, 0.09, 0.44);
    b.box("*metal", 0x59646b, 0, 1.4, 0, half * 2, 0.06, 0.06);
  },
];
// The posts of a gate and what is over it. Its leaves are a thing of their own that opens, see leaves().
function gateway({ b, W, st }, q, level) {
  const w = q.half, big = w > 1.5;
  for (const s of [-1, 1]) b.frame(s * w, 0, 0, 0, 0, 0, () => { pillar(b, level, big ? 1.15 : 1); b.box("*metal", IRON, 0, level < 2 ? 1.7 : 2.4, 0.2, 0.05, 0.05, 0.3).box("!plain", 0xe0923c, 0, level < 2 ? 1.5 : 2.42, level < 2 ? 0.32 : 0, 0.17, 0.24, 0.17); });
  if (level < 2 || !big) b.box(level < 2 ? "wood" : "*metal", level < 2 ? 0xc8a47c : IRON, 0, level < 2 ? 2.3 : 2.36, 0, w * 2 + 0.7, level < 2 ? 0.2 : 0.09, 0.16);
  if (big && level > 1) { for (const s of [-1, 1]) b.bar("*metal", IRON, s * w, 2.45, 0, 0, 3, 0, 0.09); b.ball("*metal", 0xd8a848, 0, 3.05, 0, 0.13, 0.13, 0.13, 10, 6); }
  for (const s of [-1, 1]) W.solids.push({ x: q.x + s * (w + 0.02), z: q.z, hw: 0.2, hd: 0.2, turn: 0 });
  W.lamp(q.x, 2.1, q.z - 0.7, 0xffb050, 12, 7);
  void st;
}
// Two leaves for a gate, as one thing of the yard: userData.leaf is the one that is turned, the other one follows it.
export function leaves(q, level) {
  const w = q.half - 0.14, draw = (b, s) => {
    const at = (x) => s * -x;
    if (level < 2) { for (let i = 0; i < Math.round(w / 0.26); i++) b.box("wood", pick([0xd8b890, 0xc8a47c, 0xe4c8a0]), at(0.13 + i * 0.26), 0.12, 0, 0.23, 1.55 + (i % 2) * 0.08, 0.06); for (const y of [0.4, 1.3]) b.box("wood", 0xa88058, at(w / 2), y, 0.05, w, 0.13, 0.05); b.bar("wood", 0xa88058, at(0.1), 0.46, 0.05, at(w - 0.1), 1.36, 0.05, 0.05, 0.12); }
    else if (level < 3) { for (const y of [0.18, 0.9, 1.7]) b.box("*metal", 0x3b464c, at(w / 2), y, 0, w, 0.07, 0.07); for (let i = 0; i <= Math.round(w / 0.2); i++) b.box("*metal", 0x3b464c, at((w * i) / Math.round(w / 0.2)), 0.12, 0, 0.045, 1.72 + Math.sin((i / Math.round(w / 0.2)) * E) * 0.24, 0.045); b.ring("*metal", 0xd8a848, at(w * 0.5), 1.3, 0, 0.26, 0.028, 0, 0, 0, 18, 5); }
    else { b.box("*metal", 0x4a565d, at(w / 2), 0.1, 0, w, 2, 0.1); for (const y of [0.2, 1.05, 1.86]) b.box("*metal", 0x323b40, at(w / 2), y, 0, w, 0.12, 0.14); for (let i = 0; i < 5; i++) for (const y of [0.24, 1.09, 1.9]) b.ball("*metal", 0xc8a058, at(((i + 0.5) * w) / 5), y + 0.02, 0.08, 0.035, 0.035, 0.02, 6, 4); b.box("*metal", 0xd8a848, at(w - 0.14), 1, 0.08, 0.06, 0.3, 0.06); }
  };
  const all = new Batch(); all.at(0, 0);
  const root = all.mesh(), [a, z] = [-1, 1].map((s) => { const b = new Batch(); b.at(0, 0); draw(b, s); const g = b.mesh(); g.position.set(s * (q.half - 0.1), 0, 0); root.add(g); return g; });
  root.userData.leaf = a;
  // The other one is turned the other way in the same picture.
  root.traverse((m) => { if (m.isMesh && m.parent === a) m.onBeforeRender = () => { z.rotation.y = -a.rotation.y; }; });
  root.userData.pair = z;
  return root;
}
// Beside the drive, in the corner between its post and the fence: a platform with a flight of steps, a rail and a small roof. He can stand on it.
function watchtower({ W, b }) {
  const x0 = 9.85, z0 = 16.08, x1 = 12.3, z1 = 17.72, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, sz = 17.06, y = 1.2;
  b.at(cx, cz).box("rock", 0xc8c0b4, 0, 0, 0, x1 - x0, y - 0.08, z1 - z0).box("plank", 0xc0946a, 0, y - 0.08, 0, x1 - x0 + 0.16, 0.1, z1 - z0 + 0.16);
  W.floor(x0, z0, x1, z1, y);
  // Four steps in the west: in the north the old car lies in the way until it is pushed into the garage.
  for (let i = 0; i < 4; i++) { b.at(x0 - 0.17 - (3 - i) * 0.34, sz).box("rock", 0xd2c9bc, 0, 0, 0, 0.36, ((i + 1) * y) / 5, 1.2); W.floor(x0 - (4 - i) * 0.34, sz - 0.6, x0 - (3 - i) * 0.34, sz + 0.6, ((i + 1) * y) / 5, false); }
  for (const s of [-1, 1]) W.solids.push({ x: x0 - 0.68, z: sz + s * 0.66, hw: 0.68, hd: 0.05, turn: 0 }, { x: cx, z: s < 0 ? z0 : z1, hw: (x1 - x0) / 2, hd: 0.06, turn: 0 });
  W.solids.push({ x: x0, z: (z0 + sz - 0.6) / 2, hw: 0.06, hd: (sz - 0.6 - z0) / 2, turn: 0 });
  W.solids.push({ x: x1, z: cz, hw: 0.06, hd: (z1 - z0) / 2, turn: 0 });
  // Posts, rails and roof get out of the picture together when he stands behind it: what is left is no higher than a wall.
  W.cover("tower", [x0, z0, x1, z1], 4.4, (q) => {
    for (const [x, z] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1]]) q.at(x, z).box("grain", OAK, 0, y, 0, 0.14, 2.1, 0.14);
    for (const [x, z, l, t] of [[cx, z1, x1 - x0, 0], [cx, z0, x1 - x0, 0], [x1, cz, z1 - z0, E]]) q.at(x, z, t).box("grain", BEAM, 0, y + 0.72, 0, l, 0.1, 0.1).box("plank", 0xb88a60, 0, y + 0.06, 0, l, 0.5, 0.06);
    q.at(cx, cz).lathe("shingle", 0x747d88, [[2, 0], [0.08, 1.05], [0, 1.05]], 0, y + 2.1, 0, 4, 0, P / 4).rod("*metal", 0xd8a848, 0, y + 3.1, 0, 0, y + 3.7, 0, 0.025, 5).box("fabric", 0xd8452e, 0.3, y + 3.4, 0, 0.55, 0.26, 0.02);
  });
  W.lamp(cx, y + 1.9, cz, 0xffc070, 13, 8);
}
// How whole a section is: 1 stands as it was built, 0 has fallen. now: at once.
export function wane(W, i, k, now) {
  const p = W.palings?.[i];
  if (!p) return;
  const { line } = p;
  // A scratch does not take the rails and the tips off it: what is only bent looks whole.
  line.high = k >= BENT ? line.full : k <= 0 ? 0.16 : line.full * (0.5 + 0.5 * k);
  line.hurt = k < BENT;
  if (now) line.now = line.high;
  setCut(line.id, line.now === line.high && !line.hurt ? 99 : line.now);
  void LOW;
}
