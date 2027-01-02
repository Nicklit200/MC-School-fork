// Whatever he has with him is seen on him. In his right hand he holds the first thing he fights with (that one game.js puts there itself), in the
// left one the next that one hand can carry, see grips() in inhand.js. All the rest hangs on him until he takes it: an axe and a bat on both sides
// of his belt, a spear or a pick on his back, a pistol in the holster on his thigh, a submachine gun before his chest, a rifle behind his shoulder,
// bandages in a pouch on the belt, the knife in front on it. No two things hang in the same place: two rifles cross on his back. kitOut(): new
// things, when he changes them. reveal(): in every frame, what is in his hands right now.
import * as T from "three";
import { Cage, bent } from "./heldtools.js";
import { ITEMS } from "./data.js";
import { HANDS, fitted, grips, kindOf, sizeOf, wields } from "./inhand.js";
import { M, dispose, item, small as simple } from "./models.js";
import { looks, read } from "./gunmods.js";
import { HOLD } from "./gunmoves.js";

const { PI: P, max, min } = Math;
const ON_BACK = ["spear", "fork", "pick", "titanpick", "sledge", "chainsaw", "cutter"], BLADES = ["machete", "sabre"], THIGH = ["pistol", "zipgun"], CHEST = ["smg"];
// How far his front and his back reach with this on: what hangs there lies on it.
const FRONT = { jacket: 0.158, flightjacket: 0.162, vest: 0.205, armor: 0.2, titanarmor: 0.2, suit: 0.215, cloak: 0.172, leather: 0.162, platevest: 0.222, platecarrier: 0.222 }, BEHIND = { jacket: 0.15, flightjacket: 0.152, vest: 0.17, armor: 0.18, titanarmor: 0.19, suit: 0.19, cloak: 0.212, leather: 0.15, platevest: 0.196, platecarrier: 0.214 };
// What hangs on him has the size it has in his hand, see SIZE in inhand.js, and what is long a little less, or it would hide him.
const SMALL = { thigh: 1, chest: 0.84, rear: 1, back: 0.9, belt: 0.96, knife: 0.9 };
const LEATHER = 0x3c2a1e, EDGE = 0x5a4130, DARK = 0x241b16, STEEL = 0x9aa6ac, CANVAS = 0x8c8a6c;
const solid = (c, at) => {
  const g = new T.BufferGeometry();
  for (const [name, l] of [["position", c.at], ["normal", c.to], ["color", c.tint]]) g.setAttribute(name, new T.Float32BufferAttribute(l, 3));
  g.setIndex(c.tri);
  const m = new T.Mesh(g, M.plain);
  m.receiveShadow = true;
  at.add(m);
  return m;
};
// A belt through these points.
const strap = (c, pts, w, hex) => { for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1], ring = (p) => [[p[0] - w * 0.35, p[1] - w, p[2] - w * 0.35], [p[0] + w * 0.35, p[1] - w, p[2] + w * 0.35], [p[0] + w * 0.35, p[1] + w, p[2] + w * 0.35], [p[0] - w * 0.35, p[1] + w, p[2] - w * 0.35]]; c.body([ring(a), ring(b)], hex, { ends: false }); } };

// How long a thing is above and below the hand that holds it.
const sizes = {};
function size(k, m) {
  if (sizes[k]) return sizes[k];
  const own = m || simple(k), b = new T.Box3().setFromObject(own, true);
  if (!m) dispose(own);
  return (sizes[k] = { top: b.max.y, low: b.min.y, wide: max(b.max.x - b.min.x, b.max.z - b.min.z) });
}
// A place on him: a joint of his rig, and where it is in the world while he stands with his arms down.
const HIPS = [0, 0.92, 0], TORSO = [0, 0.92, 0], LEG = [0.095, 0.89, 0];
function spot(bone, joint, [x, y, z]) { const g = new T.Group(); g.position.set(x - joint[0], y - joint[1], z - joint[2]); bone.add(g); return g; }

// Where such a thing hangs, the best place first: [what kind of place, on which side]. 1 is the side of his right hand. p: which place of his it is.
// Before his chest there is room for one, in the holsters for two, on his back for one behind each shoulder and a third one across. A gun hangs where
// the hand that shoots reaches it.
function nails(k, p) {
  const s1 = p === HANDS[0] ? 1 : -1, rear = [["back", 1], ["back", -1], ["back", 0]];
  return THIGH.includes(k) ? [["thigh", 1], ["thigh", -1], ["belt", 0]] : CHEST.includes(k) ? [["chest", 0], ...rear] : ITEMS[k].slot === "gun" ? rear : ON_BACK.includes(k) ? [["back", s1], ["back", -s1], ["back", 0]] : [["belt", s1], ["belt", -s1], ["belt", 0]];
}
// The leather for a short gun is cut after it, so that one sees what is in it: narrow around the barrel, wider from the guard on, open below for the muzzle, and its mouth is higher over the
// sights than behind the guard. Seen on his leg, the muzzle down. mouth, knee, end: where it is open above, where the guard ends, where it is open below. fore, aft, guard: how far it
// reaches over the sights, behind the barrel, behind the guard. w: half of how thick it is.
const SHELLS = { pistol: { w: 0.0262, mouth: -0.05, knee: -0.139, end: -0.222, fore: 0.0385, aft: -0.0305, guard: -0.0705 }, zipgun: { w: 0.035, mouth: -0.06, knee: -0.15, end: -0.262, fore: 0.052, aft: -0.036, guard: -0.062 } };
// light: with a lamp before the guard it is wide down to its end.
function shell(c, { w, mouth, knee, end, fore, aft, guard }, light) {
  const back = light ? guard + 0.007 : aft, k = 0.0085, ring = (y, d, a, b, lean = 0) => [[-w - d, a + k], [-w - d + k, a], [w + d - k, a], [w + d, a + k], [w + d, b - k], [w + d - k, b], [k - w - d, b], [-w - d, b - k]].map(([x, z]) => [x, y + lean * (z - a), z]);
  c.body([ring(end, -0.005, back + 0.004, fore - 0.004), ring(end + 0.014, 0, back, fore), ring(knee - 0.008, 0, back, fore), ring(knee, 0, guard, fore), ring(mouth - 0.011, 0, guard, fore, 0.36)], LEATHER, { ends: [0x0c0a09, null] });
  c.body([ring(mouth - 0.011, 0.0022, guard - 0.002, fore + 0.002, 0.36), ring(mouth, 0.0022, guard - 0.002, fore + 0.002, 0.36)], EDGE, { ends: [null, 0x0c0a09] });
  // Folded over at its foot, and a seam down the side that looks away from him.
  c.body([ring(end + 0.008, 0.0016, back - 0.0015, fore + 0.0015), ring(end + 0.019, 0.0016, back - 0.0015, fore + 0.0015)], EDGE, { ends: false });
}
// Whatever hangs on the belt would stand in the way of a holster below it: then it goes to the other side.
const inWay = ([where, side], taken) => taken.includes((where === "belt" ? "thigh," : where === "thigh" ? "belt," : "-") + side);
// On which side: see above, 0 is the middle. look: a gun with what is on it. Returns the thing that is shown or hidden. Its userData: on: what stays on him without it, the leather
// and the strap, place and side: where, for the hand that gets it from there, see gunhold.js, low, top: how long it is below and above the place where he holds it.
function hang(rig, k, [where, s1], { body, back }, look = k) {
  const it = ITEMS[k], holder = new T.Group(), m = simple(look, holder), whole = size(THIGH.includes(k) ? k : look, look === k || !THIGH.includes(k) ? m : null), place = where === "back" && it.slot === "gun" ? "rear" : where, u = SMALL[place] * sizeOf(k), top = whole.top * u, low = whole.low * u, front = FRONT[body] || 0.145, rear = BEHIND[body] || 0.135;
  let g;
  m.scale.multiplyScalar(u);
  if (place === "thigh") {
    g = spot(rig.legs[s1 > 0 ? 1 : 0].up, [s1 * LEG[0], LEG[1], 0], [s1 * 0.226, 0.87, 0.004]);
    // Muzzle down, the grip looks out behind.
    m.rotation.x = P; m.position.y = 0.012;
    const c = new Cage(), box = (y, x, a, b) => [[-x, y, a], [x, y, a], [x, y, b], [-x, y, b]];
    shell(c, SHELLS[k], read(look).mods.includes("laser"));
    // A plate on his leg that carries it, one belt up to the other one, and two around his leg.
    c.body([box(-0.19, 0.004, -0.046, 0.036), box(-0.03, 0.004, -0.052, 0.04), box(-0.016, 0.004, -0.04, 0.03)].map((r) => r.map(([x, y, z]) => [x - s1 * 0.032, y, z])), DARK);
    c.body([box(-0.03, 0.006, -0.02, 0.02), box(0.085, 0.006, -0.02, 0.02)].map((r) => r.map(([x, y, z]) => [x - s1 * 0.03, y, z])), DARK);
    const ring = (y) => Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * 2 * P; return [-s1 * 0.131 + Math.sin(a) * 0.1, y, Math.cos(a) * 0.108]; });
    for (const y of [-0.178, -0.072]) { c.body([ring(y - 0.011), ring(y + 0.011)], DARK, { ends: false }); c.body([box(y - 0.009, 0.011, 0.104, 0.111), box(y + 0.009, 0.011, 0.104, 0.111)].map((r) => r.map(([x, h, z]) => [x - s1 * 0.131, h, z])), STEEL); }
    solid(c, g);
  } else if (place === "chest" || place === "rear") {
    const long = top - low;
    if (place === "chest") {
      g = spot(rig.torso, TORSO, [0.0, 1.15, front + 0.042]);
      // Across his belly, the muzzle down to his side.
      m.setRotationFromMatrix(new T.Matrix4().makeBasis(new T.Vector3(0, 0, 1), new T.Vector3(-0.8, -0.6, 0), new T.Vector3(0.6, -0.8, 0)));
      m.position.set(0.8, 0.6, 0).multiplyScalar((top + low) / 2);
      const c = new Cage(), e = long * 0.42, z = -0.03;
      strap(c, [[0.8 * e, 0.6 * e, z], [0.118, 0.33, -front * 0.75], [0.1, 0.355, -front - 0.06], [0.06, 0.25, -front - rear - 0.06], [-0.08, 0.05, -front - rear - 0.058], [-0.19, -0.07, -front - 0.05], [-0.19, -0.1, -front * 0.5], [-0.8 * e, -0.6 * e, z]], 0.013, DARK);
      g.userData.strap = solid(c, g);
    } else {
      // The stock stands above his shoulder, the muzzle looks down: so his hand finds the grip over it. With a backpack it hangs beside that, without one across
      // his back, and two of them cross.
      const low1 = [0.3, 1.47, -rear - 0.1], flat = [0.1, 1.44, -rear - 0.05 - (s1 > 0 ? 0 : s1 ? 0.06 : 0.12)], [x, y, z] = back && s1 ? low1 : flat, grip = HOLD[k]?.grip || [0, 0], lean = back ? (s1 ? 0.05 * s1 : -1.1) : 0.62 * s1;
      g = spot(rig.torso, TORSO, [back && !s1 ? -0.34 : x * (s1 || 1), back && !s1 ? 1.28 : y + (k === "minigun" ? 0.12 : 0), back && !s1 ? -rear - 0.42 : z]);
      const down = new T.Vector3(-Math.sin(lean), -Math.cos(lean), 0), belly = back && s1 ? new T.Vector3(0, 0, -1) : new T.Vector3(Math.cos(lean), -Math.sin(lean), 0).multiplyScalar(s1 || 1);
      m.setRotationFromMatrix(new T.Matrix4().makeBasis(new T.Vector3().crossVectors(down, belly), down, belly));
      m.position.set(0, grip[0], grip[1]).multiplyScalar(-u).applyQuaternion(m.quaternion);
      if (!back && s1) { const c = new Cage(), q = (x1, y1, z1) => [x1 * -s1 - g.position.x, y1 + 0.33 - g.position.y, z1 - rear - 0.045 - g.position.z]; strap(c, [q(-0.12, 0.2, 0.02), q(-0.105, 0.245, rear + 0.05), q(-0.09, 0.2, rear + 0.1), q(-0.02, 0.08, rear + front + 0.05), q(0.1, -0.1, rear + front + 0.03), q(0.175, -0.2, rear + 0.05), q(0.15, -0.22, 0.02)], 0.013, DARK); g.userData.strap = solid(c, g); }
    }
  } else if (place === "back") {
    // Upright behind his shoulder: what is broad on it stands above it.
    const high = min(1.74 - top, 1.02 - low);
    g = spot(rig.torso, TORSO, [s1 * (back ? 0.235 : 0.11), high, -rear - (back ? (s1 ? 0.09 : 0.4) : 0.05)]);
    g.rotation.z = s1 ? s1 * (back ? -0.03 : 0.1) : 0.42;
    m.rotation.y = back ? 0 : P / 2;
  } else {
    // On the belt beside his hip. A blade hangs with its tip down, everything else by its head.
    // The third one hangs behind his hip.
    const flip = BLADES.includes(k) || THIGH.includes(k);
    g = spot(rig.hips, HIPS, [s1 ? s1 * (body ? 0.232 : 0.212) : 0.13, flip ? 0.985 : max(0.16 - low, 1.045 - top), s1 ? -0.01 : -(body ? 0.19 : 0.165)]);
    if (flip) m.rotation.x = P + 0.14; else { m.rotation.x = 0.05; g.rotation.z = s1 * 0.05; }
    const c = new Cage(), y = flip ? -0.03 : 1.0 - g.position.y - 0.92, ring = (h) => [[-0.034, h, -0.034], [0.034, h, -0.034], [0.034, h, 0.034], [-0.034, h, 0.034]];
    c.body([ring(y - 0.014), ring(y + 0.014)], DARK, { ends: false });
    solid(c, g);
  }
  g.add(holder);
  // Nobody misses the shadow of what hangs on him, and it would be drawn twice.
  g.traverse((o) => { if (o.isMesh) o.castShadow = false; });
  Object.assign(holder.userData, { on: g, thing: m, place: place === "rear" ? (back && s1 ? "side" : "back") : place, side: s1, low: whole.low, top: whole.top });
  return holder;
}
// His knife in its sheath, in front on the belt.
function sheath(rig, body, k) {
  const g = spot(rig.hips, HIPS, [0.112, 0.962, (body ? 0.135 : 0.112) + 0.02]), c = new Cage(), m = item(k).mesh(g), box = (y, x, z) => [[-x, y, -z], [x, y, -z], [x, y, z], [-x, y, z]];
  m.scale.multiplyScalar(SMALL.knife * sizeOf(k)); m.rotation.set(P, P / 2, 0);
  c.body([box(-0.325, 0.014, 0.01), box(-0.28, 0.036, 0.015), box(-0.055, 0.044, 0.018)], LEATHER);
  c.body([box(-0.085, 0.046, 0.02), box(-0.055, 0.046, 0.02)], STEEL);
  solid(c, g);
  g.rotation.set(-0.06, 0.35, 0.22);
  // For the hand that draws it, see hang().
  Object.assign(g.userData, { thing: m, place: "belt", side: 1, low: -0.1, top: 0.3 });
  return g;
}
// What heals him has a pouch of its own, and a second thing of that kind one beside it.
function pouch(rig, body, n) {
  const g = spot(rig.hips, HIPS, [-0.1 + n * 0.108, 0.962, (body ? 0.15 : 0.115) + 0.034]), c = new Cage(), box = (y, x, z) => [[-x, y, -z], [x, y, -z], [x, y, z], [-x, y, z]];
  c.body([box(-0.055, 0.045, 0.026), box(-0.045, 0.05, 0.03), box(0.03, 0.05, 0.03), box(0.042, 0.046, 0.026)], CANVAS);
  c.body([box(0.008, 0.0525, 0.0325), box(0.046, 0.05, 0.03)], 0x787658);
  for (const [w, h] of [[0.02, 0.0065], [0.0065, 0.02]]) c.facet([[-w, -0.022 - h, 0.0312], [w, -0.022 - h, 0.0312], [w, -0.022 + h, 0.0312], [-w, -0.022 + h, 0.0312]], 0xc2281e, [0, 0, 0]);
  solid(c, g);
  g.rotation.y = n ? 0 : -0.3;
  return g;
}
// What is no weapon lies in his fist, or hangs small on his belt when his fist is taken: everything as large as something one can carry so.
function small(at, k, most) {
  const g = new T.Group(), m = item(k).mesh(g), b = new T.Box3().setFromObject(g, true), q = b.getSize(new T.Vector3()), n = b.getCenter(new T.Vector3()), u = min(1, most / max(q.x, q.y, q.z));
  m.position.sub(n); g.scale.setScalar(u);
  at.add(g);
  return g;
}
function inFist(at, k) { const g = small(at, k, 0.2); g.position.set(0, -0.02, 0.05); g.rotation.x = P / 2; return g; }
function onBelt(rig, body, k, n) { const g = spot(rig.hips, HIPS, [-0.19 + n * 0.1, 0.945, (body ? 0.1 : 0.07) + n * 0.03]); small(g, k, 0.17); g.rotation.y = -0.9; return g; }
export { wields };
// Everything new: whenever he has changed what he has on him, or himself.
export function kitOut(rig, { gear }) {
  const now = [gear.weapon && looks(gear.weapon), gear.quick && looks(gear.quick), gear.gun && looks(gear.gun), gear.knife?.k, gear.body?.k, !!gear.back].join();
  if (rig.kit?.now === now) {
    // Two of the same kind have changed their places: each of them goes on hanging where it does.
    for (const o of rig.kit.list) if (o.of && gear[o.slot] !== o.of) o.slot = HANDS.find((p) => gear[p] === o.of) || o.slot;
    return;
  }
  // What hangs on him already stays where it is, also when two things have changed their places: or it would jump from one shoulder to the other before his hand gets there.
  const was = new Map((rig.kit?.list || []).filter((o) => o.at).map((o) => [o.look, o.at]));
  for (const o of rig.kit?.list || []) for (const g of [o.hand, o.stays || o.away]) if (g) { g.removeFromParent(); dispose(g); }
  const on = { body: gear.body?.k, back: !!gear.back }, list = [], taken = [], { knife } = gear;
  if (!rig.other) { rig.other = new T.Group(); rig.other.position.set(0, -0.03, 0.03); rig.arms[0].hand.add(rig.other); }
  let pouches = 0, little = 0;
  // What his hands do not hold anyway hangs where one sees it best, and they come last.
  const { right, left } = grips(gear), busy = (p) => p === right || p === left;
  // A nail that somebody else of them has already.
  const kept = (v, me) => HANDS.some((p) => gear[p] && looks(gear[p]) !== me.look && was.get(looks(gear[p]))?.join() === v.join());
  for (const slot of [...HANDS].sort((a, b) => busy(a) - busy(b))) {
    const k = gear[slot]?.k, kind = kindOf(k), o = { slot, k, of: gear[slot], look: k && looks(gear[slot]) };
    if (!k) continue;
    if (kind === "cure") o.away = pouch(rig, on.body, pouches++);
    else if (kind === "weapon" || kind === "gun" || ON_BACK.includes(k)) {
      const all = nails(k, slot), free = (v) => !taken.includes(v.join()) && !inWay(v, taken), at = all.find((v) => v.join() === was.get(o.look)?.join() && free(v)) || all.find((v) => free(v) && !kept(v, o)) || all.find(free) || all.at(-1);
      o.at = at;
      taken.push(at.join());
      o.away = hang(rig, k, at, on, looks(gear[slot]));
      o.stays = o.away.userData.on;
    } else o.away = onBelt(rig, on.body, k, little++);
    if (kind === "weapon") { o.hand = new T.Group(); fitted(item(k).mesh(o.hand), k); rig.other.add(o.hand); } else if (kind !== "gun" && kind !== "cure") o.hand = inFist(rig.other, k);
    list.push(o);
  }
  if (knife) list.push({ slot: "knife", k: knife.k, away: sheath(rig, on.body, knife.k) });
  rig.kit = { now, list };
}
// right: what is in his right hand, as the place it is from, or as the thing itself. left: the place whose thing his left hand holds, if it is free
// for that. calm: how much he stands at ease, from 0 to 1. Returns what he has in his left hand.
export function reveal(rig, right, left = "", calm = 0) {
  const list = rig.kit?.list || [], main = list.find((o) => o.slot === right) || list.find((o) => o.k === right);
  let other = "";
  for (const o of list) {
    const held = o !== main && o.slot === left && !!o.hand;
    if (o.hand) { o.hand.visible = held; if (held) { other = o.k; if (wields(o.k)) o.hand.rotation.set(P / 2 - 0.25 + calm * 1.2, 0, calm * 0.42); } }
    if (o.away) o.away.visible = o !== main && !held;
  }
  return other;
}
