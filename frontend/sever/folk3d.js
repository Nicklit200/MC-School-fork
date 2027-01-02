// Who the living are: the five who come to live with him, the strangers behind the doors, the traders on the roof. living() takes what human() in
// models.js takes and gives the same rig back, put together from the pieces of the crowd (crowd3d.js, drawn in tools/people/plain.js), or nothing
// while these are not there. A name (who) says more about somebody than the few words of human(): a bib, a beard like a shovel, a scarf.
import * as T from "three";
import { figure } from "./crowd3d.js";
import { clasp, grip, stand } from "./people3d.js";

// ---------- what the words of human() mean here ----------
const HAIR = ["cut", "crop", "crest", "tail", "mane", "none"], BEARD = ["none", "stubble", "full", "tash"];
const a = new T.Color(), b = new T.Color(), between = (x, y, k) => a.setHex(x).lerp(b.setHex(y), k).getHex();
function worn(o) {
  const over = [o.vest || o.armor ? "rig" : o.apron ? "apron" : "none", ...(o.pack ? ["pack"] : [])].filter((v, _, l) => v !== "none" || l.length < 2);
  return {
    skin: "living", body: o.jacket ? "bomber" : "linen", arm: o.jacket ? "none" : o.bare ? "rolled" : "long", collar: o.jacket ? "ruff" : "fold", over, coat: o.coat ? "tails" : "none", belt: "none", sash: "none",
    legs: "trousers", feet: "ankle", head: o.peaked ? "visor" : o.cap ? "beanie" : o.hat ? "brim" : o.helmet ? "steel" : "none", hair: HAIR[o.hair ?? 0] || "none", beard: o.female ? "none" : BEARD[o.beard || 0], eyes: "none", hands: "bare", glove: "none",
  };
}
// What is nearly black gets a little lighter: in the evening it would be a hole.
const dyed = (o) => {
  const top = o.top, head = o.cap || o.hat || o.helmet || 0x3a3a38;
  return {
    skin: o.skin, hands: o.gloves ?? o.skin, hair: o.hairColor ?? 0x2a211b, stubble: between(o.skin, o.hairColor ?? 0x2a211b, 0.42), body: top, trim: o.trim ?? top, edge: o.capTrim ?? head, legs: between(o.pants, 0x8d939c, 0.1), feet: between(o.boots, 0x8d8378, 0.08), head, band: o.capTrim ?? 0x6a3a28, knot: head,
    coat: o.coat || top, apron: o.apron || 0x6a4a30, rig: o.armor || 0x8c865c, pouch: o.armor ? o.pouch ?? 0x2c2a26 : 0x7c764e, bib: o.pants, belt: 0x4a3222, strap: 0x4a3526, pack: 0x6e6a4a, roll: 0x5b6046, quilt: 0x8b6f33, hivis: [0xe9dc78, 0.16],
  };
};
// How broad somebody is: his trunk first of all, his limbs less.
const built = (w) => (w === 1 ? undefined : { torso: [w, 1, 1 + (w - 1) * 0.8], hips: [1 + (w - 1) * 0.85, 1, 1 + (w - 1) * 0.8], up: [1 + (w - 1) * 0.8, 1, 1 + (w - 1) * 0.8], low: [1 + (w - 1) * 0.55, 1, 1 + (w - 1) * 0.55], thigh: [1 + (w - 1) * 0.6, 1, 1 + (w - 1) * 0.6], shin: [1 + (w - 1) * 0.4, 1, 1 + (w - 1) * 0.4] });

// ---------- what is only his ----------
// wear, dye: instead of what human() says. wide, tall: his measures.
const OWN = {
  // The five at home. Each of them is known from above by what he has on his head and by two colours.
  gunsmith: { wear: { body: "linen", arm: "long", collar: "ruff", over: "rig" }, tall: 1.01 },
  carpenter: { wear: { body: "plaid", over: "braces", belt: "tools", beard: "shovel" }, dye: { strap: 0xd8a24a, belt: 0x6a4226 }, tall: 1.04 },
  mechanic: { wear: { body: "stripes", arm: "rolled", collar: "none", over: "bib", head: "visor" }, dye: { body: 0xcfc8b6, band: 0x8a4214 }, tall: 0.97 },
  smelter: { wear: { collar: "fold", arm: "rolled", over: "apron", eyes: "goggles", glove: "long" }, dye: { body: 0x6b655c, apron: 0x9a6c42, hands: 0xc79a4e }, tall: 1.02 },
  farmer: { wear: { body: "plaid", collar: "none", over: "quilt", head: "shawl", legs: "tucked", feet: "welly" }, dye: { body: 0x4f78bc, head: 0xb8283c, knot: 0xb8283c, quilt: 0x9c7c3a }, wide: 1.1, tall: 0.96 },
  // The strangers.
  old: { wear: { body: "parka" }, tall: 0.97 },
  nurse: { wear: { sash: "tube" }, tall: 0.97 },
  soldier: { wear: { body: "parka" }, dye: { band: 0x3a4430, pouch: 0x5c6444 } },
  student: { dye: { pack: 0x4a6470, roll: 0xc8a050 }, tall: 0.95 },
  hunter: { wear: { body: "parka" }, dye: { band: 0x5a3c28 } },
  railman: { wear: { head: "visor", over: "bands" }, dye: { edge: 0x1c242c } },
  mother: { wear: { coat: "skirt", legs: "below" }, tall: 0.96 },
  biker: { wear: { collar: "lapel" }, dye: { body: 0x2b2d31, trim: 0x4b4e54 }, tall: 1.02 },
  welder: { wear: { head: "mask", glove: "long", arm: "long" }, dye: { hands: 0x8a6a44, band: 0x2c2a28 } },
  // On the roof.
  food: { wear: { head: "kerchief", hair: "none", coat: "skirt", legs: "below" }, dye: { head: 0xc83a30, knot: 0xe85a48, coat: 0x5a4a5c } },
  parts: { wear: { head: "visor", over: "bib", eyes: "capped" }, dye: { bib: 0x24486a } },
  arms: { wear: { eyes: "patch", sash: "cartridges" }, dye: { strap: 0x6a4a2c } },
  maps: { wear: { eyes: "glasses", beard: "long", sash: "stole" }, dye: { strap: 0xd8b060, band: 0xd8b060 }, tall: 0.97 },
  guard: { wear: { body: "parka", head: "visor" } },
  keeper: { tall: 0.98 },
  cook: { wear: { head: "toque" }, dye: { head: 0xf2ece0 } },
  smoker: {},
  washer: { wear: { coat: "skirt", legs: "below" }, dye: { coat: 0x3a4a6a }, tall: 0.97 },
  // Who has not lived to see it, in the bunker: his eyes are closed.
  sleeper: { wear: { eyes: "shut", feet: "ankle" } },
  gardener: { wear: { head: "straw", legs: "tucked", feet: "welly" }, dye: { band: 0x9a3a2c }, tall: 0.96 },
};
// The pieces of the living have an l- before their names, see the end of plain.js.
const theirs = (v) => (/^(none|yes|no)$/.test(v) ? v : "l-" + v);
// Everything crowd3d.js wants to know of him. hold, grip: whether his hands are closed.
export function of(o, lit = 0, hold = "no", grip = "no") {
  const own = OWN[o.who] || {}, wear = { ...worn(o), ...own.wear }, dye = { ...dyed(o), ...own.dye };
  // Whoever has a lamp beside him is a little lighter than the dark around him.
  if (lit) for (const k in dye) dye[k] = [dye[k], lit];
  for (const slot in wear) if (slot !== "skin") wear[slot] = Array.isArray(wear[slot]) ? wear[slot].map(theirs) : theirs(wear[slot]);
  return { lady: !!o.female, wear: { ...wear, hold, grip }, dye, size: built(own.wide ?? (o.female ? 1 : o.wide || 1)) };
}

// ---------- himself ----------
// The same body with its hands closed: another list of corners on the same bones.
const fists = new WeakMap();
// lit: how much he shines in the dark, see den.js.
export function living(o, { lit = 0 } = {}) {
  const key = "living:" + JSON.stringify(o) + (lit || ""), r = figure(key, () => of(o, lit));
  if (!r) return null;
  const mesh = r.crowd, open = mesh.geometry, kept = fists.get(open) || fists.set(open, { nono: open }).get(open);
  // left: the one with the tool in it, as with the hero, see hands() in people3d.js.
  r.fists = (left, right) => {
    const k = (left ? "yes" : "no") + (right ? "yes" : "no");
    if (!kept[k]) { const q = r.like(() => figure(key + k, () => of(o, lit, left ? "yes" : "no", right ? "yes" : "no"))); kept[k] = q.crowd.geometry; q.crowd.skeleton.dispose(); }
    mesh.geometry = kept[k];
  };
  // First around the arm, then the wrist, as his.
  for (const { hand } of r.arms) hand.rotation.order = "YXZ";
  r.g.scale.setScalar(OWN[o.who]?.tall || 1);
  return r;
}

// ---------- how he moves ----------
// At ease like the hero as soon as he does not walk: his weight on one leg, breathing, looking about. After pose(), in every picture. k: how much of
// it, more: see stand(). The old figures of balls and tubes only stand there.
export function rest(r, t, k, more) { if (r.fists) stand(r, t, k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k), more); }
// His other hand takes hold of what the first one has: so far along it, up is towards its end. After everything that moves his arms.
const at = new T.Vector3(), way = new T.Vector3(), turn = new T.Quaternion(), HELD = new T.Vector3(0, -0.03, 0.03);
export function second(r, tool, far, k = 1) {
  if (!r.fists || k <= 0) return;
  const { up, low, hand } = r.arms[1];
  // Where the tool is, as his trunk sees it: along his arm to the fist.
  turn.copy(hand.quaternion); at.copy(HELD).applyQuaternion(turn).add(hand.position).applyQuaternion(low.quaternion).add(low.position).applyQuaternion(up.quaternion).add(up.position);
  way.set(0, 1, 0).applyQuaternion(tool.quaternion).applyQuaternion(r.hold.quaternion).applyQuaternion(turn).applyQuaternion(low.quaternion).applyQuaternion(up.quaternion);
  clasp(r, 0, at.addScaledVector(way, far), way, k);
}
// A long shaft in both his hands, level before him: where the first one is and which way it points, as one sees it who stands in his place and looks
// ahead. The other hand lies so far along it, or as far as his arm goes.
const UP = new T.Vector3(0, 1, 0), trunk = new T.Quaternion(), lie = new T.Quaternion(), off = new T.Vector3(), ARM = 0.57;
export function lance(r, tool, spot, line, far, k = 1) {
  if (!r.fists || k <= 0) return;
  way.fromArray(line).normalize();
  trunk.copy(r.hips.quaternion).multiply(r.torso.quaternion);
  off.copy(r.arms[0].up.position).applyQuaternion(trunk).add(r.hips.position).sub(at.fromArray(spot)).negate();
  const b = off.dot(way), c = b * b - off.lengthSq() + ARM * ARM, to = c > 0 ? Math.min(far, Math.max(0.1, Math.sqrt(c) - b)) : far;
  grip(r, 1, spot, way.toArray(), k);
  grip(r, 0, at.addScaledVector(way, to).toArray(), way.toArray(), k);
  // It lies as it should, however his hand is turned.
  const { up, low, hand } = r.arms[1];
  lie.setFromUnitVectors(UP, way).premultiply(trunk.invert());
  turn.copy(up.quaternion).multiply(low.quaternion).multiply(hand.quaternion).invert().multiply(lie).multiply(trunk.copy(tool.quaternion).invert());
  r.hold.quaternion.identity().slerp(turn, k);
  r.turned = true;
}
