// What one of the dead has on him jumps out of his pockets when he falls: it lies around him in the grass as what it is, over a light in the
// colour of how rare it is. Whoever goes past takes it along, and what finds no room in his backpack stays where it lies. The list stays
// that of the dead one: here is only where each thing lies and how it gets to him. What he has with him: haul.js.
import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { laid } from "./finds.js";
import { unpack } from "./models.js";
import { rareOf } from "./rarity.js";

const { sin, cos, PI, min, max, random } = Math, NEAR = 1.4, FLY = 0.5, HOME = 0.24, SIZE = 1.7;
// The colours of rarity.css.
const HUE = [0xffffff, 0xd8e0da, 0x62d66e, 0x4ea8ff, 0xbe74ff, 0xffba36];
// So many lights at once. They are drawn in two strokes, however many lie there: a phone would feel a hundred of them one by one.
const MANY = 96;
const picture = (w, h, draw) => { const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t; };
const spot = () => picture(64, 64, (c, n) => { const g = c.createRadialGradient(n / 2, n / 2, 2, n / 2, n / 2, n / 2); g.addColorStop(0, "rgba(255,255,255,.95)"); g.addColorStop(0.4, "rgba(255,255,255,.34)"); g.addColorStop(0.74, "rgba(255,255,255,.3)"); g.addColorStop(0.82, "rgba(255,255,255,.06)"); g.addColorStop(1, "rgba(255,255,255,0)"); c.fillStyle = g; c.fillRect(0, 0, n, n); });
const ray = () => picture(16, 128, (c, w, h) => { const g = c.createLinearGradient(0, h, 0, 0), a = c.createLinearGradient(0, 0, w, 0); g.addColorStop(0, "rgba(255,255,255,.85)"); g.addColorStop(1, "rgba(255,255,255,0)"); c.fillStyle = g; c.fillRect(0, 0, w, h); c.globalCompositeOperation = "destination-in"; a.addColorStop(0, "rgba(0,0,0,0)"); a.addColorStop(0.5, "rgba(0,0,0,1)"); a.addColorStop(1, "rgba(0,0,0,0)"); c.fillStyle = a; c.fillRect(0, 0, w, h); });
const flat = () => new T.PlaneGeometry(1, 1).rotateX(-PI / 2), high = () => { const a = new T.PlaneGeometry(1, 1).translate(0, 0.5, 0); return mergeGeometries([a, a.clone().rotateY(PI / 2)]); };
// Every light adds to what is behind it, so a pale one is only a darker colour.
const lights = (geo, map) => { const m = new T.InstancedMesh(geo, new T.MeshBasicMaterial({ map, transparent: true, blending: T.AdditiveBlending, depthWrite: false, fog: false, side: T.DoubleSide }), MANY); m.instanceMatrix.setUsage(T.DynamicDrawUsage); m.frustumCulled = false; m.count = 0; return m; };
const M = new T.Matrix4(), HUES = HUE.map((h) => new T.Color(h)), C = new T.Color();

// g: what the game lends: { s, scene, play, give(k, n, w): what found no room, took(k, n), full(), floor(x, z, l), blocked(x, z, r, l), done(c) }.
export function createSpill(g) {
  const { s } = g, all = [];
  let said = 0, clock = 0, discs = null, rays = null;
  const wipe = (q) => { q.g.removeFromParent(); q.body.traverse((m) => { if (m.isMesh) m.geometry.dispose(); }); };
  const put = (m, q, wide, tall, glow) => { const n = m.count; if (n >= MANY) return; m.count++; m.setMatrixAt(n, M.makeScale(wide, tall, wide).setPosition(q.x, q.y + 0.03, q.z)); m.setColorAt(n, C.copy(HUES[q.rare]).multiplyScalar(glow)); };
  // Around him, where somebody can stand: the nearest free place, or at his feet. toss: who falls outside of the fence, see siegers.js,
  // leaves it on this side of it.
  function place(c, i) {
    const a0 = random() * 7;
    for (const r of [1.05, 0.85, 1.3, 0.6, 0.35]) for (let j = 0; j < 6; j++) { const a = a0 + i * 2.4 + j, x = c.x + sin(a) * r, z = c.z + cos(a) * r; if (!g.blocked(x, z, 0.16, c.l)) return [x, z]; }
    return [c.x, c.z];
  }
  function drop(c) {
    if (!discs) { discs = lights(flat(), spot()); rays = lights(high(), ray()); g.scene.add(discs, rays); }
    c.store.list.forEach((o, i) => {
      if (!o) return;
      const [x, z] = place(c.toss || c, all.length), y = g.floor(x, z, c.l), body = unpack(laid([[o, 0, 0, 0]]), [Infinity]), root = new T.Group();
      body.scale.setScalar(SIZE);
      root.add(body);
      root.position.set(x, y, z);
      g.scene.add(root);
      all.push({ c, o, i, rare: rareOf(o.k), x, z, y, l: c.l, g: root, body, t: -i * 0.07, spin: random() * 6, home: 0, wait: 0, from: [c.x - x, c.y + 0.85 - y, c.z - z] });
    });
    const best = max(0, ...c.store.list.map((o) => (o ? rareOf(o.k) : 0)));
    if (best > 2) g.play("rare", 0.6, best > 3 ? 1 : 0);
  }
  function step(dt, hero) {
    clock += dt;
    if (!discs) return;
    discs.count = rays.count = 0;
    for (let n = all.length - 1; n >= 0; n--) {
      const q = all[n], lies = q.c.store.list[q.i];
      // Taken out of his pockets by hand, or the dead one is gone: then it is no longer there.
      if (lies !== q.o && !q.home) { if (!lies || lies.k !== q.o.k) q.home = 0.001; else q.o = lies; }
      if (q.c.lost) { wipe(q); all.splice(n, 1); continue; }
      if (q.home) {
        // To his chest, smaller and smaller.
        q.home += dt;
        const u = min(1, q.home / HOME), a = u * u;
        q.g.position.set(q.x + (hero.x - q.x) * a, q.y + (hero.y + 1 - q.y) * a + sin(u * PI) * 0.35, q.z + (hero.z - q.z) * a);
        q.body.scale.setScalar(SIZE * (1 - 0.7 * u));
        if (u >= 1) { wipe(q); all.splice(n, 1); }
        continue;
      }
      q.t += dt;
      const u = max(0, min(1, q.t / FLY)), fall = 1 - u, after = max(0, q.t - FLY), hop = after < 0.22 ? sin((after / 0.22) * PI) * 0.12 : 0;
      q.body.visible = q.t > 0;
      q.body.position.set(q.from[0] * fall, q.from[1] * fall * fall + sin(u * PI) * 0.75 + hop + 0.02, q.from[2] * fall);
      q.body.rotation.set(fall * 5, q.spin + after * 0.5, fall * 3);
      q.g.visible = (hero.l || 0) === q.l;
      // The good ones are seen from far away.
      if (q.g.visible) { const glow = min(1, after * 3) * (0.85 + 0.15 * sin(clock * 3 + q.spin)); put(discs, q, q.rare > 2 ? 1.05 : 0.8, 1, glow * (q.rare > 1 ? 0.8 : 0.36)); if (q.rare > 2) put(rays, q, q.rare > 3 ? 0.5 : 0.34, q.rare > 3 ? 2.1 : 1.3, glow * 0.42); }
      if (after < 0.18 || (q.wait -= dt) > 0 || hero.busy || (hero.l || 0) !== q.l || Math.hypot(hero.x - q.x, hero.z - q.z) > NEAR) continue;
      const { k, n: many, w } = q.o, rest = g.give(k, many, w);
      if (many - rest > 0) g.took(k, many - rest);
      if (!rest) { q.c.store.list[q.i] = null; q.home = 0.001; g.play("pick", 0.7); if (!q.c.store.list.some(Boolean)) g.done(q.c); continue; }
      q.o.n = rest;
      // His backpack is full: it waits, and he is told once in a while.
      q.wait = 1;
      if (clock - said > 6) { said = clock; g.full(); }
    }
    for (const m of [discs, rays]) { m.visible = m.count > 0; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
  }
  return { drop, step, get list() { return all; }, clear() { for (const q of all.splice(0)) wipe(q); if (discs) discs.count = rays.count = 0; } };
}
