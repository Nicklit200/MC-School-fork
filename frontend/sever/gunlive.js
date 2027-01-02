// A gun whose parts move: the same drawing as item() gives, but the few parts that he pulls, opens, changes and lets go of hang on joints of their own.
// Only what he has in his hands is one of these. Which parts there are says the drawing (gunparts.js): what a gun does not have does not move.
import * as T from "three";
import { Kit, item } from "./models.js";
import { BEND, added, bodyOf, brush, isArm, partsOf, pieces } from "./gunparts.js";
import { INSTEAD, SEATS } from "./gunextras.js";
import { HOLD, LEVER } from "./gunmoves.js";
import { read } from "./gunmods.js";

const { PI: P, atan2, hypot, max } = Math;
// What of it moves, and what goes along with the barrels when they break open.
const MOVING = { pistol: ["slide", "mag"], smg: ["bolt", "mag"], rifle: ["bolt", "mag"], carbine: ["bolt", "mag"], shotgun: ["barrels", "fore", "shells"], crossbow: ["bow", "string", "arrow"], minigun: ["barrels", "ring"] };
const DARK = 0x23292d, BRASS = 0xcf9a45, ROPE = 0xeadfc4;
const pour = (to, kit) => { for (const [kind, list] of Object.entries(kit.parts)) (to.parts[kind] ??= []).push(...list); return to; };
const filled = (kit) => Object.keys(kit.parts).length > 0;
// [along, down, across] of a drawing as a point of the gun.
const spot = (v, [a, d, c = 0]) => v.set(c, a, d);
// A joint at such a place, and what hangs on it stays where it was drawn.
function joint(on, at = [0, 0, 0]) { const g = new T.Group(), inner = new T.Group(); spot(g.position, at); inner.position.copy(g.position).negate(); g.add(inner); on.add(g); g.userData.inner = inner; return g; }

// The string between the two tips of the bow and the place where he holds it: two straight pieces that are only turned and stretched.
function cord(on, hex) {
  const rod = new T.CylinderGeometry(0.006, 0.006, 1, 5).translate(0, 0.5, 0), halves = [-1, 1].map(() => { const m = new T.Mesh(rod, new T.MeshStandardMaterial({ color: hex, roughness: 0.9 })); on.add(m); return m; });
  halves[1].material = halves[0].material;
  // drawn: from where it lies straight to where it is held.
  return (drawn) => {
    const bow = BEND * drawn, u = 0.388 - 0.452, y = 0.452 + u * Math.cos(bow) - 0.314 * Math.sin(bow), x = 0.314 * Math.cos(bow) + u * Math.sin(bow), mid = y + (0.17 - y) * drawn;
    halves.forEach((m, i) => { const s = i ? 1 : -1, dx = s * x, dy = y - mid; m.position.set(0, mid, -0.033); m.rotation.z = -atan2(dx, dy); m.scale.y = hypot(dx, dy); });
  };
}
// What he takes from his belt for a gun that has no part for it: two cartridges between his fingers, or a piece of iron for the tube.
function pinch(k) {
  const kit = new Kit(), o = brush(kit);
  if (k === "zipgun") o.rod("shiny", 0x59636a, -0.05, 0.05, 0, 0.02, { seg: 9 });
  else for (const z of [-0.016, 0.016]) o.rod("shiny", BRASS, -0.04, 0.02, z, 0.011, { seg: 8 }).rod("shiny", 0x7c4a2c, 0.02, 0.045, z, 0.009, { r2: 0.004, seg: 8 });
  return kit;
}
// The lever of the carbine: a loop below the grip.
function lever() {
  const kit = new Kit(), o = brush(kit), pts = [[-0.02, 0.05], [-0.12, 0.075], [-0.2, 0.12], [-0.17, 0.19], [-0.06, 0.17], [0.0, 0.1], [0.02, 0.05]];
  o.wire("shiny", DARK, pts.map(([a, d]) => [0, a, d]), 0.011, 7);
  return kit;
}

// look: what it is and what is on it, see gunmods.js. Returns the gun as a group in the axes of the drawings. Its userData.live: what can be asked and moved.
export function live(look) {
  const { k, mods } = read(look), g = new T.Group(), body = new Kit(), gone = mods.map((id) => INSTEAD[id]), drawn = isArm(k), own = drawn ? partsOf(k) : [], moving = (MOVING[k] || []).filter((id) => own.includes(id)), part = {}, h = HOLD[k] || {};
  const put = (kit, on, shade = true) => { if (!filled(kit)) return null; const m = kit.mesh(on); if (!shade) m.traverse((o) => { o.castShadow = false; }); return m; };
  // What he has put on it sits on the barrels when these move.
  const onto = new Kit();
  for (const id of mods) if (id !== "bigmag") { const { main, more } = added(k, id); pour(onto, main); for (const o of more) pour(onto, o.kit); }
  let string = null;
  if (drawn) {
    pour(body, bodyOf(k, [...moving, ...gone.filter(Boolean)]));
    // ---------- what slides ----------
    for (const id of ["slide", "bolt"]) if (moving.includes(id)) { const { main, more } = pieces(k, id), x = id === "bolt" && k === "rifle" ? -0.03 : 0; for (const o of more) pour(main, o.kit); part[id] = joint(g, [0, x ? -0.012 : 0, x]); put(main, part[id].userData.inner, id === "slide"); }
    // ---------- the magazine ----------
    if (moving.includes("mag")) { const { main, more } = mods.includes("bigmag") ? added(k, "bigmag") : pieces(k, "mag"); for (const o of more) pour(main, o.kit); part.mag = new T.Group(); g.add(part.mag); put(main, part.mag); }
    // ---------- barrels that break open ----------
    if (moving.includes("barrels") && h.hinge) {
      const all = new Kit(), on = (part.hinge = joint(g, h.hinge));
      for (const id of ["barrels", "fore"]) pour(all, pieces(k, id).main);
      put(pour(all, onto), on.userData.inner);
      part.round = new T.Group(); on.userData.inner.add(part.round);
      put(pieces(k, "shells").main, part.round, false);
      onto.parts = {};
    }
    // ---------- the bow ----------
    if (moving.includes("bow")) {
      const { main, more } = pieces(k, "bow");
      pour(body, main);
      part.limbs = more.map((o) => { const l = joint(g, o.at); put(o.kit, l.userData.inner); l.userData.side = o.drawn; return l; });
      string = cord(g, ROPE);
      part.round = new T.Group(); g.add(part.round);
      put(pieces(k, "arrow").main, part.round);
    }
    // ---------- barrels that turn ----------
    if (k === "minigun") { part.spin = []; for (const id of moving) for (const o of [...pieces(k, id).more]) { const q = joint(g, o.at); put(o.kit, q.userData.inner); part.spin.push(q); } }
    put(pour(body, onto), g);
  } else {
    // Drawn elsewhere, in one piece. For its picture it lies a little turned, in his hand it does not.
    const m = item(k).mesh(g);
    for (const o of m.children) o.rotation.y = 0;
    if (filled(onto)) onto.mesh(m.children[0] || m);
  }
  if (k === "carbine" && !part.bolt) { part.lever = joint(g, [0.0, 0.05, 0]); put(lever(), part.lever.userData.inner, false); }
  // ---------- what is in his other hand while he loads ----------
  // The magazine is the one of the gun, and so are the two shells and the arrow.
  const held = part.mag || part.round || null;
  if (!held && (k === "zipgun" || k === "carbine")) { part.pinch = new T.Group(); g.add(part.pinch); put(pinch(k), part.pinch, false); part.pinch.visible = false; }
  const seat = SEATS[k]?.muzzle?.[0], box = new T.Box3().setFromObject(g, true), mouth = new T.Vector3(0, max(h.mouth?.[0] || 0, k === "crossbow" ? 0 : box.max.y), seat ? seat[1] : h.mouth?.[1] || 0);
  let spun = 0;
  g.userData.live = {
    k, look, part, mouth, held: held || part.pinch || null,
    // How everything on it stands right now, see parts in gunmoves.js.
    set(q) {
      const back = (h.back || 0.1);
      if (part.slide) part.slide.userData.inner.position.y = -part.slide.position.y - q.slide * back;
      if (part.bolt) { part.bolt.userData.inner.position.y = -part.bolt.position.y - q.bolt * back; part.bolt.rotation.y = k === "rifle" ? -q.lift * 1.05 : 0; }
      if (part.hinge) part.hinge.rotation.x = q.hinge * h.hinge[2];
      if (part.lever) part.lever.rotation.x = -q.lever * LEVER;
      if (part.mag) part.mag.visible = q.mag > 0;
      if (part.round) part.round.visible = q.round > 0;
      if (part.pinch) part.pinch.visible = false;
      if (string) { string(q.draw); for (const l of part.limbs) l.rotation.z = BEND * q.draw * l.userData.side; }
      if (part.spin) { spun = q.spin % (2 * P); for (const s of part.spin) s.rotation.y = spun; }
    },
  };
  g.userData.live.set({ slide: 0, bolt: 0, lift: 0, hinge: 0, lever: 0, draw: 1, mag: 1, round: 1, spin: 0 });
  return g;
}

