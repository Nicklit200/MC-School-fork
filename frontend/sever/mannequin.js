// The dummy in his sewing room: it has his own figure, in linen and without a face, and wears the best he has ever made at the loom, every piece as it
// looks on him, see people3d.js. Whoever has made nothing yet sees it naked, and a whole set has its badge here as well. Where it stands: plot.js, its
// foot: loomshop.js.
import * as T from "three";
import { ITEMS, RECIPES } from "./data.js";
import { rareOf } from "./rarity.js";
import { WORN } from "./sets.js";
import { AT } from "./plot.js";
import { fabrics, figure } from "./people3d.js";
import { play } from "./sound.js";

// What he wears is chosen by how rare it is, and then by how much it holds.
const made = (s, k) => s.count?.["craft:" + k] > 0, SEWN = Object.keys(RECIPES).filter((k) => RECIPES[k].at === "loom" && WORN.includes(ITEMS[k]?.slot));
export function best(s) {
  const on = {};
  for (const k of SEWN) if (made(s, k)) { const { slot, def } = ITEMS[k], old = on[slot]; if (!old || rareOf(k) > rareOf(old) || (rareOf(k) === rareOf(old) && (def || 0) > (ITEMS[old].def || 0))) on[slot] = k; }
  return on;
}
const TURN = 0.7;
let linen = null;

// root: where it is drawn, W: the plan of the yard, level: how far the weaving room is.
export function createMannequin({ s, W, root, level }) {
  const at = AT.mannequin[level - 1];
  if (!at) return null;
  const g = new T.Group(), [x, z, turn] = at;
  let key = null, glance = 0, spin = 1;
  g.position.set(x, (W?.floorAt?.(x, z) ?? 0) + 0.055, z); g.rotation.y = turn;
  root.add(g);
  const strip = () => { for (const m of [...g.children]) { m.removeFromParent(); m.geometry.dispose(); } };
  function dress(first) {
    const on = best(s), now = JSON.stringify(on);
    if (now === key) return false;
    const q = figure(Object.fromEntries(Object.entries(on).map(([slot, k]) => [slot, { k, w: 1e9 }])));
    // His pictures are not there yet: another time.
    if (!q) return false;
    key = now;
    strip();
    linen ??= new T.MeshStandardMaterial({ color: 0xcdb891, roughness: 0.95 });
    for (const [l, mat] of [[q.body, linen], [q.cloth, fabrics()]]) {
      if (!l.pos.length) continue;
      const geo = new T.BufferGeometry(), put = (name, list, n) => geo.setAttribute(name, new T.Float32BufferAttribute(list, n));
      put("position", l.pos, 3); put("normal", l.nor, 3); put("uv", l.at, 2);
      const m = new T.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; g.add(m);
    }
    if (!first) spin = 0;
    return true;
  }
  dress(true);
  return {
    g, get on() { return key ? JSON.parse(key) : null; },
    // Something better has come off his loom: it turns around once and has it on.
    step(dt) {
      if ((glance -= dt) < 0) { glance = 0.6; if (dress(key === null) && spin < 1 && Math.hypot(s.x - x, s.z - z) < 7) play("equip", 0.7); }
      const turns = spin < 1;
      if (turns) { spin = Math.min(1, spin + dt / TURN); g.rotation.y = turn + (1 - spin) ** 3 * Math.PI * 2; }
      // His shadow is another one: the world is told.
      return turns;
    },
    clear() { strip(); g.removeFromParent(); },
  };
}
