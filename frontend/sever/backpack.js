// The backpack he has lost, in a place and in his own yard. Where he has fallen it stands with its flare burning. Where he has arrived with it it lies
// beside him, the flare has burnt out and smokes a little. His hand opens it: the window of every box, and the backpack itself is among the things.
// What it is and what becomes of it: fallen.js, how it looks: flare.js, beside a road: fogpack.js.
import * as T from "three";
import { picture } from "./bunk.js";
import { ITEMS } from "./data.js";
import { allOf, hereOf, isHere, layDown, lookOf, opened, shut } from "./fallen.js";
import { createFlare, drawFlare, drawPack } from "./flare.js";
import "./flaresound.js";
import { equip, pour, slotCount } from "./inventory.js";

const { sin, cos, PI, atan2, hypot, abs } = Math, YAW = 0.62;
// Turned to whoever looks at the yard, see YAW in game.js, and a little larger than life, so that one sees it in the grass.
const TURN = YAW - 0.25, LARGE = 1.3, LIGHT = 0xff3520;
const cells = (o) => ITEMS[o?.k]?.cells || 0;

// g: what it needs of the game, see game.js.
export function createBackpack(g) {
  const { s } = g;
  let o = null, flare = null, hiss = 0;
  function clear() { flare?.clear(); o = flare = null; }
  function put() {
    const { at, list } = s.fallen, look = lookOf(s.fallen), body = new T.Group(), pack = picture((b) => drawPack(b, look), 3), stick = picture((b) => drawFlare(b, !!at.out), 5);
    // It has been thrown down: it leans back a little. The one that still burns stands as he has lost it.
    if (at.out) pack.rotation.set(-0.2, 0, 0.12);
    flare = createFlare({ size: 0.8, high: 6.4, wind: [1.9, -1.1], out: !!at.out, thick: 0.8 });
    stick.position.set(at.out ? 0.44 : 0.54, 0, at.out ? 0.16 : 0.02);
    flare.g.position.copy(stick.position);
    if (at.out) { stick.rotation.z = -0.5; flare.g.position.x += 0.14; flare.g.position.y -= 0.12; }
    body.add(pack, stick, flare.g);
    o = g.world.add("pouch", at.x, at.z, TURN, { body, lift: g.world.floor(at.x, at.z, at.l), l: at.l, r: 0, stray: true, name: look ? "Рюкзак" : "Ваши вещи", label: look ? "Открыть рюкзак" : "Развязать узел", loot: list });
    body.scale.setScalar(LARGE);
    // What lies in a cellar hangs under a node of its own, see places.js: down there the yard is out of sight.
    if (at.l < 0) g.world.place?.deep?.add(o.g);
  }
  // A free spot near a point that he can walk to, rather on the side of `to`. far: so near to it at the least, turn: so far to the side of that.
  function beside(p, to, far, turn = 0) {
    const { world } = g, l = p.l || 0, a0 = atan2(to.x - p.x, to.z - p.z) + turn, fine = (x, z) => !world.blocked(x, z, 0.34, null, l) && !world.objects.some((q) => q !== o && (q.l || 0) === l && hypot(q.x - x, q.z - z) < Math.max(q.r || 0, q.hw || 0, q.hd || 0) * 0.8 + 0.45) && !world.place?.parted?.({ x: p.x, z: p.z }, { x, z }, l);
    for (let r = far; r < far + 3.2; r += 0.4) for (let i = 0; i < 16; i++) { const a = a0 + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * (PI / 8), x = p.x + sin(a) * r, z = p.z + cos(a) * r; if (Math.max(abs(x), abs(z)) < world.edge - 0.5 && fine(x, z)) return { x, z, l }; }
    return { x: p.x, z: p.z, l };
  }
  // His hand puts on the best of the backpacks in it when he has nothing better on his back: then there is room for the rest.
  function wear(list) { const i = list.reduce((a, v, j) => (cells(v) > cells(list[a]) ? j : a), -1); if (i >= 0 && cells(list[i]) > cells(s.gear.back)) equip(s, list, i); }
  const api = {
    // He has come to a place, or the page was loaded again. A wood is another one every time, so there it stands near his way in, where he sees it at
    // once: once it is put down it stays there as long as this wood does.
    enter() {
      clear();
      if (!isHere(s)) return;
      const { at } = s.fallen;
      // He sees the smoke as he comes in, and knows what it is.
      if (!at.out && s.zone) g.smoke(!!lookOf(s.fallen));
      if (at.seed && at.seed !== s.wild?.seed) { const [x, z] = g.world.start, q = { x, z, l: 0 }; s.fallen.at = { ...hereOf(s, beside(q, { x: 0, z: 0 }, 5.5)), ...(at.out ? { out: 1 } : {}) }; }
      else if (s.zone || g.world.blocked(at.x, at.z, 0.2, null, at.l)) g.unstick(at);
      put();
    },
    // He has arrived with it, and here he appears. far: what he has come on needs room as well, then it lies beside that and not before its wheel.
    arrive([x, z], far = 1) { clear(); layDown(s, beside({ x, z, l: 0 }, { x: x * 0.4 + 1, z: z * 0.4 + 1.4 }, far, far > 1.5 ? -1.25 : 0)); put(); },
    // auto: he takes what he can carry without opening a window.
    open(auto) {
      const list = opened(s), had = g.had(), done = () => { shut(s); g.onwards(had); g.changed(); };
      o.loot = list;
      if (auto) { wear(list); const all = pour(list, list.length, s.bag, slotCount(s)); g.play("pick"); done(); if (!all) g.full(); return; }
      g.panel.open("store", { name: lookOf(s.fallen) ? "Ваш рюкзак" : "Ваши вещи", art: lookOf(s.fallen) || "cloth", list, once: true, first: () => wear(list), onClose: done });
    },
    // Something has changed: it is empty, or it has been put away at home.
    sync() {
      if (!o) return;
      // The last thing in it has gone onto the shelves by hand. As long as he looks into it he may still put something back.
      if (isHere(s) && g.panel.mode !== "store" && !allOf(s.fallen).length) shut(s);
      if (isHere(s)) return void (o.loot = s.fallen.list);
      const q = o;
      clear();
      g.finish(q);
    },
    // Where it is, for the small map.
    mark: () => o,
    // The one light of the yard goes there as long as nothing else needs it and he is near: everything around it gets red.
    lamp(light) {
      if (!o || flare.out || !o.g.visible || hypot(o.x - s.x, o.z - s.z) > 15) return false;
      light.color.setHex(LIGHT); light.distance = 10; light.intensity = 46 * flare.flicker; light.position.set(o.x + 0.7, (o.lift || 0) + 1.1, o.z + 0.3);
      return true;
    },
    tick(dt) {
      if (!o) return;
      // On his own storey, and not behind a door that is still shut. What stands outside he sees from upstairs as well.
      const R = g.world.place?.roomAt?.(o.x, o.z, o.l || 0), l = s.l || 0;
      o.g.visible = (o.l || 0) === l ? !R || R.open !== false : !o.l && l > 0 && !R;
      o.hid = !o.g.visible;
      if (o.hid) return;
      flare.move(dt);
      const d = hypot(o.x - s.x, o.z - s.z);
      if (!flare.out && d < 9 && (hiss -= dt) < 0) { hiss = 0.3; g.play("flare", 0.7 * (1 - d / 9) ** 1.5); }
    },
  };
  return api;
}
