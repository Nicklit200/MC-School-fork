// Whatever he has with him is seen on him. In his first hand he holds what he strikes with (that one game.js puts there itself), in the other
// hand what lies in his second place: another weapon, a tin, bandages in a pouch on his belt. What his hands let go of for a moment hangs on him
// until he takes it again: an axe and a bat on both sides of his belt, a spear or a pick on his back, a pistol in the holster on his thigh, a
// submachine gun before his chest, a rifle behind his shoulder, the knife in front on the belt. kitOut(): new things, when he changes them.
// reveal(): in every frame, what is in his hands right now.
import * as T from "three";
import { Cage, bent } from "./heldtools.js";
import { ITEMS } from "./data.js";
import { M, dispose, item } from "./models.js";
import { looks } from "./gunmods.js";

const { PI: P, max, min } = Math;
const ON_BACK = ["spear", "fork", "pick", "titanpick", "sledge", "chainsaw", "cutter"], BLADES = ["machete", "sabre"], THIGH = ["pistol", "zipgun"], CHEST = ["smg"];
// How far his front and his back reach with this on: what hangs there lies on it.
const FRONT = { jacket: 0.158, flightjacket: 0.162, vest: 0.205, armor: 0.2, titanarmor: 0.2, suit: 0.215, cloak: 0.172, leather: 0.162, platevest: 0.222, platecarrier: 0.222 }, BEHIND = { jacket: 0.15, flightjacket: 0.152, vest: 0.17, armor: 0.18, titanarmor: 0.19, suit: 0.19, cloak: 0.212, leather: 0.15, platevest: 0.196, platecarrier: 0.214 };
// Everything here is drawn larger than life, so that one knows it from above. What hangs on him is a little smaller, or it would hide him.
const SMALL = { thigh: 0.74, chest: 0.6, rear: 0.78, back: 0.9, belt: 0.84, knife: 0.5 };
const LEATHER = 0x3c2a1e, DARK = 0x241b16, STEEL = 0x9aa6ac, CANVAS = 0x8c8a6c;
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
  const own = m || item(k).mesh(), b = new T.Box3().setFromObject(own, true);
  if (!m) dispose(own);
  return (sizes[k] = { top: b.max.y, low: b.min.y, wide: max(b.max.x - b.min.x, b.max.z - b.min.z) });
}
// A place on him: a joint of his rig, and where it is in the world while he stands with his arms down.
const HIPS = [0, 0.92, 0], TORSO = [0, 0.92, 0], LEG = [0.095, 0.89, 0];
function spot(bone, joint, [x, y, z]) { const g = new T.Group(); g.position.set(x - joint[0], y - joint[1], z - joint[2]); bone.add(g); return g; }

// s1: on which side, 1 is the one of his first hand. look: a gun with what is on it. Returns the group that is shown or hidden.
function hang(rig, k, s1, { body, back }, look = k) {
  const it = ITEMS[k], holder = new T.Group(), m = item(look).mesh(holder), whole = size(THIGH.includes(k) ? k : look, look === k || !THIGH.includes(k) ? m : null), place = THIGH.includes(k) ? "thigh" : CHEST.includes(k) ? "chest" : it.slot === "gun" ? "rear" : ON_BACK.includes(k) ? "back" : "belt", u = SMALL[place], top = whole.top * u, low = whole.low * u, front = FRONT[body] || 0.145, rear = BEHIND[body] || 0.135;
  let g;
  m.scale.multiplyScalar(u);
  if (place === "thigh") {
    g = spot(rig.legs[s1 > 0 ? 1 : 0].up, [s1 * LEG[0], LEG[1], 0], [s1 * 0.226, 0.87, 0.004]);
    // Muzzle down, the grip looks out behind.
    m.rotation.x = P; m.position.y = 0.012;
    const c = new Cage(), box = (y, x, a, b) => [[-x, y, a], [x, y, a], [x, y, b], [-x, y, b]];
    c.body([box(low + 0.02 - top + 0.0, 0.028, -0.03, 0.05), box(low + 0.05 - top, 0.036, -0.045, 0.066), box(-0.07, 0.041, -0.066, 0.08), box(-0.045, 0.043, -0.06, 0.056)], LEATHER);
    c.body([box(-0.15, 0.044, -0.07, 0.083), box(-0.122, 0.044, -0.07, 0.083)], DARK, { ends: false });
    // One belt up to the other one, and one around his leg.
    c.body([box(-0.09, 0.008, -0.026, 0.026), box(0.085, 0.008, -0.022, 0.022)].map((r) => r.map(([x, y, z]) => [x - s1 * 0.03, y, z])), DARK);
    const ring = (y) => Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * 2 * P; return [-s1 * 0.131 + Math.sin(a) * 0.1, y, Math.cos(a) * 0.108]; });
    c.body([ring(-0.205), ring(-0.172)], DARK, { ends: false });
    solid(c, g);
  } else if (it.slot === "gun") {
    const long = top - low;
    if (place === "chest") {
      g = spot(rig.torso, TORSO, [0.0, 1.15, front + 0.042]);
      // Across his belly, the muzzle down to his side.
      m.setRotationFromMatrix(new T.Matrix4().makeBasis(new T.Vector3(0, 0, 1), new T.Vector3(-0.8, -0.6, 0), new T.Vector3(0.6, -0.8, 0)));
      m.position.set(0.8, 0.6, 0).multiplyScalar((top + low) / 2);
      const c = new Cage(), e = long * 0.42, z = -0.03;
      strap(c, [[0.8 * e, 0.6 * e, z], [0.118, 0.33, -front * 0.75], [0.1, 0.355, -front - 0.06], [0.06, 0.25, -front - rear - 0.06], [-0.08, 0.05, -front - rear - 0.058], [-0.19, -0.07, -front - 0.05], [-0.19, -0.1, -front * 0.5], [-0.8 * e, -0.6 * e, z]], 0.013, DARK);
      solid(c, g);
    } else {
      // Behind his shoulder, the muzzle up. With a backpack beside it.
      g = spot(rig.torso, TORSO, back ? [-0.235, 1.3, -rear - 0.1] : [0.0, 1.25, -rear - 0.045]);
      const lean = back ? 0.06 : 0.62;
      m.setRotationFromMatrix(new T.Matrix4().makeBasis(new T.Vector3(0, 0, 1), new T.Vector3(-Math.sin(lean), Math.cos(lean), 0), new T.Vector3(-Math.cos(lean), -Math.sin(lean), 0)));
      m.position.set(Math.sin(lean), -Math.cos(lean), 0).multiplyScalar((top + low) / 2);
      if (!back) { const c = new Cage(); strap(c, [[-0.12, 0.2, 0.02], [-0.105, 0.245, rear + 0.05], [-0.09, 0.2, rear + 0.1], [-0.02, 0.08, rear + front + 0.05], [0.1, -0.1, rear + front + 0.03], [0.175, -0.2, rear + 0.05], [0.15, -0.22, 0.02]], 0.013, DARK); solid(c, g); }
    }
  } else if (place === "back") {
    // Upright behind his shoulder: what is broad on it stands above it.
    const high = min(1.74 - top, 1.02 - low);
    g = spot(rig.torso, TORSO, [s1 * (back ? 0.235 : 0.11), high, -rear - (back ? 0.09 : 0.05)]);
    g.rotation.z = s1 * (back ? -0.03 : 0.1);
    m.rotation.y = back ? 0 : P / 2;
  } else {
    // On the belt beside his hip. A blade hangs with its tip down, everything else by its head.
    const flip = BLADES.includes(k);
    g = spot(rig.hips, HIPS, [s1 * (body ? 0.232 : 0.212), flip ? 0.985 : max(0.16 - low, 1.045 - top), -0.01]);
    if (flip) m.rotation.x = P + 0.14; else { m.rotation.x = 0.05; g.rotation.z = s1 * 0.05; }
    const c = new Cage(), y = flip ? -0.03 : 1.0 - g.position.y - 0.92, ring = (h) => [[-0.034, h, -0.034], [0.034, h, -0.034], [0.034, h, 0.034], [-0.034, h, 0.034]];
    c.body([ring(y - 0.014), ring(y + 0.014)], DARK, { ends: false });
    solid(c, g);
  }
  g.add(holder);
  // Nobody misses the shadow of what hangs on him, and it would be drawn twice.
  g.traverse((o) => { if (o.isMesh) o.castShadow = false; });
  return g;
}
// His knife in its sheath, in front on the belt.
function sheath(rig, body, k) {
  const g = spot(rig.hips, HIPS, [0.112, 0.962, (body ? 0.135 : 0.112) + 0.02]), c = new Cage(), m = item(k).mesh(g), box = (y, x, z) => [[-x, y, -z], [x, y, -z], [x, y, z], [-x, y, z]];
  m.scale.multiplyScalar(SMALL.knife); m.rotation.set(P, P / 2, 0);
  c.body([box(-0.325, 0.014, 0.01), box(-0.28, 0.036, 0.015), box(-0.055, 0.044, 0.018)], LEATHER);
  c.body([box(-0.085, 0.046, 0.02), box(-0.055, 0.046, 0.02)], STEEL);
  solid(c, g);
  g.rotation.set(-0.06, 0.35, 0.22);
  return g;
}
// What heals him has a pouch of its own.
function pouch(rig, body) {
  const g = spot(rig.hips, HIPS, [-0.1, 0.962, (body ? 0.15 : 0.115) + 0.034]), c = new Cage(), box = (y, x, z) => [[-x, y, -z], [x, y, -z], [x, y, z], [-x, y, z]];
  c.body([box(-0.055, 0.045, 0.026), box(-0.045, 0.05, 0.03), box(0.03, 0.05, 0.03), box(0.042, 0.046, 0.026)], CANVAS);
  c.body([box(0.008, 0.0525, 0.0325), box(0.046, 0.05, 0.03)], 0x787658);
  for (const [w, h] of [[0.02, 0.0065], [0.0065, 0.02]]) c.facet([[-w, -0.022 - h, 0.0312], [w, -0.022 - h, 0.0312], [w, -0.022 + h, 0.0312], [-w, -0.022 + h, 0.0312]], 0xc2281e, [0, 0, 0]);
  solid(c, g);
  g.rotation.y = -0.3;
  return g;
}
// What is no weapon lies in his fist: everything as large as something one can carry so.
function inFist(at, k) {
  const g = new T.Group(), m = item(k).mesh(g), b = new T.Box3().setFromObject(g, true), q = b.getSize(new T.Vector3()), n = b.getCenter(new T.Vector3()), u = min(1, 0.2 / max(q.x, q.y, q.z));
  m.position.sub(n); g.scale.setScalar(u); g.position.set(0, -0.02, 0.05); g.rotation.x = P / 2;
  at.add(g);
  return g;
}
export const wields = (k) => ITEMS[k]?.slot === "weapon";
// Everything new: whenever he has changed what he has on him, or himself.
export function kitOut(rig, { gear }) {
  const now = [gear.weapon?.k, gear.quick && looks(gear.quick), gear.gun && looks(gear.gun), gear.knife?.k, gear.body?.k, !!gear.back].join();
  if (rig.kit?.now === now) return;
  for (const o of rig.kit?.list || []) for (const g of [o.hand, o.away]) if (g) { g.removeFromParent(); dispose(g); }
  const on = { body: gear.body?.k, back: !!gear.back }, list = [], { weapon, quick, gun, knife } = gear;
  if (!rig.other) { rig.other = new T.Group(); rig.other.position.set(0, -0.03, 0.03); rig.arms[0].hand.add(rig.other); }
  if (weapon) list.push({ slot: "weapon", k: weapon.k, away: hang(rig, weapon.k, 1, on) });
  if (gun) list.push({ slot: "gun", k: gun.k, away: hang(rig, gun.k, -1, on, looks(gun)) });
  if (quick) {
    const { k } = quick, it = ITEMS[k], o = { slot: "quick", k };
    if (it.slot === "gun") { // Two of a kind do not hang in the same place.
      const same = (v) => (THIGH.includes(v) ? 1 : CHEST.includes(v) ? 2 : 3), twin = gun && same(gun.k) === same(k);
      o.away = hang(rig, k, twin || THIGH.includes(k) ? 1 : -1, on, looks(quick));
      if (twin && same(k) > 1) o.away.visible = false, o.lost = true;
    } else if (wields(k)) {
      o.away = hang(rig, k, -1, on);
      o.hand = new T.Group(); item(k).mesh(o.hand); rig.other.add(o.hand);
    } else if (it.quick) o.away = pouch(rig, on.body);
    else if (!it.slot || it.slot === "knife") o.hand = inFist(rig.other, k);
    list.push(o);
  }
  if (knife) list.push({ slot: "knife", k: knife.k, away: sheath(rig, on.body, knife.k) });
  rig.kit = { now, list };
}
// first: what is in his first hand, second: whether the other one is free to hold what it has. calm: how much he stands at ease, from 0 to 1.
export function reveal(rig, first, second, calm = 0) {
  let other = "";
  for (const o of rig.kit?.list || []) {
    const main = o.slot !== "quick", taken = first === o.k && (main || first !== rig.kit.list.find((v) => v.slot === "weapon")?.k);
    if (o.hand) { o.hand.visible = second && !taken; if (o.hand.visible) { other = o.k; if (wields(o.k)) o.hand.rotation.set(P / 2 - 0.25 + calm * 1.2, 0, calm * 0.42); } }
    if (o.away) o.away.visible = !o.lost && !taken && !(o.hand && second);
  }
  return other;
}
