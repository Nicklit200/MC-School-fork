// What bicycle and motorcycle stand on while he puts them together: a post with a clamp for the one, two sawn blocks and a rack of
// iron for the other, with a rag and a pump beside it. In the large picture and in the yard it is the same thing, and on it one
// sees exactly what he has put on so far: up close with every spoke, from above drawn like everything else out there.
import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { Kit, box, dispose, unpack } from "./models.js";
import { Batch } from "./batch.js";
import { growth } from "./grow.js";
import { Shop } from "./rigkit.js";
import { bicycle } from "./mounts.js";
import { RIG, below, filled, isIn, label, needs, noded, on, share, stands } from "./rig.js";
import { berthOf } from "./bay.js";
import { LIFT } from "./rigbike.js";
import { LIFT as HIGH, MOTO, trestle } from "./rigmoto.js";

const IRON = 0x59646a, RED = 0xb8342a, WOOD = [0xa87e4c, 0x8f6a3e];

// In the measures of the bicycle: the floor is at -LIFT, the clamp holds the tube under the saddle. shut: it holds something.
export function post(b, { shut = true } = {}) {
  const y0 = -LIFT, x = 0.43, z = -0.145, grip = 0.665, open = shut ? 0 : 0.026;
  b.add("wood", box, WOOD[0], [0.12, y0 + 0.035, z], [1.14, 0.066, 0.105]).add("wood", box, WOOD[1], [x, y0 + 0.04, z + 0.02], [0.11, 0.076, 0.98]);
  for (const s of [-1, 1]) b.add("chrome", box, IRON, [x, y0 + 0.082, z + s * 0.1], [0.09, 0.008, 0.06]).rod("chrome", IRON, [x, y0 + 0.08, z + s * 0.3], [x, y0 + 0.3, z + s * 0.012], 0.0085, { n: 8 });
  b.rod("paint", 0x2f5a6a, [x, y0 + 0.07, z], [x, 0.98, z], 0.0225, { n: 16 }).rod("chrome", 0xc6cfd2, [x, 0.98, z], [x, 1.03, z], 0.026, { r2: 0.02, n: 16 });
  // The arm, a sleeve with its screw, and the two jaws.
  b.rod("chrome", IRON, [x, grip, z], [0.07, grip, z], 0.0165, { n: 14 }).rod("paint", RED, [x, grip - 0.05, z], [x, grip + 0.05, z], 0.033, { n: 18 }).rod("chrome", 0xc6cfd2, [x + 0.03, grip, z], [x + 0.085, grip, z], 0.008, { n: 8 }).rod("chrome", 0xc6cfd2, [x + 0.085, grip - 0.045, z], [x + 0.085, grip + 0.045, z], 0.006, { n: 8 });
  for (const s of [-1, 1]) b.add("paint", box, RED, [s * (0.037 + open), grip, z], [0.024, 0.115, 0.062], [0.37, 0, 0]).add("plain", box, 0x1c1d1f, [s * (0.0245 + open), grip, z], [0.006, 0.105, 0.05], [0.37, 0, 0]);
  b.rod("chrome", 0xc6cfd2, [-0.075, grip + 0.012, z + 0.045], [0.08, grip + 0.012, z + 0.045], 0.0065, { n: 8 }).add("chrome", box, 0xc6cfd2, [-0.08, grip + 0.012, z + 0.045], [0.012, 0.055, 0.014]);
  // A rag over the arm, and the pump against the post.
  b.add("canvas", box, 0xc0583a, [0.27, grip - 0.07, z + 0.022], [0.15, 0.19, 0.012], [0.05, 0, 0.05]).add("canvas", box, 0xa84a30, [0.275, grip - 0.05, z - 0.022], [0.14, 0.14, 0.012], [-0.06, 0, -0.04]).add("canvas", box, 0xc86244, [0.27, grip + 0.02, z], [0.15, 0.014, 0.05]);
  b.rod("paint", 0xd8a02c, [x + 0.1, y0 + 0.02, z + 0.24], [x + 0.045, y0 + 0.42, z + 0.05], 0.018, { n: 14 }).rod("chrome", 0xc6cfd2, [x + 0.045, y0 + 0.42, z + 0.05], [x + 0.036, y0 + 0.49, z + 0.018], 0.0065, { n: 8 }).rod("plain", 0x26282a, [x - 0.01, y0 + 0.487, z + 0.03], [x + 0.08, y0 + 0.497, z + 0.006], 0.0125, { n: 10 }).add("chrome", box, IRON, [x + 0.1, y0 + 0.012, z + 0.245], [0.13, 0.014, 0.05]);
  b.tube("plain", 0x1c1d1f, [[x + 0.098, y0 + 0.05, z + 0.245], [x + 0.16, y0 + 0.05, z + 0.34], [x + 0.08, y0 + 0.02, z + 0.42], [x - 0.08, y0 + 0.015, z + 0.36]], 0.007, { n: 6, seg: 18 });
}

// ---------- in the yard ----------
// Which of the things are on it, as a word: when it changes the picture is drawn anew.
export const look = (s, k) => (noded(k) ? MOTO.nodes.map(({ id }) => filled(s, k, id)).join("-") : Object.keys(needs(k)).map((p) => on(s, k, p)).join(""));
// The motorcycle as far as he has got with it: what is complete, and of every other node so much as there is of it. All of it ends up in
// one mesh for each material, like everything else that stands about.
function half(s) {
  const all = new Batch(), bits = (q, fn) => q.bits.forEach((v) => fn(v.at || [0, 0, 0], v.low || v.batch));
  all.at(0, 0);
  trestle(all);
  for (const q of MOTO.nodes) if (isIn(s, "moto", q.id)) bits(q, ([x, y, z], draw) => all.frame(x, y + HIGH, z, 0, 0, 0, () => draw(all)));
  const g = unpack(all, [Infinity]), more = new Map();
  for (const q of MOTO.nodes) {
    const u = share(s, "moto", q.id);
    if (!u || isIn(s, "moto", q.id)) continue;
    const root = new T.Group();
    bits(q, (at, draw) => { const b = new Batch(); b.at(0, 0); draw(b); const m = unpack(b, [Infinity]); m.position.set(...at); root.add(m); });
    const grown = growth(root, q);
    grown.set(u);
    for (const { m, g: v } of grown.meshes) if (v.drawRange.count) { v.setIndex(new T.BufferAttribute(v.index.array.slice(0, v.drawRange.count), 1)); v.setDrawRange(0, Infinity); v.translate(m.parent.position.x, m.parent.position.y + HIGH, m.parent.position.z); if (!more.has(m.material)) more.set(m.material, []); more.get(m.material).push(v); } else v.dispose();
  }
  for (const [material, list] of more) {
    const old = g.children.find((m) => m.material === material), m = new T.Mesh(mergeGeometries(old ? [old.geometry, ...list] : list), material);
    if (old) { old.geometry.dispose(); old.removeFromParent(); }
    list.forEach((v) => v.dispose());
    m.castShadow = m.receiveShadow = true;
    g.add(m);
  }
  return g;
}
// k: "bike" or "moto". Things that are not there yet are simply not drawn. Under it a few boards: one sees from afar that this is
// a place where something is made.
export function rigged(s, k) {
  const g = new T.Group(), n = (p) => on(s, k, p), floor = new Kit(), w = k === "moto" ? 1.5 : 1.36, l = k === "moto" ? 2.5 : 2.2;
  for (let i = 0; i < 7; i++) floor.add("wood", box, [0xf0d2a0, 0xdcb684, 0xffe2b0, 0xe6c492][(i * 3) % 4], [((i + 0.5) / 7 - 0.5) * w, 0.03, ((i * 5) % 3) * 0.05 - 0.05], [w / 7 - 0.02, 0.05, l]);
  for (const z of [-0.8, 0.8]) floor.add("wood", box, 0x9a7a50, [0, 0.012, z * (l / 2.2)], [w, 0.03, 0.12]);
  floor.mesh(g);
  if (k === "moto") { g.add(half(s)); return g; }
  const b = new Shop();
  post(b, { shut: n("bikeframe") > 0 });
  b.mesh(g, { yard: true });
  const all = new Kit(), none = new Kit(), if2 = (v) => (v ? all : none);
  bicycle({ frame: if2(n("bikeframe")), bar: if2(n("bikebar")), fork: if2(n("bikeframe")), rear: if2(n("wheel")), fore: if2(n("wheel") > 1), crank: if2(n("pedals")), chain: if2(n("chain")), seat: if2(n("bikeseat")), rack: if2(n("carrier")), guard: [if2(n("ingot")), if2(n("ingot") > 1)], hood: if2(n("ingot") > 2), stand: if2(n("ingot") > 3), lamp: if2(n("ingot") > 4), tape: if2(n("tape") > 8) });
  for (const l of Object.values(none.parts)) for (const o of l) o.dispose();
  if (Object.keys(all.parts).length) { const m = all.mesh(g); m.position.y = LIFT + 0.05; }
  g.children[1].position.y = LIFT + 0.05;
  return g;
}
// The stands at home: each comes with the bench or the garage, shows what he has put on, moves into the garage as soon as there is
// one, and makes room for what has been put together on it. free: he may stand where it comes to stand.
export function createStands(g) {
  const { s } = g;
  return {
    sync() {
      const w = g.world;
      for (const k of ["bike", "moto"]) {
        const old = w?.objects.find((o) => o.t === "rig" && o.k === k), q = w && !s.zone && stands(s, k) ? berthOf(s, k) : null, key = q ? [look(s, k), q.x, q.z, q.rot].join() : "";
        if ((old?.key || "") === key) continue;
        if (old) { w.remove(old); old.g.removeFromParent(); dispose(old.g); }
        if (q) {
          const o = w.add("rig", q.x, q.z, q.rot, { k, key, body: rigged(s, k), r: 0.5, high: 1.7, name: RIG[k].name });
          Object.assign(o, k === "bike" ? { hw: 0.42, hd: 0.95 } : { hw: 0.5, hd: 1.1 });
          o.g.position.y = w.floor(q.x, q.z, 0);
          Object.defineProperties(o, { label: { get: () => label(s, k) }, sub: { get: () => below(s, k) } });
        }
        w.changed();
        if (!old) g.free();
      }
    },
  };
}
