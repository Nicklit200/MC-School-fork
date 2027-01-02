// The great house, wing by wing and level by level. All closed wings are rooms of one house (houses.js): its walls sink and its
// roofs fade where they would hide somebody. What is only a roof on posts yet stands beside it. Nothing here knows a price or a
// rule: st says how far every part is and who lives there, see estate.js. The ground plan: plot.js, roofs: roofs.js.
import { HIGH as H, FLOOR } from "./houses.js";
import { rand } from "./dice.js";
import { kit } from "./props.js";
import { bikewall } from "./bikewall.js";
import { AT, CHAMBERS, DOORS, LEAN, PASSAGES, PORT, SHEDS, TERRACE, WINGS, passages } from "./plot.js";
import { roomy } from "./estate.js";
import { TONE, chimney, dormer, gable, lean, pane, skylight, solar } from "./roofs.js";

const P = Math.PI, E = P / 2, { pick, wob } = kit;
const WOODEN = ["plank", TONE.cedar], CREAM = TONE.cream, OAK = TONE.oak, BEAM = TONE.beam, IRON = TONE.iron;
// What the walls of a room are made of outside. frame: the beams over them.
const SKIN = {
  old: { skin: ["plank", 0xb8a894], trim: 0x9a8a78, post: ["wood", 0xb09c84], base: ["rock", 0xa8a29c] },
  mended: { skin: ["plank", 0xc79a6c], trim: 0xe4d6bc, post: ["grain", BEAM], base: ["rock", 0xb8b0a6], frame: { hex: BEAM } },
  strong: { skin: ["plain", 0xf0e3c8], trim: CREAM, post: ["grain", OAK, 0.34], base: ["rock", 0xc8c0b4], plinth: 0.62, frame: { hex: OAK, brace: true } },
  modern: { skin: WOODEN, trim: 0x33393d, post: ["grain", OAK, 0.34], base: ["paving", 0xd8cfc0], plinth: 0.78, frame: { hex: OAK } },
  brick: { skin: ["brick", 0xe8d2c6], trim: CREAM, post: ["brick", 0xc4a89c, 0.4], base: ["rock", 0xbcb4aa], plinth: 0.4 },
  steel: { skin: ["plain", 0x57636b], trim: 0x2f363a, post: ["*metal", 0x39424a, 0.26], base: ["concrete", 0xc8c4bc], plinth: 0.5 },
};

// st: { house, workshop, ... } levels, folk: { gunsmith: true }. only: these parts and nothing else, for a picture of one of them.
export function wings(W, st, only) {
  W.smokes = [];
  const b = W.batch, on = (id) => !only || only.includes(id), joint = ties(st), plan = { rooms: [], h: {}, v: {}, roofs: [], porches: [], stairs: [], above: [], inside: [], after: [] };
  // site: these rooms are only being built.
  const hand = (plan, site) => ({
    W, b, st, plan, on, put: W.put,
    room: (name, r, o) => plan.rooms.push({ name, r, bare: true, site, ...o }),
    // An opening in the wall that runs along x at z, or along z at x.
    h: (z, ...q) => (plan.h[z] ??= []).push(q), v: (x, ...q) => (plan.v[x] ??= []).push(q),
    roof: (id, r, draw) => plan.roofs.push({ id, r, draw, near: joint.beside(id.replace("way-", ""), true) }),
    lives: (k) => !!st.folk?.[k], ties: joint,
  }), c = hand(plan);
  // Of what is only being built there are the walls and the roof, and in it stays what stood there before, see scaffold.js.
  const rough = (id, draw, from) => {
    draw(hand({ ...plan, inside: [], after: [], stairs: [], above: [] }, true), st[id]);
    const was = { ...plan, rooms: [], h: {}, v: {}, roofs: [], stairs: [], above: [], after: from > 1 || id === "kitchen" ? plan.after : [] };
    // The rubble of the ruin is carried out first.
    if (id === "house" || roomy(id, from)) draw(hand(was), id === "house" ? Math.max(1, from) : from);
    if (id === "garage" && from === 1) plan.after.push(() => port(c, 1));
  };
  for (const [id, draw] of Object.entries(PARTS)) if (on(id)) { if (!only && st.site?.id === id && roomy(id, st[id])) rough(id, draw, st.site.from); else draw(c, st[id] || 0); }
  // Rooms next to each other get a door between them.
  if (!only) doors(c);
  if (plan.rooms.length) {
    const h = W.house({ id: "manor", at: [0, 0], ...SKIN.mended, map: "#a8744c", rooms: plan.rooms, h: plan.h, v: plan.v, roofs: plan.roofs, stairs: plan.stairs, above: plan.above, inside: () => plan.inside.forEach((f) => f()) });
    timber(W, h, plan);
  }
  plan.after.forEach((f) => f());
  return plan;
}

// ---------- beams on the walls ----------
// Posts, a beam below and one on top, braces at the corners: on the outside of every wall whose room asks for them. They sink with
// the wall, and what hangs high goes when it sinks.
function timber(W, h, plan) {
  const b = W.batch;
  for (const l of h.lines) for (const r of l.spans) {
    if (r.before && r.after) continue;
    const { frame: f } = r.before || r.after, flat = l.dir === "h", out = r.before ? 1 : -1;
    if (!f) continue;
    const holes = ((flat ? plan.h : plan.v)[r.line] || []).filter((q) => q[1] > r.from && q[1] < r.to).map(([type, at, w, q = {}]) => ({ a: at - w / 2 - 0.12, e: at + w / 2 + 0.12, low: type === "window" ? 0.88 : type === "shop" ? q.sill ?? 0.35 : type === "high" ? 1.5 : 0 }));
    const mid = (r.from + r.to) / 2, long = r.to - r.from, sign = flat ? 1 : -1, n = Math.max(1, Math.round(long / (f.step || 1.55)));
    b.at(flat ? mid : r.line, flat ? r.line : mid, flat ? 0 : E);
    // In here u runs along the wall: to the right, or up the picture. o: how far it stands before the wall.
    const U = (v) => (v - mid) * sign, o = out * (r.th + 0.035);
    b.on({ part: l.id, sinks: 0 }, () => {
      const posts = [];
      for (let i = 0; i <= n; i++) posts.push(r.from + (long * i) / n);
      for (const q of holes) posts.push(q.a, q.e);
      posts.sort((x, y) => x - y);
      let last = -99;
      for (const v of posts) { if (v - last < 0.42 || holes.some((q) => v > q.a + 0.02 && v < q.e - 0.02)) continue; last = v; b.box("grain", f.hex, U(v), 0, o, 0.15, H, 0.09); }
      b.on({ hung: 1 }, () => {
        b.box("grain", f.hex, 0, H - 0.17, o, long + 0.1, 0.17, 0.12);
        if (f.brace) for (const [v, s] of [[r.from, 1], [r.to, -1]]) if (!holes.some((q) => (s > 0 ? q.a - v < 0.75 : v - q.e < 0.75))) b.bar("grain", f.hex, U(v), 1.35, o, U(v + s * 0.72), H - 0.12, o, 0.08, 0.12);
      });
      // The rail in the middle, from post to post.
      let from = r.from;
      for (const q of [...holes.sort((x, y) => x.a - y.a), { a: r.to, e: 0 }]) { const w = q.a - from; if (w > 0.4) b.box("grain", f.hex, U((from + q.a) / 2), 0.98, o, w, 0.12, 0.08); from = q.e; }
    });
  }
}
// The doors inside: every two parts that touch have one, and a passage where the part between them is still missing. In the wall of
// a room it is a door, in the boards of a roof on posts a gap with a frame around it, see shed().
const SIDES = { tailor: ["workshop", "tailor"], back: ["workshop", "back"], workshop: ["house", "workshop"], kitchen: ["house", "kitchen"], hall: ["house", "kitchen"], store: ["house", "store"], smeltery: ["workshop", "smeltery"], carpentry: ["smeltery", "carpentry"], garage: ["kitchen", "garage"] };
// Through these one comes to the south or to the east, through the others to the north or to the west.
const ONWARD = ["kitchen", "hall", "garage", "carpentry"];
// What stands on the ground of every part now: closed walls, a roof on posts, or nothing. links: the doors there are then.
function ties(st) {
  const over = passages(st, st.site?.id), closed = (id) => id === "house" || over.includes(id) || roomy(id, st[id]), there = (id) => closed(id) || (st[id] > 0 && !!SHEDS[id]), links = [];
  for (const [k, [a0, b]] of Object.entries(SIDES)) { const a = k === "tailor" && over.includes("back") ? "back" : a0; if (there(a) && there(b) && !(k === "hall" ? st.kitchen > 0 : k === "kitchen" && !st.kitchen)) links.push({ k, a, b, ...DOORS[k] }); }
  const rect = (id) => (over.includes(id) ? PASSAGES : closed(id) ? WINGS : SHEDS)[id];
  // The ground of everything that has a door to this one. open: only what is a roof on posts, for all closed rooms are one house.
  return { over, closed, links, beside: (id, open) => links.filter((q) => q.a === id || q.b === id).map((q) => (q.a === id ? q.b : q.a)).filter((k) => !open || !closed(k)).map(rect) };
}
function doors(c) {
  const { st, ties: { over, closed, links } } = c;
  for (const id of over) passage(c, id);
  for (const q of links) {
    const { k, a, b, dir, line, at, w } = q, iron = (k === "smeltery" && st.smeltery > 1) || (k === "garage" && st.garage > 1);
    // The leaf opens before he is there, always away from his camera, and it hangs on that side where it hides nothing of what lies
    // behind it.
    if (closed(a) || closed(b)) c[dir](line, "door", at, w, { trim: CREAM, step: 0, mat: 0, hex: iron ? 0x5a6268 : 0x8a5a3a, leaf: !st.house && a === "house" ? null : iron ? "metal" : "wood", right: dir === "h" || k === "smeltery", wide: k === "garage" || k === "hall" || k === "smeltery" ? 1.5 : 1.8, near: 1.9, side: -1 });
    c.plan.after.push(() => threshold(c, q));
  }
}
// From his camera a door in a wall is easy to overlook, and where the wall has sunk nothing is left of it but a gap. So what leads
// through it lies on the floor: a runner, boards under an open roof. Over it hangs a lamp, and its light falls on both sides.
function threshold(c, { k, a, b, dir, line, at, w }) {
  const { W, st, ties: { closed } } = c, B = W.batch, v = dir === "v", x = v ? line : at, z = v ? at : line, turn = v ? E : 0, home = a === "house", wall = W.houses.find((h) => h.id === "manor")?.lines.find((l) => l.dir === dir && Math.abs(l.at - line) < 0.01 && l.spans.some((r) => at > r.from && at < r.to));
  // In here the first number runs along the wall, the last one across it: s 1 is the side to the south or to the east.
  B.at(x, z, turn);
  for (const s of [-1, 1]) {
    const room = closed(s > 0 === ONWARD.includes(k) ? b : a), y = room ? FLOOR : 0.06, far = 0.92;
    if (room) {
      const m = w - 0.3, [main, edge] = !home ? [0xb08c58, 0x4a3a2c] : st.house ? [0x8f3a2c, 0xe8d4ac] : [0x6a4438, 0xa8987e];
      B.box("fabric", main, 0, y, (s * far) / 2, m, 0.024, far).box("fabric", edge, 0, y, s * (far - 0.05), m, 0.027, 0.07).box("fabric", edge, 0, y, s * (far - 0.18), m, 0.027, 0.03);
      for (const e of [-1, 1]) B.box("fabric", edge, e * (m / 2 - 0.05), y, (s * far) / 2, 0.035, 0.026, far);
    } else for (let i = 0; i < 4; i++) B.box("wood", pick([0xe6cfae, 0xd8bc94, 0xcfae84]), ((i - 1.5) * (w - 0.1)) / 4 + wob(0.02), y, s * (0.55 + wob(0.08)), (w - 0.1) / 4 - 0.03, 0.035, 1.05 + wob(0.14), 0, wob(0.03));
    if (wall && room) B.on({ part: wall.id, hung: 1 }, () => B.box("*metal", 0x8a6a3c, 0, 2.28, s * 0.11, 0.12, 0.14, 0.05).box("*metal", 0x8a6a3c, 0, 2.3, s * 0.18, 0.04, 0.03, 0.16).cyl("*metal", 0x8a6a3c, 0, 2.27, s * 0.25, 0.07, 0.05, 9, 0.05).ball("!plain", 0xf0a04a, 0, 2.4, s * 0.25, 0.1, 0.11, 0.1, 10, 7));
  }
  W.lamp(x, 1.8, z, 0xffb460, 7, 3.6);
}
// A few steps under a low roof, in boards like what it joins: across the ground of a part that is still to come.
function passage(c, id) {
  const r = PASSAGES[id], [x0, z0, x1, z1] = r, l = id === "kitchen" ? c.st.house : c.st.workshop, fine = id === "kitchen" ? l > 2 : l > 4, back = id === "back", turned = id === "smeltery" || back, s = { ...(fine ? SKIN.modern : SKIN.mended), frame: { hex: fine ? OAK : BEAM } }, glow = { lit: 0x8a4c18 };
  c.room("Переход", r, { floor: ["plank", fine ? 0xc8a478 : 0xb09470], wall: ["plank", fine ? 0xd8b488 : 0xc0a07c], ...s });
  if (back) c.v(x0, "window", -9.9, 1, glow); else if (turned) { c.v(x1, "window", -2, 1.4, glow); c.v(x0, "window", -3.4, 1.2, glow); } else { const m = (x0 + x1) / 2; for (const e of [-1.45, 1.45]) c.h(z1, "window", m + e, 1.3, glow); c.h(z0, "window", m, 1.2, glow); }
  // Where its ridge runs into the roof of a garage with walls it goes on a little way.
  const q = turned ? r : [x0, z0, id === "kitchen" && c.st.garage > 1 ? x1 + 1.4 : x1, z1];
  c.roof("way-" + id, q, (b) => gable(b, q, { kind: fine ? "steel" : l > 1 ? "wood" : "old", patches: 2, rise: 0.72, axis: turned ? "z" : "x", over: 0.28, out: 0.2, ends: back ? [0, 1] : turned ? [1, roomy("carpentry", c.st.carpentry) ? 0 : 1] : [0, id === "kitchen" && c.st.garage > 1 ? 0 : 1], skin: s.skin, trim: fine ? OAK : BEAM, beams: 0 }));
  c.plan.inside.push(() => { if (back) lamp(c, (x0 + x1) / 2, -9.9, 2.05, 9, 5); else if (turned) lamp(c, (x0 + x1) / 2, -3.1, 2.05, 13, 7); else lamp(c, (x0 + x1) / 2, (z0 + z1) / 2, 2.05, 13, 7); });
}

// A lamp belongs to the roof it hangs from: with the roof it is gone, and only its light stays.
const lamp = (c, x, z, y = 2.05, power = 15, far = 8) => { const top = c.W.houses.at(-1)?.tops.find((q) => q.name.startsWith("roof:") && x > q.box[0] && x < q.box[2] && z > q.box[1] && z < q.box[3]); c.b.at(x, z).on(top ? { name: top.name } : { tall: true, hung: 1 }, () => c.b.rod("plain", 0x2a2c2e, 0, y + 0.18, 0, 0, H + 0.4, 0, 0.012, 4).lathe("*metal", 0x3a5a50, [[0.2, 0], [0.1, 0.12], [0.03, 0.18], [0, 0.18]], 0, y, 0, 10).ball("!plain", 0xffe0a0, 0, y - 0.02, 0, 0.07, 0.07, 0.07, 7, 5)); c.W.lamp(x, y - 0.1, z, 0xffc27a, power, far); };
// Whose bed it is, and what lies around it: a camp bed at first, then a real one, then a room to be proud of.
const OWN = {
  gunsmith: { cloth: 0x7a4a34, wall: ["plank", 0x9a7a5c] }, smelter: { cloth: 0x8a5a3a, wall: ["brick", 0xc8b0a4] }, carpenter: { cloth: 0xb85a3c, wall: ["plank", 0xd0a878] }, mechanic: { cloth: 0x3c5a7a, wall: ["plain", 0xa8b0b0] }, farmer: { cloth: 0xc87a8a, wall: ["stripes", 0xe8d8b8] },
};
function chamber(c, k, level) {
  const { r, bed: [bx, bz, turn] } = CHAMBERS[k], own = OWN[k], [x0, z0, x1, z1] = r, { put } = c;
  c.room("Комната", r, { floor: [level > 2 ? "herring" : "floor", level > 1 ? 0xc89c74 : 0x9a8268], wall: own.wall, ...(c.skin || {}) });
  c.plan.inside.push(() => {
    if (!c.lives(k)) { put("boxes", x0 + 0.7, z0 + 0.6, 0.2, { solid: 0 }); put("bucket", x1 - 0.5, z0 + 0.5, 0, { solid: 0 }); return; }
    // The bed in the corner, what belongs to it right beside it, and at its foot whatever reaches as far as the wall: nowhere a gap to get caught in.
    const end = z1 - 0.08;
    if (level < 2) { const x = bx - 0.15, z = bz - 0.1; put("fieldbed", x, z, turn); put("suitcase", x, (z + 0.95 + end) / 2, 0, { d: Math.max(0.3, end - z - 1) }); put("lantern", x1 - 0.45, z0, 0, { y: 1.5 }); }
    else { const foot = bz + 1.075, d = end - foot - 0.03; put("bed", bx, bz, turn, { w: 1.05, cloth: level > 2 ? "plaid" : "fabric", hex: level > 2 ? 0xffffff : own.cloth }); put("trunk", bx, foot + 0.015 + d / 2, 0, { d, w: 1.02, cloth: own.cloth }); put("mat", x0 + 1.9, z1 - 0.75, 0, { hex: own.cloth, w: 1.1, d: 0.7 }); }
    THINGS[k](c, r, level);
    c.W.lamp(bx + 1, 1.5, bz - 0.2, 0xffc890, 8, 4.5);
  });
}
// What each of them has on the wall and in the corner.
const THINGS = {
  gunsmith(c, [x0, z0, x1], l) { c.put("picture", x0 + 2.1, z0, 0, { art: "travel", w: 0.6, y: 1.5 }); if (l > 1) { c.put("nightstand", x0 + 1.46, z0 + 0.34, 0); c.put("dresser", x1 - 0.65, z0 + 0.32, 0, { hex: 0x6e4c34 }); } },
  smelter(c, [x0, z0, x1], l) { c.put("picture", x0 + 2.2, z0, 0, { art: "lake", w: 0.55, y: 1.5 }); if (l > 1) { c.put("stool", x0 + 1.39, z0 + 0.31, 0, { pad: 0x8a5a3a }); c.put("lantern", x0 + 1.38, z0, 0, { y: 1.35 }); c.put("wardrobe", x1 - 0.7, z0 + 0.36, 0, { hex: 0x5e4434 }); } },
  carpenter(c, [x0, z0, x1], l) { c.put("shelf", x0 + 2.1, z0, 0, { w: 1, goods: "books" }); if (l > 1) { c.put("nightstand", x0 + 1.45, z0 + 0.34, 0); c.put("dresser", x1 - 0.65, z0 + 0.32, 0, { hex: 0xb88858 }); } },
  mechanic(c, [x0, z0, x1], l) { c.put("picture", x0 + 2.1, z0, 0, { art: "clock", w: 0.36, h: 0.36, y: 1.6, frame: 0 }); if (l > 1) { c.put("nightstand", x0 + 1.39, z0 + 0.34, 0); c.put("tv", x1 - 0.68, z0 + 0.36, 0); } },
  farmer(c, [x0, z0, x1], l) { c.put("picture", x0 + 0.34, z0, 0, { art: "family", w: 0.4, y: 1.55 }); if (l > 1) { c.put("ficus", x0 + 0.3, z0 + 0.34, 0); c.put("dresser", x0 + 1.1, z0 + 0.32, 0, { hex: 0xd8c4a4, mirror: true }); } void x1; },
};

// ---------- the parts ----------
const PARTS = {
  // The old house in the middle: a ruin, a cottage, a strong house with a veranda, and in the end two storeys with a terrace.
  house(c, l) {
    const { b, W, put } = c, R = WINGS.house, [x0, z0, x1, z1] = R, s = SKIN[["old", "mended", "strong", "modern"][l]];
    c.room("Дом", R, { floor: l > 2 ? ["herring", 0xe0c096] : l ? ["floor", 0xe4c49c] : ["wood", 0xb8a48c], wall: l > 2 ? ["plain", 0xf0e8d8] : l > 1 ? ["plank", 0xd8b48c] : ["plank", l ? 0xc0a080 : 0x9a8c7c], ...s });
    if (!l) {
      c.h(z1, "window", -2.2, 1.4, { broken: true, trim: 0x9a8a78 }); c.h(z1, "door", 0.5, 1.3, { leaf: null, step: 0, mat: 0 }); c.h(z1, "breach", 3.35, 2.1);
      c.h(z0, "window", -1.6, 1.4, { broken: true, board: true }); c.v(x0, "window", -8.2, 1.4, { board: true }); c.v(x1, "breach", -7.4, 2.4);
    } else {
      const glow = l > 1 ? 0xa05a1c : 0x7a4414, win = { lit: glow, ...(l === 2 ? { shutter: 0x3f6a64, flowers: [0xe05a4a, 0xf4e4c8, 0xf0b83c] } : l === 1 ? {} : { bars: 3, metal: true }) };
      c.h(z1, "door", 0.5, 1.35, { hex: [0, 0x9a6a44, 0x3f6a64, 0x2f3a3e][l], light: true, leaf: l > 2 ? "glass" : "wood" });
      if (l > 2) { c.h(z1, "shop", -2.3, 2.5, { sill: 0.12, top: 2.36, ...win }); c.h(z1, "shop", 3.15, 2.2, { sill: 0.12, top: 2.36, ...win }); } else { c.h(z1, "window", -2.25, 1.5, win); c.h(z1, "window", 3.1, 1.5, win); }
      if (!(c.st.workshop > 1)) c.v(x0, "window", -7.6, 1.4, win);
      if (!(c.st.kitchen > 0)) c.v(x1, "window", -7.9, 1.5, win);
      if (!(c.st.store > 1)) c.h(z0, "window", 1.2, 1.2, win);
    }
    if (l) W.smokes.push(l > 2 ? [-0.6, H + 6.6, -10.2] : [-0.6, H + (l > 1 ? 3.9 : 3.4), -10.3]);
    if (l === 2) c.plan.after.push(() => veranda(c, 0));
    if (l === 3) c.plan.after.push(() => veranda(c, 1));
    if (l < 3) c.roof("house", R, (q) => { const up = l ? cottage(c, q, R, l) : ruined(q, R); mast(q, c.st.mast, topOfHouse(l)); return up; });
    else {
      c.roof("house", R, (q) => { const up = upper(c, q, R); mast(q, c.st.mast, topOfHouse(l)); return up; });
      c.plan.stairs.push({ from: 0, at: [4.36, -5.2], go: "n", run: 2.9, w: 1.05, look: "grain", hex: 0xb98a5c });
      c.plan.above.push({ rooms: [{ name: "Спальня", r: [x0, z0, 1, z1], floor: ["herring", 0xd8b488], wall: ["plank", 0xd8b088], bare: true }, { name: "Кабинет", r: [1, z0, x1, z1], floor: ["herring", 0xd8b488], wall: ["plain", 0xe8dcc4], bare: true }], skin: WOODEN, trim: 0x33393d,
        h: { [z1]: [["shop", -1.5, 3.4, { sill: 0.1, top: 2.3, metal: true }], ["shop", 3, 2.4, { sill: 0.1, top: 2.3, metal: true }]], [z0]: [["window", -1.5, 1.6, { metal: true }]] }, v: { 1: [["arch", -8.4, 1.4]] },
        inside(p) { p("bed", -1.76, -9.78, 0, { w: 1.7 }); p("nightstand", -0.64, -10.64, 0); p("wardrobe", 0.28, -10.57, 0, { hex: 0x7a5236 }); p("rug", -1.5, -7, 0, { w: 2.8, d: 2 }); p("armchair", -3.22, -4.78, 2.356); p("floorlamp", -3.7, -5.29, 0); p("bookshelf", 2.58, -10.7, 0, { w: 2.94 }); p("desk", 4.47, -10.1, -E, { lamp: true, on: true }); p("office", 3.85, -10.17, E); p("ficus", 1.31, -4.35, 0); p("picture", -3.1, z0, 0, { art: "lake", w: 0.9, y: 1.5 }); W.lamp(-1.5, 2.1, -7, 0xffc890, 16, 8); W.lamp(3.2, 2.1, -8.4, 0xffc890, 12, 7); } });
    }
    c.plan.inside.push(() => {
      if (l) put("fireplace", -0.6, -10.62, 0); else { b.at(-0.6, -10.6).box("brick", 0xb8a098, 0, 0, 0, 1.7, 0.7, 0.6).box("brick", 0xb8a098, -0.6, 0.7, 0, 0.5, 0.6, 0.6); put("rubble", 0.5, -9.9, 0.4, { solid: 0 }); put("rubble", 3.4, -5, 1.4, { solid: 0 }); put("barrel", 4.56, -8.85, 0); }
      put("rug", -1.5, -8, 0, { w: l > 1 ? 3 : 2.3, d: l > 1 ? 2.2 : 1.6, hex: l ? 0xffffff : 0xa89888 });
      if (l > 1) { put("coffee", -1.77, -8.05, E); put("armchair", -0.06, -8.25, -E - 0.06, { hex: 0x9a5a3c }); put("floorlamp", -3.7, -7.17, 0); if (c.st.store !== 1) put("picture", x0, -9.7, E, { art: "lake", w: 0.8, y: 1.45 }); }
      // Around it one can walk, the chairs are pushed under it.
      put("table", 2.07, -7.1, 0, { w: 1.44, hex: l ? 0xb08258 : 0x94806c, cloth: l > 1 ? "plaid" : 0, set: l ? 4 : 2 });
      for (const [x, z, t] of [[1.8, -7.61, 0], [2.34, -7.61, 0.04], [1.8, -6.59, P], [2.34, -6.59, P - 0.04]].slice(0, l ? 4 : 2)) put("chair", x, z, t, { hex: l ? 0x8a6040 : 0x8c7c6a, pad: l > 1 ? 0x3f7a74 : 0 });
      if (l) { put("boots", 1.7, -4.35, P); put("hooks", -0.7, z1, P); }
      put("easel", ...AT.board, { solid: 0 });
      if (c.st.mast) put("sirenbox", AT.siren[0], z1, 0);
      if (c.st.mast > 1) put("radiodesk", ...AT.radio, { solid: 0 });
      if (l > 2) put("ficus", 2.35, -4.37, 0);
      lamp(c, 0.4, -7.4, 2.1, l ? 20 : 9, 10);
    });
  },
  // The bench under a lean-to, then a workshop with the bench of the gunsmith, and in the end a forge.
  workshop(c, l) {
    const { b, W, put } = c, R = WINGS.workshop, [x0, z0, x1, z1] = R;
    if (!l) return;
    if (l < 2) return shed(c, "workshop", { back: "n", side: "w", gap: [(c.st.smeltery || c.st.carpentry) && DOORS.smeltery, c.ties.over.includes("back") && DOORS.back], low: "s", y: 2.3, rise: 0.75, kind: "rust", floor: ["wood", 0xb09a80] }, () => {
      const [x, z, turn] = AT.bench[0];
      put("workbench", x, z, turn, { solid: 0 }); put("crates", -9.23, -8.18, 0.05); put("barrel", ...(c.st.tailor ? [-4.5, -4.5] : [-4.46, -8.32]), 0); camp(c, "gunsmith");
    });
    const s = l > 4 ? { ...SKIN.modern, skin: ["paving", 0xb8b0a4], base: ["rock", 0xa8a098] } : l > 2 ? SKIN.strong : SKIN.mended, glow = { lit: 0x8f4f18 };
    c.skin = s;
    chamber(c, "gunsmith", l - 1);
    c.room("Мастерская", [x0, -8.4, x1, z1], { floor: l > 2 ? ["paving", 0xb0aaa2] : ["plank", 0xa88a68], wall: l > 4 ? ["brick", 0xc8b0a4] : ["plank", 0xb89470], ...s });
    c.room("Мастерская", [-7, z0, x1, -8.4], { floor: l > 2 ? ["paving", 0xb0aaa2] : ["plank", 0xa88a68], wall: l > 4 ? ["brick", 0xc8b0a4] : ["plank", 0xb89470], ...s });
    c.h(-8.4, "arch", -5.4, 2, { top: 2.3, trim: OAK }); c.h(-8.4, "door", -7.75, 1.05, { hex: 0x8a5a3a, trim: OAK });
    c.h(z1, "gate", -7.5, 2.2, { hex: l > 2 ? 0x3f6a64 : 0x9a6a44, trim: OAK, swing: 3.1 }); c.h(z1, "window", -4.8, 1.1, glow); if (!c.st.tailor) { c.h(z0, "window", -8.4, 1, glow); c.h(z0, "window", -5.1, 1.2, glow); } if (!c.st.smeltery && !c.st.carpentry) c.v(x0, "window", -5.2, 1.2, glow);
    c.roof("workshop", [x0, z0, x1, z1], (q) => gable(q, [x0, z0, x1, z1], { kind: l > 4 ? "steel" : l > 2 ? "slate" : "wood", rise: 1.75, ends: [1, 0], skin: s.skin, attic: true, gutter: l > 2 ? TONE.copper : 0, pipes: (e) => e < 0, more(r) {
      if (l > 2) { skylight(r, 1, -1.2, 1.9); skylight(r, 1, 0.4, 1.9); } else dormer(r, 1, -0.6, 2.4, { kind: "wood", w: 1.15 });
      if (l > 4) chimney(q.at(0, 0), -6.14, -10.2, 2.6, 3.4, { w: 0.95, mat: ["brick", 0xc8a898] }); else if (l > 3) chimney(q.at(0, 0), -9, -10, 2.6, 2.6, { w: 0.5, steel: true });
    } }));
    c.plan.inside.push(() => {
      // Nothing stands between the doors, nor before one of them: to the loom behind it he goes straight along the east wall, through the arch.
      put("toolwall", x0, AT.bench[1][1], E, { w: 1.8 });
      if (l < 5) {
        const [bx, bz, bt] = AT.bench[1], [gx, gz, gt] = AT.gunbench;
        put("workbench", bx, bz, bt, { solid: 0 }); put("gunbench", gx, gz, gt, { level: l - 1, solid: 0 }); put("toolbox", -6.6, -8.67, 0); if (l < 3) put("crates", -5.24, -4.55, 0.04);
      }
      if (l > 2) { put("partscase", -4.24, -7.5, -E); put("dummy", -4.45, -4.45, -0.9); } else put("barrel", -4.42, -4.46, 0);
      if (l > 3) put("target", -9.1, -8.4, 0);
      lamp(c, -7.4, -6.2, 2.05, 18, 9); if (l > 2) lamp(c, -5.5, -9.6, 2.05, 12, 6);
    });
    void b; void W;
  },
  // The stove in the hall at first, so nothing here; then a kitchen of its own, and a big one with its table on the terrace.
  kitchen(c, l) {
    const { put } = c, [x0, z0, x1, z1] = WINGS.kitchen;
    if (!l) return;
    const s = l > 1 ? SKIN.strong : SKIN.mended, glow = { lit: 0xa05a1c, ...(l > 1 ? { shutter: 0x3f6a64, flowers: [0xf0b83c, 0xf4e4c8, 0xe05a4a] } : {}) };
    c.skin = s;
    chamber(c, "farmer", l + 1);
    const tiles = { floor: l > 1 ? ["checker", 0xe8e0d4] : ["tile", 0xc8bca8], wall: ["tile", 0xe8e0d0], ...s };
    c.room("Кухня", [x0, -8.3, x1, z1], tiles); c.room("Кладовая", [x0, z0, 8.1, -8.3], tiles);
    c.h(-8.3, "arch", 6.3, 1.7, { trim: OAK }); c.h(-8.3, "door", 9.25, 1.02, { hex: 0xe8dcc4 });
    c.h(z1, "window", 6.1, 1.3, glow); c.h(z1, l > 1 ? "gate" : "door", 8.5, l > 1 ? 1.9 : 1.2, l > 1 ? { hex: 0x3f6a64, trim: CREAM, swing: 3.1 } : { hex: 0x9a6a44, light: true });
    c.h(z0, "door", 6.6, 1.15, { hex: 0x9a6a44 }); c.v(x1, "window", -7, 1.4, glow); c.v(x1, "window", -9.6, 1.1, { ...glow, flowers: null });
    c.roof("kitchen", WINGS.kitchen, (q) => gable(q, WINGS.kitchen, { kind: l > 1 ? "slate" : "wood", rise: 1.75, ends: [0, 1], skin: s.skin, attic: true, gutter: l > 1 ? TONE.copper : 0, pipes: (e) => e > 0, more(r) { dormer(r, 1, 0.3, 2.3, { kind: l > 1 ? "slate" : "wood", w: 1.3, hex: l > 1 ? 0xf0e3c8 : TONE.cedar }); if (l > 1) skylight(r, 1, -1.8, 2); chimney(q.at(0, 0), 10.25, -8.2, 2.6, 2.7, { w: 0.62 }); } }));
    c.plan.inside.push(() => {
      put("counter", 7.9, -7.91, 0, { w: 1.5, sink: -0.3, hex: l > 1 ? 0x3f7a74 : 0x9ab0a4 }); put("cupboard", 7.55, -8.3, 0, { w: 0.7, hex: l > 1 ? 0x3f7a74 : 0x9ab0a4 }); if (l > 1) { put("counter", 5.4, -5.33, E, { w: 2.3, hex: 0x3f7a74 }); put("fridge", 5.44, -6.88, E); }
      put("table", 7.62, -5.9, 0, { w: 1.7, cloth: "plaid" }); for (const [x, z, t] of [[7.35, -6.41, 0], [7.89, -6.41, 0.04], [7.35, -5.39, P], [7.89, -5.39, P - 0.04]]) put("chair", x, z, t, { hex: 0x9a6c48, pad: 0xc8603c });
      put("shelf", 5, -10.42, E, { w: 0.9, goods: "jars", y: 1.2 }); put("sacks", 7.66, -10.36, E, { n: 2 }); put("cask", 5.46, -10.5, 0); if (l > 1) { put("shelf", 5, -10.42, E, { w: 0.9, goods: "jars", y: 1.62 }); put("applebox", 7.7, -9.6, 0.1, { solid: 0 }); }
      lamp(c, 7.6, -6, 2.05, 20, 9); lamp(c, 6.4, -9.7, 2.05, 9, 5);
    });
    c.W.smokes.push([10.25, H + 3.2, -8.2]);
    if (l > 1) c.plan.after.push(() => terrace(c));
  },
  // Behind the workshop: a loom and a spinning wheel, then a room for sewing, in the end a workshop for armour under great panes.
  tailor(c, l) {
    const { put, W } = c, R = WINGS.tailor, [x0, z0, x1, z1] = R;
    if (!l) return;
    const s = l > 2 ? { ...SKIN.modern, base: ["rock", 0xc8c0b4] } : l > 1 ? SKIN.strong : SKIN.mended, glow = { lit: l > 2 ? 0xa8703a : 0xa05a1c, ...(l === 2 ? { shutter: 0x3f6a64, flowers: [0xe05a4a, 0xf4e4c8, 0xf0b83c] } : l > 2 ? { metal: true } : {}) };
    c.room(["Ткацкая", "Швейная", "Мастерская защиты"][l - 1], R, { floor: [["floor", 0xe0bc90], ["herring", 0xe0c096], ["paving", 0xb8b2a8]][l - 1], wall: [["plank", 0xc8a880], ["stripes", 0xf0e4cc], ["plank", 0xd8b48c]][l - 1], ...s });
    if (l > 2) { c.h(z0, "shop", -7, 3.6, { sill: 0.9, top: 2.3, ...glow }); c.v(x0, "window", -15.2, 1.2, glow); } else { c.h(z0, "window", -6.9, 1.7, glow); c.v(x0, "window", -14, 1.6, glow); }
    c.roof("tailor", R, (q) => gable(q, R, { kind: ["wood", "slate", "steel"][l - 1], rise: 1.7, ends: [1, c.st.store > 2 ? 0 : 1], skin: s.skin, attic: true, trim: l > 2 ? 0x33393d : undefined, gutter: l > 1 ? TONE.copper : 0, pipes: (e, v) => e < 0 && v < 0, more(r) {
      if (l < 2) dormer(r, 1, 0, 2.1, { kind: "wood", w: 1.3 });
      else if (l < 3) { dormer(r, 1, -1.5, 2.1, { hex: 0xf0e3c8 }); skylight(r, 1, 0.4, 1.8, 1, 1.3); skylight(r, 1, 1.9, 1.8, 1, 1.3); }
      else { for (const u of [-1.9, -0.63, 0.63, 1.9]) skylight(r, 1, u, 1.75, 1.05, 1.9); chimney(q.at(0, 0), -9.3, -16.2, 2.6, 2.2, { w: 0.5, steel: true }); }
    } }));
    c.plan.inside.push(() => {
      // From where the picture is taken the walls to the west and to the north are seen: there hangs what is worth seeing.
      if (l < 2) {
        put("loom", ...AT.loom[0], { solid: 0 }); put("loomseat", -7.6, -13.72, 0); put("rug", -7.5, -12.9, 0, { w: 1.9, d: 1.1 });
        put("spinwheel", -4.7, -16.38, -0.5); put("yarnshelf", -5.1, z0, 0, { w: 1.5 }); put("drygrass", -8.9, z0, 0, { w: 1.5 }); put("woolbaskets", -9.6, -11.9, E); put("skeins", x0, -12, E, { w: 1.5 });
        lamp(c, -7.4, -13.6, 2.05, 20, 9); lamp(c, -5, -14.9, 2.05, 9, 5);
      } else if (l < 3) {
        put("sewing", ...AT.loom[1], { solid: 0 }); put("chair", -6.95, -12.78, P, { hex: 0x8a6040, pad: 0xc8603c }); put("rug", -6.9, -13, 0, { w: 2.5, d: 1.7 });
        put("loom", -8.9, -16.13, 0, { level: 2 }); put("clothrolls", -5.35, -16.66, 0, { w: 2.3 }); put("patterns", x0, -12.3, E); put("skeins", x0, -15.9, E, { w: 1.3 }); put("standmirror", -9.5, -11.51, 2.2); put("woolbaskets", -4.4, -14.2, E, { n: 2 }); put("figurestand", ...AT.mannequin[1]);
        lamp(c, -6.9, -13.2, 2.05, 22, 9); lamp(c, -7.4, -15.6, 2.05, 12, 7);
      } else {
        put("armortable", ...AT.loom[2], { solid: 0 }); put("press", -9.37, -16.45, 0); put("hideframe", -8.1, -16.72, 0); put("loom", -5.11, -16.14, 0, { level: 2 }); put("sewing", -9.5, -13.35, E); put("platewall", x0, -13.3, E, { w: 2.4 }); put("stool", -8.96, -13.35, 0, { pad: 0x8a3440 }); put("figurestand", ...AT.mannequin[2]);
        W.lamp(-6.2, 2, -13.6, 0xfff0d8, 30, 10); W.lamp(-8.6, 2, -15.4, 0xffe2b4, 13, 7); W.lamp(-5, 2, -16, 0xffe2b4, 9, 5);
        const top = W.houses.at(-1)?.tops.find((q) => q.name.startsWith("roof:tailor")); c.b.at(AT.loom[2][0], AT.loom[2][1]).on(top ? { name: top.name } : { tall: true, hung: 1 }, () => { for (const e of [-0.75, 0.75]) { c.b.box("*metal", 0x33393d, e, 2.12, 0, 1.3, 0.09, 0.26).box("!plain", 0xfff2d8, e, 2.105, 0, 1.2, 0.012, 0.18); for (const u of [-0.5, 0.5]) c.b.rod("*metal", 0x33393d, e + u, 2.2, 0, e + u, H + 0.6, 0, 0.01, 4); } });
      }
    });
  },
  // First the shelves in the hall, so nothing here; a store room behind it, a barn, and a warehouse with a second tier.
  store(c, l) {
    const { b, W } = c, [x0, z0, x1, z1] = WINGS.store;
    // A lantern over the corner with the shelf and one by the hooks.
    if (l < 2) return void c.plan.inside.push(() => { c.put("lantern", -2.72, -10.84, 0, { lift: 1.62 }); W.lamp(-2.6, 1.7, -10.1, 0xffb468, 9, 4.4); W.lamp(2.6, 1.9, -9.9, 0xffc080, 6, 4); });
    if (l === 2) {
      const r = [-1.6, -15.2, x1, z1];
      c.room("Кладовая", r, { floor: ["plank", 0xb09470], wall: ["plank", 0xc0a07c], ...SKIN.mended });
      c.v(x1, "window", -13, 1.2, { lit: 0x8a4c18 });
      c.roof("store", r, (q) => gable(q, r, { kind: "wood", rise: 1.6, axis: "z", ends: [0, 1], skin: SKIN.mended.skin, attic: true, more: (k) => dormer(k, 1, 0.2, 2.2, { kind: "wood", w: 1.1 }) }));
      // What stands in it is drawn by storeroom.js.
      return void c.plan.inside.push(() => { lamp(c, 1.2, -12.9, 2.05, 13, 7); W.lamp(1.4, 2.1, -14.2, 0xffd29a, 9, 4.5); W.lamp(-0.5, 2, -13.3, 0xffc890, 7, 4); W.lamp(4, 2, -13.9, 0xffd29a, 8, 4); });
    }
    const s = l > 3 ? SKIN.strong : SKIN.mended, tall = l > 3 ? 1.1 : 0.35;
    c.room("Склад", WINGS.store, { floor: ["plank", 0xa88c68], wall: ["plank", 0xc4a078], ...s, skin: ["plank", l > 3 ? 0x8a3c2c : 0xb98a5c] });
    c.v(x1, "gate", -14.6, 2.8, { hex: l > 3 ? 0xe8dcc4 : 0x8a5a3a, trim: CREAM, swing: 3.1 }); if (!c.st.tailor) c.v(x0, "window", -14.4, 1.4, { lit: 0x8a4c18 }); c.h(z0, "high", 0.5, 2.4, { lit: 0x8a4c18 });
    c.roof("store", WINGS.store, (q) => {
      // The upper part of its walls belongs to the roof: it is higher than the rest of the house.
      const skin = ["plank", l > 3 ? 0x8a3c2c : 0xb98a5c], y = H + tall;
      q.at((x0 + x1) / 2, (z0 + z1) / 2); for (const e of [-1, 1]) { q.box(skin[0], skin[1], e * ((x1 - x0) / 2), H, 0, 0.2, tall, z1 - z0).box(skin[0], skin[1], 0, H, e * ((z1 - z0) / 2), x1 - x0, tall, 0.2); if (l > 3) for (let i = 0; i < 4; i++) pane(q.at((x0 + x1) / 2, (z0 + z1) / 2, e > 0 ? 0 : P), -3.2 + i * 2.13, H + 0.3, (z1 - z0) / 2 + 0.12, 1.1, 0.5, CREAM); q.at((x0 + x1) / 2, (z0 + z1) / 2); }
      return tall + gable(q, WINGS.store, { kind: l > 3 ? "slate" : "wood", y, rise: l > 3 ? 2.7 : 2.4, axis: "z", over: 0.6, ends: [1, 1], skin, trim: CREAM, beams: CREAM, attic: true, gutter: l > 3 ? TONE.copper : 0, pipes: (e) => e > 0, more(r) {
        if (l > 3) { skylight(r, 1, -1.7, 2.4, 1, 1.4); skylight(r, 1, 0.1, 2.4, 1, 1.4); skylight(r, 1, 1.9, 2.4, 1, 1.4); lantern(q, 0, r.top, 1.5); } else { dormer(r, 1, -1.3, 3.2, { kind: "wood", w: 1.3 }); dormer(r, 1, 1.3, 3.2, { kind: "wood", w: 1.3 }); }
      } });
    });
    // A warm light over the middle, and one before every part of the show, see storeroom.js.
    c.plan.inside.push(() => { lamp(c, 1.1, -13.4, 2.3, 16, 9); W.lamp(0.35, 2.15, -15.9, 0xffd29a, 15, 5); W.lamp(-2.1, 2.05, -15.2, 0xffe0b8, 5, 3.6); W.lamp(-1.5, 2.2, -13.6, 0xffcf96, 8, 4.6); W.lamp(3.6, 2.2, -15.3, 0xffd6a4, 12, 4.6); W.lamp(-1.6, 1.9, -11.9, 0xffc890, 6, 3.6); });
    void b;
  },
  // The furnace in a niche of brick, a real smeltery, and in the end the great furnace under its tall chimney.
  smeltery(c, l) {
    const { put, b } = c, R = WINGS.smeltery, [x0, z0, x1, z1] = R;
    if (!l) return;
    if (l < 2) return shed(c, "smeltery", { back: "w", side: "n", low: "e", y: 2.25, rise: 0.8, kind: "rust", wall: ["brick", 0xdcc4b8], floor: ["gravel", 0x9a948c] }, () => {
      const [x, z, turn] = AT.furnace[0];
      chimney(b.at(0, 0), -14.56, z, 0, 3.7, { w: 0.6 }); put("furnace", x, z, turn, { level: 1, solid: 0 }); put("anvil", -12.64, -5.5, 0); put("orebins", -13.81, -5.43, 0, { n: 2 }); put("ingots", -14.27, -4.53, E); camp(c, "smelter");
    });
    const s = SKIN.brick;
    c.skin = s;
    chamber(c, "smelter", l);
    const stone = { floor: ["paving", 0x9a928a], wall: ["brick", 0xc8aca0], ...s };
    c.room("Плавильня", [x0, -4.4, x1, z1], stone); c.room("Плавильня", [-13.6, z0, x1, -4.4], stone);
    c.h(-4.4, "arch", -11.8, 2.9, { top: 2.3, trim: IRON, metal: true }); c.h(-4.4, "door", -14.25, 1.05, { hex: 0x5a6268, leaf: "metal", trim: IRON });
    c.v(x1, "gate", -1.65, 2.1, { hex: 0x4a5258, trim: IRON, swing: 3.1 }); c.v(x0, "window", -1.2, 1.2, { lit: 0xb0480e, metal: true }); if (!(c.st.carpentry > 1)) c.h(z1, "window", -13.4, 1.6, { lit: 0xb0480e, metal: true }); c.h(z0, "window", -11.8, 1.4, { lit: 0xb0480e, metal: true });
    c.roof("smeltery", R, (q) => gable(q, R, { kind: l > 2 ? "steel" : "slate", rise: 1.9, axis: "z", ends: [c.st.carpentry > 1 ? 0 : 1, 1], skin: s.skin, beams: 0xb8a094, trim: IRON, gutter: 0x4a5359, pipes: (e, z) => z < 0, more(r) {
      // A raised ridge lets out the heat: from above one sees it glow.
      q.box("plain", 0x2f373c, 0, r.top - 0.1, 0, 3.4, 0.5, 1.1).box("!plain", 0xff7a28, 0, r.top + 0.12, 0, 3.3, 0.16, 1.14); for (const e of [-1, 1]) q.frame(0, r.top + 0.62, 0, 0.42, e > 0 ? 0 : P, 0, () => q.box("plain", 0x39434b, 0, 0, 0.36, 3.7, 0.05, 0.86));
      if (l > 2) { skylight(r, 1, 1.9, 2.2, 0.9, 1.1); skylight(r, 1, -1.9, 2.2, 0.9, 1.1); }
      stack(q.at(0, 0), -15.7, l > 2 ? -1.46 : -1.55, l > 2 ? 7.6 : 5.2, l > 2 ? 1.05 : 0.8);
    } }));
    c.plan.inside.push(() => {
      put("orebins", -12.28, -6.55, 0, { n: 3 });
      if (l < 3) { const [x, z, turn] = AT.furnace[1]; put("furnace", x, z, turn, { level: 2, solid: 0 }); put("mould", -13.2, -1.62, E); put("ingots", -13.2, -0.54, E, { rich: true }); put("anvil", -12.57, -1.42, E); put("tools", x0, -3.8, E); } else { put("ingots", -10.6, -6.57, 0, { rich: true }); put("anvil", -13.23, -5.78, E); }
      lamp(c, -11.7, -5.7, 2.05, 9, 6); c.W.lamp(-14.2, 1.2, -2.1, 0xff7a30, 26, 9, 0.3);
    });
  },
  // A saw bench under a roof, a carpentry with its master, and the sawmill.
  carpentry(c, l) {
    const { put } = c, R = WINGS.carpentry, [x0, z0, x1, z1] = R;
    if (!l) return;
    if (l < 2) return shed(c, "carpentry", { back: "w", side: "n", gap: DOORS.carpentry, low: "e", y: 2.3, rise: 0.8, kind: "old", floor: ["dirt", 0xc8a878] }, () => {
      const [x, z, turn] = AT.saw[0];
      put("sawtable", x, z, turn, { level: 1, solid: 0 }); put("logs", -14.56, 4.84, E, { n: 3, l: 1.7 }); put("boards", -11.2, 5.63, 0, { n: 3 }); put("shavings", x + 0.6, z, 0, { n: 16, w: 2, d: 2 }); camp(c, "carpenter");
    });
    const s = l > 2 ? { ...SKIN.modern, base: ["rock", 0xc8c0b4] } : SKIN.mended;
    c.skin = s;
    chamber(c, "carpenter", l);
    const wood = { floor: ["plank", 0xc8a478], wall: ["plank", 0xd8b488], ...s };
    c.room("Столярная", [x0, 2.6, x1, z1], wood); c.room("Столярная", [-13.6, z0, x1, 2.6], wood);
    c.h(2.6, "arch", -11.8, 3, { top: 2.35, trim: OAK }); c.h(2.6, "door", -14.25, 1.05, { hex: 0xb88858, trim: OAK });
    c.v(x1, "gate", 4.9, 3.2, { hex: l > 2 ? 0x3f6a64 : 0xb98450, trim: OAK, swing: 3.1 }); c.v(x1, "window", 1.4, 1.3, { lit: 0xa05a1c }); c.v(x0, "window", 5.4, 1.8, { lit: 0x8a4c18 }); c.h(z1, "window", -13.2, 2.2, { lit: 0xa05a1c });
    c.roof("carpentry", R, (q) => gable(q, R, { kind: l > 2 ? "slate" : "wood", rise: 1.95, axis: "z", ends: [1, c.st.smeltery > 1 ? 0 : 1], skin: s.skin, attic: true, gutter: l > 2 ? TONE.copper : 0, pipes: (e) => e < 0, more(r) {
      dormer(r, 1, -2.1, 2.5, { kind: l > 2 ? "slate" : "wood", w: 1.4 }); dormer(r, 1, 1.6, 2.5, { kind: l > 2 ? "slate" : "wood", w: 1.4 });
      if (l > 2) { skylight(r, 1, -0.25, 2.1, 1, 1.3); chimney(q.at(0, 0), -15.6, 1, 2.6, 2.9, { w: 0.55 }); }
    } }));
    c.plan.inside.push(() => {
      put("toolwall", x0, 3.7, E, { w: 1.7 }); put("shavings", -12.6, 5, 0, { n: 34, w: 4.4, d: 3.6 });
      // Behind the gang saw its boards lie along the wall, on both sides of it.
      if (l < 3) { const [x, z, turn] = AT.saw[1]; put("sawtable", x, z, turn, { level: 2, solid: 0 }); put("logs", -15.9, 6.4, E, { n: 4 }); put("sawdust", -14.6, 6.8, 0); put("boards", -12.2, 6.91, 0, { n: 6 }); put("chairs", -10.68, 7.05, P); } else { for (const x of [-15.4, -12.46]) put("boards", x, 7.13, 0, { n: 7, d: 0.46, w: 1.86 }); put("logs", -15.93, 3.6, E, { n: 4, l: 1.7 }); put("chairs", -10.42, 1.85, -E); }
      lamp(c, -13.2, 5, 2.1, 20, 9); lamp(c, -11.7, 1.3, 2.05, 9, 6);
    });
  },
  // A roof for the bicycle with a bench, the closed garage with its pit, then a lift and tools, and in the end all that a racing car needs.
  garage(c, l) {
    const { put, b, W } = c, R = WINGS.garage, [x0, z0, x1, z1] = R;
    if (!l) return;
    c.plan.after.push(() => port(c, l));
    if (l < 2) return shed(c, "garage", { back: "n", side: "w", rail: "w", gap: DOORS.garage, low: "n", y: 2.2, rise: 0.75, kind: "rust", floor: ["concrete", 0xb0aca4], wall: ["sheet", 0xc8c0b4] }, () => { const [x, z] = AT.garage[0]; put("carbench", x + 2.09, z - 2.7, 0, { level: 1, solid: 0 }); put("tires", x + 0.73, z - 2.57, 0); put("barrel", x + 2.76, z + 2.76, 0); if (!W.near) b.at(11.185, LEAN.shed.at[1], E).on({ tall: true }, () => bikewall(b, 1)); camp(c, "mechanic"); });
    const s = SKIN.steel;
    c.skin = s;
    chamber(c, "mechanic", l - 1);
    const hall = { floor: ["concrete", l > 3 ? 0xd0ccc4 : 0xb0aca4], wall: ["plain", l > 3 ? 0xc8ccca : 0xa8aca8], ...s };
    c.room("Гараж", [x0, -3.4, x1, z1], hall); c.room("Гараж", [x0, z0, 15.2, -3.4], hall);
    c.h(-3.4, "arch", 12.9, 3.2, { top: 2.4, trim: IRON, metal: true }); c.h(-3.4, "door", 17.25, 1.05, { hex: 0x4a6a7a, leaf: "metal", trim: IRON });
    c.h(z1, "gate", 14.8, 3.2, { hex: 0xc85a28, trim: IRON, swing: 3.1 }); c.h(z1, "window", 12.05, 1, { lit: 0x7a8e96, metal: true }); c.v(x1, "shop", 0.2, 2.6, { sill: 0.9, top: 2.1, lit: 0x9a6a2c, metal: true }); c.v(x1, "window", -4.7, 1.3, { lit: 0x9a6a2c, metal: true }); c.v(x0, "window", 3.1, 1.3, { lit: 0x9a6a2c, metal: true }); c.h(z0, "window", 13, 1.8, { lit: 0x9a6a2c, metal: true });
    c.roof("garage", R, (q) => gable(q, R, { kind: "steel", rise: 1.35, axis: "z", over: 0.35, ends: [1, 1], skin: ["plain", 0x57636b], beams: 0x39424a, trim: 0x2b3135, gutter: 0x3f484e, pipes: (e) => e < 0, more(r) {
      for (const u of [-2.6, 0, 2.6]) skylight(r, 1, u, 1.9, 1.5, 1.3, l > 2);
      if (l > 3) solar(r, -1, 0, 1.4, 6, 1); if (l > 2) chimney(q.at(0, 0), 17.3, -5.2, 2.6, 2.3, { w: 0.5, steel: true });
      emblem(q.at(14.8, z1 + 0.1), l);
    } }));
    c.plan.inside.push(() => { 
      put("tires", 14.66, -5.42, 0); put("rack", 13.13, -5.56, 0, { w: 2.14, goods: "parts" }); put("barrel", 17.56, -0.56, 0); put("toolwall", x0, -1.6, E, { w: 2.2 });
      put("carbench", 11.5, -1.48, E, { level: l - 1, solid: 0 }); put("toolchest", 17.55, -1.35, -E, { paint: l > 3, solid: 0 }); put("pit", 14.8, 0.4, 0, { hoist: l > 2 });
      // Where his bicycle leans. near: the large picture, there this wall is drawn finer, see rigplace.js.
      if (!W.near) put("bikewall", x0, LEAN.garage.at[1], E, { level: l, reach: [-3.4, 3.8, -1.86] });
      if (l > 2) { W.solids.push({ x: 11.37, z: LEAN.garage.at[1] + 1.43, hw: 0.24, hd: 0.37, turn: 0 }); for (const s of [-1, 1]) W.solids.push({ x: 14.8 + s * 1.42, z: 0.4, hw: 0.17, hd: 0.2, turn: 0 }); put("engine", 17.37, 3.37, -0.6); put("bottles", 17.7, 2.72, -E); }
      if (l > 3) { put("neon", 14.2, -3.4, 0); put("flags", x1, 2.6, -E, { w: 2.2 }); }
      lamp(c, 14.8, -0.8, 2.3, 24, 10); lamp(c, 14.8, 2.6, 2.3, 12, 7); lamp(c, 13, -4.7, 2.1, 9, 5); });
  },
};

// ---------- pieces ----------
// On the ridge: the horn of the siren, later a mast with wires, a dish and a red light that calls far and wide.
export function mast(b, l, top) {
  if (!l) return;
  b.at(3.2, -7.5);
  b.box("*metal", IRON, 0, top - 0.25, 0, 0.5, 0.3, 0.6).cyl("*metal", 0x59646b, 0, top, 0, 0.06, 0.8, 8);
  for (const s of [-1, 1]) b.lathe("*plain", 0xd8402c, [[0.07, -0.26], [0.1, -0.1], [0.3, 0.26], [0.27, 0.26], [0, -0.05]], s * 0.26, top + 0.82, 0, 12, 0, 0, s * -E).box("*metal", IRON, 0, top + 0.72, 0, 0.22, 0.2, 0.2);
  if (l < 2) return;
  b.at(1.6, -7.5);
  const h = 4.4, w = 0.26;
  for (let i = 0; i < 3; i++) { const a = (i * 2 * P) / 3, B = a + (2 * P) / 3, x = Math.sin(a) * w, z = Math.cos(a) * w, X = Math.sin(B) * w, Z = Math.cos(B) * w; b.bar("*metal", 0xd8402c, x, top - 0.3, z, x * 0.3, top + h, z * 0.3, 0.05); for (let k = 0; k < 8; k++) { const u = k / 8, v = (k + 1) / 8, p = 1 - u * 0.7, q = 1 - v * 0.7; b.bar("*metal", k % 2 ? 0xf0ece4 : 0xd8402c, x * p, top - 0.3 + (h + 0.3) * u, z * p, X * q, top - 0.3 + (h + 0.3) * v, Z * q, 0.028); } }
  for (const [y, r] of [[h * 0.62, 0.9], [h * 0.76, 0.7], [h * 0.9, 0.5]]) b.box("*metal", 0xc2cbd0, 0, top + y, 0, r * 2, 0.03, 0.03).box("*metal", 0xc2cbd0, 0, top + y, 0, 0.03, 0.03, r * 1.3);
  b.ball("!plain", 0xe02818, 0, top + h + 0.1, 0, 0.09, 0.11, 0.09, 8, 6).frame(0.34, top + 1.35, 0.2, E * 0.7, 0.5, 0, () => b.lathe("*plain", 0xe8ece8, [[0, 0], [0.28, 0.06], [0.42, 0.19], [0.4, 0.2], [0.26, 0.09], [0, 0.04]], 0, 0, 0, 14).rod("*metal", IRON, 0, 0, 0, 0, 0.34, 0, 0.016, 5));
  for (const [x, z] of [[2.6, 2.2], [-2.6, 2.2], [0, -2.6]]) b.rod("*metal", 0x8c979c, 0, top + h * 0.8, 0, x, top - 1.5, z, 0.008, 3);
}
export const topOfHouse = (l) => H + [2, 2.36, 2.72, 5.26][l];
// A bed under the roof, for whoever works there: until his wing has walls it has to do.
function camp(c, k) {
  if (!c.lives(k)) return;
  const [x, z, turn] = CHAMBERS[k].shed, side = Math.abs(Math.sin(turn)) > 0.5;
  c.put("fieldbed", x, z, turn); c.put("suitcase", x + (side ? 1.28 : 0.1), z + (side ? 0.04 : 1.2), side ? 1.3 : 0.3, { solid: 0 }); c.put("lantern", x + (side ? 1.2 : -0.6), z - (side ? 0.3 : 0.8), 0, { solid: 0 });
}
// The motorcycle stands before the house: under boards at first, then under glass, so that one sees it from above.
function port(c, l) {
  const { b, W } = c, [x0, z0, x1, z1] = PORT, w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, dark = 0x33393d;
  b.at(cx, cz).box(l > 1 ? "paving" : "wood", l > 1 ? 0xb8b4ac : 0xb09a80, 0, 0, 0, w - 0.1, 0.05, d).shade(w, d, 0.35);
  W.floor(x0, z0, x1, z1, 0.05, l < 2);
  for (const x of [x0 + 0.12, ...(l > 1 ? [] : [x1 - 0.12])]) for (const z of [z0 + 0.12, z1 - 0.12]) { b.at(x, z).on({ tall: true }, () => (l > 1 ? b.box("*metal", dark, 0, 0, 0, 0.12, 2.3, 0.12) : b.box("wood", 0xd8b890, 0, 0, 0, 0.15, 2.2, 0.15)).box("rock", 0xb0a8a0, 0, 0, 0, 0.3, 0.12, 0.3)); W.solids.push({ x, z, hw: 0.09, hd: 0.09, turn: 0 }); }
  W.cover("port", PORT, 2.6, (q) => {
    if (l < 2) return void lean(q, [x0, z0, x1, z0 + 1.5], { low: "n", y: 2.1, rise: 0.4, kind: "rust", patched: true, over: 0.15 });
    q.at(cx, cz).frame(0, 2.36, 0, 0, 0, 0.09, () => {
      for (const s of [-1, 1]) q.box("*metal", dark, 0, 0, s * (d / 2 - 0.06), w + 0.1, 0.13, 0.1).box("*metal", dark, s * (w / 2), 0, 0, 0.1, 0.13, d);
      for (let i = 1; i < 4; i++) q.box("*metal", dark, -w / 2 + (i * w) / 4, 0.03, 0, 0.05, 0.08, d);
      q.frame(0, 0.12, 0, -E, 0, 0, () => q.glass(0, -d / 2, 0, w, d, 0, 0xcfe8ee, 0.16));
    });
  });
  W.lamp(cx, 2, cz, 0xffc070, 11, 6);
}
// Only a roof on posts, closed at the back and on one side: how every wing begins. back, side: where boards stand, gap: the way to
// the neighbour through them.
function shed(c, id, o, more) {
  const { b, W } = c, R = SHEDS[id], [x0, z0, x1, z1] = R, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, w = x1 - x0, d = z1 - z0;
  c.plan.after.push(() => {
    b.at(cx, cz).box(o.floor[0], o.floor[1], 0, 0, 0, w, 0.06, d).shade(w, d, 0.4);
    W.floor(x0, z0, x1, z1, 0.06, o.floor[0] === "wood");
    const y1 = o.y + o.rise, high = (x, z) => { const u = { s: (z1 - z) / d, n: (z - z0) / d, e: (x1 - x) / w, w: (x - x0) / w }[o.low]; return o.y + o.rise * u; };
    // The one in the middle of the smeltery stands at the front of the workshop: beside it nobody gets caught. Where a door is cut into the
    // back right at the corner its frame carries the roof, and no post stands in it.
    const framed = (x, j) => !j && [o.gap].flat().some((v) => v && v.dir === "h" && Math.abs(v.at - x) < v.w / 2 + 0.1);
    for (const [i, j] of [[0, 0], [1, 0], [0, 1], [1, 1], ...(w > d ? [[0.5, 0], [0.5, 1]] : [[0, 0.5], [1, 0.5]])]) { const x = x0 + 0.12 + (w - 0.24) * i, z = id === "smeltery" && i && j === 0.5 ? WINGS.workshop[3] - 0.08 : z0 + 0.12 + (d - 0.24) * j; if (framed(x, j)) continue; b.at(x, z).box("wood", 0xd8b890, 0, 0, 0, 0.17, high(x, z) - 0.05, 0.17, 0, 0, 0).box("rock", 0xb0a8a0, 0, 0, 0, 0.32, 0.14, 0.32); W.solids.push({ x, z, hw: 0.1, hd: 0.1, turn: 0 }); }
    for (const at of [o.back, o.side]) {
      const flat = at === "n" || at === "s", long = flat ? w : d, z = at === "n" ? z0 + 0.06 : at === "s" ? z1 - 0.06 : cz, x = at === "w" ? x0 + 0.06 : at === "e" ? x1 - 0.06 : cx, n = Math.round(long / 0.27), wall = o.wall;
      // gap: here one goes through to the neighbour, the boards leave room for it. [from, to] along the wall, in pieces.
      const q = [o.gap].flat().find((v) => v && (v.dir === "h") === flat && Math.abs(v.line - (flat ? z : x)) < 0.4) || null, m = q && (flat ? q.at - cx : cz - q.at), rows = q ? [[-long / 2, m - q.w / 2], [m + q.w / 2, long / 2]] : [[-long / 2, long / 2]];
      b.at(x, z, flat ? 0 : E).on({ tall: true }, () => {
        if (wall && at === o.back) for (const [a, e] of rows) b.box(wall[0], wall[1], (a + e) / 2, 0, 0, e - a, 1.9, 0.18);
        else for (let i = 0; i < n; i++) { const u = -long / 2 + (long * (i + 0.5)) / n, hex = pick([0xd8c0a0, 0xc4a884, 0xb49878, 0xe4ccaa]), dz = wob(0.02), h = 1.75 + wob(0.12), t = wob(0.02); if (rows.some(([a, e]) => u > a && u < e)) b.box("wood", hex, u, 0.08, dz, long / n - 0.02, h, 0.05, 0, 0, t); }
        // rail: at this wall somebody leans his bicycle, so there is one more at the height of its saddle.
        for (const y of [0.5, 1.5, ...(o.rail === at ? [1] : [])]) if (!(wall && at === o.back)) for (const [a, e] of rows) b.box("wood", 0xb8946c, (a + e) / 2, y, 0.05, e - a, 0.12, 0.05);
        if (q) { for (const s of [-1, 1]) b.box("grain", CREAM, m + s * (q.w / 2 + 0.03), 0, 0, 0.11, 2.02, 0.16); b.box("grain", CREAM, m, 2, 0, q.w + 0.3, 0.11, 0.18).rod("*metal", IRON, m, 1.95, 0, m, 2.02, 0, 0.012, 4).ball("!plain", 0xf0a04a, m, 1.9, 0, 0.07, 0.08, 0.07, 9, 6); }
      });
      for (const [a, e] of rows) { const u = (a + e) / 2, k = (e - a) / 2; W.solids.push({ x: flat ? x + u : x, z: flat ? z : z - u, hw: flat ? k : 0.1, hd: flat ? 0.1 : k, turn: 0, tall: true }); }
    }
    // From the part next door one looks under it, and from under it into the part next door.
    W.cover(id, R, y1, (q) => lean(q, R, { low: o.low, y: o.y, rise: o.rise, kind: o.kind, patched: true }), c.ties.beside(id));
    W.lamp(cx, 1.9, cz, 0xffb870, 11, 6);
    more?.();
  });
}
// What is left of the roof of the old house: the rafters, and shingles over its left half.
function ruined(b, [x0, z0, x1, z1]) {
  const S = (z1 - z0) / 2, rise = 2.1, a = Math.atan2(rise, S), long = (S + 0.45) / Math.cos(a), cx = (x0 + x1) / 2, L = (x1 - x0) / 2;
  b.at(cx, (z0 + z1) / 2);
  b.box("wood", 0xc0a888, -0.9, H + rise - 0.1, 0, L * 2 - 2, 0.16, 0.16);
  for (const s of [1, -1]) b.frame(0, H + rise, 0, a, s > 0 ? 0 : P, 0, () => {
    for (let i = 0; i < 10; i++) { const u = -L + 0.2 + i * 0.95, gone = i > 6 && (i + s) % 3 === 0; b.box("wood", pick([0xc8b090, 0xb09878]), s * u, -0.12, long * (gone ? 0.72 : 0.5), 0.1, 0.14, long * (gone ? 0.5 : 1), 0, gone ? 0.06 : 0); }
    // Row over row, fewer and fewer to the right.
    for (let r = 0; r < 9; r++) { const v = 0.24 + r * 0.46, w = L * (1.12 - (r % 3) * 0.12 - (s < 0 ? 0.1 : 0)) + wob(0.5); b.face("shingle", pick([0xc8bcae, 0xb8aca0]), [[s > 0 ? -L - 0.4 : L + 0.4 - w, 0.05, v + 0.24], [s > 0 ? -L - 0.4 + w : L + 0.4, 0.05, v + 0.24], [s > 0 ? -L - 0.4 + w : L + 0.4, 0.07, v - 0.23], [s > 0 ? -L - 0.4 : L + 0.4 - w, 0.07, v - 0.23]], 0, 2, 1, -1); }
  });
  const X = -L - 0.06, pts = [[X, H, -S], [X, H, S], [X, H + rise, 0]];
  b.face("plank", 0xb8a894, pts, 2, 1);
  return rise + 0.1;
}
// One storey and a tight roof. l 1: a cottage of boards, 2: beams, a dormer, a chimney of brick.
function cottage(c, b, R, l) {
  const free = [c.st.workshop > 1 ? 0 : 1, c.st.kitchen > 0 ? 0 : 1];
  void free;
  return gable(b, R, { kind: l > 1 ? "slate" : "old", rise: l > 1 ? 2.65 : 2.3, over: l > 1 ? 0.6 : 0.5, skin: SKIN[l > 1 ? "strong" : "mended"].skin, trim: l > 1 ? OAK : BEAM, attic: true, gutter: l > 1 ? TONE.copper : 0, more(r) {
    chimney(b.at(0, 0), -0.6, -10.3, H, l > 1 ? 3.5 : 3, { w: l > 1 ? 0.95 : 0.8, d: 0.7, mat: l > 1 ? undefined : ["rock", 0xd0c6ba] });
    b.at((R[0] + R[2]) / 2, (R[1] + R[3]) / 2);
    if (l > 1) { dormer(r, 1, -2.5, 2.7, { hex: 0xf0e3c8 }); dormer(r, 1, 2.5, 2.7, { hex: 0xf0e3c8 }); skylight(r, 1, 0, 2.3, 0.9, 1.1); }
  } });
}
// The upper floor from outside: warm boards, a front of glass, and a dark roof with panels for the sun.
function upper(c, b, R) {
  const [x0, z0, x1, z1] = R, h = 2.7, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, W = (x1 - x0) / 2, D = (z1 - z0) / 2, dark = 0x33393d;
  b.at(cx, cz).box("concrete", 0xc8c0b4, 0, H - 0.02, 0, W * 2 + 0.3, 0.16, D * 2 + 0.3);
  // Glass from one corner to the other in the south, boards on the other three sides.
  const y = H + 0.14, wall = (len, dep, turn, holes) => b.frame(0, y, 0, 0, turn, 0, () => {
    let at = -len / 2;
    for (const [m, w, lo, hi] of [...holes, [len / 2 + 9, 0]]) {
      const a = Math.min(len / 2, m - w / 2);
      if (a > at) b.box("plank", TONE.cedar, (at + a) / 2, 0, dep, a - at, h, 0.18);
      if (!w) break;
      b.box("plank", TONE.cedar, m, 0, dep, w, lo, 0.18).box("plank", TONE.cedar, m, hi, dep, w, h - hi, 0.18).box("!plain", 0xa8621e, m, lo, dep - 0.06, w, hi - lo, 0.02).glass(m, lo, dep + 0.02, w, hi - lo, 0, 0xcfe8ee, 0.22);
      const n = Math.max(1, Math.round(w / 1.1));
      for (let i = 0; i <= n; i++) b.box("metal", dark, m - w / 2 + (w * i) / n, lo, dep + 0.03, 0.07, hi - lo, 0.12);
      b.box("metal", dark, m, lo - 0.05, dep + 0.03, w + 0.12, 0.08, 0.14).box("metal", dark, m, hi, dep + 0.03, w + 0.12, 0.08, 0.14);
      at = m + w / 2;
    }
    for (const e of [-1, 1]) b.box("grain", OAK, e * (len / 2), 0, dep, 0.24, h, 0.24);
    b.box("grain", OAK, 0, h - 0.14, dep + 0.06, len + 0.1, 0.16, 0.14);
  });
  wall(W * 2, D, 0, [[-2.1, 3.7, 0.08, 2.3], [2.4, 3, 0.08, 2.3]]);
  wall(W * 2, D, P, [[1.2, 1.7, 0.9, 2.1]]);
  wall(D * 2, W, E, [[0.6, 2.6, 0.7, 2.2]]);
  wall(D * 2, W, -E, [[-0.8, 1.4, 0.9, 2.1]]);
  const top = gable(b, R, { kind: "steel", y: H + h + 0.12, rise: 2.35, over: 0.75, out: 0.7, skin: WOODEN, trim: 0x2b3135, beams: OAK, gutter: TONE.copper, pipes: () => false, more(r) {
    solar(r, 1, -1.9, 1.35, 4, 2, 0.96, 1.4); skylight(r, 1, 2.1, 1.7, 1.1, 1.5); skylight(r, 1, 3.6, 1.7, 1.1, 1.5);
    chimney(b.at(0, 0), -0.6, -10.2, H, 6.2, { w: 1, d: 0.75, mat: ["paving", 0xd0c6b8] });
  } });
  void c;
  return h + 0.12 + top;
}
// The veranda before the door: a deck, posts, a rail, a roof; in the end its roof is the balcony of the upper floor.
function veranda(c, up) {
  const { b, W, put } = c, [x0, z0, x1, z1] = [-4, -4, 5, -1.7], w = x1 - x0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, d = z1 - z0;
  b.at(cx, cz).box("plank", 0xb88a60, 0, 0, 0, w, 0.12, d).box("grain", OAK, 0, 0, d / 2, w + 0.06, 0.13, 0.08).shade(w, d, 0.4);
  W.floor(x0, z0, x1, z1, 0.12);
  b.at(0.5, z1 + 0.28).box("paving", 0xd8d0c4, 0, 0, 0, 2.2, 0.07, 0.6);
  const posts = [x0 + 0.12, -1.6, -0.55, 1.55, 3.2, x1 - 0.12];
  for (const [i, x] of posts.entries()) {
    b.at(x, z1 - 0.12).on({ tall: true }, () => b.box("grain", OAK, 0, 0, 0, 0.19, 2.5, 0.19).box("rock", 0xc8c0b4, 0, 0, 0, 0.34, 0.3, 0.34));
    W.solids.push({ x, z: z1 - 0.12, hw: 0.12, hd: 0.12, turn: 0 });
    const n = posts[i + 1];
    if (n === undefined || i === 2) continue;
    const l = n - x, m = l / 2;
    b.at(x, z1 - 0.12).box("grain", OAK, m, 0.88, 0, l, 0.07, 0.1);
    if (up) b.glass(m, 0.2, 0, l - 0.2, 0.66, 0, 0xcfe8ee, 0.3).box("*metal", IRON, m, 0.16, 0, l - 0.16, 0.05, 0.06); else for (let k = 1; k < l / 0.16; k++) b.box("grain", CREAM, k * 0.16, 0.14, 0, 0.045, 0.74, 0.045);
    W.solids.push({ x: x + m, z: z1 - 0.12, hw: m, hd: 0.06, turn: 0 });
  }
  W.cover("veranda", [x0, z0, x1, z1], up ? 3.7 : 3.2, (q) => {
    if (!up) return void lean(q, [x0, z0, x1, z1], { low: "s", y: 2.4, rise: 0.55, kind: "slate", over: 0.3, trim: OAK });
    // The balcony: boards, a rail of glass, a table and two chairs under an umbrella, flowers.
    q.at(cx, cz).box("concrete", 0xc8c0b4, 0, 2.52, 0.1, w + 0.3, 0.16, d + 0.3).box("plank", 0xc89a6c, 0, 2.68, 0.1, w + 0.2, 0.04, d + 0.2).box("grain", OAK, 0, 2.4, d / 2, w + 0.3, 0.16, 0.16);
    for (const [x, z, l, t] of [[0, d / 2 + 0.18, w + 0.2, 0], [-w / 2 - 0.08, 0.1, d, E], [w / 2 + 0.08, 0.1, d, E]]) q.frame(x, 2.72, z, 0, t, 0, () => { q.glass(0, 0.06, 0, l, 0.78, 0, 0xcfe8ee, 0.34).box("grain", OAK, 0, 0.84, 0, l, 0.06, 0.09); for (let i = 0; i <= Math.round(l / 1.5); i++) q.box("*metal", IRON, -l / 2 + (l * i) / Math.round(l / 1.5), 0, 0, 0.05, 0.86, 0.05); });
    q.frame(-2.6, 2.72, 0.2, 0, 0, 0, () => c.W.draw("round", q, { set: 0 })); for (const s of [-1, 1]) q.frame(-2.6 + s * 0.75, 2.72, 0.2, 0, -s * E, 0, () => c.W.draw("chair", q, { pad: 0xc8603c }));
    for (const x of [1, 2.2, 3.4]) q.frame(x, 2.72, d / 2 - 0.2, 0, 0, 0, () => planter(q, 0.9));
    // In the hall it would hang before the door to the workshop.
  }, WINGS.house);
  put("bench", -2.7, -3.55, 0, { lift: 0.12 }); put("woodpile", 3.27, -3.62, 0, { lift: 0.12, solid: 1, w: 1.8 });
  W.lamp(-0.9, 2.1, -2.6, 0xffb860, 13, 7); W.lamp(3.4, 2.1, -2.6, 0xffb860, 11, 6);
}
export function planter(b, w = 1, hexes = [0xe05a4a, 0xf4e4c8, 0xf0b83c, 0xd878a8]) {
  b.box("wood", 0xb98a5c, 0, 0, 0, w, 0.32, 0.34).box("dirt", 0x9a8a80, 0, 0.32, 0, w - 0.08, 0.02, 0.26);
  for (let i = 0; i < w * 6; i++) b.plant("bloom", hexes[i % hexes.length], -w / 2 + 0.1 + ((i + 0.5) * (w - 0.2)) / (w * 6), wob(0.12), 0.44, 0.36, rand() * 3, 2, 0.2, 0.3);
  return b;
}
// Before the kitchen: boards, beams with a climbing plant and lights over them. The long table is a thing of its own, see pot.js.
function terrace(c) {
  const { b, W, put } = c, [x0, z0, x1, z1] = TERRACE, w = x1 - x0 - 0.15, d = z1 - z0, cx = (x0 + x1) / 2 + 0.05, cz = (z0 + z1) / 2;
  b.at(cx, cz).box("plank", 0xc0946a, 0, 0, 0, w, 0.1, d).box("grain", OAK, 0, 0, d / 2, w, 0.11, 0.07).shade(w, d, 0.35);
  W.floor(x0, z0, x1, z1, 0.1);
  const px = [x0 + 0.35, cx, x1 - 0.12];
  for (const x of px) { b.at(x, z1 - 0.08).on({ tall: true }, () => b.box("grain", OAK, 0, 0, 0, 0.17, 2.45, 0.17).box("rock", 0xc8c0b4, 0, 0, 0, 0.32, 0.26, 0.32)); W.solids.push({ x, z: z1 - 0.08, hw: 0.11, hd: 0.11, turn: 0 }); }
  W.cover("terrace", TERRACE, 2.7, (q) => {
    q.at(cx, cz);
    for (const z of [d / 2 - 0.08, -d / 2 + 0.12]) q.box("grain", OAK, 0, 2.42, z, w + 0.3, 0.17, 0.13);
    for (let i = 0; i < 9; i++) q.box("grain", BEAM, -w / 2 + 0.1 + (i * (w - 0.2)) / 8, 2.58, 0.05, 0.08, 0.14, d + 0.5);
    for (let i = 0; i < 30; i++) q.tuft("vineleaf", pick([0x9ac86a, 0xb8d880, 0x7fb058, 0xd8a850]), -w / 2 + rand() * w * 0.62, 2.76 + wob(0.14), -d / 2 + rand() * d, 0.55, 0.55, 2, 0.12);
    // Nor do its beams hang before the doors of the kitchen while he cooks.
  }, WINGS.kitchen);
  for (let i = 0; i < 12; i++) b.at(cx, z1 - 0.2).ball("!plain", 0xffd48a, -w / 2 + 0.4 + (i * (w - 0.8)) / 11, 2.24 - Math.sin(((i % 6) / 5.5) * P) * 0.16, 0, 0.055, 0.065, 0.055, 6, 4);
  for (const x of [x0 + 0.95, x1 - 0.58]) { b.at(x, z1 + 0.05); planter(b, 1.1); W.solids.push({ x, z: z1 + 0.05, hw: 0.55, hd: 0.2, turn: 0 }); }
  W.lamp(cx, 2, cz + 0.4, 0xffc070, 15, 8);
  void put;
}
// The white turret on the ridge of the warehouse.
function lantern(b, u, y, k = 1) {
  b.box("plank", CREAM, u, y - 0.2, 0, 0.9 * k, 0.95, 0.9 * k).box("!plain", TONE.warm, u, y + 0.3, 0, 0.92 * k, 0.32, 0.6 * k).box("!plain", TONE.warm, u, y + 0.3, 0, 0.6 * k, 0.32, 0.92 * k).lathe("plain", 0x39434b, [[0.86 * k, 0], [0.06, 0.62], [0, 0.62]], u, y + 0.75, 0, 4, 0, P / 4).rod("*metal", 0xd8b050, u, y + 1.3, 0, u, y + 1.8, 0, 0.02, 5).box("*metal", 0xd8b050, u + 0.12, y + 1.62, 0, 0.5, 0.06, 0.02);
}
// The tall chimney of the smeltery: brick, bands of iron, a white and red head.
function stack(b, x, z, h, w) {
  for (let i = 0; i < 6; i++) { const k = 1 - i * 0.045; b.box("brick", i % 2 ? 0xe0c4b8 : 0xd0b0a2, x, H - 0.4 + ((h - H + 0.4) * i) / 6, z, w * k, (h - H + 0.4) / 6 + 0.01, w * k); }
  for (const y of [H + 0.9, h - 1.1]) b.box("*metal", IRON, x, y, z, w * 0.95, 0.09, w * 0.95);
  for (const [i, hex] of [[0, 0xf0e8da], [1, 0xc23a28], [2, 0xf0e8da]]) b.box("plain", hex, x, h - 0.72 + i * 0.22, z, w * 0.82, 0.22, w * 0.82);
  b.box("concrete", 0xb8b0a4, x, h - 0.06, z, w * 0.98, 0.12, w * 0.98).box("plain", 0x14100e, x, h + 0.05, z, w * 0.5, 0.02, w * 0.5);
}
// The bolt of the car over the gate of the garage.
function emblem(b, l) {
  if (l < 3) return;
  b.box("plain", 0x1f2326, 0, H + 0.12, 0.06, 2.3, 0.62, 0.06).box("*plain", 0xe0641c, 0, H + 0.72, 0.07, 2.36, 0.05, 0.08).box("*plain", 0xe0641c, 0, H + 0.1, 0.07, 2.36, 0.05, 0.08);
  for (const [x, y, w, r] of [[-0.45, 0.52, 0.85, 0.18], [0, 0.4, 0.42, -0.95], [0.45, 0.28, 0.85, 0.18]]) b.box(l > 3 ? "!plain" : "plain", 0xffd23c, x, H + y - 0.06, 0.1, w, 0.13, 0.03, 0, 0, r);
}
export { FLOOR };
