// Pictures of the bicycle's parts, and of what is left of an old bicycle or a cart in the grass. They are drawn with the
// Kit of models.js. k: its basic shapes. What has been taken off is gone from the picture.
import * as T from "three";
import { apart, rand } from "./dice.js";

// Thin bars need no more than six sides.
const P = Math.PI, ROD = new T.CylinderGeometry(0.5, 0.5, 1, 6), RUST = [0x9a5230, 0x7e4028, 0xb06a3c];
// A bar from one point to another, seen through a frame: every point is laid down or turned first.
const pen = (g, k, at = (v) => v) => (a, b, r, hex, kind = "shiny") => {
  const p = at(new T.Vector3(...a)), q = at(new T.Vector3(...b)), d = q.clone().sub(p), l = d.length(), e = new T.Euler().setFromQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize()), "YXZ");
  g.add(kind, ROD, hex, p.add(q).multiplyScalar(0.5).toArray(), [r, l, r], [e.x, e.y, e.z]);
};
// A wheel with thin spokes in the plane of x and y. bent: how far it is out of true.
function wheel(bar, [x, y, z], r, { tyre = 0x2c2f32, rim = 0xc4ced2, spoke = 0xd6dee1, n = 12, thick = 0.035, bent = 0, flat = false } = {}) {
  const N = 22, on = (a, q) => [x + Math.cos(a) * q, y + Math.sin(a) * q, z + Math.sin(a * 2) * bent];
  for (let i = 0; i < N; i++) {
    const a = (i / N) * 2 * P, b = ((i + 1.08) / N) * 2 * P;
    if (!(flat && i > 14 && i < 18)) bar(on(a, r), on(b, r), thick * 2, tyre, "plain");
    bar(on(a, r - thick * 1.25), on(b, r - thick * 1.25), thick * 0.95, rim);
  }
  for (let i = 0; i < n; i++) { const a = (i / n) * 2 * P + 0.13; bar([x, y, z + (i % 2 ? 0.03 : -0.03)], on(a, r - thick * 1.6), 0.013, spoke); }
  bar([x, y, z - 0.055], [x, y, z + 0.055], 0.085, rim);
}
// A chain in the plane of x and y: every link is a pair of plates with a round eye at both ends, wide ones and narrow ones in
// turn, and a bright pin in every joint.
function links(g, k, on, n, { size = 1, dark = 0x87959c, pale = 0xb9c5ca, pin = 0xf4f8f9 } = {}) {
  const flat = [P / 2, 0, 0];
  for (let i = 0; i < n; i++) {
    const [ax, ay, az] = on(i / n), [bx, by, bz] = on(((i + 1) % n) / n), wide = i % 2, out = (wide ? 0.05 : 0.026) * size, hex = wide ? dark : pale, l = Math.hypot(bx - ax, by - ay);
    for (const s of [-1, 1]) {
      g.add("shiny", k.box, hex, [(ax + bx) / 2, (ay + by) / 2, (az + bz) / 2 + s * out], [l, 0.066 * size, 0.02 * size], [0, 0, Math.atan2(by - ay, bx - ax)]);
      for (const [x, y, z] of [[ax, ay, az], [bx, by, bz]]) g.add("shiny", k.cyl, hex, [x, y, z + s * out], [0.118 * size, 0.021 * size, 0.118 * size], flat);
    }
    g.add("shiny", k.cyl, pin, [ax, ay, az], [0.05 * size, 0.17 * size, 0.05 * size], flat);
  }
}
export function part(g, what, k) {
  if (what === "wheel") return void wheel(pen(g, k), [0, 0.46, 0], 0.44, { n: 14, thick: 0.04 });
  // It hangs in a loose loop, the way it is taken off. The eyes stand at even distances, so the joints fit.
  const line = Array.from({ length: 721 }, (_, i) => { const a = (i / 720) * 2 * P; return [Math.cos(a) * 0.5 + Math.cos(2 * a) * 0.07, 0.42 + Math.sin(a) * 0.33 - Math.cos(3 * a) * 0.045, Math.sin(2 * a) * 0.05]; }), way = [0];
  for (let i = 1; i < line.length; i++) way.push(way[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]));
  links(g, k, (t) => line[way.findIndex((v) => v >= t * way.at(-1))], 16, { size: 1.5 });
}
// The first thing he finds: a frame without its wheels, propped up on a stump, in paint one sees from far away. Beside it what is
// left of a wheel, and the grass around it is trodden down.
function bare(g, k, got) {
  g.add("bark", k.cyl, 0xa88a68, [0.1, 0.2, -0.55], [0.56, 0.44, 0.56], [0, 0.4, 0]).add("wood", k.cyl, 0xe8c898, [0.1, 0.425, -0.55], [0.52, 0.02, 0.52]);
  if (!got) {
    // It leans back against the stump, its nose a little higher, so that one sees it from the side.
    const at = (v) => v.multiplyScalar(1.12).applyAxisAngle(new T.Vector3(0, 0, 1), 0.13).applyAxisAngle(new T.Vector3(1, 0, 0), -0.72).add(new T.Vector3(0, -0.2, 0.2)), bar = pen(g, k, at), paint = 0x2fb496, low = [-0.05, 0.42, 0], seat = [-0.23, 0.88, 0], head = [0.46, 0.93, 0], neck = [0.5, 0.77, 0], back = [-0.62, 0.4, 0];
    for (const [a, b, r] of [[low, neck, 0.058], [low, seat, 0.052], [seat, head, 0.052], [neck, head, 0.074]]) bar(a, b, r, paint);
    for (const s of [-1, 1]) { bar([low[0], low[1], s * 0.03], [back[0], back[1], s * 0.065], 0.032, paint); bar([seat[0], seat[1] - 0.03, s * 0.025], [back[0], back[1], s * 0.065], 0.029, paint); bar([0.51, 0.77, s * 0.055], [0.645, 0.4, s * 0.062], 0.034, paint); }
    for (const [a, b, u, r] of [[low, neck, 0.25, 0.06], [seat, head, 0.55, 0.054], [low, seat, 0.7, 0.054]]) { const m = a.map((v, i) => v + (b[i] - v) * u), n = a.map((v, i) => v + (b[i] - v) * (u + 0.07)); bar(m, n, r * 1.05, RUST[0]); }
    bar([low[0], low[1], -0.05], [low[0], low[1], 0.05], 0.085, 0xc4ced2);
    for (const u of [0.2, 0.62]) { const m = low.map((v, i) => v + (neck[i] - v) * u), n = low.map((v, i) => v + (neck[i] - v) * (u + 0.05)); bar(m, n, 0.063, 0xf4e8c4); }
  }
  // An old rim in the grass, out of true, without its spokes.
  const flat = pen(g, k, (v) => new T.Vector3(v.x + 0.95, 0.06 + v.z, v.y + 0.3)), N = 20;
  for (let i = 0; i < N; i++) { const a = (i / N) * 2 * P, b = ((i + 1.1) / N) * 2 * P; if (i > 2) flat([Math.cos(a) * 0.34, Math.sin(a) * 0.3, Math.sin(a * 2) * 0.03], [Math.cos(b) * 0.34, Math.sin(b) * 0.3, Math.sin(b * 2) * 0.03], 0.034, RUST[i % 3]); }
  weeds(g, k, 26, 1.05, 0.34);
}
// Grass has grown through and around it: high tufts at the edge, thinner ones in between.
function weeds(g, k, n, far, high) {
  for (let i = 0; i < n; i++) {
    const a = i * 2.4 + rand() * 0.5, edge = i % 3 > 0, r = far * (edge ? 0.75 + rand() * 0.45 : 0.6 * Math.sqrt(rand())), x = Math.cos(a) * r, z = Math.sin(a) * r * 0.72;
    for (let j = 0; j < (edge ? 6 : 4); j++) g.add("plain", k.blade, [0xb3933f, 0x7c8a3a, 0xcfae57, 0x74702f, 0x8fa050][(i + j) % 5], [x + (rand() - 0.5) * 0.16, 0, z + (rand() - 0.5) * 0.16], [0.085, high * (edge ? 0.7 + rand() * 0.6 : 0.4 + rand() * 0.4), 0.7], [-0.08 - rand() * 0.45, rand() * 6.3, 0]);
  }
}
// fill: { cart, frame, got }. It lies on its side, so that somebody who looks down from above sees at once what it was.
export const wreck = (g, { cart, frame, got } = {}, k, seed = 1) => apart(seed % 2147483646 + 1, () => {
  if (frame) return void bare(g, k, !!got);
  if (cart) {
    // Tipped over to the front, the shafts in the air. Without one wheel it rests on the bare axle.
    const lean = got ? 0.34 : 0.1, at = (v) => v.applyAxisAngle(new T.Vector3(1, 0, 0), 0.42).applyAxisAngle(new T.Vector3(0, 0, 1), lean).add(new T.Vector3(0, got ? 0.26 : 0.4, 0)), bar = pen(g, k, at), side = (v) => { const q = at(new T.Vector3(...v)); return q.toArray(); };
    for (let i = 0; i < 5; i++) g.add("wood", k.box, [0xa98f6c, 0x8d7656, 0x9b8160][i % 3], side([-0.4 + i * 0.2, 0.06, 0]), [0.185, 0.045, 1.15], [0.42, 0, lean]);
    for (const x of [-0.5, 0.5]) for (let i = 0; i < 2; i++) if (!(x > 0 && i)) g.add("wood", k.box, [0x9b8160, 0x84694a][i], side([x, 0.16 + i * 0.17, 0]), [0.045, 0.15, 1.15], [0.42, 0, lean]);
    g.add("wood", k.box, 0x8d7656, side([0, 0.2, -0.56]), [0.98, 0.26, 0.045], [0.42, 0, lean]);
    for (const x of [-0.42, 0.42]) bar([x, 0.03, -0.5], [x * 0.75, 0.22, -1.45], 0.055, RUST[1]);
    bar([-0.33, 0.22, -1.43], [0.33, 0.22, -1.43], 0.05, RUST[0]);
    bar([-0.66, -0.06, 0.05], [0.66, -0.06, 0.05], 0.06, RUST[1]);
    for (const x of got ? [-0.62] : [-0.62, 0.62]) {
      // The plane of the wheel stands across the axle.
      const turn = (v) => at(new T.Vector3(x + v.z, v.y - 0.06, v.x + 0.05));
      wheel(pen(g, k, turn), [0, 0, 0], 0.4, { rim: 0x9a7a62, spoke: 0x8f7a68, bent: x > 0 ? 0 : 0.02, n: 10 });
    }
    return void weeds(g, k, 42, 1.1, 0.8);
  }
  // On its side: what was its height lies along z now, a hand above the ground.
  const at = (v) => v.applyAxisAngle(new T.Vector3(1, 0, 0), P / 2 - 0.16).add(new T.Vector3(0, 0.2, -0.42)), bar = pen(g, k, at), hub = { rear: [-0.56, 0.36, 0], front: [0.6, 0.36, 0] }, foot = [-0.08, 0.36, 0], seat = [-0.24, 0.8, 0], head = [0.42, 0.84, 0];
  const paint = [0x3f7378, 0x5d6f58][seed % 2], tube = (a, b, r = 0.05) => { bar(a, b, r, paint); const m = a.map((v, i) => v + (b[i] - v) * 0.55), n = a.map((v, i) => v + (b[i] - v) * 0.8); bar(m, n, r * 1.06, RUST[0]); };
  tube(hub.rear, foot, 0.04); tube(foot, seat); tube(foot, head, 0.055); tube(seat, head); tube(seat, hub.rear, 0.036); tube(head, hub.front, 0.045);
  bar(seat, [-0.29, 0.95, 0], 0.035, RUST[2]);
  g.add("plain", k.ball, 0x3a2a20, at(new T.Vector3(-0.3, 0.98, 0)).toArray(), [0.3, 0.14, 0.12]);
  bar(head, [0.38, 1, 0], 0.035, RUST[2]);
  bar([0.36, 1, -0.24], [0.36, 1, 0.26], 0.032, RUST[1]);
  wheel(bar, hub.rear, 0.36, { rim: 0x9a7a62, spoke: 0x8f7a68, bent: 0.03, n: 10, flat: true });
  if (got !== "wheel") wheel(bar, hub.front, 0.36, { rim: 0xa08a78, spoke: 0xa99a8c, n: 12 });
  g.add("shiny", new T.CylinderGeometry(0.115, 0.115, 0.02, 14), RUST[2], at(new T.Vector3(...foot).add(new T.Vector3(0, 0, 0.05))).toArray(), [1, 1, 1], [0.16 * -1 + P, 0, 0]);
  bar([-0.08, 0.36, 0.08], [0.05, 0.24, 0.1], 0.03, RUST[1]);
  g.add("plain", k.box, 0x2a2624, at(new T.Vector3(0.06, 0.23, 0.13)).toArray(), [0.1, 0.05, 0.08]);
  if (got !== "chain") { bar([-0.08, 0.47, 0.055], [-0.56, 0.41, 0.055], 0.022, 0x4a3a30); bar([-0.08, 0.25, 0.055], [-0.56, 0.31, 0.055], 0.022, 0x4a3a30); }
  weeds(g, k, 44, 1, 0.62);
});
