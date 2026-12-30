// The fence around a settlement: posts, rails and pointed poles, and in the middle of every side a gate that always stands
// open, with a lantern. It stands beyond the green line, so nobody ever touches it and nobody has to look for a way out. When
// the yard becomes a settlement it comes out of the ground piece by piece, see founding.js.
import * as T from "three";
import { Kit, box } from "./models.js";
import { apart, rand } from "./dice.js";

// How far outside of the line it stands, how long one piece of it is, and how deep it waits in the ground.
const OUT = 1.6, LONG = 2.2, DEEP = 1.75, P = Math.PI;
const rod = new T.CylinderGeometry(0.5, 0.5, 1, 7), pole = new T.CylinderGeometry(0.5, 0.5, 1, 5, 1, true), tip = new T.ConeGeometry(0.5, 1, 5);
// One piece: a post at its left end, five poles, two rails.
function piece() {
  const k = new Kit();
  k.add("bark", rod, 0xe0a880, [-LONG / 2, 0.72, 0], [0.26, 1.5, 0.26]).add("wood", rod, 0xf0cf98, [-LONG / 2, 1.475, 0], [0.24, 0.015, 0.24]);
  for (const y of [0.42, 0.98]) k.add("wood", box, 0xb98a5a, [0, y, 0.1], [LONG, 0.13, 0.06]);
  [1.28, 1.16, 1.34, 1.2, 1.26].forEach((h, i) => { const x = -0.72 + i * 0.36, hex = [0xffc79a, 0xe8ad80, 0xf5bb8e][i % 3]; k.add("bark", pole, hex, [x, h / 2, -0.02], [0.17, h, 0.17]).add("bark", tip, 0xffdcae, [x, h + 0.09, -0.02], [0.17, 0.2, 0.17]); });
  const g = k.mesh(), { geometry, material } = g.children[0];
  return { geometry, material };
}
function gate() {
  const k = new Kit(), iron = 0x3f4a50;
  for (const s of [-1, 1]) {
    k.add("bark", rod, 0xe8b088, [s * LONG, 1.35, 0], [0.34, 2.7, 0.34]).add("wood", tip, 0xf0cf98, [s * LONG, 2.84, 0], [0.38, 0.3, 0.38]);
    k.add("wood", box, 0xb98a5a, [s * (LONG + 0.5), 0.75, 0], [0.12, 1.5, 0.12], [0, 0, s * 0.62]);
    // The wing leans back, wide open.
    k.add("wood", box, 0xc99a62, [s * LONG, 0.3, 0.95], [0.08, 0.12, 1.7]).add("wood", box, 0xc99a62, [s * LONG, 1.25, 0.95], [0.08, 0.12, 1.7]).add("wood", box, 0xb98a5a, [s * LONG, 0.78, 0.95], [0.06, 0.12, 1.9], [0.52, 0, 0]);
    for (let i = 0; i < 4; i++) k.add("wood", box, 0xd2a872, [s * LONG, 0.78, 0.25 + i * 0.46], [0.07, 1.2, 0.2]);
    // A lantern on an arm.
    k.add("shiny", box, iron, [s * (LONG - 0.24), 2.35, 0], [0.5, 0.06, 0.06]).add("shiny", rod, iron, [s * (LONG - 0.44), 2.24, 0], [0.18, 0.05, 0.18]).add("glow", rod, 0xffc65a, [s * (LONG - 0.44), 2.1, 0], [0.14, 0.22, 0.14]).add("shiny", rod, iron, [s * (LONG - 0.44), 1.97, 0], [0.18, 0.04, 0.18]);
  }
  k.add("wood", box, 0xc99a62, [0, 2.62, 0], [LONG * 2 + 0.7, 0.2, 0.18]);
  return k.mesh();
}
const soft = (u) => (u <= 0 ? 0 : u >= 1 ? 1 : 1 - (1 - u) ** 3 * Math.cos(u * 5));
// Around everything within edge. u: how much of it stands already, from 0 to 1. Every side comes in stretches, so that only
// those are drawn that are in the picture: from the middle of the yard none of them.
const STRETCH = 4;
export function palisade(root, edge, u = 1) {
  const R = edge + OUT, n = Math.round((R * 2) / LONG), step = (R * 2) / n, mid = n / 2, { geometry, material } = piece(), g = new T.Group(), runs = [], doors = [], at = new T.Matrix4(), q = new T.Quaternion(), hue = new T.Color(), Y = new T.Vector3(0, 1, 0), size = new T.Vector3(), spot = new T.Vector3();
  g.name = "fence";
  // From the left end of a side to its right one, seen from inside: north, east, south, west, so that one follows the other.
  const SIDE = [[0, -1, 0], [1, 0, -P / 2], [0, 1, P], [-1, 0, P / 2]];
  apart(8400, () => SIDE.forEach(([nx, nz, turn], side) => {
    const all = [];
    for (let i = 0; i < n; i++) if (Math.abs(i + 0.5 - mid) > 1.01) { const a = -R + (i + 0.5) * step; all.push({ x: nx ? nx * R : side === 2 ? -a : a, z: nz ? nz * R : side === 3 ? -a : a, turn: turn + (rand() - 0.5) * 0.03, high: 0.94 + rand() * 0.14, when: (side + i / n) / 4 }); }
    const many = Math.ceil(all.length / STRETCH);
    for (let i = 0; i < all.length; i += many) {
      const list = all.slice(i, i + many), a = list[0], b = list.at(-1), m = new T.InstancedMesh(geometry, material, list.length);
      m.castShadow = m.receiveShadow = true;
      // All of it, wherever its pieces are just now.
      m.boundingSphere = new T.Sphere(new T.Vector3((a.x + b.x) / 2, 0, (a.z + b.z) / 2), Math.hypot(a.x - b.x, a.z - b.z) / 2 + LONG + DEEP);
      list.forEach((_, j) => m.setColorAt(j, hue.setScalar(0.86 + rand() * 0.2)));
      g.add(m);
      runs.push({ m, list });
    }
    const door = gate();
    door.position.set(nx * R, 0, nz * R);
    door.rotation.y = turn;
    g.add(door);
    doors.push({ door, when: (side + 0.5) / 4, x: nx * R, z: nz * R });
  }));
  root.add(g);
  // Returns which pieces have begun to come up since the last call: [{ x, z, gate }].
  let was = 0;
  function grow(to) {
    const now = [], WIDE = 0.1, up = to * (1 + WIDE), before = was * (1 + WIDE), begins = (o) => up > o.when && before <= o.when;
    for (const { m, list } of runs) {
      list.forEach((p, i) => {
        const v = soft((up - p.when) / WIDE);
        m.setMatrixAt(i, at.compose(spot.set(p.x, -DEEP * (1 - v), p.z), q.setFromAxisAngle(Y, p.turn), size.set(step / LONG, p.high, 1)));
        if (begins(p)) now.push({ x: p.x, z: p.z });
      });
      m.instanceMatrix.needsUpdate = true;
    }
    for (const o of doors) {
      const v = soft((up - o.when) / WIDE);
      o.door.position.y = -3.1 * (1 - v);
      o.door.visible = v > 0;
      if (begins(o)) now.push({ x: o.x, z: o.z, gate: true });
    }
    was = to;
    return now;
  }
  grow(u);
  return { g, grow, dispose() { geometry.dispose(); for (const { m } of runs) m.dispose(); } };
}
