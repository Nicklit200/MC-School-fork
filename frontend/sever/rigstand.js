// Bicycle and motorcycle in the yard while he puts them together. The bicycle leans against its wall, see lean.js, and as long as it has no
// wheels it stands on a low crate with two bricks. The motorcycle has two sawn blocks and a rack of iron. In the large picture and in the
// yard it is the same thing, and on it one sees exactly what he has put on so far: up close with every spoke, from above drawn like
// everything else out there.
import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { Kit, box, dispose, unpack } from "./models.js";
import { Batch } from "./batch.js";
import { growth } from "./grow.js";
import { bicycle, leaned } from "./mounts.js";
import { RIG, below, filled, isIn, label, needs, noded, on, share, stands } from "./rig.js";
import { berthOf } from "./bay.js";
import { CRATE, lay, propped, rest } from "./lean.js";
import { LIFT as HIGH, MOTO, trestle } from "./rigmoto.js";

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
// What the bicycle has on it by now, as far as it changes how it leans, see rest() in lean.js.
export const has = (s) => { const n = (p) => on(s, "bike", p); return { wheel: n("wheel"), bar: n("bikebar"), seat: n("bikeseat"), carrier: n("carrier") }; };
// The crate with its two bricks: under the pedals as long as a wheel is missing, later beside it at the wall. far: how far the wall is away
// from the middle. Where it stands is asked by the large picture as well: [along the bicycle, across it, turned].
export function underIt(o, far) {
  if (!propped(o.wheel)) { const [z, x, turn] = CRATE.aside; return [z, far - x, turn]; }
  const g = lay(new T.Object3D(), rest(o), far), v = new T.Vector3(0, 0, CRATE.under[0]);
  g.updateMatrix();
  v.applyMatrix4(g.matrix);
  return [v.z, v.x + 0.05, g.rotation.y * 0.6];
}
function crate(k, [z, x, turn]) {
  const c = Math.cos(turn), n = Math.sin(turn), put = (kind, hex, [u, y, v], size, t = 0) => k.add(kind, box, hex, [x + u * c + v * n, y, z + v * c - u * n], size, [0, turn + t, 0]), h = CRATE.high;
  for (const y of [0.05, 0.125, 0.2]) { for (const e of [-1, 1]) put("wood", [0xd8b080, 0xc49a68, 0xe0bc8c][Math.round(y * 13) % 3], [e * 0.135, y, 0], [0.016, 0.062, 0.4]); for (const e of [-1, 1]) put("wood", 0xcaa070, [0, y, e * 0.195], [0.27, 0.062, 0.016]); }
  put("wood", 0xb08a58, [0, h - 0.008, 0], [0.29, 0.016, 0.42]);
  put("plain", 0xa8563c, [0, h + CRATE.brick * 0.5, 0.006], [0.1, CRATE.brick - 0.006, 0.235], 0.05);
  put("plain", 0xb8684a, [0, h + CRATE.brick * 1.5, -0.004], [0.098, CRATE.brick - 0.006, 0.235], -0.04);
}
// k: "bike" or "moto". Things that are not there yet are simply not drawn. far: from the middle of the bicycle to its wall. Under the
// motorcycle lie a few boards: one sees from afar that this is a place where something is made.
export function rigged(s, k, far = 0.3) {
  const g = new T.Group(), n = (p) => on(s, k, p);
  if (k === "moto") {
    const floor = new Kit(), w = 1.5, l = 2.5;
    for (let i = 0; i < 7; i++) floor.add("wood", box, [0xf0d2a0, 0xdcb684, 0xffe2b0, 0xe6c492][(i * 3) % 4], [((i + 0.5) / 7 - 0.5) * w, 0.03, ((i * 5) % 3) * 0.05 - 0.05], [w / 7 - 0.02, 0.05, l]);
    for (const z of [-0.8, 0.8]) floor.add("wood", box, 0x9a7a50, [0, 0.012, z * (l / 2.2)], [w, 0.03, 0.12]);
    floor.mesh(g);
    g.add(half(s));
    return g;
  }
  const o = has(s), low = new Kit();
  crate(low, underIt(o, far));
  if (!n("bikeframe")) { low.mesh(g); return g; }
  const none = new Kit(), if2 = (v, kit) => (v ? kit : none), m = leaned((all, front, legs) => bicycle({ frame: all, bar: if2(n("bikebar"), front), fork: front, rear: if2(n("wheel"), all), fore: if2(n("wheel") > 1, front), crank: if2(n("pedals"), all), chain: if2(n("chain"), all), seat: if2(n("bikeseat"), all), rack: if2(n("carrier"), all), guard: [if2(n("ingot"), all), if2(n("ingot") > 1, front)], hood: if2(n("ingot") > 2, all), stand: if2(n("ingot") > 3, legs), lamp: if2(n("ingot") > 4, front), tape: if2(n("tape") > 8, front), wrap: if2(n("tape") > 1, all) }), o, far);
  for (const l of Object.values(none.parts)) for (const v of l) v.dispose();
  low.mesh(g);
  g.add(m);
  return g;
}
// The places at home: each comes with the bench or the garage, shows what he has put on, moves with the house, and makes room for what has
// been put together there. free: he may stand where it comes to stand.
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
          const o = w.add("rig", q.x, q.z, q.rot, { k, key, body: rigged(s, k, q.leans ? q.x - q.leans.face : 0), r: 0.5, high: k === "bike" ? 1.35 : 1.7, name: RIG[k].name });
          Object.assign(o, k === "bike" ? { hw: 0.3, hd: 1 } : { hw: 0.5, hd: 1.1 });
          o.g.position.y = w.floor(q.x, q.z, 0);
          Object.defineProperties(o, { label: { get: () => label(s, k) }, sub: { get: () => below(s, k) } });
        }
        w.changed();
        if (!old) g.free();
      }
    },
  };
}
