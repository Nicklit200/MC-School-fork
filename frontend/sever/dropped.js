// What he had no room for out there lies on the ground: the motor of a saw that broke in his hands, what somebody wanted to give
// him. Nothing flies home by itself. He takes it as soon as there is a place for it, also after a new start of the page: all of it
// is kept among the boxes he has looked into, under a name that says where it lies. With the place it is gone, like everything
// that he leaves in a box there.
import { ITEMS } from "./data.js";
import { laid } from "./finds.js";
import { leaves, make } from "./inventory.js";
import { ownOf, withOwn } from "./gunmods.js";
import { unpack } from "./models.js";
import { sparely } from "./spare.js";

const NAME = /^(\d+):fell:(-?[\d.]+),(-?[\d.]+),(-?\d+):/;
// g: what it needs of the game, see game.js.
export function createDropped(g) {
  const { s } = g;
  // Each thing in the form it has in a boot, a little larger, so that one sees it in the grass.
  function put(id, list) {
    const [, , x, z, l] = NAME.exec(id).map(Number), body = sparely(() => unpack(laid(list.map((o, i) => [o || { k: "bolts", n: 0 }, (i % 3) * 0.3 - (Math.min(3, list.length) - 1) * 0.15, 0, Math.floor(i / 3) * 0.3])), [Infinity]));
    const o = g.world.add("pouch", x, z, 0.4, { body, lift: g.world.floor(x, z, l), l, id, fell: true, skip: Infinity, name: list.length > 1 ? "Вещи" : ITEMS[list[0].k].name, loot: list });
    body.scale.setScalar(1.3);
    return o;
  }
  const full = (list) => list.map(([k, n, w]) => withOwn(make(k, n), w));
  return {
    // He has come to a place, or the page was loaded again.
    enter() { for (const [id, list] of Object.entries(s.rests)) if (+NAME.exec(id)?.[1] === s.zone && list?.length && list.every(Boolean)) put(id, list); },
    // list: [[thing, how many, how worn], ...], at: where, one step before him if nothing is said. onto: a heap that lies there already, as
    // long as it has room the new things go onto it, and he bends down once for all of them.
    lay(list, at = null, onto = null) {
      if (onto && s.rests[onto.id]) {
        const all = onto.loot.map((v) => ({ ...v }));
        for (const v of full(list)) { const q = all.find((w) => w.k === v.k && w.w === undefined && v.w === undefined); if (q) q.n += v.n; else all.push(v); }
        if (all.length < 10) { g.world.remove(onto); onto.g.removeFromParent(); onto.g.traverse((m) => m.isMesh && !m.userData.shared && m.geometry.dispose()); leaves(s, onto.id, all); return put(onto.id, all); }
      }
      const l = at?.l ?? (s.l || 0), step = { x: s.x + Math.sin(g.facing) * 0.6, z: s.z + Math.cos(g.facing) * 0.6 }, to = at || (g.world.blocked(step.x, step.z, 0.2, "hero", l) ? s : step);
      const id = [s.zone, "fell", [to.x.toFixed(1), to.z.toFixed(1), l].join(), Object.keys(s.rests).length].join(":"), things = full(list);
      leaves(s, id, things);
      return put(id, things);
    },
    take(o) {
      const rest = [];
      for (const v of o.loot) { const n = g.give(v.k, v.n, ownOf(v)); if (v.n - n) g.gain(v.k, v.n - n); if (n) rest.push({ ...v, n }); }
      if (!rest.length) { g.play("pick"); g.finish(o); } else { o.loot = rest; leaves(s, o.id, rest); g.fail("Рюкзак полон"); }
      g.changed();
    },
  };
}
