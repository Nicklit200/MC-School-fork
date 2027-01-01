// The room he builds in: the real wing on its new level, out of wings.js, with the whole house, the yard and the forest around
// it, in a scene of its own. What is new in it is recorded instead of drawn, so that he can carry it in piece by piece. The
// light is that of a late day: low sun through windows and gates, dust in its beams, and at the end the lamps.
import * as T from "three";
import { Batch, MAT, U } from "./batch.js";
import { apart, rand } from "./dice.js";
import { sketch } from "./places.js";
import { grounds } from "./estateground.js";
import { START, stageOf, stations } from "./estate.js";
import { machine } from "./fittings.js";
import { isBig } from "./halls.js";
import { scenery } from "./models.js";
import { topOfHouse, wings } from "./wings.js";
import { furnishings } from "./storeroom.js";
import { tree } from "./props.js";
import { FARM, PINES, PIT, PORT, SHEDS, TERRACE, VERANDA, WINGS } from "./plot.js";

const P = Math.PI, { sin, cos, max, min, abs, hypot } = Math, V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const over = (a, b) => [min(a[0], b[0]), min(a[1], b[1]), max(a[2], b[2]), max(a[3], b[3])], within = (x, z, r, m = 0) => x > r[0] - m && x < r[2] + m && z > r[1] - m && z < r[3] + m;
const SCENE = ["field", "coop", "mine", "pot", "smallbox", "box", "wardrobe"];
// The ground that belongs to a part on this level.
export function areaOf(id, l) {
  if (id === "house") return l > 1 ? over(WINGS.house, VERANDA) : WINGS.house;
  if (id === "store") return l > 2 ? WINGS.store : l > 1 ? [-1.6, -15.2, 5, -11] : WINGS.house;
  if (id === "kitchen") return l > 1 ? over(WINGS.kitchen, TERRACE) : WINGS.kitchen;
  if (id === "garage") return over(l > 1 ? WINGS.garage : SHEDS.garage, PORT);
  if (id === "tailor") return WINGS.tailor;
  if (id === "farm") return FARM;
  if (id === "mine") return PIT;
  if (id === "mast") return WINGS.house;
  if (id === "fence") return [-6.2, 15.4, 1, 21];
  return l > 1 ? WINGS[id] : SHEDS[id];
}

// ---------- what can be lit ----------
// Everything in a drawing that gives light of its own, so that a cold furnace and a dark lamp can wait for him. set(u): from 0,
// dead, to 1. Works on the colours of the drawing itself: no material is changed. near: only what is close to this point.
export function glimmer(root, near) {
  const list = [];
  root.traverse((m) => {
    if (!m.isMesh || m.userData.type === "decal" || m.userData.type === "glass" || !m.geometry.attributes.tint) return;
    const cut = m.userData.type === "cut", t = m.geometry.attributes.tint, p = m.geometry.attributes.position, own = [];
    for (let i = 0; i < t.count; i++) {
      const w = t.array[i * 4 + 3];
      if (cut ? w < 200 : w < 64) continue;
      if (near && hypot(p.array[i * 3] - near[0], p.array[i * 3 + 1] - near[1], p.array[i * 3 + 2] - near[2]) > (near[3] || 0.2)) continue;
      own.push(i, t.array[i * 4], t.array[i * 4 + 1], t.array[i * 4 + 2]);
    }
    if (own.length) { t.setUsage(T.DynamicDrawUsage); list.push({ t, own }); }
  });
  let last = 1;
  return {
    any: list.length > 0,
    set(u) {
      if (u === last) return;
      last = u;
      // Colours are stored as roots, so a third of it is a tenth of the light.
      const k = 0.16 + 0.84 * u;
      for (const { t, own } of list) { for (let j = 0; j < own.length; j += 4) { const i = own[j] * 4; for (let c = 0; c < 3; c++) t.array[i + c] = own[j + 1 + c] * k; } t.needsUpdate = true; }
    },
  };
}

// ---------- the room ----------
// g: what the game lends. rows: how many point lights the materials know.
export function raise(g, id, level, o = {}) {
  const { s } = g, e = { ...s.estate, [id]: level }, st = { ...e, folk: { ...s.folk }, town: !!s.town }, stage = stageOf(e), area = areaOf(id, level), items = [], lamps = [], holes = [], gaps = [], rest = [];
  // Whoever works there has his bed there, as he does in the game.
  const old = new Map(), key = (q) => q.name + ":" + Math.round(q.x * 3) + ":" + Math.round(q.z * 3) + ":" + q.l;
  if (level > 1 && !o.fresh && !o.only) apart(4000, () => sketch(0, { ...s, estate: e }, (W) => { W.put = (name, x, z, turn, q = {}) => old.set(key({ name, x, z, l: W.l }), q); W.fire = W.lamp = () => {}; const batch = W.batch; wings(W, { ...st, [id]: level - 1 }, [id]); batch.squares.clear(); }));
  let kinds = null;
  const paint = new Proxy({}, { get: () => () => paint });
  const { root, W } = apart(4000, () => sketch(0, { ...s, estate: e }, (W) => {
    const { put, house, lamp, draw } = W, mine = (x, z, m = 0.15) => within(x, z, area, m);
    kinds = draw;
    W.put = (name, x, z, turn = 0, q = {}) => {
      if (!mine(x, z)) { if (!W.l && !inWing(x, z)) put(name, x, z, turn, q); return; }
      // What stood there before stays where it is.
      // renew: except for this one, he brings it anew.
      if ((old.has(key({ name, x, z, l: W.l })) && !o.renew?.includes(name)) || o.keep?.includes(name) || (o.only && !o.only.includes(name))) { put(name, x, z, turn, q); return; }
      items.push(thing(W, name, x, z, turn, q));
    };
    W.house = (h) => {
      // The stairs he builds himself: their place is there, and nothing in it.
      if (o.stairs === false) for (const f of h.stairs || []) f.draw = () => {};
      for (const [dir, all] of [["h", h.h], ["v", h.v]]) for (const [line, list] of Object.entries(all || {})) for (const q of list) {
        const [type, at, w, more = {}] = q, x = dir === "h" ? at : +line, z = dir === "h" ? +line : at;
        if (!mine(x, z)) continue;
        // Nothing hangs where there is no wall.
        if (!h.l) gaps.push({ dir, x, z, w });
        // From inside a window is no lamp.
        if (more.lit !== undefined) q[3] = { ...more, lit: 0 };
        const [lo, hi] = { window: [0.88, 2.05], shop: [more.sill ?? 0.35, more.top ?? 2.3], high: [1.5, 2.1], gate: [0, 2.42], door: [0, 2.12], breach: [0, 2.2] }[type] || [0, 0];
        if (hi && type !== "arch" && !(type === "door" && more.leaf !== null && more.leaf !== "glass")) holes.push({ dir, x, z, w, lo, hi });
      }
      return house(h);
    };
    W.lamp = (x, y, z, hex, power = 18, far = 9, flicker = 0) => { if (mine(x, z, 0.4)) lamps.push({ x, y: y + W.batch.base, z, hex, power, far, flicker }); void lamp; };
    // Flames have a drawing of their own, and burn when he has lit them.
    W.fire = (b, x, y, z) => { rest.push({ b, x, y, z, at: [b.X, b.Y, b.Z] }); };
    wings(W, id === "mast" ? { ...st, mast: level - 1 } : st, o.only && [id]);
    const under = level > 1 || ["house", "kitchen"].includes(id) ? ROOF[id]?.(e, level) : null;
    if (under && !o.bare) timber(W.batch, id === "store" ? area : WINGS[id], under);
    if (!o.only) grounds(W, paint, st, stage);
  }));
  // On the ridge there is only a box with a post at first, and the ropes of the mast come when it stands.
  if (id === "mast") {
    const top = topOfHouse(st.house || 0), b = new Batch(), iron = 0x4a565d;
    if (level < 2) { b.on({ name: "stub" }, () => b.at(3.2, -7.5).box("*metal", iron, 0, top - 0.25, 0, 0.5, 0.3, 0.6).cyl("*metal", 0x59646b, 0, top, 0, 0.06, 0.8, 8).box("*metal", iron, 0, top + 0.72, 0, 0.22, 0.2, 0.2)); root.add(b.mesh()); }
    else { b.on({ name: "ropes" }, () => { for (const [x, z] of [[2.6, 2.2], [-2.6, 2.2], [0, -2.6]]) b.at(0, 0).rod("*metal", 0x8c979c, 0, 3.52, 0, x, -1.5, z, 0.008, 3); }); const g3 = b.mesh(); g3.position.set(1.6, top, -7.5); items.push({ name: "ropes", turn: 0, q: {}, l: 0, x: 1.6, z: -7.5, g: g3, home: g3.position.clone(), wall: true, box: new T.Box3(), size: V(1, 1, 1), mid: V(1.6, top + 1, -7.5), fires: [], glow: glimmer(g3), prims: [], whole: true }); }
  }
  // What stands in the storehouse behind the hall: boards, a stall, a rail, benches, see storeroom.js. The gallery comes into a room that is
  // full of them already, and the crates for the ore he puts there himself, see scripts.js.
  const own = id === "store" && level > 1;
  if (own) for (const { name, x, z, turn, g: g3 } of furnishings(level)) { g3.updateMatrixWorld(true); if (level > 3 && name !== "stand") { root.add(g3); continue; } if (level === 3 && name === "metal") continue; const box = new T.Box3().setFromObject(g3); items.push({ name, turn: 0, yaw: turn, q: {}, l: 0, x, z, g: g3, home: g3.position.clone(), wall: false, box, size: box.getSize(V()), mid: box.getCenter(V()), fires: [], glow: glimmer(g3), prims: [], station: true, shine: [] }); }
  // The stations of this part are things of their own as well: machines, beds, shelves, hens, the shaft.
  for (const q of stations({ ruins: [] }, { ...START, [id]: level })) {
    if (q.mod !== id || id === "fence" || own || !(isBig(q.t) || SCENE.includes(q.t))) continue;
    const g3 = isBig(q.t) ? machine(q.t, q.grade || 0, 3) : scenery(q.t, q.t === "field" ? { crop: ["cabbage", "corn", "gourd", "potato"][q.i], step: 3 } : 3), was = level > 1 && stations({ ruins: [] }, { ...START, [id]: level - 1 }).some((v) => v.t === q.t && v.i === q.i && abs(v.x - q.x) < 0.3 && abs(v.z - q.z) < 0.3 && (v.grade || 0) === (q.grade || 0));
    g3.position.set(q.x, W.floorAt(q.x, q.z, 0), q.z);
    g3.rotation.y = q.rot;
    g3.updateMatrixWorld(true);
    // No fire and no shine before he has lit it.
    if (g3.userData.flame) g3.userData.flame.visible = false;
    const shine = []; g3.traverse((m) => { if (m.isSprite) shine.push(m); }); for (const m of shine) m.visible = false;
    if (was) { root.add(g3); continue; }
    const box = new T.Box3().setFromObject(g3);
    items.push({ name: q.t, i: q.i, turn: q.rot, q: {}, l: 0, x: q.x, z: q.z, g: g3, home: g3.position.clone(), wall: false, box, size: box.getSize(V()), mid: box.getCenter(V()), fires: [], glow: glimmer(g3), prims: [], station: true, shine });
  }
  // Under a roof on posts there is no lamp yet: a lantern on a hook.
  if (level < 2 && SHEDS[id]) { const b = new Batch(); b.on({ name: "lanterns" }, () => { for (const l of lamps) if (within(l.x, l.z, SHEDS[id])) b.at(l.x, l.z).rod("plain", 0x2a2622, 0, l.y + 0.24, 0, 0, l.y + 1.1, 0, 0.006, 4).cyl("*metal", 0x4a4038, 0, l.y - 0.1, 0, 0.08, 0.04, 11).cyl("!plain", 0xffc870, 0, l.y - 0.06, 0, 0.05, 0.14, 10).cyl("*metal", 0x4a4038, 0, l.y + 0.08, 0, 0.075, 0.05, 11, 0.03).ring("*metal", 0x4a4038, 0, l.y + 0.18, 0, 0.055, 0.006, P / 2, 0, 0, 12, 4); }); if (b.squares.size) root.add(b.mesh()); }
  // What he builds himself is left out of the big drawing: boxes of the yard, [x0, y0, z0, x1, y1, z1].
  for (const [a, b, c, d, e2, f] of o.clear || []) for (const m of root.children) {
    if (!m.isMesh || !m.geometry.index) continue;
    const p = m.geometry.attributes.position, i = m.geometry.index, a2 = i.array;
    let hit = false;
    for (let t = 0; t < i.count; t += 3) { const [u, v, w] = [a2[t], a2[t + 1], a2[t + 2]], x = (p.getX(u) + p.getX(v) + p.getX(w)) / 3, y = (p.getY(u) + p.getY(v) + p.getY(w)) / 3, z = (p.getZ(u) + p.getZ(v) + p.getZ(w)) / 3; if (x > a && x < d && y > b && y < e2 && z > c && z < f) { a2[t + 1] = a2[t + 2] = u; hit = true; } }
    if (hit) i.needsUpdate = true;
  }
  // The forest throws no shadows, or the low sun would never come in.
  const wood = new Batch(), far = new T.Group(), mx = (area[0] + area[2]) / 2, mz = (area[1] + area[3]) / 2;
  if (!o.only) apart(4100, () => trees(wood, o.fell));
  wood.build(far);
  for (const m of far.children) m.castShadow = false;
  root.add(far);
  root.updateMatrixWorld(true);
  root.traverse((m) => { if (m.isMesh && m.castShadow) { m.geometry.computeBoundingBox(); const c = m.geometry.boundingBox.getCenter(V()).applyMatrix4(m.matrixWorld); if (hypot(c.x - mx, c.z - mz) > 13) m.castShadow = false; } });
  const roofs = [];
  for (const m of root.children) { const name = String(m.userData.square || ""); if (/(roof|cover):/.test(name)) { const own = name.includes("roof:" + id + ":") || name.includes("cover:" + id); if (own) roofs.push(m); }
  }
  // The roofs of the next wings reach over their walls: not into this room.
  const [x0, z0, x1, z1] = area;
  if (level > 1 || ["house", "kitchen"].includes(id)) for (const m of root.children) {
    if (!/(roof|cover):/.test(String(m.userData.square || "")) || roofs.includes(m)) continue;
    const p = m.geometry.attributes.position, a = p.array;
    for (let i = 0; i < a.length; i += 3) { const x = a[i], z = a[i + 2]; if (x <= x0 || x >= x1 || z <= z0 || z >= z1) continue; const d = [x - x0, x1 - x, z - z0, z1 - z], n = d.indexOf(min(...d)); if (d[n] > 1.1) continue; if (n < 2) a[i] = n ? x1 + 0.2 : x0 - 0.2; else a[i + 2] = n > 2 ? z1 + 0.2 : z0 - 0.2; }
  }
  void PORT;
  return { root, W, items, lamps, holes, gaps, area, st, stage, roofs, fires: rest, draw: kinds };

  // Whatever is a thing of its own from now on.
  function thing(W, name, x, z, turn, q) {
    const def = W.kinds?.[name], b = new Batch(), at = place(W, name, x, z, turn, q), fires = [], keep = W.fire;
    const prims = pieces(b);
    b.on({ name: "thing" }, () => { b.at(0, 0); W.fire = (_, u, y, v) => fires.push([u, y, v]); W.draw(name, b, q); W.fire = keep; });
    const g3 = b.mesh();
    g3.traverse((m) => { if (m.isMesh) m.userData.type ??= "solid"; });
    g3.position.set(at.x, at.y, at.z);
    g3.rotation.y = turn;
    const box = new T.Box3().setFromObject(g3), it = { name, turn, q, l: W.l, g: g3, home: V(at.x, at.y, at.z), wall: at.wall, box, size: box.getSize(V()), mid: box.getCenter(V()), fires, glow: glimmer(g3), prims };
    void def;
    return it;
  }
}
// Remembers which corners belong to which box and which cylinder, so that a thing can come in several steps, see steps() in
// chores.js. Everything a batch draws goes through these.
export function pieces(b) {
  const list = [], solid = () => [...b.squares.values()].at(-1)?.solid;
  for (const m of ["box", "soft", "lathe", "loft", "face", "geo"]) { const f = b[m]; b[m] = (...a) => { const from = solid()?.i || 0; f.apply(b, a); list.push([from, solid()?.i || 0]); return b; }; }
  return list;
}
// What a finished drawing is made of: every box, log and stone in it for itself, with its corners. Corners at the same place belong
// together. Told in the space of g.
export function shards(g) {
  g.updateMatrixWorld(true);
  const inv = g.matrixWorld.clone().invert(), M = new T.Matrix4(), out = [], a = V();
  g.traverse((m) => {
    if (!m.isMesh || m.isInstancedMesh) return;
    const p = m.geometry.attributes.position, n = p.count, index = m.geometry.index, arr = index ? index.array : Uint32Array.from({ length: n }, (_, i) => i), up = Int32Array.from({ length: n }, (_, i) => i), at = new Map(), all = new Map();
    const find = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; };
    for (let i = 0; i < n; i++) { const key = (Math.round(p.getX(i) * 2000) * 73856093) ^ (Math.round(p.getY(i) * 2000) * 19349663) ^ (Math.round(p.getZ(i) * 2000) * 83492791), j = at.get(key); if (j === undefined) at.set(key, i); else up[find(i)] = find(j); }
    for (let t = 0; t < arr.length; t += 3) { const r = find(arr[t]); up[find(arr[t + 1])] = r; up[find(arr[t + 2])] = r; }
    M.multiplyMatrices(inv, m.matrixWorld);
    for (let t = 0; t < arr.length; t += 3) {
      const r = find(arr[t]);
      let q = all.get(r);
      if (!q) all.set(r, (q = { m, M: M.clone(), tri: [], box: new T.Box3() }));
      for (let e = 0; e < 3; e++) { q.tri.push(arr[t + e]); q.box.expandByPoint(a.fromBufferAttribute(p, arr[t + e]).applyMatrix4(M)); }
    }
    out.push(...all.values());
  });
  return out;
}
const subset = (m, tri, own = true) => { const g = new T.BufferGeometry(); for (const [name, at] of Object.entries(m.geometry.attributes)) g.setAttribute(name, own ? at.clone() : at); g.setIndex(tri); return g; };
// A part of a thing becomes a thing of its own that he can carry: everything in it that lies in this box, [x0, y0, z0, x1, y1, z1].
// Its middle is where its own middle is.
export function carve(site, name, label, [x0, y0, z0, x1, y1, z1]) {
  const it = site.items.find((q) => q.name === name);
  if (!it) throw new Error("Nothing called " + name);
  const inside = new T.Box3(V(x0, y0, z0), V(x1, y1, z1)), g = new T.Group(), by = new Map(), box = new T.Box3();
  for (const q of shards(it.g)) { const own = inside.containsBox(q.box), l = by.get(q.m) || { out: [], rest: [], M: q.M }; by.set(q.m, l); l[own ? "out" : "rest"].push(...q.tri); if (own) box.union(q.box); }
  if (box.isEmpty()) throw new Error("Nothing of " + name + " in there");
  const mid = box.getCenter(V());
  for (const [m, l] of by) {
    if (!l.out.length) continue;
    const c = new T.Mesh(subset(m, l.out).applyMatrix4(l.M).translate(-mid.x, -mid.y, -mid.z), m.material);
    c.castShadow = m.castShadow; c.receiveShadow = m.receiveShadow; c.customDepthMaterial = m.customDepthMaterial; Object.assign(c.userData, m.userData);
    g.add(c);
    // It keeps its own points: nobody else must see that something is missing.
    const rest = subset(m, l.rest);
    m.geometry.dispose();
    m.geometry = rest;
  }
  const q = new T.Quaternion().setFromAxisAngle(V(0, 1, 0), it.turn), home = mid.clone().applyQuaternion(q).add(it.home), size = box.getSize(V());
  g.position.copy(home); g.quaternion.copy(q); it.g.parent?.add(g);
  const one = { name: label, of: name, turn: it.turn, q: {}, l: it.l, g, home, wall: true, box: new T.Box3().setFromObject(g), size, mid: home.clone(), fires: [], glow: glimmer(g), prims: [], part: true, parent: it };
  site.items.push(one);
  return one;
}
// A thing that comes together piece by piece, from the ground up. Returns set(u).
export function assemble(g) {
  const list = shards(g).map((q) => ({ ...q, y: q.box.min.y + (q.box.max.y - q.box.min.y) * 0.12 + (abs(q.box.min.x + q.box.max.x) + abs(q.box.min.z + q.box.max.z)) * 0.015 })).sort((a, b) => a.y - b.y), by = new Map();
  if (list.length < 3) return null;
  list.forEach((q, i) => { const l = by.get(q.m) || { tri: [], ends: [] }; by.set(q.m, l); l.tri.push(...q.tri); l.ends.push([i, l.tri.length]); });
  for (const [m, l] of by) { const geo = new T.BufferGeometry(); for (const [name, at] of Object.entries(m.geometry.attributes)) geo.setAttribute(name, at); geo.setIndex(l.tri); geo.boundingSphere = m.geometry.boundingSphere; geo.boundingBox = m.geometry.boundingBox; m.geometry.dispose(); m.geometry = geo; }
  let last = -1;
  return (u) => {
    const n = Math.round(clamp01(u) * list.length);
    if (n === last) return;
    last = n;
    for (const [m, l] of by) { let c = 0; for (const [i, e] of l.ends) { if (i >= n) break; c = e; } m.geometry.setDrawRange(0, c); }
  };
}
const clamp01 = (u) => max(0, min(1, u));
// The timber under a roof as he sees it from below: beams from wall to wall, a post in the middle, braces, rafters, and boards
// where the roof goes on over the next wing. roof: [along which axis the ridge runs, how high it rises, where it begins], ends: which
// ends are closed here.
export function timber(b, [x0, z0, x1, z1], { axis = "x", rise, y = 2.6, ends = [], hex = 0x6a4630, step = 2.1, wall = ["plank", 0xa88a68], tie = true }) {
  const along = axis === "x", L = (along ? x1 - x0 : z1 - z0) / 2, S = (along ? z1 - z0 : x1 - x0) / 2, n = max(1, Math.round((L * 2) / step)), a = Math.atan2(rise, S), long = S / cos(a);
  b.at((x0 + x1) / 2, (z0 + z1) / 2, along ? 0 : -P / 2);
  for (let i = 1; i < n && tie; i++) {
    const x = -L + (i * L * 2) / n;
    b.box("grain", hex, x, y - 0.16, 0, 0.15, 0.19, S * 2).box("grain", hex, x, y, 0, 0.13, rise - 0.08, 0.13);
    for (const s of [-1, 1]) b.bar("grain", hex, x, y + 0.02, s * S * 0.55, x, y + rise * 0.52, s * 0.04, 0.09, 0.11);
  }
  b.box("grain", hex, 0, y + rise - 0.2, 0, L * 2, 0.16, 0.12);
  const m = Math.round((L * 2) / 0.78);
  for (let i = 0; i <= m; i++) for (const s of [-1, 1]) b.frame(0, y + rise, 0, a, s > 0 ? 0 : P, 0, () => b.box("grain", 0x7a5438, s * (-L + 0.06 + (i * (L * 2 - 0.12)) / m), -0.105, long / 2, 0.075, 0.1, long - 0.06));
  for (const e of ends) { const X = e * (L - 0.21), p = [[X, y - 0.02, -S], [X, y - 0.02, S], [X, y + rise, 0]]; b.face(wall[0], wall[1], e > 0 ? [p[1], p[0], p[2]].reverse() : [...p].reverse(), 2, 1); b.face(wall[0], wall[1], p, 2, 1); b.box("grain", hex, X - e * 0.05, y - 0.08, 0, 0.1, 0.16, S * 2); }
}
// The roofs of the wings that have rooms, see wings.js: axis, rise, which end is open to its neighbour.
const ROOF = {
  workshop: () => ({ axis: "x", rise: 1.75, ends: [-1, 1], wall: ["plank", 0xb89470] }), kitchen: () => ({ axis: "x", rise: 1.75, ends: [-1, 1], wall: ["plain", 0xe8dcc4] }),
  tailor: (e, l) => ({ axis: "x", rise: 1.7, ends: [-1, 1], wall: l > 1 ? ["plain", 0xe8dcc4] : ["plank", 0xc8a880] }),
  smeltery: (e) => ({ axis: "z", rise: 1.9, ends: [-1, 1], hex: 0x4a3a30, wall: ["brick", 0xc8aca0] }), carpentry: (e) => ({ axis: "z", rise: 1.95, ends: [-1, 1], wall: ["plank", 0xd8b488] }),
  garage: () => ({ axis: "z", rise: 1.35, ends: [-1, 1], wall: ["plain", 0xa8aca8], hex: 0x4a545a, step: 2.6, tie: true }), store: (e, l) => (l === 2 ? { axis: "z", rise: 1.6, ends: [-1, 1], wall: ["plank", 0xc0a07c] } : { axis: "z", rise: l > 3 ? 2.7 : 2.4, y: 2.6 + (l > 3 ? 1.1 : 0.35), step: 2.3 }),
  house: (e, l) => (l < 3 ? { axis: "x", rise: [2.1, 2.3, 2.65][l], step: 2.3 } : null),
};
// How things stand and hang is told in props.js and places.js: on the floor, or on the nearest wall.
const WALL = new Set(["target", "neon", "flags", "cupboard", "shelf", "mirror", "picture", "hooks", "toolwall", "hanglamp", "ladder2", "yarnshelf", "drygrass", "skeins", "patterns", "platewall"]);
function place(W, name, x, z, turn, q) {
  if (!WALL.has(name)) return { x, z, y: q.lift ?? W.floorAt(x, z, W.l), wall: false };
  const c = Math.round(cos(turn)), n = Math.round(sin(turn)), v = c ? z : x, u = c ? x : z;
  const line = W.houses.filter((h) => h.l === W.l).flatMap((h) => h.lines).filter((l) => (l.dir === "h") === !!c && u > l.from - 0.1 && u < l.to + 0.1).sort((a, b) => abs(a.at - v) - abs(b.at - v))[0], th = line?.spans?.[0]?.th ?? 0.12, at = (line ? line.at : v) + (c || n) * th;
  return { x: c ? x : at, z: c ? at : z, y: (q.y0 ?? 0.1) + W.batch.base, wall: true };
}
// The face of the wall that is nearest to this point: how far it stands before the line of the plan.
export function wallAt(W, x, z, turn) {
  const c = Math.round(cos(turn)), n = Math.round(sin(turn)), v = c ? z : x, u = c ? x : z, line = W.houses.filter((h) => h.l === 0).flatMap((h) => h.lines).filter((l) => (l.dir === "h") === !!c && u > l.from - 0.1 && u < l.to + 0.1).sort((a, b) => abs(a.at - v) - abs(b.at - v))[0];
  if (!line || abs(line.at - v) > 0.6) return 0;
  const q = line.spans.find((o) => { const [a, b] = [o.from, o.to]; return u > a - 0.01 && u < b + 0.01; }) || line.spans[0];
  return (line.at - v) * (c || n) + (q?.th ?? 0.12);
}
const inWing = (x, z) => Object.values(WINGS).some((r) => within(x, z, r, -0.05));
// The forest around the yard: pines near the fence, others behind them, and the light between the trunks.
export function trees(b, fell = []) {
  for (const [x, z] of PINES) if (!fell.some(([a, c, r]) => hypot(x - a, z - c) < r)) tree(b, x, z, { kind: "pine", k: 1.05 + rand() * 0.35, far: true });
  for (let i = 0; i < 34; i++) { const a = (i / 34) * 2 * P + rand() * 0.12, r = 27 + rand() * 9; tree(b, sin(a) * r, cos(a) * r, { kind: "pine", k: 1.2 + rand() * 0.6, far: true }); }
}

// ---------- the sky ----------
// A dome with a low sun in it, and two rows of far trees in the haze.
const DOME = {
  side: T.BackSide, depthWrite: false, fog: false,
  vertexShader: "varying vec3 d; void main() { d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
  fragmentShader: `uniform vec3 low, high, warm, sun; uniform float day; varying vec3 d;
    float h(vec2 p) { return fract(sin(dot(p, vec2(12.9, 78.2))) * 43758.5); }
    float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1., 0.)), f.x), mix(h(i + vec2(0., 1.)), h(i + vec2(1., 1.)), f.x), f.y); }
    void main() {
      vec3 v = normalize(d); float s = max(0., dot(v, sun)); vec3 c = mix(low, high, smoothstep(-.02, .6, v.y));
      vec2 q = v.xz / (v.y + .22) * 1.7; float w = n(q) * .55 + n(q * 2.3 + 4.) * .3 + n(q * 5.1) * .15;
      float cloud = smoothstep(.5, .78, w) * smoothstep(.02, .24, v.y);
      c = mix(c, mix(high * 1.25 + .12, warm * 1.15, .35 + .5 * pow(s, 2.)), cloud * .62);
      c += warm * (pow(s, 5.) * .34 + pow(s, 40.) * .7 + pow(s, 900.) * 7.) * day;
      gl_FragColor = vec4(c, 1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
};
function forest(seed, far) {
  const c = document.createElement("canvas"), x = c.getContext("2d");
  c.width = 1024; c.height = 128;
  apart(seed, () => {
    x.fillStyle = "#fff";
    for (let i = 0; i < (far ? 90 : 60); i++) {
      const u = rand() * 1024, h = (far ? 46 : 62) + rand() * (far ? 34 : 56), w = h * (0.2 + rand() * 0.08);
      for (const X of [u, u - 1024, u + 1024]) { if (X < -40 || X > 1064) continue; for (let k = 0; k < 7; k++) { const y = 128 - h + (k * h) / 7.6, q = w * (0.16 + (k / 7) * 0.95); x.beginPath(); x.moveTo(X, y - h * 0.08); x.lineTo(X + q, y + h * 0.17); x.lineTo(X - q, y + h * 0.17); x.fill(); } x.fillRect(X - 1, 128 - h * 0.2, 2.4, h * 0.2); }
    }
    x.fillRect(0, 120, 1024, 8);
  });
  const t = new T.CanvasTexture(c);
  t.wrapS = T.RepeatWrapping;
  return t;
}

// ---------- beams of light and dust in them ----------
const BEAM = {
  transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, fog: false, toneMapped: false,
  vertexShader: "attribute vec3 at; varying vec3 a; void main() { a = at; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
  fragmentShader: "uniform vec3 hue; uniform float k, t; varying vec3 a; void main() { float s = smoothstep(0., .24, a.y) * smoothstep(1., .76, a.y), l = smoothstep(1., .12, a.x) * smoothstep(0., .05, a.x), w = .74 + .26 * sin(a.z * 9. + a.x * 5. - t * .35) * sin(a.z * 23. + t * .21); gl_FragColor = vec4(hue * k * s * l * w, 1.); }",
};
const DUST = {
  transparent: true, depthWrite: false, fog: false, toneMapped: false,
  vertexShader: "attribute vec4 hue; attribute float big; varying vec4 c; uniform float high; void main() { c = hue; vec4 q = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * q; gl_PointSize = max(1.2, big * high / max(.12, -q.z)); }",
  fragmentShader: "varying vec4 c; void main() { float d = length(gl_PointCoord - .5) * 2.; float a = c.a * smoothstep(1., .12, d); if (a < .004) discard; gl_FragColor = vec4(c.rgb, a);\n#include <colorspace_fragment>\n}",
};
// A cloud of points: each has a place, a speed, a colour, a size and a life.
export function motes(n, additive) {
  const g = new T.BufferGeometry(), pos = new Float32Array(n * 3), hue = new Float32Array(n * 4), big = new Float32Array(n), all = Array.from({ length: n }, () => ({ life: 0, all: 1, x: 0, y: -50, z: 0, vx: 0, vy: 0, vz: 0, s: 0, a: 0, r: 1, g: 1, b: 1, fall: 0, drag: 0, grow: 0 }));
  for (const [k, a, i] of [["position", pos, 3], ["hue", hue, 4], ["big", big, 1]]) g.setAttribute(k, new T.BufferAttribute(a, i).setUsage(T.DynamicDrawUsage));
  const m = new T.Points(g, new T.ShaderMaterial({ ...DUST, uniforms: { high: { value: 400 } }, blending: additive ? T.AdditiveBlending : T.NormalBlending }));
  m.frustumCulled = false;
  m.renderOrder = additive ? 9 : 8;
  let next = 0;
  return {
    m, all,
    add(o) { const q = all[next++ % n]; Object.assign(q, { life: 1, all: 1, vx: 0, vy: 0, vz: 0, s: 0.02, a: 1, r: 1, g: 1, b: 1, fall: 0, drag: 0, grow: 0 }, o); q.all = q.life; return q; },
    step(dt) {
      for (let i = 0; i < n; i++) {
        const q = all[i];
        if (q.life > 0) { q.life -= dt; q.vy -= q.fall * dt; const k = max(0, 1 - q.drag * dt); q.vx *= k; q.vy *= k; q.vz *= k; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; q.s += q.grow * dt; if (q.low !== undefined && q.y < q.low) { q.y = q.low; q.vx *= 0.4; q.vz *= 0.4; q.vy = abs(q.vy) * 0.3; } }
        const u = q.life > 0 ? min(1, (q.life / q.all) * 2.2) * min(1, (q.all - q.life) * 30) : 0;
        pos[i * 3] = q.x; pos[i * 3 + 1] = u ? q.y : -50; pos[i * 3 + 2] = q.z;
        hue[i * 4] = q.r; hue[i * 4 + 1] = q.g; hue[i * 4 + 2] = q.b; hue[i * 4 + 3] = q.a * u;
        big[i] = q.s;
      }
      for (const k of ["position", "hue", "big"]) g.attributes[k].needsUpdate = true;
    },
    dispose() { g.dispose(); m.material.dispose(); m.removeFromParent(); },
  };
}

// ---------- the light of the day ----------
// at: 0 the light he begins in, 1 the evening. sun: [where it stands in the beginning, how high, and the same at the end], in
// degrees: 0 is south, 90 east. The rest follows from how low it is.
const mix = (a, b, u) => a + (b - a) * u, C1 = new T.Color(), C2 = new T.Color();
const tone = (list, u) => { const n = list.length - 1, i = min(n - 1, Math.floor(u * n)), k = u * n - i; return C1.setHex(list[i]).clone().lerp(C2.setHex(list[i + 1]), k); };
export function daylight(scene, room, o) {
  const [x0, z0, x1, z1] = room.area, mid = V((x0 + x1) / 2, 1, (z0 + z1) / 2), reach = max(4.5, hypot(x1 - x0, z1 - z0) / 2 + 0.6), sun = new T.DirectionalLight(0xffd09a, 3), sky = new T.HemisphereLight(0xffffff, 0x888888, 1), junk = [];
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.02;
  Object.assign(sun.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 1, far: 50 });
  scene.add(sun, sun.target, sky);
  scene.fog = new T.Fog(0xd8b48c, 16, 62);
  const uni = { low: { value: new T.Color() }, high: { value: new T.Color() }, warm: { value: new T.Color() }, sun: { value: V(0, 0.2, 1) }, day: { value: 1 } }, dome = new T.Mesh(new T.SphereGeometry(80, 24, 14), new T.ShaderMaterial({ ...DOME, uniforms: uni }));
  dome.renderOrder = -10;
  dome.frustumCulled = false;
  scene.add(dome);
  const rows = [[7101, true, 58, 15, 0.42], [7102, false, 46, 15, 0.2]].map(([seed, far, r, h, k], i) => { const t = forest(seed, far), m = new T.Mesh(new T.CylinderGeometry(r, r, h, 40, 1, true).translate(0, h / 2 - 1.5, 0), new T.MeshBasicMaterial({ alphaMap: t, transparent: true, depthWrite: false, side: T.BackSide, fog: false })); t.repeat.set(far ? 3 : 2, 1); m.renderOrder = -9 + i; m.userData.k = k; scene.add(m); junk.push(t); return m; });
  // The beams: from every opening into the room, in thin sheets beside each other.
  const beams = new T.Mesh(new T.BufferGeometry(), new T.ShaderMaterial({ ...BEAM, uniforms: { hue: { value: new T.Color() }, k: { value: 0 }, t: { value: 0 } } })), sheets = [];
  for (const h of room.holes) { const n = max(3, min(7, Math.round(h.w / 0.3))); for (let i = 0; i < n; i++) { const u = ((i + 0.5) / n - 0.5) * h.w; sheets.push({ a: h.dir === "h" ? V(h.x + u, h.lo, h.z) : V(h.x, h.lo, h.z + u), up: h.hi - h.lo, h, k: i / n }); } }
  if (sheets.length) {
    const n = sheets.length, g = beams.geometry, at = new Float32Array(n * 12), idx = [];
    sheets.forEach((_, i) => { [[0, 0], [0, 1], [1, 1], [1, 0]].forEach(([l, s], j) => at.set([l, s, i * 0.37], (i * 4 + j) * 3)); idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3); });
    g.setAttribute("position", new T.BufferAttribute(new Float32Array(n * 12), 3).setUsage(T.DynamicDrawUsage));
    g.setAttribute("at", new T.BufferAttribute(at, 3));
    g.setIndex(idx);
  } else beams.visible = false;
  beams.frustumCulled = false;
  beams.renderOrder = 7;
  scene.add(beams);
  const dust = motes(90, true);
  scene.add(dust.m);
  const dir = V(), state = { at: -1, turn: 0 };
  const [a0, h0, a1, h1] = o.sun || [-28, 34, -62, 12];
  function set(u, extra = 0) {
    const az = (mix(a0, a1, u) + extra) * (P / 180), el = max(2, mix(h0, h1, u)) * (P / 180);
    dir.set(sin(az) * cos(el), sin(el), cos(az) * cos(el));
    state.at = u;
    sun.position.copy(mid).addScaledVector(dir, 26);
    sun.target.position.copy(mid);
    sun.target.updateMatrixWorld();
    const low = min(1, max(0, 1 - (el * 180) / P / 40)), eve = max(0, (u - 0.72) / 0.28);
    sun.color.copy(tone([0xffe8c8, 0xffd29a, 0xffb066, 0xff8e4a], min(1, low * 0.72 + eve * 0.3)));
    sun.intensity = mix(mix(4.6, 5.2, low), 1.5, eve);
    sky.color.copy(tone([0xdfe4e4, 0xd8d2cc, 0xa8a4bc, 0x6c7aa8], u));
    sky.groundColor.copy(tone([0xc09a74, 0xb88a60, 0x94694a, 0x5a443c], u));
    sky.intensity = mix(2.5, 1.15, u);
    uni.low.value.copy(tone([0xe6cfae, 0xeec49a, 0xf0a878, 0xc87a5c], u));
    uni.high.value.copy(tone([0x7fa2b8, 0x7896b4, 0x5c749e, 0x34466e], u));
    uni.warm.value.copy(tone([0xffd8a0, 0xffc484, 0xffa05c, 0xff7c42], u));
    uni.sun.value.copy(dir);
    uni.day.value = mix(1, 0.7, eve);
    scene.fog.color.copy(tone([0xd6c4a8, 0xdcb890, 0xc89472, 0x7c5c60], u));
    for (const m of rows) m.material.color.copy(scene.fog.color).lerp(tone([0x4c5a48, 0x4c4c42, 0x40383c, 0x242636], u), 1 - m.userData.k);
    U.air.value.copy(scene.fog.color).multiplyScalar(0.55);
    if (sheets.length) {
      const p = beams.geometry.attributes.position.array;
      sheets.forEach((q, i) => {
        // Only where the sun comes in from outside.
        const n = q.h.dir === "h" ? (q.h.z > mid.z ? dir.z : -dir.z) : q.h.x > mid.x ? dir.x : -dir.x, l = n > 0.04 ? min(8, 3.4 / max(0.22, dir.y)) : 0;
        const a = q.a, set3 = (j, y, t) => { p[(i * 4 + j) * 3] = a.x - dir.x * t; p[(i * 4 + j) * 3 + 1] = y - dir.y * t; p[(i * 4 + j) * 3 + 2] = a.z - dir.z * t; };
        set3(0, a.y, 0); set3(1, a.y + q.up, 0); set3(2, a.y + q.up, l); set3(3, a.y, l);
      });
      beams.geometry.attributes.position.needsUpdate = true;
      beams.material.uniforms.hue.value.copy(sun.color);
      beams.material.uniforms.k.value = mix(0.05, 0.075, low) * (1 - eve);
    }
    return state;
  }
  function step(t, dt, eye) {
    beams.material.uniforms.t.value = t;
    dome.position.set(eye.x, 0, eye.z);
    for (const m of rows) m.position.set(eye.x * 0.7, 0, eye.z * 0.7);
    // Motes hang in the beams, and a few everywhere.
    for (const q of dust.all) if (q.life <= 0 && rand2() < dt * 3) {
      const h = room.holes.length ? room.holes[Math.floor(rand2() * room.holes.length)] : null, far = rand2() * 3.4, u = (rand2() - 0.5) * (h?.w || 1), y = h ? h.lo + rand2() * (h.hi - h.lo) - dir.y * far : 0;
      const x = h ? h.x + (h.dir === "h" ? u : 0) - dir.x * far : eye.x + (rand2() - 0.5) * 4, z = h ? h.z + (h.dir === "v" ? u : 0) - dir.z * far : eye.z + (rand2() - 0.5) * 4, Y = h ? y : 0.3 + rand2() * 2;
      if (Y < 0.12) continue;
      dust.add({ x, y: Y, z, life: 3 + rand2() * 5, vx: (rand2() - 0.5) * 0.05, vy: (rand2() - 0.4) * 0.03, vz: (rand2() - 0.5) * 0.05, s: 0.006 + rand2() * 0.008, r: 1, g: 0.86, b: 0.62, a: (0.25 + rand2() * 0.5) * (1 - max(0, (state.at - 0.72) / 0.28)) });
    }
    dust.step(dt);
  }
  return {
    sun, sky, dome, set, step, dust, state, dir, beams,
    size(h) { dust.m.material.uniforms.high.value = h; },
    dispose() { for (const m of [dome, beams, ...rows]) { m.geometry.dispose(); m.material.dispose(); m.removeFromParent(); } for (const j of junk) j.dispose(); dust.dispose(); sun.shadow.map?.dispose(); sun.shadow.map = null; sun.dispose(); sky.dispose(); },
  };
}
// Dust needs no seed.
const rand2 = Math.random;

// Fire that lives: a sheet that always looks at him, and tongues that rise and tear in it. set(u, t): how high it burns.
const FIRE = {
  transparent: true, depthWrite: false, fog: false, toneMapped: false, side: T.DoubleSide,
  vertexShader: "varying vec2 q; void main() { q = uv; vec4 m = modelMatrix[3]; vec3 look = cameraPosition - m.xyz; look.y = 0.; look = normalize(look); vec3 side = vec3(look.z, 0., -look.x); vec3 s = vec3(length(modelMatrix[0].xyz), length(modelMatrix[1].xyz), 1.); gl_Position = projectionMatrix * viewMatrix * vec4(m.xyz + side * position.x * s.x + vec3(0., position.y * s.y, 0.), 1.); }",
  fragmentShader: `uniform float t, u, seed, hue; varying vec2 q;
    float h(vec2 p) { return fract(sin(dot(p, vec2(12.9, 78.2))) * 43758.5); }
    float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1., 0.)), f.x), mix(h(i + vec2(0., 1.)), h(i + vec2(1., 1.)), f.x), f.y); }
    void main() {
      vec2 p = vec2(q.x * 2. - 1., q.y / max(.05, u)); if (p.y > 1.) discard;
      float w = n(vec2(p.x * 2.1 + seed, p.y * 1.7 - t * 2.3)) * .62 + n(vec2(p.x * 4.7 - seed, p.y * 3.6 - t * 4.1)) * .38, x = p.x + (w - .5) * .62 * p.y;
      float body = 1. - smoothstep(.25, 1., abs(x) / (.98 - p.y * .74)), f = body * smoothstep(1.02, .12, p.y + (w - .5) * .95) * smoothstep(0., .07, p.y);
      vec3 c = mix(vec3(.72, .1, .01), vec3(1., .36, .04), smoothstep(.06, .4, f)); c = mix(c, vec3(1., .74, .24), smoothstep(.4, .78, f)); c = mix(c, vec3(1., .95, .7), smoothstep(.78, 1., f)); c = mix(c, mix(mix(mix(vec3(.01, .16, .1), vec3(.03, .56, .2), smoothstep(.06, .4, f)), vec3(.3, .92, .34), smoothstep(.4, .78, f)), vec3(.92, 1., .66), smoothstep(.78, 1., f)), hue);
      float a = smoothstep(.03, .3, f); if (a < .01) discard;
      gl_FragColor = vec4(c, a);
      #include <colorspace_fragment>
    }`,
};
export function flames(w = 0.5, h = 0.6) {
  const m = new T.Mesh(new T.PlaneGeometry(w, h).translate(0, h / 2, 0), new T.ShaderMaterial({ ...FIRE, uniforms: { t: { value: 0 }, u: { value: 0 }, seed: { value: Math.random() * 40 }, hue: { value: 0 } } }));
  m.renderOrder = 6;
  m.userData.own = true;
  m.visible = false;
  return { g: m, hue(v) { m.material.uniforms.hue.value = v; }, set(u, t) { m.visible = u > 0.02; m.material.uniforms.t.value = t; m.material.uniforms.u.value = min(1, u); } };
}
export { MAT };
