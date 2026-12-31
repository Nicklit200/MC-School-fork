// The base from above. What to build is chosen in the window; only when it has to be put somewhere he sees the yard from
// here. The same view opens for what stands already: move, turn, mend and take away. What may stand where is in yard.js.
import * as T from "three";
import { BUILDS, FORT, GRADES, ITEMS } from "./data.js";
import { form } from "./people.js";
import { count, fortHp, isFort, missing, repair, upgrade } from "./inventory.js";
import { dispose, scenery } from "./models.js";
import { whole } from "./manor.js";
import { glyph } from "./icons.js";
import { play } from "./sound.js";
import { footprint } from "./world.js";
import * as yard from "./yard.js";
import { SLOTS } from "./bay.js";
import { BERTH, homed } from "./carbay.js";

const YAW = 0.62, SIN = Math.sin(YAW), COS = Math.cos(YAW), Q = Math.PI / 2, GLIDE = 0.5, NEAR = 14, CLOSE = 23, OVER = 42;
const GREEN = 0x5cf0a0, RED = 0xff5a48, TEAL = 0x6ff0d8, GOLD = 0xffc94f;
// These are laid one after the other as long as there is material.
const SERIES = ["wall", "loop", "steelfence", "floor"];
const REPAIR = { mend: "Собрать стену", rebuild: "Собрать заново", sweep: "Убрать" };
const low = (t) => t[0].toLowerCase() + t.slice(1), list = (cost) => Object.entries(cost).map(([k, n]) => low(ITEMS[k].name) + " " + n).join(", ");

export function createBuilder(g) {
  const { s, R, cam, sun, scene } = g, el = R.domElement, root = document.getElementById("builder");
  let on = false, k = 0, view = { x: 0, z: 0, d: 58 }, hand = null, picked = null, sure = false, last = null, fresh = false, guest = null, wide = false, want = 0, trail = false;

  // ---------- the camera ----------
  // From here almost the whole base fits on the screen, on a narrow one a little further away.
  // A settlement is wider, see works.js.
  const far = () => (s.town ? Math.min(98, Math.max(67, 33.5 / (0.268 * cam.aspect))) : Math.min(86, Math.max(58, 29 / (0.268 * cam.aspect))));
  const v = new T.Vector3(), eye = new T.Vector3(), usual = new T.Vector3(), ray = new T.Raycaster(), ground = new T.Plane(new T.Vector3(0, 1, 0), 0);
  // The base never leaves the picture: the closer he looks, the further he may go.
  function clamp() {
    const most = far();
    view.d = Math.max(NEAR, Math.min(most, view.d));
    view.x = within(view.x);
    view.z = within(view.z);
  }
  function within(v) {
    const reach = (s.town ? 14 : 12) + (s.town ? 9 : 8) * ((far() - view.d) / (far() - NEAR));
    return Math.max(-reach, Math.min(reach, v));
  }
  const stand = () => { cam.position.set(view.x + SIN * view.d * 0.6, view.d * 0.8, view.z + COS * view.d * 0.6); cam.lookAt(view.x, 0, view.z); cam.updateMatrixWorld(); };
  // The point on the ground under a point of the screen, and the other way round.
  function under(x, y) {
    ray.setFromCamera(new T.Vector2((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2), cam);
    return ray.ray.intersectPlane(ground, new T.Vector3()) || new T.Vector3(view.x, 0, view.z);
  }
  const onScreen = (x, y, z) => { v.set(x, y, z).project(cam); return [((v.x + 1) * innerWidth) / 2, ((1 - v.y) * innerHeight) / 2]; };
  // Out of the picture, or behind the line on top, the tools below and the buttons on the right, although it could be seen.
  function away({ x, z }) {
    const [a, b] = onScreen(x, 0, z);
    return (a < 60 || a > innerWidth - 110 || b < 90 || b > innerHeight - 84) && Math.hypot(within(x) - view.x, within(z) - view.z) > 1;
  }
  // Metres to a point of the screen, so that lines and marks keep their size.
  const pixel = () => (view.d * 0.536) / innerHeight;
  // Drags the ground from one point of the screen to another, closer or further away on the way.
  // Closer to what he has in his hand or has chosen, not to the middle of the yard.
  const nearer = (f) => { want = Math.max(NEAR, Math.min(far(), (want || view.d) * f)); trail = f < 1; play("click"); };
  function pull(x0, y0, x1, y1, zoom = 1) {
    want = 0;
    trail = false;
    const a = under(x0, y0);
    view.d *= zoom;
    clamp();
    if (k === 1) stand();
    const b = under(x1, y1);
    view.x += a.x - b.x;
    view.z += a.z - b.z;
    clamp();
    if (k === 1) stand();
  }
  // The picture for the shadows reaches over the whole base. Nobody moves, so it is drawn only when something changes.
  let stirred = true;
  const stir = () => (stirred = true);
  function frame(big) {
    if (wide === big) return;
    wide = big;
    const f = big ? (s.town ? 35 : 31) : 19;
    Object.assign(sun.shadow.camera, { left: -f, right: f, top: f, bottom: -f });
    sun.shadow.camera.updateProjectionMatrix();
    cam.far = big ? 150 : 90;
    cam.updateProjectionMatrix();
    R.shadowMap.autoUpdate = true;
    stir();
  }
  // Called when the usual picture is set: glides from there to the view from above and back.
  function look(dt) {
    if (!on && !k) return;
    const goal = trail && !grab && (hand || picked);
    if (goal) {
      const { x, z } = view, m = Math.min(1, dt * 7);
      view.x += (goal.x - x) * m;
      view.z += (goal.z - z) * m;
      clamp();
      trail = !!want || Math.hypot(view.x - x, view.z - z) > 0.01;
    } else trail = false;
    if (want) { view.d += (want - view.d) * Math.min(1, dt * 7); if (Math.abs(want - view.d) < 0.2) want = 0; clamp(); }
    k = Math.max(0, Math.min(1, k + (on ? dt : -dt) / GLIDE));
    frame(k > 0);
    if (!k) return;
    const e = k * k * (3 - 2 * k), at = g.eye(), { dir } = g.world.mood, { fog } = scene;
    const between = () => {
      eye.set(at.x, at.y + 0.7, at.z).lerp(v.set(view.x, 0, view.z), e);
      cam.position.copy(usual).lerp(v.set(view.x + SIN * view.d * 0.6, view.d * 0.8, view.z + COS * view.d * 0.6), e);
      cam.lookAt(eye);
      cam.updateMatrixWorld();
    };
    usual.copy(cam.position);
    between();
    // What his fingers do is measured with this picture, and it may move the picture.
    if (on) { live(dt); between(); }
    fog.near += (view.d * 1.1 - fog.near) * e;
    fog.far += (view.d * 1.1 + 60 - fog.far) * e;
    sun.target.position.set(0, 0, 0);
    sun.position.set(dir[0] * 1.9, dir[1] * 1.9, dir[2] * 1.9);
    R.shadowMap.autoUpdate = false;
    R.shadowMap.needsUpdate = stirred || !on;
    stirred = false;
  }

  // ---------- what helps to see where a thing goes ----------
  const flat = (geo, uniforms, fragmentShader, order) => {
    const m = new T.Mesh(geo.rotateX(-Q), new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms, fragmentShader, vertexShader: "varying vec2 p; void main() { vec4 w = modelMatrix * vec4(position, 1.); p = GROUND; gl_Position = projectionMatrix * viewMatrix * w; }".replace("GROUND", order === 2 ? "w.xz" : "position.xz") }));
    m.renderOrder = order;
    m.visible = false;
    scene.add(m);
    return m;
  };
  // Cells of one metre around it. Walls run along the lines.
  const net = flat(new T.PlaneGeometry(26, 26), { at: { value: new T.Vector2() }, tint: { value: new T.Color() } }, `uniform vec2 at; uniform vec3 tint; varying vec2 p;
    void main() {
      vec2 q = abs(fract(p + .5) - .5) / fwidth(p);
      gl_FragColor = vec4(mix(tint, vec3(1.), .55), (1. - min(min(q.x, q.y) / 1.3, 1.)) * (1. - smoothstep(3., 11., length(p - at))) * .5);
    }`, 2);
  // The room it takes with a frame around it, and an arrow where its front is.
  const outlined = () => flat(new T.PlaneGeometry(12, 12), { size: { value: new T.Vector3() }, tint: { value: new T.Color() }, px: { value: 0.05 }, front: { value: 1 } }, `uniform vec3 size, tint; uniform float px, front; varying vec2 p;
    float inside(float d) { return 1. - smoothstep(-px, px, d); }
    void main() {
      float d = size.z > 0. ? length(p) - size.z : max(abs(p.x) - size.x, abs(p.y) - size.y), t = max(.05, px * 2.2), k = clamp(px * 11., .55, 1.1);
      vec2 q = vec2(abs(p.x), p.y - (size.z > 0. ? size.z : size.y) - t - px * 3.);
      float arrow = front * inside(max(-q.y, q.x * 1.1 + q.y - k)), edge = inside(abs(d - t * .5) - t * .5);
      gl_FragColor = vec4(mix(tint, vec3(1.), arrow), max(max(edge, arrow), inside(d) * .12));
    }`, 3);
  const pad = outlined(), doors = [0, 1, 2, 3].map(outlined);
  for (const m of [pad, ...doors]) m.material.depthTest = false;
  function mark(t, x, z, spin, tint, pane = pad) {
    const { r = 0, hw = r, hd = r } = footprint(t), u = pane.material.uniforms;
    pane.visible = true;
    pane.position.set(x, 0.13, z);
    pane.rotation.y = spin;
    u.size.value.set(hw, hd, r);
    u.tint.value.setHex(tint);
    u.px.value = pixel();
    u.front.value = +(yard.turns(t) > 2);
  }
  // The thing itself with everything one can see on it, only in green or red.
  const glass = new Map(), ghost = new T.Group();
  scene.add(ghost);
  // A copy of what stands already. What the door of a gate remembers is not copied.
  const copy = (m) => { const { userData } = m; m.userData = {}; const c = m.clone(); m.userData = userData; return c; };
  const glassOf = (m) => { if (!glass.has(m)) glass.set(m, Object.assign(m.clone(), { transparent: true, opacity: 0.93 })); return glass.get(m); };
  const paint = (no) => { for (const m of glass.values()) { m.color.setHex(no ? 0xff8a78 : 0x9cffb4); m.emissive?.setHex(no ? 0x5c1006 : 0x10602c); } };
  function show(m, own) {
    hide();
    const extra = [];
    m.traverse((c) => { if (c.userData.light) extra.push(c); else if (c.isMesh) { c.material = glassOf(c.material); c.castShadow = false; c.renderOrder = 4; } else if (c.isSprite) extra.push(c); });
    for (const c of extra) c.removeFromParent();
    m.position.set(0, 0, 0);
    m.rotation.set(0, 0, 0);
    m.visible = true;
    ghost.add(m);
    ghost.userData.own = own;
    ghost.visible = true;
  }
  function hide() {
    for (const m of [...ghost.children]) { m.removeFromParent(); if (ghost.userData.own) dispose(m); }
    for (const m of [net, ghost, pad, ...doors]) m.visible = false;
  }
  // A bright line around what is chosen: the same shape once more, a little thicker and seen from inside.
  const rim = new T.MeshBasicMaterial({ color: TEAL, side: T.BackSide, fog: false, toneMapped: false }), thick = { value: 0.05 };
  rim.onBeforeCompile = (sh) => { sh.uniforms.thick = thick; sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nuniform float thick;").replace("#include <begin_vertex>", "vec3 transformed = position + normal * thick;"); };
  let shell = [];
  function outline(o) {
    for (const m of shell) { m.removeFromParent(); m.geometry.dispose(); }
    shell = [];
    const all = [];
    o?.g.traverse((m) => m.isMesh && !m.userData.light && all.push(m));
    for (const m of all) {
      // Corners have to stay closed, so every point gets one direction only.
      const p = m.geometry.attributes.position, n = m.geometry.attributes.normal, sum = {}, out = new Float32Array(p.count * 3), key = (i) => [p.getX(i), p.getY(i), p.getZ(i)].map((c) => Math.round(c * 200)).join();
      for (let i = 0; i < p.count; i++) { const a = (sum[key(i)] ??= [0, 0, 0]); a[0] += n.getX(i); a[1] += n.getY(i); a[2] += n.getZ(i); }
      for (let i = 0; i < p.count; i++) { const a = sum[key(i)], l = Math.hypot(...a) || 1; for (const j of [0, 1, 2]) out[i * 3 + j] = a[j] / l; }
      const geo = new T.BufferGeometry().setAttribute("position", p).setAttribute("normal", new T.BufferAttribute(out, 3)), line = new T.Mesh(geo, rim);
      if (m.geometry.index) geo.setIndex(m.geometry.index);
      // Around every small thing on a shelf the line would hide what it is: there only the shelf gets one.
      if (m.geometry.userData.ends) geo.setDrawRange(0, m.geometry.userData.frame);
      line.position.copy(m.position);
      line.quaternion.copy(m.quaternion);
      line.scale.copy(m.scale);
      m.parent.add(line);
      shell.push(line);
    }
  }
  // A sign over every wall that can be put together again.
  const sign = (() => {
    const c = document.createElement("canvas"), x = c.getContext("2d");
    c.width = c.height = 96;
    x.fillStyle = "#e8952e";
    x.strokeStyle = "#2b1608";
    x.lineWidth = 6;
    x.beginPath();
    x.arc(48, 48, 42, 0, 7);
    x.fill();
    x.stroke();
    x.translate(20, 20);
    x.scale(56 / 24, 56 / 24);
    x.fillStyle = "#2b1608";
    x.fill(new Path2D(glyph("wall").match(/ d="([^"]+)"/)[1]));
    return Object.assign(new T.CanvasTexture(c), { colorSpace: T.SRGBColorSpace });
  })();
  let signs = [];
  function post() {
    for (const m of signs) { m.removeFromParent(); m.material.dispose(); }
    signs = !on ? [] : g.world.objects.filter((o) => (o.hole || o.ruin) && yard.repairs(g.world, s, o)[0]?.o === o).map((o) => {
      const m = new T.Sprite(new T.SpriteMaterial({ map: sign, depthTest: false, fog: false, toneMapped: false, sizeAttenuation: false }));
      m.position.set(o.x, 1.5, o.z);
      m.renderOrder = 6;
      m.userData.o = o;
      scene.add(m);
      return m;
    });
  }

  // ---------- a thing in his hand ----------
  let turning = [], beat = 0, jolt = 0;
  const focus = () => under(innerWidth / 2, innerHeight * 0.46);
  function judge() {
    hand.no = yard.hindrance(g.world, s, hand);
    paint(hand.no);
    hint();
  }
  // Takes what was chosen in the window, or lifts what stands already. In the hand it is nowhere, so it is not in its own way.
  function hold(t, o = null, at = null) {
    drop();
    choose(null);
    hand = { t, o, folk: o?.folk, x: o?.x, z: o?.z, rot: o ? o.rot : 0, no: "", aimed: false };
    // What stands in the garage comes along.
    hand.along = o?.t === "garage" ? g.world.objects.filter((v) => v.housed) : o?.t === "carbay" && homed(s) ? g.world.objects.filter((v) => v.t === "truck") : [];
    if (o) {
      const all = copy(o.g);
      for (const v of hand.along) { const m = copy(v.g), q = v.t === "truck" ? { ...BERTH, rot: homed(s) > 0 ? 0 : 2 * Q } : SLOTS[v.t]; m.position.set(q.x, v.g.position.y, q.z); m.rotation.set(0, q.rot, 0); all.add(m); g.world.remove(v); v.g.visible = false; }
      g.world.remove(o);
      show(all, false);
      o.g.visible = false;
      stir();
    }
    else show(scenery(t), true);
    if (at) Object.assign(hand, at);
    else if (!o) {
      // A wall is wanted in a gap of the house first.
      const c = focus(), gap = FORT.includes(t) && yard.gaps(g.world, s).sort((a, b) => Math.hypot(a.x - c.x, a.z - c.z) - Math.hypot(b.x - c.x, b.z - c.z)).find((q) => !yard.hindrance(g.world, s, { t, x: q.x, z: q.z, rot: q.along ? 0 : Q }));
      Object.assign(hand, gap ? { x: gap.x, z: gap.z, rot: gap.along ? 0 : Q } : yard.nearby(g.world, s, hand, c.x, c.z));
    }
    // px, pz, spin: where it is drawn, a moment behind. mid: half its height.
    Object.assign(hand, { spin: hand.rot, px: hand.x, pz: hand.z, mid: Math.min(2.2, new T.Box3().setFromObject(ghost).max.y) / 2 });
    ghost.position.set(hand.x, 0, hand.z);
    ghost.rotation.y = hand.spin;
    judge();
    draw();
  }
  // Out of the hand again. What stood somewhere goes back there.
  function drop() {
    if (!hand) return;
    const { o, along } = hand;
    if (o) { o.g.visible = true; g.world.set(o, o.x, o.z, o.rot); for (const v of along) { v.g.visible = true; g.world.set(v, v.x, v.z, v.rot); } stir(); }
    hand = grab = null;
    hide();
  }
  function aim(x, z) {
    const at = yard.snap(g.world, s, hand, x, z);
    if (at.x === hand.x && at.z === hand.z && at.rot === hand.rot) return;
    hand.spin += Math.atan2(Math.sin(at.rot - hand.rot), Math.cos(at.rot - hand.rot));
    Object.assign(hand, at);
    judge();
  }
  // Always onwards in the same direction, so that he sees it turn.
  const onwards = (t, a, b) => (yard.turns(t) < 4 ? Q : (((b - a) % (4 * Q)) + 4 * Q) % (4 * Q));
  function turn() {
    const o = picked;
    if (hand) {
      const rot = yard.turned(hand.t, hand.rot);
      hand.spin += onwards(hand.t, hand.rot, rot);
      hand.rot = rot;
      hand.aimed = true;
      play("click");
      return judge();
    }
    if (!o || !yard.movable(o)) return;
    const from = o.rot, rot = yard.turned(o.t, from), by = onwards(o.t, from, rot);
    if (yard.move(g.world, s, o, { x: o.x, z: o.z, rot })) {
      turning = turning.filter((q) => q.o !== o);
      turning.push({ o, by, t: 0 });
      play("drop");
      return settle(o);
    }
    // No room to turn here: it comes into his hand, turned and red, so he sees why and can put it elsewhere.
    hold(o.t, o);
    hand.spin += by;
    hand.rot = rot;
    hand.aimed = true;
    judge();
    deny();
  }
  // Why it does not fit is written on top already.
  const deny = (text) => { play("full"); jolt = 0.3; if (text) g.say(text); };
  // After every change: whoever stood there steps aside, the shadows are drawn again and the game is saved.
  function settle(but) {
    g.shove(but);
    stir();
    post();
    g.changed();
  }
  function put() {
    if (!hand) return;
    // Nothing is built where he does not see it: the first press only shows him the place.
    if (away(hand)) { trail = true; return play("click"); }
    if (hand.no) return deny();
    const { t, o, x, z, rot } = hand;
    if (o) {
      drop();
      yard.move(g.world, s, o, { x, z, rot });
      play("drop");
      g.burst(x, 0.2, z, [0x9a8a68, 0x7d6f52], 7, 0.7);
      settle(o);
      if (guest) return close();
      choose(o);
      return draw();
    }
    const b = yard.build(g.world, s, hand), gap = g.world.openings.some((q) => q.x === x && q.z === z);
    if (!b) return deny("Не хватает: " + list(Object.fromEntries(missing(s, BUILDS[t].cost))));
    play("build");
    g.burst(x, 0.4, z, [0xc79a6a, 0x9c7650], 12, 1);
    g.gainXp(8);
    const before = last;
    last = { t, x, z };
    drop();
    settle(g.world.objects.find((v) => v.built === b));
    if (!SERIES.includes(t) || missing(s, BUILDS[t].cost).length) { close(); return g.raised?.(t); }
    // The next one: another gap of the house, or further on in the direction he builds.
    const [dx, dz] = yard.quarter(rot) % 2 ? [0, 2] : [2, 0], way = before?.t === t && before.x - x === dx && before.z - z === dz ? -1 : 1;
    const next = [...(gap ? yard.gaps(g.world, s).sort((p, q) => Math.hypot(p.x - x, p.z - z) - Math.hypot(q.x - x, q.z - z)).map((q) => ({ x: q.x, z: q.z, rot: q.along ? 0 : Q })) : []), { x: x + dx * way, z: z + dz * way, rot }, { x: x - dx * way, z: z - dz * way, rot }];
    hold(t, null, next.find((q) => !yard.hindrance(g.world, s, { t, ...q })) || yard.nearby(g.world, s, { t, rot }, x, z));
    trail = away(hand);
  }

  // ---------- what stands already ----------
  function choose(o) {
    outline(null);
    if (!hand) hide();
    picked = o;
    sure = false;
    if (!o) return;
    if (o.hole || o.ruin) {
      // Where a wall is missing he sees the one that could stand there.
      const [{ k: how, o: at }] = yard.repairs(g.world, s, o);
      show(how === "mend" ? whole(s, at.brick) : scenery(at.ruin.t), true);
      ghost.position.set(o.x, 0, o.z);
      ghost.rotation.y = o.rot;
      paint("");
    } else outline(o);
  }
  // What his finger means: the thing whose place on the screen is closest. Small ones win over the floor they stand on.
  function hit(x, y) {
    let best = null, bd = 1e9;
    for (const o of g.world.objects) {
      const known = yard.movable(o) || o.hole || o.ruin || ["well", "truck"].includes(o.t);
      if (!known || (o.hole && !yard.repairs(g.world, s, o).length)) continue;
      const { r = 0, hw = r, hd = r } = o.hw ? { hw: o.hw, hd: o.hd } : footprint(o.t, o.rot), tall = (o.tall ??= Math.min(2.2, new T.Box3().setFromObject(o.g).max.y));
      let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
      for (const i of [-1, 1]) for (const j of [-1, 1]) for (const h of [0, tall]) { const [a, b] = onScreen(o.x + i * hw, h, o.z + j * hd); x0 = Math.min(x0, a); x1 = Math.max(x1, a); y0 = Math.min(y0, b); y1 = Math.max(y1, b); }
      const out = Math.hypot(Math.max(0, x0 - x, x - x1), Math.max(0, y0 - y, y - y1)), d = out * 2 + Math.hypot((x0 + x1) / 2 - x, (y0 + y1) / 2 - y) * 0.3 + (o.t === "floor" ? 14 : o.t === "rug" ? 8 : 0);
      if (out < 22 && d < bd) { best = o; bd = d; }
    }
    // The sign over a broken wall counts as well.
    for (const m of signs) { const [a, b] = onScreen(m.position.x, m.position.y, m.position.z); if (Math.hypot(a - x, b - y) < 20) return m.userData.o; }
    return best;
  }
  function touch(x, y, mouse) {
    if (hand) {
      const p = under(x, y), [a, b] = onScreen(hand.x, 0, hand.z);
      // With the mouse a second click on the same place puts it down.
      if (mouse && hand.aimed && Math.hypot(a - x, b - y) < 14) return put();
      hand.aimed = true;
      return aim(p.x, p.z);
    }
    const o = hit(x, y);
    if (o && !yard.movable(o) && !o.hole && !o.ruin) { choose(null); play("click"); g.say(yard.titleOf(o) + (o.t === "truck" ? (homed(s) ? ": стоит в автобоксе" : ": его толкают руками") : ": останется на своём месте")); return draw(); }
    if (o || picked) play("click");
    choose(o);
    draw();
  }
  function fix(how) {
    const job = picked && yard.repairs(g.world, s, picked).find((q) => q.k === how);
    if (!job) return;
    const no = yard.barred(g.world, s, job);
    if (no) return deny(no);
    if (missing(s, job.cost).length) return deny("Не хватает: " + list(Object.fromEntries(missing(s, job.cost))));
    choose(null);
    restore(how, job.o);
    draw();
  }
  // Puts a wall together again, here and in the window he gets when he stands in front of it.
  function restore(how, o) {
    const { x, z } = o, done = how === "mend" ? yard.mend(g.world, s, o) : how === "rebuild" ? yard.rebuild(g.world, s, o) : (yard.sweep(g.world, s, o), true);
    if (!done) return false;
    play(how === "sweep" ? "crumble" : "build");
    g.burst(x, 0.6, z, how === "sweep" ? [0x9a8a68, 0x7d6f52] : [0xc79a6a, 0x9c7650], 14, 1.1);
    if (how !== "sweep") g.gainXp(8);
    settle(how === "mend" ? o.part : g.world.objects.find((v) => v.built === done));
    return true;
  }
  function improve(b, fn) {
    const cost = fn === repair ? GRADES[b.grade || 0].fix : GRADES[(b.grade || 0) + 1].cost;
    if (!g.improve(b, fn)) return deny(fn === repair && b.hp >= fortHp(b, s) ? "Стена цела" : "Не хватает: " + list(Object.fromEntries(missing(s, cost))));
    play("build");
    if (fn === upgrade) g.graded();
    settle();
    choose(picked);
    draw();
  }
  function scrap() {
    const o = picked;
    if (yard.holds(o.built)) return deny("Сначала заберите вещи");
    if (!sure) { sure = true; play("click"); return draw(); }
    outline(null);
    const no = yard.scrap(g.world, s, o);
    choose(no ? o : null);
    if (no) { draw(); return deny(no); }
    play("crumble");
    g.burst(o.x, 0.5, o.z, [0xc79a6a, 0x9c8f90], 14, 1.1);
    settle();
    draw();
  }

  // ---------- fingers, mouse and keys ----------
  const fingers = new Map(), keys = new Set();
  let act = null, grab = null;
  const apart = ([a, b]) => Math.max(20, Math.hypot(a.x - b.x, a.y - b.y)), middle = ([a, b]) => [(a.x + b.x) / 2, (a.y + b.y) / 2];
  const follow = () => { const { f, dx, dy } = grab, p = under(f.x + dx, Math.max(66, f.y + dy)); aim(p.x, p.z); };
  // How far from the finger a thing has to be, so that it can be seen.
  const lift = () => { const { r = 0, hw = r, hd = r } = footprint(hand.t); return Math.min(150, 50 + (Math.max(hw, hd) * 0.8) / pixel()); };
  el.addEventListener("pointerdown", (e) => {
    if (!on || e.button) return;
    try { el.setPointerCapture(e.pointerId); } catch { /* A finger that is gone already. */ }
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (fingers.size > 1) {
      // He wanted to zoom, but the first finger was down a moment earlier and has pushed the thing already.
      if (grab && e.timeStamp - act.at < 350) {
        const { o, lifted, ...was } = grab.was;
        if (lifted) { drop(); choose(o); draw(); } else { Object.assign(hand, was); judge(); }
      }
      act = grab = null;
      return;
    }
    // Close to its foot or to its middle: a wall is grabbed at any of its corners.
    const to = (h) => { const [a, b] = onScreen(hand.x, h, hand.z); return Math.hypot(a - e.clientX, b - e.clientY); };
    act = { x: e.clientX, y: e.clientY, at: e.timeStamp, mouse: e.pointerType === "mouse", mine: hand ? Math.min(to(0), to(hand.mid)) < Math.max(44, lift() - 20) : !!picked && yard.movable(picked) && hit(e.clientX, e.clientY) === picked, how: "" };
  });
  el.addEventListener("pointermove", (e) => {
    const f = fingers.get(e.pointerId);
    if (!on || !f) return;
    const two = fingers.size === 2 && [...fingers.values()], from = two && [...middle(two), apart(two)], { x, y } = f;
    f.x = e.clientX;
    f.y = e.clientY;
    if (two) return pull(from[0], from[1], ...middle(two), from[2] / apart(two));
    if (!act) return;
    if (!act.how && Math.hypot(f.x - act.x, f.y - act.y) > (act.mouse ? 4 : 9)) {
      act.how = act.mine ? "drag" : "pan";
      if (act.mine) {
        const lifted = !hand;
        if (lifted) hold(picked.t, picked);
        const { o, x, z, rot, spin, aimed } = hand, was = { o, x, z, rot, spin, aimed, lifted };
        hand.aimed = true;
        const [a, b] = onScreen(hand.x, 0, hand.z);
        grab = { f, was, dx: a - act.x, dy: b - act.y, mouse: act.mouse, side: act.x > innerWidth / 2 ? -1 : 1 };
      }
    }
    if (act.how === "pan") pull(x, y, f.x, f.y);
  });
  const up = (e) => {
    if (!fingers.delete(e.pointerId) || !on) return;
    if (e.type === "pointerup" && act && !act.how && !fingers.size) touch(e.clientX, e.clientY, act.mouse);
    if (hand && grab) follow();
    grab = null;
    // After two fingers the one that is left goes on dragging the ground.
    const [rest] = fingers.values();
    act = rest ? { x: rest.x, y: rest.y, how: "pan" } : null;
  };
  el.addEventListener("pointerup", up);
  el.addEventListener("pointercancel", up);
  el.addEventListener("wheel", (e) => { if (!on) return; e.preventDefault(); pull(e.clientX, e.clientY, e.clientX, e.clientY, Math.exp(Math.max(-60, Math.min(60, e.deltaY)) * 0.004)); }, { passive: false });
  window.addEventListener("keyup", (e) => keys.delete(e.code));
  window.addEventListener("blur", () => keys.clear());
  function key(e) {
    const c = e.code;
    if (/^(Enter|Space|Tab|Arrow)/.test(c)) e.preventDefault();
    keys.add(c);
    if (e.repeat) return;
    if (c === "KeyR") turn();
    else if (c === "Enter" || c === "KeyE") put();
    else if (c === "KeyB") close();
    else if (c === "Escape") { if (hand) back(); else if (picked) { choose(null); draw(); } else close(); }
  }
  function live(dt) {
    beat += dt;
    jolt = Math.max(0, jolt - dt);
    const held = (a, b) => +(keys.has(a) || keys.has(b)), x = held("KeyD", "ArrowRight") - held("KeyA", "ArrowLeft"), y = held("KeyS", "ArrowDown") - held("KeyW", "ArrowUp"), zoom = held("Minus", "NumpadSubtract") - held("Equal", "NumpadAdd"), [cx, cy] = [innerWidth / 2, innerHeight / 2];
    if (x || y || zoom) pull(cx + x * dt * 500, cy + y * dt * 500, cx, cy, Math.exp(zoom * dt * 1.6));
    if (hand && grab) {
      // The thing comes out above the finger, or beside it where the screen ends. At the border the ground moves on.
      const { f } = grab, long = lift(), high = Math.max(0, Math.min(long, f.y - 66)), push = (v, a, b) => (v < a ? v - a : v > b ? v - b : 0) * dt * 9, mx = push(f.x, 48, innerWidth - 48), my = push(f.y, 50, innerHeight - 40);
      if (Math.abs(f.x - cx) > innerWidth * 0.15) grab.side = f.x > cx ? -1 : 1;
      if (!grab.mouse) { grab.dx += (Math.sqrt(long * long - high * high) * grab.side - grab.dx) * Math.min(1, dt * 9); grab.dy += (-high - grab.dy) * Math.min(1, dt * 9); }
      if (mx || my) pull(cx + mx, cy + my, cx, cy);
      follow();
    }
    if (hand) {
      const m = Math.min(1, dt * 22), tint = hand.no ? RED : GREEN;
      hand.px += (hand.x - hand.px) * m;
      hand.pz += (hand.z - hand.pz) * m;
      ghost.position.set(hand.px + Math.sin(jolt * 60) * jolt * 0.5, 0, hand.pz);
      ghost.rotation.y += (hand.spin - ghost.rotation.y) * Math.min(1, dt * 16);
      mark(hand.t, ghost.position.x, hand.pz, ghost.rotation.y, tint);
      net.visible = true;
      net.position.set(hand.x, 0.12, hand.z);
      net.material.uniforms.at.value.set(hand.px, hand.pz);
      net.material.uniforms.tint.value.setHex(tint);
      // With a wall in his hand he sees where the house is still open.
      const open = FORT.includes(hand.t) ? yard.gaps(g.world, s, hand.o?.built).filter((q) => q.x !== hand.x || q.z !== hand.z) : [];
      doors.forEach((m, i) => { m.visible = !!open[i]; if (open[i]) mark("wall", open[i].x, open[i].z, open[i].along ? 0 : Q, GOLD, m); });
    } else if (picked && !picked.hole && !picked.ruin) mark(picked.t, picked.x, picked.z, picked.g.rotation.y, TEAL);
    thick.value = pixel() * 2.2;
    turning = turning.filter((q) => {
      q.t = Math.min(1, q.t + dt * 5);
      q.o.g.rotation.y = q.o.rot - q.by * (1 - q.t) ** 2;
      stir();
      return q.t < 1;
    });
    for (const m of signs) { m.visible = !hand && m.userData.o !== picked; m.scale.setScalar(((30 + Math.sin(beat * 4) * 2) / innerHeight) * 0.536); }
  }

  // ---------- the screen ----------
  // What it costs, with what he has when that is not enough or when stock is set.
  const chips = (cost, stock) => '<em class="price">' + Object.entries(cost).map(([i, n]) => { const have = count(s, i); return '<i class="' + (have < n ? "short" : "") + '">' + g.art(i) + (stock || have < n ? have + "/" : "") + n + "</i>"; }).join("") + "</em>";
  const KEYS = { turn: "R", put: "Enter", back: "Esc", done: "B" };
  const tool = (op, pic, text, cls = "") => '<button data-b="' + op + '" class="' + cls + '"' + (KEYS[op] ? ' title="' + KEYS[op] + '"' : "") + ">" + pic + "<span>" + text + "</span></button>";
  const what = (pic, name, more) => '<div class="what">' + pic + "<p><b>" + name + "</b>" + more + "</p></div>";
  function tray() {
    if (hand) {
      const { t, o } = hand;
      return '<div class="tray">' + tool("back", glyph("close"), guest ? "Пусть здесь" : "Отмена") + what(picture(o || { t }), o ? yard.titleOf(o) : BUILDS[t].name, o ? "<small>" + (guest ? "Место можно поменять и потом" : "Новое место") + "</small>" : chips(BUILDS[t].cost, true) + '<small class="note">' + BUILDS[t].note + "</small>") + tool("put", glyph("check"), "Поставить", "gold") + tool("turn", glyph("turn"), "Повернуть") + "</div>";
    }
    const o = picked, b = o.built, jobs = o.hole || o.ruin ? yard.repairs(g.world, s, o) : [], next = isFort(b) && GRADES[(b.grade || 0) + 1], hurt = isFort(b) && b.hp < fortHp(b, s), short = (cost) => (missing(s, cost).length ? "dim" : "");
    const more = sure ? "Вернётся: " + list(yard.refund(b)) : jobs.length ? (o.hole && !o.ruin ? "Через неё в дом заходят зомби" : "Часть материала уцелела") : isFort(b) ? GRADES[b.grade || 0].name + ", " + Math.ceil(b.hp) + " из " + fortHp(b, s) : b?.store ? "Занято ячеек: " + b.store.filter(Boolean).length + " из " + b.store.length : b && yard.holds(b) ? "Внутри есть вещи" : b || o.folk ? "" : o.t === "fire" ? "Стоит во дворе" : "Из старого дома";
    // Turning stays in the same corner, whether the thing stands or is in his hand.
    return '<div class="tray">' + what(picture(o), yard.titleOf(o), more && "<small>" + more + "</small>") + (b ? tool("scrap", glyph("trash"), sure ? "Точно?" : "Убрать", sure ? "red" : "") : "") +
      jobs.map((q) => tool("fix:" + q.k, q.k === "sweep" ? glyph("trash") : chips(q.cost), jobs.length > 2 && q.k === "mend" ? "Стена дома" : REPAIR[q.k], q.k === "sweep" ? "" : "gold " + (yard.barred(g.world, s, q) ? "dim" : short(q.cost)))).join("") +
      (next ? tool("grade", chips(next.cost), "Улучшить", short(next.cost)) : "") + (isFort(b) ? tool("mend", chips(GRADES[b.grade || 0].fix), "Починить", hurt ? short(GRADES[b.grade || 0].fix) : "dim") : "") +
      (yard.movable(o) ? tool("move", glyph("move"), "Переместить") + tool("turn", glyph("turn"), "Повернуть") : "") + "</div>";
  }
  const picture = (o) => g.art(o.hole || o.ruin ? o.ruin?.t || "wall" : o.folk ? o.t + ":" + (o.guest ? "guest" : o.folk) : o.t);
  // The line on top: why it does not fit, what to do, or what the story asks for.
  function hint() {
    const p = root.querySelector("header p");
    if (!p) return;
    p.className = hand?.no ? "bad" : "";
    p.textContent = hand ? hand.no || (guest ? "Поставьте палатку, где вам нравится" : hand.o ? "Перетащите на новое место" : "Перетащите или коснитесь места") : picked ? "" : "Коснитесь вещи, чтобы передвинуть, повернуть или починить";
    root.querySelector('[data-b="put"]')?.classList.toggle("dim", !!hand?.no);
  }
  function draw() {
    if (!on) return;
    // Whoever came to put one thing up is done when it stands. Only a row of walls, or going round the yard, ends here.
    const done = (!fresh && !guest) || last;
    root.innerHTML = "<header><h2>" + glyph("wall") + (guest ? form(guest.folk, "Где ему жить?", "Где ей жить?") : fresh ? "Стройка" : "Переставить вещи") + "</h2><p></p>" + (done ? tool("done", glyph("check"), "Готово", "gold") : "") + '</header><div class="lens">' + tool("near", glyph("plus"), "Ближе") + tool("far", glyph("minus"), "Дальше") + "</div>" + (hand || picked ? tray() : "");
    hint();
  }
  // "Отмена": what stood goes back, something new was not paid for yet.
  const back = () => { const o = hand?.o; if (guest) { hand.aimed = false; return close(); } if (!o) { hand.aimed = false; return close(); } drop(); play("drop"); choose(o); draw(); };
  const OPS = { done: () => close(), near: () => nearer(0.72), far: () => nearer(1.4), back, turn, put, move: () => { play("click"); hold(picked.t, picked); }, grade: () => improve(picked.built, upgrade), mend: () => improve(picked.built, repair), scrap, fix };
  root.addEventListener("click", (e) => {
    const [op, a] = e.target.closest("[data-b]")?.dataset.b.split(":") || [];
    if (op) OPS[op](a);
  });
  // The browser makes no click while another finger is down: with one thumb he holds the thing, with the other he turns it.
  root.addEventListener("pointerdown", (e) => { const b = !e.isPrimary && e.pointerType !== "mouse" && e.target.closest("[data-b]"); if (b) { e.preventDefault(); b.click(); } });

  // t: the thing he chose in the window. Without one he goes round what stands already.
  // o: the tent of somebody who has just come: it is in his hand at once, and with that he is done.
  function open({ t = null, o = null } = {}) {
    if (on) return;
    on = true;
    hand = picked = last = null;
    fresh = !!t;
    guest = o;
    want = 0;
    fingers.clear();
    keys.clear();
    // Almost the whole yard, but close enough to hit a chair with a finger.
    Object.assign(view, { x: 2, z: 0.6, d: Math.min(OVER, far()) });
    trail = false;
    g.still(true);
    document.body.classList.add("building");
    root.innerHTML = "";
    root.hidden = false;
    play("open");
    post();
    if (o) { hold(o.t, o); Object.assign(view, { x: o.x, z: o.z, d: Math.min(CLOSE * 1.25, far()) }); clamp(); return draw(); }
    if (!t) return draw();
    hold(t, null, FORT.includes(t) ? null : yard.nearby(g.world, s, { t, rot: 0 }, ...g.ahead()));
    // Near enough to see how it looks and how it stands, with the house in the picture. The whole base is one step away.
    Object.assign(view, { x: hand.x, z: hand.z, d: Math.min(CLOSE, far()) });
    clamp();
  }
  function close() {
    if (!on) return;
    // What he was moving stays where he left it, if it fits. Something new that he had put somewhere but not built is
    // not paid for either, and he is told so.
    if (hand?.o && hand.aimed && !hand.no) put();
    else if (hand?.aimed) g.say(hand.o ? yard.titleOf(hand.o) + ": на старом месте" : "Не поставлено: " + low(BUILDS[hand.t].name));
    drop();
    choose(null);
    on = false;
    act = grab = null;
    for (const q of turning) q.o.g.rotation.y = q.o.rot;
    turning = [];
    post();
    root.hidden = true;
    root.innerHTML = "";
    document.body.classList.remove("building");
    play("drop");
    g.still(false);
    g.changed();
    const who = guest?.folk;
    guest = null;
    if (who) g.housed(who);
  }
  return { open, close, look, key, restore, get on() { return on; }, get view() { return view; }, get hand() { return hand; }, get picked() { return picked; }, nearer, turn, put, aim, choose, hit, onScreen, redraw: draw, get grab() { return grab; }, get k() { return k; } };
}
