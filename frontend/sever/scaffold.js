// How a building site looks while it goes on, see site.js: new walls course by course, then beams and rafters, at last the roof from
// the eaves to the ridge. Around it stands a scaffolding, and heaps of what is needed for it get smaller. The walls and the roof
// themselves are drawn with the house, see rough() in wings.js: here is only how far they have come. Of everything that has no
// closed rooms one sees a frame of beams, until it is finished and grows before his eyes, see growth.js.
import * as T from "three";
import { U } from "./batch.js";
import { levelOf, plan, roomy } from "./estate.js";
import { site as ground } from "./growth.js";
import { ARRIVE, AT, GATES, LINE, PASSAGES, PORT, SHEDS, TERRACE, VERANDA, WINGS, inside, passages } from "./plot.js";
import { box } from "./models.js";
import { sketch } from "./places.js";
import { part } from "./site.js";
import { nookOf } from "./bay.js";
import { topOfHouse } from "./wings.js";

const P = Math.PI, H = 2.6, Z = new T.Vector3(0, 0, 1), WOOD = [0xd8a870, 0xcb9a60, 0xe4bc8c], BRICK = [0xb0634a, 0xa85a44, 0xbc7054], ROCK = [0x9a948c, 0x8c877f, 0xa8a29a], IRON = [0x59646b, 0x6a767e];
const clamp = (v) => Math.max(0, Math.min(1, v)), ease = (k) => k * k * (3 - 2 * k);

// ---------- pieces ----------
// Everything that grows piece by piece is a box: where, how large, how it is turned, its colour.
const put = (x, y, z, sx, sy, sz, c = WOOD) => ({ at: [x, y, z], size: [sx, sy, sz], q: null, c });
const beam = (a, b, w = 0.13, h = w, c = WOOD) => { const d = new T.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), l = d.length(); return { at: a.map((v, i) => (v + b[i]) / 2), size: [w, h, l], q: new T.Quaternion().setFromUnitVectors(Z, d.normalize()), c }; };
const post = (x, z, h, w = 0.15, c = WOOD, y = 0) => put(x, y + h / 2, z, w, h, w, c);
const steps = (a, b, far) => { const n = Math.max(1, Math.round(Math.abs(b - a) / far)); return Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n); };

// The frame of a roof over closed rooms: beams on the walls, posts at both ends, the ridge, then one pair of rafters after the other.
const RIDGE = { house: ["x", 2.3, 2.65], workshop: ["x", 1.75, 1.75], tailor: ["x", 1.7, 1.7], kitchen: ["x", 1.75, 1.75], store: ["z", 1.6, 1.6, 2.75], smeltery: ["z", 1.9, 1.9], carpentry: ["z", 1.95, 1.95], garage: ["z", 1.35, 1.35] };
const roomOf = (id, to) => (id === "store" && to === 2 ? [-1.6, -15.2, 5, -11] : WINGS[id]);
function gableFrame([x0, z0, x1, z1], axis, rise, y = H, over = 0.3) {
  const along = axis === "x", a0 = along ? x0 : z0, a1 = along ? x1 : z1, b0 = along ? z0 : x0, b1 = along ? z1 : x1, m = (b0 + b1) / 2, v = (a, h, b) => (along ? [a, h, b] : [b, h, a]), top = y + rise - 0.2, list = [];
  for (const b of [b0, b1]) for (let i = 0, q = steps(a0, a1, 3); i < q.length - 1; i++) list.push(beam(v(q[i], y + 0.05, b), v(q[i + 1], y + 0.05, b), 0.17));
  for (const a of steps(a0 + 0.1, a1 - 0.1, 2.3)) list.push(beam(v(a, y + 0.12, b0), v(a, y + 0.12, b1), 0.12, 0.17));
  for (const a of [a0 + 0.1, a1 - 0.1]) list.push(beam(v(a, y, m), v(a, top, m), 0.14));
  list.push(beam(v(a0, top, m), v(a1, top, m), 0.13, 0.2));
  // As steep as the roof that comes over it, and a little below it.
  const k = rise / ((b1 - b0) / 2), low = y - over * k - 0.04;
  for (const a of steps(a0 + 0.12, a1 - 0.12, 0.8)) for (const [b, o] of [[b1, 1], [b0, -1]]) list.push(beam(v(a, low, b + o * over), v(a, top + 0.02, m), 0.09, 0.15));
  return list;
}
// The upper storey of the manor: posts all around, beams, braces.
function storeyFrame([x0, z0, x1, z1], y = H + 0.12, h = 2.6) {
  const list = [], ring = [...steps(x0, x1, 1.8).flatMap((x) => [[x, z1], [x, z0]]), ...steps(z0, z1, 1.8).slice(1, -1).flatMap((z) => [[x0, z], [x1, z]])];
  for (const x of steps(x0 + 0.5, x1 - 0.5, 1)) list.push(beam([x, y, z0], [x, y, z1], 0.12, 0.18));
  for (const [x, z] of ring) list.push(post(x, z, h, 0.16, WOOD, y));
  for (const z of [z0, z1]) list.push(beam([x0, y + h, z], [x1, y + h, z], 0.17));
  for (const x of [x0, x1]) list.push(beam([x, y + h, z0], [x, y + h, z1], 0.17));
  for (const x of steps(x0 + 0.1, x1 - 0.1, 0.9)) list.push(beam([x, y + h + 0.12, z0], [x, y + h + 0.12, z1], 0.1, 0.16));
  return list;
}
// A roof that leans to one side on posts: planks for the floor, posts, beams, rafters. The numbers are those of shed() in wings.js.
const LEAN = { workshop: ["s", 2.3, 0.75], smeltery: ["e", 2.25, 0.8], carpentry: ["e", 2.3, 0.8], garage: ["n", 2.2, 0.75] };
function leanFrame(id) {
  const [x0, z0, x1, z1] = SHEDS[id], [low, y, rise] = LEAN[id], w = x1 - x0, d = z1 - z0, a = 0.12, list = [], high = (x, z) => y + rise * { s: (z1 - z) / d, n: (z - z0) / d, e: (x1 - x) / w, w: (x - x0) / w }[low] - 0.12, flat = low === "s" || low === "n";
  for (const z of steps(z0 + 0.24, z1 - 0.24, 0.5)) list.push(put((x0 + x1) / 2, 0.035, z, w, 0.06, 0.47));
  for (const [x, z] of [[x0 + a, z0 + a], [x1 - a, z0 + a], ...(w > d ? [[(x0 + x1) / 2, z0 + a], [(x0 + x1) / 2, z1 - a]] : [[x0 + a, (z0 + z1) / 2], [x1 - a, (z0 + z1) / 2]]), [x0 + a, z1 - a], [x1 - a, z1 - a]]) list.push(post(x, z, high(x, z), 0.17));
  const at = (u, v) => (flat ? [u, high(u, v) + 0.06, v] : [v, high(v, u) + 0.06, u]), [u0, u1, v0, v1] = flat ? [x0, x1, z0, z1] : [z0, z1, x0, x1];
  for (const v of [v0 + a, v1 - a]) list.push(beam(at(u0, v), at(u1, v), 0.14, 0.16));
  for (const u of steps(u0 + a, u1 - a, 0.75)) list.push(beam(at(u, v0 - 0.1), at(u, v1 + 0.1), 0.09, 0.13));
  return list;
}
// From the small gate to both sides: posts and rails first, later piers of brick and of stone.
function fenceFrame(to) {
  const c = GATES.path, order = [...LINE].filter((q) => !q.gate).sort((a, b) => Math.hypot(a.x - c.x, a.z - c.z) - Math.hypot(b.x - c.x, b.z - c.z)), mat = to > 2 ? ROCK : BRICK;
  return order.flatMap((q) => {
    const u = (v) => (q.along ? [q.x + v, q.z] : [q.x, q.z + v]), [ax, az] = u(-q.half), [mx, mz] = u(0), long = q.half * 2, flat = (y, h, w, m) => (q.along ? put(mx, y, mz, long, h, w, m) : put(mx, y, mz, w, h, long, m));
    return to < 2 ? [post(ax, az, 1.5, 0.16), post(mx, mz, 1.5, 0.13), flat(1.25, 0.1, 0.06, WOOD), flat(0.6, 0.1, 0.06, WOOD)] : [put(ax, 0.8, az, 0.5, 1.6, 0.5, mat), flat(0.2, 0.4, 0.34, mat)];
  });
}
// A trestle on the ridge with a ladder up to it.
function mastFrame(house, to) {
  const y = topOfHouse(house) - 0.5, h = to > 1 ? 4.6 : 1.9, [x, z] = to > 1 ? [1.6, -7.5] : [3.2, -7.5], r = 0.75, list = [];
  for (const [a, b] of [[-r, r], [r, r], [r, -r], [-r, -r]]) list.push(post(x + a, z + b, h, 0.12, WOOD, y - 0.6));
  for (let v = y + 0.3; v < y + h - 0.6; v += 1.25) { for (const e of [-r, r]) list.push(beam([x - r, v, z + e], [x + r, v, z + e], 0.09), beam([x + e, v, z - r], [x + e, v, z + r], 0.09)); list.push(beam([x - r, v, z + r], [x + r, v + 1.2, z + r], 0.07)); }
  for (const e of [-0.45, 0, 0.45]) list.push(put(x + e, y + h - 0.6, z, 0.4, 0.06, r * 2 + 0.2));
  return list;
}
// Over the shaft: a square of beams on the ground, a tripod, a windlass and its rope.
function mineFrame() {
  const [x, z] = AT.mine, r = 1.15, list = [];
  for (const e of [-r, r]) list.push(beam([x - r - 0.3, 0.12, z + e], [x + r + 0.3, 0.12, z + e], 0.24), beam([x + e, 0.3, z - r - 0.3], [x + e, 0.3, z + r + 0.3], 0.22));
  for (const [a, b] of [[-1.5, 1.2], [1.5, 1.2], [-1.5, -1.2], [1.5, -1.2]]) list.push(beam([x + a, 0, z + b], [x + a * 0.08, 3, z + b * 0.12], 0.14));
  list.push(beam([x - 0.3, 2.92, z], [x + 0.3, 2.92, z], 0.16), beam([x - 1.25, 1.1, z + 0.95], [x + 1.25, 1.1, z + 0.95], 0.18), put(x, 2.1, z, 0.03, 1.6, 0.03, [0xc8b48c]), put(x, 1.2, z, 0.5, 0.42, 0.5, IRON));
  for (const v of steps(z - 0.8, z + 0.8, 0.32)) list.push(put(x + 2.1, 0.05, v, 0.9, 0.06, 0.28));
  return list;
}
// Boards around new beds, a fold for the hens, and in the end the ribs of the greenhouse over all of it.
function farmFrame(to) {
  if (to > 2) {
    const [x0, z0, x1, z1] = [6.35, -18.55, 13.45, -12.25], y = 1.9, top = 3.1, m = (z0 + z1) / 2, list = [];
    for (const z of [z0, z1]) for (const x of steps(x0, x1, 1.2)) list.push(post(x, z, y, 0.09));
    for (const x of [x0, x1]) for (const z of steps(z0, z1, 1.3).slice(1, -1)) list.push(post(x, z, y, 0.09));
    for (const z of [z0, z1]) list.push(beam([x0, y, z], [x1, y, z], 0.1));
    for (const x of [x0, x1]) list.push(beam([x, y, z0], [x, y, z1], 0.1));
    list.push(beam([x0, top, m], [x1, top, m], 0.1));
    for (const x of steps(x0, x1, 1.05)) list.push(beam([x, y, z1], [x, top, m], 0.07), beam([x, y, z0], [x, top, m], 0.07));
    return list;
  }
  const list = [];
  for (const [x, z] of AT.fields.slice(to > 1 ? 2 : 0, to > 1 ? 4 : 2)) {
    for (const e of [-1, 1]) list.push(put(x, 0.13, z + e * 1.15, 2.7, 0.24, 0.07), put(x + e * 1.35, 0.13, z, 0.07, 0.24, 2.3));
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) list.push(post(x + a * 1.35, z + b * 1.15, 0.7, 0.07));
  }
  if (to > 1) { const [x, z] = AT.coop; for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) list.push(post(x + a * 1.1, z + b * 0.9, 1.5, 0.11)); for (const y of [0.45, 1.45]) for (const e of [-1, 1]) list.push(beam([x - 1.1, y, z + e * 0.9], [x + 1.1, y, z + e * 0.9], 0.08), beam([x + e * 1.1, y, z - 0.9], [x + e * 1.1, y, z + 0.9], 0.08)); }
  return list;
}
const shelfFrame = () => { const [x, z] = AT.shelves.smallbox[0], list = []; for (const a of [-0.42, 0.42]) for (const b of [-0.12, 0.2]) list.push(post(x + a, z + b, 1.5, 0.06)); for (const y of [0.35, 0.8, 1.25]) list.push(put(x, y, z + 0.04, 0.95, 0.04, 0.42)); return list; };

// ---------- how far everything is ----------
// from: what stood there before. walls, frame, roof: from which part of the whole time to which, low: how high new walls begin.
export function phases(id, to, from) {
  if (!roomy(id, to)) return { frame: [0.03, 0.97] };
  if (id === "house" && to > 2) return { frame: [0.03, 0.5], roof: [0.45, 1] };
  if (id === "house" && to < 2) return { walls: [0.02, 0.35], low: 1.3, frame: [0.3, 0.6], roof: [0.58, 1] };
  return roomy(id, from) ? { frame: [0.03, 0.42], roof: [0.4, 1] } : { walls: [0.03, 0.5], low: 0.25, frame: [0.46, 0.74], roof: [0.72, 1] };
}
export function frameOf(id, to, estate) {
  if (id === "house" && to > 2) return storeyFrame(WINGS.house);
  if (roomy(id, to)) { const [axis, ...rise] = RIDGE[id]; return gableFrame(roomOf(id, to), axis, rise[Math.min(rise.length, to) - 1]); }
  if (LEAN[id]) return leanFrame(id);
  return { fence: () => fenceFrame(to), mast: () => mastFrame(estate.house, to), mine: mineFrame, farm: () => farmFrame(to), store: shelfFrame }[id]();
}
const within = (p, [a, b]) => clamp((p - a) / (b - a));
// At p: how high the walls stand, how many pieces of the frame there are, how much of the roof.
export function stateAt(id, to, from, p, n) {
  const f = phases(id, to, from), course = 0.2, walls = f.walls ? within(p, f.walls) : 1;
  return { wall: walls >= 1 ? 99 : f.low + Math.floor(((H - f.low) * walls) / course) * course, pieces: Math.floor(within(p, f.frame) * n + 1e-6), roof: f.roof ? within(p, f.roof) : 0 };
}

// ---------- the site in the yard ----------
// The free sides of a wing: where no other part of the house stands against it. [side, from, to].
function openSides(s, id, r) {
  const e = plan(s), others = [...Object.keys(WINGS).filter((k) => k !== id && (k === "house" || e[k])).map((k) => (k === "house" || roomy(k, e[k]) ? roomOf(k, e[k]) : SHEDS[k])), ...passages(e, id).map((k) => PASSAGES[k]), nookOf(s)].filter(Boolean), all = [];
  for (const side of ["s", "e", "n", "w"]) {
    const flat = side === "n" || side === "s", line = { n: r[1], s: r[3], w: r[0], e: r[2] }[side];
    let free = [flat ? [r[0], r[2]] : [r[1], r[3]]];
    for (const q of others) if (Math.abs((flat ? (side === "n" ? q[3] : q[1]) : side === "w" ? q[2] : q[0]) - line) < 0.15) free = free.flatMap(([a, b]) => { const [c, d] = flat ? [q[0], q[2]] : [q[1], q[3]]; return d <= a || c >= b ? [[a, b]] : [[a, c], [d, b]].filter(([u, v]) => v - u > 0.6); });
    for (const [a, b] of free) all.push({ side, flat, line, out: side === "s" || side === "e" ? 1 : -1, a, b });
  }
  return all;
}
// g: what the game lends it: s, scene, play, burst, puff, near(at): how loud it is there, world.
export function createScaffold(g) {
  const { s, scene } = g, wood = new T.MeshStandardMaterial({ roughness: 0.92 }), m4 = new T.Matrix4(), v = new T.Vector3(), q0 = new T.Quaternion(), sz = new T.Vector3(), tint = new T.Color();
  let now = null;

  function leave() {
    if (!now) return;
    now.mesh?.removeFromParent();
    now.mesh?.dispose();
    for (const r of [now.stand]) if (r) { r.removeFromParent(); r.traverse((m) => m.isMesh && !m.userData.shared && m.geometry.dispose()); }
    U.rise.value.set(0, 0, 0, 0);
    U.lift.value = 99;
    now = null;
  }
  // Around closed rooms: poles, two rows of them, planks over the doors, a rail, a ladder.
  function drawStand(W, sides, high) {
    const b = W.batch, doors = g.world.place.W.doors, y = 2.06;
    b.on({ tall: true }, () => {
      for (const { flat, line, out, a, b: e } of sides) {
        const at = (u, o) => (flat ? [u, line + out * o] : [line + out * o, u]), clear = (u) => !doors.some((d) => { const [x, z] = flat ? [u, line] : [line, u]; return Math.abs(d.x - x) < (flat ? d.w / 2 + 0.25 : 0.5) && Math.abs(d.z - z) < (flat ? 0.5 : d.w / 2 + 0.25); });
        const poles = steps(a + 0.15, e - 0.15, 1.9), tiers = high > 6 ? [y, y + 2.1] : [y];
        for (const [i, u] of poles.entries()) for (const o of [0.42, 1.12]) { const [x, z] = at(clear(u) ? u : u + (i ? -0.8 : 0.8), o); b.at(x, z).rod("grain", 0xd8b488, 0, 0, 0, 0, tiers.at(-1) + (o > 1 ? 1.05 : 0.2), 0, 0.045, 6); }
        for (const t of tiers) {
          for (const o of [0.55, 0.78, 1.01]) { const [x, z] = at((a + e) / 2, o); b.at(x, z, flat ? 0 : P / 2).box("wood", [0xe0c49c, 0xcfae84, 0xd8bc94][Math.round(o * 4) % 3], 0, t, 0, e - a + 0.3, 0.05, 0.21); }
          for (const h of [0.5, 0.95]) { const [x0, z0] = at(a, 1.14), [x1, z1] = at(e, 1.14); b.at(0, 0).rod("grain", 0xc8a274, x0, t + h, z0, x1, t + h, z1, 0.03, 5); }
        }
        // Braces across, so that it stands by itself.
        const [x0, z0] = at(a + 0.15, 1.14), [x1, z1] = at(Math.min(e - 0.15, a + 2), 1.14);
        b.at(0, 0).rod("grain", 0xc8a274, x0, 0.1, z0, x1, y - 0.1, z1, 0.028, 5);
      }
      const far = sides.find((q) => q.side === "s" || q.side === "e") || sides[0];
      if (far) { const u = far.b - 0.5, [x, z] = far.flat ? [u, far.line + far.out * 1.62] : [far.line + far.out * 1.62, u]; b.at(x, z, far.flat ? (far.out > 0 ? 0 : P) : (far.out > 0 ? P / 2 : -P / 2)); for (const e of [-0.22, 0.22]) b.bar("grain", 0xb8895a, e, 0, 0.35, e, 3, -0.45, 0.06, 0.05); for (let i = 1; i < 9; i++) b.rod("grain", 0xc89a68, -0.22, i * 0.32, 0.35 - i * 0.085, 0.22, i * 0.32, 0.35 - i * 0.085, 0.018, 5); }
    });
  }
  // What lies ready: what it costs, in heaps. n: how much of it is left, 3 to 0.
  const HEAPS = {
    log: (W, n) => n && W.put("logs", 0, 0, 0, { n: n + 1, l: 1.7, solid: 0 }),
    plank: (W, n) => n && W.put("boards", 0, 0, 0, { n: n * 2, solid: 0 }),
    stone: (W, n) => { const b = W.batch; b.at(0, 0).box("wood", 0xb08a5c, 0, 0, 0, 1.1, 0.1, 0.8); for (let r = 0; r < n * 2; r++) for (let i = 0; i < 4; i++) for (const e of [-1, 1]) b.box("brick", [0xd8a890, 0xc89680, 0xe0b8a4][(r + i) % 3], -0.39 + i * 0.26, 0.1 + r * 0.115, e * 0.19 + (r % 2) * 0.02, 0.25, 0.11, 0.36); },
    ingot: (W, n) => n && W.put("ingots", 0, 0, 0, { rich: n > 1, solid: 0 }),
    sacks: (W, n) => n && W.put("sacks", 0, 0, 0, { n: n + 1, solid: 0 }),
  };
  const KIND = { log: "log", stone: "stone", ingot: "ingot", iron: "ingot", steel: "ingot", plate: "ingot", copperbar: "ingot", plank: "plank", birchplank: "plank", oakplank: "plank", mapleplank: "plank", beam: "plank" };
  const draw = (make, n) => { const { root } = sketch(0, s, (W) => make(W, n)); return root; };
  // A trestle with a board on it, a saw and nails: here he takes a hand in it.
  const trestle = (W) => {
    const b = W.batch;
    b.at(0, 0);
    for (const e of [-0.5, 0.5]) { for (const k of [-1, 1]) b.bar("grain", 0xc89a68, e, 0.72, 0, e + e * 0.12, 0, k * 0.3, 0.07); b.box("grain", 0xd8ac78, e, 0.7, 0, 0.09, 0.1, 0.6); }
    b.box("wood", 0xf0d4a4, 0.05, 0.8, 0.05, 1.7, 0.05, 0.24, 0, 0.04).box("wood", 0xe0bc88, -0.05, 0.8, -0.2, 1.5, 0.05, 0.2, 0, -0.03);
    b.frame(0.35, 0.86, 0.06, 0, 0.5, 0, () => b.box("*metal", 0xc8d0d4, 0, 0, 0, 0.55, 0.012, 0.13).box("grain", 0x7a4a2c, -0.34, 0, 0, 0.14, 0.03, 0.12));
    b.frame(-0.4, 0.87, 0, 0, -0.7, 0, () => b.box("grain", 0xb8824c, 0, 0, 0, 0.32, 0.03, 0.035).box("*metal", 0x6a7276, 0.17, -0.01, 0, 0.06, 0.055, 0.14));
    b.box("wood", 0xb8895a, 0.78, 0, 0.42, 0.42, 0.2, 0.26).box("*metal", 0x8a9296, 0.78, 0.17, 0.42, 0.36, 0.03, 0.2);
  };

  // Where he and the others can stand around it: before every free side, and for a frame all around.
  function stands(r, sides) {
    const list = [];
    for (const { side, flat, line, out, a, b } of sides) for (const u of steps(a + 0.6, b - 0.6, 1.3)) for (const o of [0.75, 1.5]) { const [x, z] = flat ? [u, line + out * o] : [line + out * o, u]; list.push({ x, z, look: { x: flat ? x : line - out, z: flat ? line - out : z }, side }); }
    void r;
    return list;
  }
  // Called whenever the yard has been laid out.
  function enter() {
    leave();
    const site = s.site, W = g.world.place?.W;
    if (!site || s.zone || !W) return;
    const { id, to } = site, from = levelOf(s, id), room = roomy(id, to), r = room ? roomOf(id, to) : LEAN[id] ? SHEDS[id] : id === "fence" ? [GATES.path.x - 1.6, GATES.path.z - 1.4, GATES.path.x + 1.6, GATES.path.z] : id === "mast" ? [2, -4.1, 4.4, -4] : ground(id, to).r;
    const house = W.houses.find((h) => h.id === "manor"), sides = room ? openSides(s, id, r) : [["s", true, r[3], 1, r[0], r[2]], ["e", false, r[2], 1, r[1], r[3]], ["n", true, r[1], -1, r[0], r[2]], ["w", false, r[0], -1, r[1], r[3]]].map(([side, flat, line, out, a, b]) => ({ side, flat, line, out, a, b }));
    now = { id, to, from, r, room, p: -1, n: 0, wall: -1, heaps: [], places: stands(r, sides), lines: room && house ? house.lines.filter((l) => l.fresh) : [], top: room ? house?.tops.find((t) => t.name.startsWith("roof:" + id + ":")) : null };
    if (now.top) now.top.wait = true;
    // No door hangs in a wall that is not there yet.
    for (const d of W.doors) if (now.lines.some((l) => l.id === d.part)) for (const l of d.leaves) l.g.visible = false;
    // The frame: everything at once, and so many of its pieces are shown.
    const list = (now.list = frameOf(id, to, s.estate)), mesh = (now.mesh = new T.InstancedMesh(box, wood, list.length));
    list.forEach((o, i) => { mesh.setMatrixAt(i, m4.compose(v.set(...o.at), o.q || q0.identity(), sz.set(...o.size))); mesh.setColorAt(i, tint.setHex(o.c[i % o.c.length])); });
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    mesh.count = 0;
    scene.add(mesh);
    if (room && sides.length) { now.stand = draw((W2) => drawStand(W2, sides, ground(id, to).high)); scene.add(now.stand); }
    // Over it hangs how long it still takes: over the middle of a room, else over the trestle, see toil.js. hand: before its walls he
    // can take a hand in it as well.
    if (room || LEAN[id] || id === "farm" || id === "mine") { now.plate = { x: (r[0] + r[2]) / 2, z: (r[1] + r[3]) / 2, high: room ? 3.3 : 2.4 }; now.hand = { t: "site", x: 0, z: 0, l: 0, rot: 0, r: 0.3, name: "Стройка" }; }
    // The roof is cut where another wing has its own.
    const e = plan(s), wide = (side) => (sides.some((q) => q.side === side) ? 0.62 : 0.02);
    now.cut = [r[0] - wide("w"), r[1] - wide("n"), r[2] + wide("e"), r[3] + wide("s")];
    now.high = [H - 0.3, id === "house" ? [0, 5.6, 5.9, 9.4][to] : ground(id, to).high + 0.2];
    void e;
    place(site, W);
    set(part(s), true);
  }
  // The trestle and the heaps stand where nobody has to pass: outside, not before a door, where he gets to, and so that nothing is
  // cut off by them.
  function place(site, W) {
    const { world } = g, cost = g.cost(site.id, site.to), kinds = [...new Set(Object.keys(cost).map((k) => KIND[k]).filter(Boolean))].slice(0, 3), taken = [];
    const doors = [...W.doors.map((d) => ({ x: d.x, z: d.z, r: d.w / 2 + 0.9 })), ...world.openings.map((o) => ({ x: o.x, z: o.z, r: 1.3 }))], court = [0.5, 2.5];
    const e = plan(s), full = [...Object.keys(WINGS).filter((k) => k === "house" || e[k]).map((k) => WINGS[k]), ...passages(e, site.id).map((k) => PASSAGES[k]), PORT, ...(e.kitchen ? [TERRACE] : []), VERANDA, ...[nookOf(s)].filter(Boolean)];
    // Two of them lie side by side, or he goes through between them.
    const apart = (x, z) => taken.every((q) => { const d = Math.hypot(q.x - x, q.z - z); return d > 2.05 || (d > 1.1 && d < 1.2); });
    const ways = (x, z, far) => !full.some((q) => inside(x, z, q, 0.3)) && !world.blocked(x, z, far, "hero") && !doors.some((d) => Math.hypot(d.x - x, d.z - z) < d.r) && apart(x, z) && Math.hypot(s.x - x, s.z - z) > 1 && Math.hypot(ARRIVE[0] - x, ARRIVE[1] - z) > 1.6;
    const rows = (...far) => {
      const spots = [];
      for (const { side, flat, line, out, a, b } of [...new Set(now.places)].length ? sidesOf(now) : []) for (const o of far) for (const u of steps(a, b, 0.7)) { const [x, z] = flat ? [u, line + out * o] : [line + out * o, u]; spots.push({ x, z, rot: flat ? 0 : P / 2, far: Math.hypot(x - court[0], z - court[1]) + o * 0.6, side }); }
      return spots.sort((p, q) => p.far - q.far);
    };
    // Whether he can walk all around it. Asked once for every place.
    const around = (q) => (q.round ??= !world.blocked(q.x, q.z, 0.65, "hero") && Array.from({ length: 16 }, (_, i) => (i * P) / 8).every((a) => !world.blocked(q.x + Math.sin(a) * 1.03, q.z + Math.cos(a) * 1.03, 0.5, "hero")));
    const spots = rows(1.9, 2.5, 3.2), beyond = rows(4, 4.8), far = rows(5.6, 6.4), beside = () => taken.flatMap((q) => [[1.12, 0], [-1.12, 0], [0, 1.12], [0, -1.12]].map(([u, v]) => ({ x: q.x + u, z: q.z + v, rot: q.rot })));
    for (const k of ["work", ...kinds, "sacks"]) {
      // Best where he can walk all around it: next to what lies there already, along the wall, or further out. Only if there is no such place it
      // stands closer to something.
      const fits = (list, room) => list.find((q) => ways(q.x, q.z, room || 0.65) && (room || around(q)) && world.joined({ x: ARRIVE[0], z: ARRIVE[1] }, q, "hero") && world.lost({ x: q.x, z: q.z, r: 0.6 }, "hero") < 60);
      const at = fits(beside()) || fits(spots) || fits(beyond) || fits(far) || fits(spots, k === "work" ? 0.75 : 0.7) || (k === "work" ? spots.find((q) => ways(q.x, q.z, 0.4)) : null);
      if (at) taken.push({ ...at, k });
    }
    for (const { k, ...at } of taken) {
      if (k === "work") { const body = draw(trestle); now.work = world.add("site", at.x, at.z, at.rot, { body, r: 0.5, name: "Стройка" }); }
      else { const h = { k, x: at.x, z: at.z, rot: at.rot, n: -1, g: new T.Group() }; h.o = world.add("heap", at.x, at.z, at.rot, { body: h.g, r: 0.55 }); now.heaps.push(h); }
    }
    world.changed();
  }
  const sidesOf = (w) => { const seen = new Map(); for (const p of w.places) { const flat = p.side === "n" || p.side === "s", k = p.side, u = flat ? p.x : p.z, q = seen.get(k) || { side: k, flat, line: { n: w.r[1], s: w.r[3], w: w.r[0], e: w.r[2] }[k], out: k === "s" || k === "e" ? 1 : -1, a: u, b: u }; q.a = Math.min(q.a, u); q.b = Math.max(q.b, u); seen.set(k, q); } return [...seen.values()]; };

  // p: how far everything is. at once: without dust and noise.
  function set(p, silent) {
    const w = now, q = stateAt(w.id, w.to, w.from, p, w.list.length);
    w.p = p;
    if (q.wall !== w.wall) {
      const up = w.wall >= 0 && !silent;
      w.wall = q.wall;
      for (const l of w.lines) { l.top = q.wall; if (silent) l.now = Math.min(l.now, q.wall) - 0.001; }
      if (up) dust(w.places[Math.floor(Math.random() * w.places.length)] || w.r, Math.min(2.5, q.wall), BRICK);
    }
    if (q.pieces !== w.n) {
      const up = q.pieces > w.n && !silent;
      w.n = w.mesh.count = q.pieces;
      const o = w.list[q.pieces - 1];
      if (up && o) dust({ x: o.at[0], z: o.at[2] }, o.at[1], o.c, true);
    }
    w.mesh.visible = w.n > 0;
    if (w.top) { w.top.wait = !q.roof; w.roof = q.roof; }
    const n = p >= 1 ? 0 : Math.max(1, Math.ceil((1 - p) * 3));
    for (const h of w.heaps) if (h.n !== n) { h.n = n; for (const m of [...h.g.children]) { m.removeFromParent(); m.traverse((c) => c.isMesh && !c.userData.shared && c.geometry.dispose()); } h.g.add(draw(HEAPS[h.k], n)); }
  }
  function dust(at, y, c, knock) {
    const loud = g.near(at);
    if (loud <= 0) return;
    g.burst(at.x, y, at.z, c, 6, 0.9, 0.08);
    g.puff(at.x, y * 0.8 + 0.2, at.z, 0xe2d6bc, 3, 0.8);
    g.play(knock ? "nail" : "build", loud * 0.7);
  }
  // In every picture. grows: something else cuts the picture just now, see growth.js.
  let slow = 0;
  function update(dt, grows) {
    if (!now) return;
    if ((slow -= dt) < 0) { slow = 0.4; const p = part(s); if (p !== now.p) set(p); }
    if (grows) return;
    if (now.roof > 0 && now.roof < 1) { U.rise.value.set(...now.cut); U.lift.value = now.high[0] + (now.high[1] - now.high[0]) * ease(now.roof); U.heat.value = 0; }
    else if (U.rise.value.w || U.rise.value.x) { U.rise.value.set(0, 0, 0, 0); U.lift.value = 99; }
  }
  return {
    enter, leave, update,
    // What is set up on the first day, and the scaffolding while it goes up.
    things: () => (now ? [now.work, ...now.heaps.map((h) => h.o)].filter(Boolean) : []),
    rise(k) { if (now?.stand) { now.stand.visible = k > 0.01; now.stand.scale.y = Math.max(0.01, k); } },
    get plate() { return now?.plate || now?.work || null; },
    // Before its walls, not inside: there he would grip it instead of what stands there.
    get hands() {
      const q = now?.hand, r = now?.r;
      if (!q || inside(s.x, s.z, r, -0.05)) return [];
      q.x = Math.max(r[0], Math.min(r[2], s.x));
      q.z = Math.max(r[1], Math.min(r[3], s.z));
      return Math.hypot(q.x - s.x, q.z - s.z) < 1.4 ? [q] : [];
    },
    get on() { return !!now; }, get work() { return now?.work || null; }, get heaps() { return now?.heaps || []; }, get state() { return now; },
    // Where somebody can stand and hammer.
    places: () => (now ? now.places : []),
  };
}
