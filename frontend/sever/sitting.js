// He sits down: on a chair at the table, on the sofa, on the log by the fire. The hand shows a chair, he goes there by himself, turns round
// and sits down softly, and the first touch of the stick brings him to his feet again. Where one can sit and what it is good for: seats.js.
// sit() is how anybody sits there, for those at home who come and sit down beside him as well, see life.js.
import * as T from "three";
import { picture } from "./bunk.js";
import { drawPack } from "./flare.js";
import { ITEMS } from "./data.js";
import { garment, grip } from "./people3d.js";
import { CALM, TASTE, restOf, spots } from "./seats.js";

const { abs, acos, asin, atan2, cos, exp, floor, hypot, max, min, sign, sin, sqrt, PI: P } = Math;
const clamp = (v, a = 0, b = 1) => max(a, min(b, v)), ease = (u) => { const v = clamp(u); return v * v * (3 - 2 * v); }, mix = (a, b, k) => a + (b - a) * k, round = (a) => atan2(sin(a), cos(a));

// ---------- how somebody sits ----------
// From the hip to the knee and from there to the sole, as in people3d.js. HIP: so high over the seat is the joint of his hips.
const THIGH = 0.43, SHIN = 0.46, HIP = 0.125;
// One leg, its sole on a point of the floor: x to his left, z before him, as he sees it who sits there.
function foot(r, i, x, y, z, k) {
  const s = i ? 1 : -1, { up, low } = r.legs[i], h = r.hips.position, X = x - s * 0.095, Y = y - (h.y - 0.03), Z = z - h.z;
  const v = acos(clamp((X * X + Y * Y + Z * Z - THIGH * THIGH - SHIN * SHIN) / (2 * THIGH * SHIN), -1, 1)), out = s * 0.16, l = THIGH + SHIN * cos(v), back = SHIN * sin(v), side = asin(clamp((X + back * sin(out)) / (l * cos(out)), -1, 1)), swing = atan2(Z, Y) - atan2(-l * sin(side) * sin(out) - back * cos(out), -l * cos(side));
  up.rotation.x = mix(up.rotation.x, atan2(sin(swing), cos(swing)), k); up.rotation.y = mix(up.rotation.y, out, k); up.rotation.z = mix(up.rotation.z, side, k);
  low.rotation.x = mix(low.rotation.x, v, k);
}
// What he does while he sits there: for so many seconds he leans back, rests his chin on his hand, looks about, and in between he just sits.
const SPELL = 7.5, KINDS = ["rest", "back", "rest", "chin", "look"];
function mood(q, t, seed) {
  const n = floor(t / SPELL), u = (t / SPELL - n) * SPELL, v = abs(sin((n + 1) * 12.9898 + seed * 78.233) * 43758.5453) % 1, k = ease(u / 1.3) * (1 - ease((u - SPELL + 1.3) / 1.3));
  let what = n ? KINDS[floor(v * KINDS.length)] : "rest";
  if ((what === "back" && !q.back) || (what === "chin" && q.high)) what = "look";
  return [what, k, v];
}
// r: a figure, q: the place, t: how long he has been sitting, k: from 0 to 1, how far he is down, seed: everybody has times of his own.
export function sit(r, q, t, k, seed = 0) {
  if (k <= 0) return;
  const size = r.g.scale.y || 1, seat = q.y / size - (q.soft ? 0.035 : 0), high = seat + HIP, breath = sin(t * 1.5 + seed), [what, w, v] = mood(q, t, seed), at = q.top ? q.top / size : 0;
  // How far he bends forward: to the table, or back against what is behind him.
  let lean = at ? 0.1 + max(0, q.edge / size - 0.2) * 0.9 : q.soft ? -0.2 : q.back ? -0.05 : 0.09, twist = 0, nod = at ? 0.04 : 0.02, turn = sin(t * 0.31 + seed * 3) * 0.34 + sin(t * 0.83 + seed) * 0.1, tilt = 0;
  if (what === "back") { lean = mix(lean, q.soft ? -0.34 : -0.17, w); nod = mix(nod, 0.02, w); }
  if (what === "chin") { lean = mix(lean, at ? 0.26 : 0.46, w); nod = mix(nod, at ? 0.02 : -0.1, w); turn *= 1 - w * 0.75; tilt = 0.1 * w; }
  if (what === "look") { const way = v > 0.55 ? 1 : -1; turn = mix(turn, way * 0.72, w); twist = way * 0.16 * w; nod = mix(nod, -0.04, w); }
  r.hips.position.y = mix(r.hips.position.y, high, k); r.hips.position.x = mix(r.hips.position.x, 0, k); r.hips.position.z = mix(r.hips.position.z, q.soft ? -0.06 : -0.02, k);
  r.hips.rotation.z = mix(r.hips.rotation.z, 0, k);
  r.torso.rotation.set(mix(r.torso.rotation.x, lean - breath * 0.012, k), mix(r.torso.rotation.y, twist, k), mix(r.torso.rotation.z, 0, k));
  r.head.rotation.set(mix(r.head.rotation.x, nod - lean * 0.55 + breath * 0.01, k), mix(r.head.rotation.y, turn, k), mix(r.head.rotation.z, tilt - turn * 0.06, k));
  // His shins stand upright, on a low seat they reach a little further out. On a high stool his feet are on its ring.
  const reach = q.high ? 0.24 : THIGH * sqrt(max(0.1, 1 - ((high - 0.03 - SHIN) / THIGH) ** 2)) + r.hips.position.z + (q.soft ? 0.12 : 0.02), still = what === "back" ? w : 0;
  if (r.arms[0]?.hand) for (const i of [0, 1]) foot(r, i, (i ? 1 : -1) * (q.high ? 0.09 : 0.13 + still * 0.03), q.high ? q.high / size : 0, reach + (i ? 0.05 : -0.03) + still * (i ? 0.14 : 0.06), k);
  else for (const { up, low } of r.legs) { up.rotation.x = mix(up.rotation.x, -1.45, k); low.rotation.x = mix(low.rotation.x, 1.45, k); }
  if (!r.arms[0]?.hand) { for (const [i, { up, low }] of r.arms.entries()) { up.rotation.set(mix(up.rotation.x, at ? -0.85 : -0.55, k), 0, mix(up.rotation.z, (i ? 1 : -1) * 0.12, k)); low.rotation.set(mix(low.rotation.x, at ? -0.95 : -0.75, k), 0, 0); } return; }
  r.fists?.(false, false);
  // Where his hands lie: on the table, on his thighs, in his lap, one under his chin.
  const far = at ? min(0.46, q.edge / size + 0.19) : 0, knees = high + 0.085;
  for (const i of [0, 1]) {
    const s = i ? 1 : -1;
    let x = s * (at ? 0.13 : 0.14), y = at ? at + 0.032 : knees, z = at ? far + (i ? 0.03 : 0) : 0.25, along = [-s * 0.8, 0, 0.6], flat = 0.34;
    // Leaning back he draws them to the edge of the table, or lays them in his lap.
    if (what === "back") { x = mix(x, s * (at ? 0.15 : 0.055), w); if (at) z = mix(z, far - 0.08, w); else { y = mix(y, high + 0.15, w); z = mix(z, 0.17, w); } }
    if (what === "chin" && i) {
      // His chin lies in it: that is where it has to be, however he sits.
      const c = lean * k, cy = high + cos(c) * 0.6 - 0.055, cz = r.hips.position.z + sin(c) * 0.6 + 0.16;
      x = mix(x, 0.05, w); y = mix(y, cy, w); z = mix(z, cz, w); along = [mix(along[0], -0.5, w), mix(0, -0.2, w), mix(0.6, 0.8, w)]; flat = mix(flat, 0, w);
    } else if (what === "chin" && !at) { x = mix(x, 0.02, w); z = mix(z, 0.3, w); }
    grip(r, i, [x, y, z], along, k);
    r.arms[i].hand.rotation.x = mix(r.arms[i].hand.rotation.x, flat, k);
  }
}

// ---------- the hero ----------
// How long it takes him to sit down and to get up, and how much nearer the camera comes. From how far the hand shows a seat: a sofa is seen
// from across the rug.
const DOWN = 0.62, UP = 0.24, NEAR = 0.84, REACH = 1.55, reach = (q) => (q.soft ? REACH : 1.2);
// Nobody leans back with a backpack on. Where he puts it down, as he sees it: beside him, before that side of the seat, or behind it.
const BESIDE = [[0.47, 0.14], [-0.47, 0.14], [0.42, 0.6], [-0.42, 0.6], [0.47, 0.32], [-0.47, 0.32], [0.22, -0.56], [-0.22, -0.56]], packs = new Map();
// The one he wears, as it stands on the floor and looks along +z: its bottom at the height of the ground.
function packOf(k) {
  if (packs.has(k)) return packs.get(k);
  const m = garment(k)?.children[0], g = new T.Group();
  if (!m) return picture((b) => drawPack(b, k), 3);
  const q = new T.Box3().setFromBufferAttribute(m.geometry.attributes.position);
  m.geometry.translate(-(q.min.x + q.max.x) / 2, -q.min.y, -(q.min.z + q.max.z) / 2);
  m.rotation.y = P; m.castShadow = m.receiveShadow = true;
  packs.set(k, g.add(m));
  return g;
}
// g: what the game lends him. walk(p): he goes there by himself, way(): whether he is still on it, taken(q): somebody else sits there.
export function createSitting(g) {
  const { s } = g;
  let on = null, zoom = 1, told = false;
  const far = (a, b) => hypot(a.x - b.x, a.z - b.z), home = () => !s.zone;
  const fits = (p) => !g.world.blocked(p.x, p.z, 0.25, "hero", p.l) && max(abs(p.x), abs(p.z)) < g.world.edge, open = (p, q) => !g.world.place?.parted(p, q, q.l);
  const places = () => g.world.place?.W.seats || [];
  // The nearest one he could sit down on, if there is room before it, beside it or behind it. Looked for a few times in a second.
  let best = null, looked = -9;
  function nearest() {
    if (on) return on.way === "sit" ? on.thing : null;
    if (g.clock() - looked < 0.15 && (!best || far(best, s) < reach(best) + 0.3)) return best;
    looked = g.clock();
    best = null;
    let bd = 9;
    for (const q of places()) {
      if (q.l !== (s.l || 0) || abs(q.x - s.x) > REACH || abs(q.z - s.z) > REACH) continue;
      const d = far(q, s) - cos(atan2(q.x - s.x, q.z - s.z) - g.facing) * 0.25;
      if (d < bd && far(q, s) < reach(q) && open(s, q) && !g.taken(q) && spots(q, fits, open).length) { bd = d; best = q; }
    }
    return best;
  }
  // From where he sits down: near to him, and rather from the front than over the back of it.
  const from = (q) => spots(q, fits, open).map((p) => ({ ...p, cost: p.cost + far(p, s) })).sort((a, b) => a.cost - b.cost)[0];
  // Where he gets up to: where he wants to go, or where he has come from.
  function out(q, lead) {
    const list = spots(q, fits, open), to = lead && ((p) => (p.x - q.x) * lead.x + (p.z - q.z) * lead.z);
    return to ? list.sort((a, b) => to(b) - b.cost * 0.4 - to(a) + a.cost * 0.4)[0] || on.from : list.sort((a, b) => far(a, on.from) - far(b, on.from))[0] || on.from;
  }
  // k: how far he is down. His backpack goes with him from his back to its place on the floor, and back again.
  let pack = null, laid = false;
  function unload(r, k) {
    const own = s.gear?.back?.k, at = on && on.way !== "go" && own && r.unload ? on.pack : null;
    // What hangs on his belt lies along his thigh, or it would go through the seat.
    if (k || laid) for (const o of r.kit?.list || []) if ((o.stays || o.away)?.parent === r.hips && ITEMS[o.k]?.slot === "weapon") (o.stays || o.away).rotation.x = -1.35 * k;
    laid = k > 0;
    if (!at || k < 0.4) { if (pack) pack = void pack.removeFromParent(); return void r.unload?.(false); }
    if (!pack || pack.userData.k !== own) { pack?.removeFromParent(); pack = packOf(own); pack.userData.k = own; }
    if (pack.parent !== r.g.parent) r.g.parent?.add(pack);
    r.unload(true);
    const u = ease((k - 0.4) / 0.6), { q } = on, y = r.g.position.y;
    pack.position.set(mix(s.x - sin(q.dir) * 0.24, at.x, u), y + mix(0.86, 0, u), mix(s.z - cos(q.dir) * 0.24, at.z, u));
    pack.rotation.set(-0.1 * u, q.dir + at.turn * u + P * (1 - u), at.lean * u, "YXZ");
  }
  // The first of these places where nothing stands and nobody has his feet.
  function besides(q) {
    const c = cos(q.dir), n = sin(q.dir), feet = places().filter((v) => v !== q && v.l === q.l && far(v, q) < 1.3 && g.taken(v)).map((v) => ({ x: v.x + sin(v.dir) * 0.5, z: v.z + cos(v.dir) * 0.5 }));
    for (const [u, v] of BESIDE) {
      const p = { x: q.x + u * c + v * n, z: q.z + v * c - u * n };
      if (!g.world.blocked(p.x, p.z, 0.13, "hero", q.l) && open(p, q) && !feet.some((f) => far(f, p) < 0.4)) return { ...p, turn: sign(u) * 0.35, lean: sign(u) * 0.09 };
    }
    return null;
  }
  function start(q) {
    const p = from(q);
    if (!p) return;
    on = { q, way: "go", t: 0, from: p, thing: { t: "seat", up: true, x: q.x, z: q.z, l: q.l, r: 0.3, empty: false }, seed: q.x * 1.7 + q.z * 0.9 };
    if (far(p, s) > 0.16) g.walk(p); else settle();
  }
  function settle() {
    Object.assign(on, { way: "down", t: 0, x: s.x, z: s.z, dir: g.facing, pack: on.q.back ? besides(on.q) : null });
    g.ready();
    g.play("rustle", 0.5);
  }
  function rise(lead, quick) {
    if (!on || on.way === "up") return;
    if (on.way === "go") return void (on = null);
    const p = out(on.q, lead);
    Object.assign(on, { way: "up", t: 0, x: s.x, z: s.z, dir: g.facing, to: p, long: quick ? UP * 0.7 : UP, deep: on.way === "down" ? ease((on.t / DOWN - 0.3) / 0.7) : 1, turn: lead ? atan2(lead.x, lead.z) : g.facing });
    g.play("rustle", 0.35);
  }
  return {
    nearest, rise, sit: start,
    // He sits, or is about to: his hands are free, his weapon hangs on him.
    get on() { return !!on && on.way !== "go"; }, get sits() { return on?.way === "sit"; }, get goes() { return on?.way === "go"; }, get seat() { return on && on.way !== "go" ? on.q : null; }, get pack() { return on?.way === "sit" ? on.pack : null; },
    get zoom() { return zoom; }, get since() { return on?.way === "sit" ? on.t : 0; },
    // So much health in every second, so much more of what he eats at a table, and how much less he needs meanwhile.
    get heals() { return on?.way === "sit" ? restOf(on.q, home()) : 0; }, get taste() { return on?.way === "sit" && on.q.top ? TASTE : 1; }, get need() { return on?.way === "sit" ? CALM : 1; },
    use(q) { if (on) return void rise(null); if (q && !q.up) start(q); },
    // In every step, instead of walking: true as long as his feet do not belong to the stick. lead: where it pulls him, wants: he strikes.
    hold(dt, lead, wants) {
      if (!on) return false;
      if (on.way === "go") { if (lead || wants) on = null; return false; }
      if ((lead || wants) && on.way !== "up") rise(lead);
      const { q } = on;
      on.t += dt;
      if (on.way === "down") {
        const u = on.t / DOWN, k = ease(u / 0.72);
        s.x = mix(on.x, q.x, k); s.z = mix(on.z, q.z, k);
        g.facing = on.dir + round(q.dir - on.dir) * ease(u / 0.8);
        if (u >= 1) { Object.assign(on, { way: "sit", t: 0 }); Object.assign(s, { x: q.x, z: q.z }); g.facing = q.dir; told = false; g.sat?.(q); }
      } else if (on.way === "up") {
        const u = on.t / on.long, k = ease(u);
        s.x = mix(on.x, on.to.x, k); s.z = mix(on.z, on.to.z, k);
        g.facing = on.dir + round(on.turn - on.dir) * k;
        if (u >= 1) on = null;
      }
      return true;
    },
    // Out of the saddle in a fight: whoever is hit does not stay there.
    hit() { rise(null, true); },
    // The world is another one, or he was set down somewhere else.
    drop() { on = best = null; zoom = 1; },
    step(dt) {
      // He has come to where he sits down from, or something has stopped him on the way.
      if (on?.way === "go" && !g.way()) { if (far(on.from, s) < 0.34) settle(); else on = null; }
      zoom += ((on && on.way !== "go" && on.way !== "up" ? NEAR : 1) - zoom) * min(1, dt * 2.2);
      if (abs(zoom - 1) < 0.001) zoom = 1;
    },
    // After his usual pose: how far he is down, and what he does there.
    posture(r) {
      if (!on || on.way === "go") return unload(r, 0);
      const k = on.way === "sit" ? 1 : on.way === "down" ? ease((on.t / DOWN - 0.3) / 0.7) : on.deep * (1 - ease(on.t / on.long));
      // On the way down he bends forward, as one does.
      sit(r, on.q, on.way === "sit" ? on.t : 0, k, on.seed);
      unload(r, k);
      if (on.way !== "sit") r.torso.rotation.x += sin(k * P) * 0.28;
    },
    // At a table it tastes better: he says so once.
    praise() { if (told || !on?.q.top) return false; return (told = true); },
  };
}
