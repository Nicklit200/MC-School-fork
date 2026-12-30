// Soft puffs: the dust under a roll.
import * as T from "three";
export function createPuffs(scene, map, n = 12) {
  const list = Array.from({ length: n }, () => {
    const m = new T.Sprite(new T.SpriteMaterial({ map, depthWrite: false, opacity: 0 }));
    m.visible = false;
    scene.add(m);
    return { m, t: 1, long: 1 };
  });
  let next = 0;
  return {
    // wide: how big it gets, long: how many seconds it lives, rise: how far it goes up.
    add(x, y, z, hex, wide = 0.9, long = 0.6, rise = 0.25) {
      const p = list[next++ % n];
      Object.assign(p, { t: 0, long, wide, y, rise });
      p.m.material.color.setHex(hex);
      p.m.material.rotation = next * 1.7;
      p.m.position.set(x, y, z);
      p.m.visible = true;
    },
    move(dt) {
      for (const p of list) {
        if (!p.m.visible) continue;
        const u = (p.t += dt) / p.long;
        if (u >= 1) { p.m.visible = false; continue; }
        p.m.scale.setScalar(p.wide * (0.35 + 0.65 * Math.sqrt(u)));
        p.m.position.y = p.y + u * p.rise;
        p.m.material.opacity = 0.85 * (1 - u) ** 1.5;
      }
    },
  };
}
