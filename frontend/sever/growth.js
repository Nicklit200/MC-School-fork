// How a part of the house grows: the picture glides to the place, posts and beams come down one after the other with dust and
// hammering, walls and roof rise out of the ground between them, sparks fly where they grow, and at the end the lights go on.
// Whoever lives here comes and looks. Everything is paid and written down before it begins, so nothing can be lost on the way.
import * as T from "three";
import { U } from "./batch.js";
import { FARM, GATES, PASSAGES, PIT, PORT, SHEDS, TERRACE, VERANDA, WINGS, passages } from "./plot.js";
import { topOfHouse } from "./wings.js";
import { box } from "./models.js";
import { rand } from "./dice.js";

const SIN = Math.sin(0.62), COS = Math.cos(0.62), P = Math.PI, ease = (k) => k * k * (3 - 2 * k), clamp = (v) => Math.max(0, Math.min(1, v));
// Seconds: GLIDE: the way of the camera, FRAME: until the last beam is down, RISE: until the ridge is closed, LIGHT: then the
// lamps go on, STAY: so long he looks at it. Together a good five seconds.
// BEGUN: so long he looks at a site that begins.
export const BEGUN = 2.9, GLIDE = 0.7, FRAME = 1.5, RISE = 4, LIGHT = 4.2, STAY = 6.1;
const over = (a, b) => [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])];
// What ground the new level takes, how high it is, and from how far away it is looked at.
export function site(id, level) {
  const w = WINGS[id];
  if (id === "house") return { r: level > 1 ? over(w, VERANDA) : w, high: [5.4, 5.4, 6.6, 9.4][level], far: 27 };
  if (id === "store" && level < 2) return { r: [-3.4, -11, -1.4, -10.2], high: 2.2, far: 15, inside: [-2.2, -9.2], light: true };
  if (id === "store") return { r: level > 2 ? w : [-1.6, -15.2, 5, -11], high: level > 2 ? 7.4 : 5, far: level > 2 ? 26 : 22, z: -2 };
  if (id === "garage") return { r: over(level > 1 ? w : SHEDS.garage, PORT), high: 5, far: 27 };
  if (id === "kitchen") return { r: level > 1 ? over(w, TERRACE) : w, high: 5.6, far: 23 };
  if (id === "tailor") return { r: w, high: 5.6, far: 23 };
  if (SHEDS[id]) return { r: level > 1 ? w : SHEDS[id], high: { smeltery: level > 1 ? 8.6 : 4.4 }[id] || (level > 1 ? 6.8 : 3.8), far: level > 1 ? 24 : 20 };
  if (id === "farm") return { r: FARM, high: 4, far: 26, soft: true };
  if (id === "mine") return { r: PIT, high: 4, far: 22, soft: true };
  if (id === "mast") return { r: [0.8, -8.7, 4.2, -6.3], high: 13, far: 26, y: 4, soft: true };
  return { r: [-19.6, -19.6, 19.6, 18.6], high: 3, far: 62, ring: true };
}

// g: what the game lends it. still(on): the world waits, folk(point): whoever has time comes and looks, frame(dt): lets them live
// meanwhile, title(id), done(id): it stands.
export function createGrowth(g) {
  const { cam, sun, scene, el } = g, eye = new T.Vector3(), at = new T.Vector3(), from = new T.Vector3(), look0 = new T.Vector3(), mid = new T.Vector3();
  const wood = new T.MeshStandardMaterial({ color: 0xd8a870, roughness: 0.9 }), timber = [];
  let on = null, k = 0, t = 0, plan = null, falling = [], next = 0, knock = 0, lit = false, told = false, rows = [], shift = null;

  // The skeleton: posts around, beams on them, rafters over them.
  function skeleton({ r: [x0, z0, x1, z1], high, soft, ring, light }) {
    if (soft || ring || light) return [];
    const list = [], H = Math.min(2.55, high * 0.6), w = x1 - x0, d = z1 - z0, nx = Math.max(2, Math.round(w / 1.9)), nz = Math.max(2, Math.round(d / 1.9)), bar = (x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0) => list.push({ x, y, z, s: [sx, sy, sz], q: [rx, ry, rz] });
    for (let i = 0; i <= nx; i++) for (const z of [z0, z1]) bar(x0 + (w * i) / nx, H / 2, z, 0.16, H, 0.16);
    for (let i = 1; i < nz; i++) for (const x of [x0, x1]) bar(x, H / 2, z0 + (d * i) / nz, 0.16, H, 0.16);
    for (const z of [z0, z1]) bar((x0 + x1) / 2, H, z, w + 0.2, 0.18, 0.18);
    for (const x of [x0, x1]) bar(x, H, (z0 + z1) / 2, 0.18, 0.18, d + 0.2);
    // Along the longer side runs the ridge.
    const long = w >= d, half = (long ? d : w) / 2, rise = Math.min(2.2, high - H - 0.6), a = Math.atan2(rise, half), l = Math.hypot(half, rise), n = Math.max(3, Math.round((long ? w : d) / 1.5));
    if (rise > 0.5) for (let i = 0; i <= n; i++) for (const s of [-1, 1]) { const u = -0.5 + i / n; if (long) bar((x0 + x1) / 2 + u * w, H + rise / 2, (z0 + z1) / 2 + (s * half) / 2, 0.12, 0.14, l, s * a, 0, 0); else bar((x0 + x1) / 2 + (s * half) / 2, H + rise / 2, (z0 + z1) / 2 + u * d, l, 0.14, 0.12, 0, 0, -s * a); }
    return list;
  }
  const drop = (q) => {
    const m = new T.Mesh(box, wood);
    m.scale.set(...q.s);
    m.rotation.set(...q.q);
    m.position.set(q.x, q.y + 7, q.z);
    m.castShadow = true;
    scene.add(m);
    timber.push(m);
    falling.push({ m, y: q.y, u: 0, low: q.s[1] > 1, x: q.x, z: q.z });
  };
  function clear() {
    for (const m of timber) m.removeFromParent();
    timber.length = 0;
    falling = [];
    U.rise.value.set(0, 0, 0, 0);
    U.lift.value = 99;
  }
  const mine = () => g.world.objects.filter((o) => o.built?.mod === on?.id && o.built.mod !== "fence");
  // Things that have a body of their own come out of the ground as well. old: they stood there before.
  function bodies(u) {
    rows.forEach((o, i) => { const v = clamp(u * (rows.length * 0.35 + 1) - i * 0.35), e = v < 1 ? 1 - (1 - v) ** 3 * Math.cos(v * 5) : 1; if (o.done === v) return; if (!o.done && v > 0) { g.puff(o.o.x, 0.3, o.o.z, 0xd8c8a8, 5, 1); g.burst(o.o.x, 0.4, o.o.z, [0x8a6a4a, 0xb8946c, 0x6a5038], 9, 1.2, 0.12); g.play("build", 0.5); } o.done = v; o.o.g.scale.setScalar(o.size).multiply(at.set(1, Math.max(0.01, e), 1)); });
  }
  const palings = () => g.world.place.W.palings || [];

  // was: what stood there before of the same kind, by what the thing is and where. how: "found": the site begins, only the ground is
  // cleared. "close": it stands already but for the last things, see scaffold.js.
  function start(id, level, was = [], how = "") {
    const q = site(id, level), [x0, z0, x1, z1] = q.r, m = q.soft ? 0 : 0.85;
    // The mast stands on the roof: only what is above it grows.
    if (id === "mast") q.from = topOfHouse(g.world.place.W.state.estate.house) - 0.35;
    clear();
    U.heat.value = 1;
    on = { id, level, how };
    plan = q;
    t = how === "close" ? RISE - 0.8 : 0;
    next = knock = 0;
    k = 0;
    lit = told = false;
    from.copy(cam.position);
    cam.getWorldDirection(look0);
    look0.multiplyScalar(cam.position.y / Math.max(0.2, -look0.y)).add(cam.position);
    mid.set((x0 + x1) / 2, q.y ?? 0.8, (z0 + z1) / 2 + (q.z || 0) * 0.3);
    q.parts = how ? [] : skeleton(q);
    // From the left of the picture to the right, posts first.
    q.parts.sort((a, b) => (b.s[1] > 1) - (a.s[1] > 1) || a.y - b.y || (a.x - b.x) * COS - (a.z - b.z) * SIN);
    if (!q.ring && !how) {
      const e = g.world.place.W.state.estate, box = [x0 - m, z0 - m, x1 + m, z1 + m];
      // A passage that leads to it from now on grows with it. What stands at its other end is left alone.
      for (const k of passages(e)) if (!passages({ ...e, [id]: level - 1 }).includes(k)) { const r = PASSAGES[k]; box.splice(0, 4, ...over(box, [r[0] + 0.13, r[1] - 0.5, r[2] - 0.13, r[3]])); if (k === "smeltery") box[2] = r[2] + 0.1; }
      U.rise.value.set(...box);
      U.lift.value = q.from || 0;
    }
    rows = (how === "found" ? g.site.things() : mine()).filter((o) => !was.includes(o.t + ":" + o.built?.i) && !o.g.userData.work && !o.g.userData.stock && o.g.children.length).map((o) => ({ o, size: o.g.scale.x, done: null }));
    bodies(0);
    if (how === "found") g.site.rise(0);
    if (q.ring && !how) { const c = GATES.drive; q.order = palings().map((p) => p).sort((a, b) => Math.hypot(a.q.x - c.x, a.q.z - c.z) - Math.hypot(b.q.x - c.x, b.q.z - c.z)); q.order.forEach((p) => { p.line.high = p.line.now = 0.02; p.line.hurt = true; p.up = 0; }); g.world.objects.forEach((o) => { if (o.t === "gate") o.g.visible = false; }); g.world.wear(true, true); }
    g.world.place.W.hush = how !== "found";
    for (const p of g.world.place.W.rim) p.visible = false;
    g.still(true);
    g.folk({ x: Math.max(-9, Math.min(9, mid.x)), z: Math.max(1.5, Math.min(10, mid.z + 3)) }, mid);
    return q;
  }
  // The last word: everything in one piece.
  function stand() {
    if (!on || t >= LIGHT) return;
    if (on.how === "found") return void (t = Math.max(t, BEGUN));
    t = LIGHT;
    build(0);
  }
  function build(dt) {
    t += dt;
    const q = plan, [x0, z0, x1, z1] = q.r;
    if (on.how === "found") return begin(dt, q.r);
    // Posts and beams.
    if (q.parts.length) {
      const due = Math.floor(clamp((t - 0.25) / (FRAME - 0.25)) * q.parts.length);
      while (next < due) drop(q.parts[next++]);
    }
    falling = falling.filter((f) => {
      f.u = Math.min(1, f.u + dt / 0.26);
      const u = f.u, h = u < 0.74 ? 1 - (u / 0.74) ** 2 : Math.sin(((u - 0.74) / 0.26) * P) * 0.05;
      f.m.position.y = f.y + 7 * h;
      if (u >= 1 && f.low) { g.puff(f.x, 0.2, f.z, 0xe2d6bc, 2, 0.7); g.burst(f.x, 0.25, f.z, [0xe6cfae, 0xb8946c], 3, 0.8, 0.09); }
      return u < 1;
    });
    // Walls and roof between them.
    const u = clamp((t - FRAME * (q.parts.length ? 0.85 : 0.3)) / (RISE - FRAME * (q.parts.length ? 0.85 : 0.3)));
    if (q.ring) ring(u);
    else {
      const y = (q.from || 0) + ((q.high || 5) - (q.from || 0)) * ease(u);
      U.lift.value = u >= 1 ? 99 : y;
      if (u > 0) for (const m of timber) m.visible = y < m.position.y + m.scale.y / 2 && u < 0.97;
      if (u > 0 && u < 1 && !q.light) for (let i = 0; i < 2; i++) {
        // Where it grows sparks and dust fly.
        const side = Math.floor(rand() * 4), v = rand(), x = side < 2 ? x0 + (x1 - x0) * v : side === 2 ? x0 : x1, z = side < 2 ? (side ? z1 : z0) : z0 + (z1 - z0) * v;
        if (rand() < dt * 34) g.burst(x, y, z, [0xffd060, 0xffa030, 0xfff0b0], 2, 0.7, 0.05);
        if (rand() < dt * 20) g.puff(x, 0.2 + rand() * 0.4, z, 0xd8ccb4, 2.4, 1);
      }
    }
    bodies(q.ring ? 1 : clamp((t - FRAME * 0.6) / (RISE - FRAME * 0.6)));
    if (t < RISE && (knock -= dt) < 0) { knock = 0.13 + rand() * 0.2; g.play(rand() < 0.22 ? "chop" : rand() < 0.2 ? "build" : "nail", 0.55 + rand() * 0.4); }
    if (t >= LIGHT && !lit) { lit = true; clear(); if (q.ring) ring(1); g.world.place.W.hush = false; g.play("level"); g.title(on.id, on.level); }
    if (t >= STAY && !told) { told = true; const { id, level } = on; on = null; g.world.wear(true); g.done(id, level); }
  }
  // The first day of a site: the trestle, the heaps and the scaffolding are set up.
  function begin(dt, [x0, z0, x1, z1]) {
    g.site.rise(ease(clamp((t - 0.5) / 1.3)));
    bodies(clamp((t - 0.3) / 1.3));
    if (t < 1.9 && (knock -= dt) < 0) {
      knock = 0.12 + rand() * 0.2;
      g.play(rand() < 0.3 ? "build" : "nail", 0.5 + rand() * 0.4);
      const v = rand(), flat = rand() < 0.5;
      g.puff(flat ? x0 + (x1 - x0) * v : x1, 0.3, flat ? z1 : z0 + (z1 - z0) * v, 0xd8ccb4, 3, 0.9);
    }
    if (t >= 1.5 && !lit) { lit = true; g.title(on.id, on.level, true); }
    if (t >= BEGUN + 0.1 && !told) { told = true; const { id, level } = on; on = null; g.site.rise(1); g.done(id, level, true); }
  }
  // The fence comes out of the ground from the great gate to both sides.
  function ring(u) {
    const all = plan.order || [], n = all.length;
    all.forEach((p, i) => {
      const v = clamp(u * (n * 0.16 + 1) - i * 0.16), e = v < 1 ? 1 - (1 - v) ** 3 * Math.cos(v * 5) : 1;
      if (p.up === v) return;
      if (!p.up && v > 0) { g.puff(p.q.x, 0.3, p.q.z, 0xe2d6bc, 4, 0.9); g.burst(p.q.x, 0.5, p.q.z, [0xe6cfae, 0xb8946c, 0x7a5742], 5, 1.3, 0.14); }
      p.up = v;
      p.line.high = p.line.now = v >= 1 ? p.line.full : Math.max(0.02, p.line.full * e);
      p.line.hurt = v < 1;
      g.world.wear(true, true);
      if (p.q.gate && v >= 1) for (const o of g.world.objects) if (o.t === "gate" && Math.hypot(o.x - p.q.x, o.z - p.q.z) < 0.1) o.g.visible = true;
    });
  }
  // Called when the usual picture is set, in every frame. on: from where the window has shown it to the place, then back to him.
  function look(dt) {
    if (!on && !k) return;
    const was = !!on;
    if (on) { build(dt); g.frame(dt); }
    k = clamp(k + (on ? dt : -dt) / GLIDE);
    const e = ease(k), q = plan, FAR = q.ring ? Math.max(66, 34 / (0.268 * cam.aspect)) : q.far * (cam.aspect < 1.6 ? 1.12 : 1), { dir } = g.world.mood, { fog } = scene, home = g.eye(), drift = q.ring ? 0 : (t - 3) * 0.035, s = Math.sin(0.62 + drift), c = Math.cos(0.62 + drift);
    if (was) { eye.copy(look0).lerp(mid, e); cam.position.copy(from).lerp(at.set(mid.x + s * FAR * 0.6, mid.y + FAR * 0.8, mid.z + c * FAR * 0.6), e); }
    else { eye.set(home.x, home.y + 0.7, home.z).lerp(mid, e); cam.position.lerp(at.set(mid.x + s * FAR * 0.6, mid.y + FAR * 0.8, mid.z + c * FAR * 0.6), e); }
    cam.lookAt(eye);
    // The window had moved the picture out of the way of its card.
    if (cam.view?.enabled) { shift ??= [cam.view.offsetX, cam.view.offsetY]; if (e < 1 && was) cam.setViewOffset(innerWidth, innerHeight, shift[0] * (1 - e), shift[1] * (1 - e), innerWidth, innerHeight); else { cam.clearViewOffset(); shift = null; } }
    cam.far = k ? 170 : 90;
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
    fog.near += (FAR * 1.1 - fog.near) * e;
    fog.far += (FAR * 1.1 + 60 - fog.far) * e;
    const f = k && q.ring ? 34 : 19;
    if (sun.shadow.camera.right !== f) { Object.assign(sun.shadow.camera, { left: -f, right: f, top: f, bottom: -f }); sun.shadow.camera.updateProjectionMatrix(); }
    if (k) { const X = q.ring ? 0 : mid.x, Z = q.ring ? 0 : mid.z; sun.target.position.set(X, 0, Z); sun.position.set(X + dir[0] * 1.9, dir[1] * 1.9, Z + dir[2] * 1.9); }
    if (!on && !k) { plan = null; for (const p of g.world.place?.W.rim || []) p.visible = true; g.still(false); }
  }
  // Whoever does not want to wait taps on the picture.
  el.addEventListener("pointerdown", () => { if (!on || t < 0.5) return; if (t < LIGHT) stand(); else t = STAY; });
  return {
    start, look, stand,
    get on() { return !!on || k > 0; }, get busy() { return !!on; }, get t() { return t; }, get id() { return on?.id; },
    // Whom the roofs get out of the way for: nobody, as long as something grows, or whoever stands in the hall.
    get focus() { return !on && !k ? null : plan?.inside ? { x: plan.inside[0], z: plan.inside[1] } : { x: 400, z: 400 }; },
    // Where its lamps are.
    get heart() { return plan && !plan.ring ? mid : null; },
  };
}
