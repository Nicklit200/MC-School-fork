// He opens what he puts together at home and sees it large. At the left edge lies his inventory, see rigbag.js, and out of it he puts on
// whatever he has. A wheel, and there is a wheel; a chain, and it runs. What is missing is a pale blue shape, and along the lower edge a small
// round sign for each kind of thing shows how far it is. The bicycle leans against the wall where it really stands, see rigplace.js, and his
// finger leads his eye around it. Motorcycle and car stand on a stage that turns under his finger, in the corner of rigroom.js.
// Which things there are and what goes on when: rig.js. How they look: rigbike.js, rigmoto.js, riggrom.js. The bicycle he puts together
// part by part, see rigparts.js, motorcycle and car node by node, see rignodes.js. The world stands still meanwhile, the page is drawn by
// the renderer of the game with a scene of its own that is gone again as soon as he goes.
import * as T from "three";
import { glyph } from "./icons.js";
import { DONE, RIG, has, opens } from "./rig.js";
import { GHOST, LAMP, Shop } from "./rigkit.js";
import { room } from "./rigroom.js";
import { WALL, place as spotOf } from "./rigplace.js";
import { createRest } from "./rigrest.js";
import { wallOf } from "./bay.js";
import { motes } from "./worksite.js";
import { MODELS } from "./rigmodels.js";
import { createNodes } from "./rignodes.js";
import { createPieces } from "./rigparts.js";
import { button, idOf } from "./pins.js";
import "./rigicons.js";
import "./rigsound.js";

const P = Math.PI, { sin, cos, max, min, abs, hypot, exp } = Math, FOV = 30, V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const soft = (u) => u * u * (3 - 2 * u), clamp = (v, a, b) => (v < a ? a : v > b ? b : v), near = (a, b) => { let d = (b - a) % (2 * P); if (d > P) d -= 2 * P; if (d < -P) d += 2 * P; return d; };
// How far he can tip it: a little from below, and well from above. How far his thumb pushes something home that waits for it.
const LOW = -0.06, HIGH = 0.72, PUSH = 42;
// Around the bicycle at its wall his eye goes so far to both sides, and from near the ground to rather high. Beyond that it only gives a little.
const WIDE = (75 * P) / 180, DOWN = 0.0, UP = 0.95, GIVE = 0.16;
const held = (v, a, b) => (v < a ? a - GIVE * (1 - exp((v - a) / GIVE)) : v > b ? b + GIVE * (1 - exp((b - v) / GIVE)) : v);
// What the corner of motorcycle and car looks like, by how far the garage is.
const CORNER = ["shed", "shed", "garage", "works"];

// g: what the game lends: { R, scene, s, play, say, save, changed, resize, mild, panel, rest, resume, art(k), finish(k), born(k), left(k),
// workshop(p): the window in which this can be made, world(): the yard }.
export function createRig(g) {
  const { s } = g;
  let on = null;
  function open(k) {
    if (on || !opens(s, k)) return false;
    if (!g.panel().mode) g.rest();
    try { on = show(k); } catch (e) { console.error(e); on = null; document.body.classList.remove("rigging"); g.resize(); g.resume(); return false; }
    return true;
  }

  function show(k) {
    const start = performance.now(), { R } = g, kit = typeof MODELS[k] === "function" ? MODELS[k](g) : MODELS[k], scene = new T.Scene(), cam = new T.PerspectiveCamera(FOV, 2, 0.05, kit.leans ? 130 : 60), hall = kit.leans ? spotOf(s, g.world?.()) : room({ style: CORNER[wallOf(s).level], ...kit.room });
    let clock = 0, W = 0, H = 0, size = "", over = false, phase = "work", told = 0, left = 0, work = null, waits = [];

    // ---------- light ----------
    // The same kinds of light as in the yard: with others the renderer would have to build all its programs anew. At its wall the bicycle has the
    // light of that place.
    const sun = hall.sun || new T.DirectionalLight(0xffdcae, 2.5), sky = hall.sky || new T.HemisphereLight(0xc2d0dc, 0x7a5a3e, 1.5), lamps = [], [lx, ly, lz] = hall.lamp, big = kit.room.round || 1.1, grand = max(1, big / 1.3), power = hall.power || 7.5, bright = sun.intensity;
    scene.fog = hall.fog || new T.Fog(0x0d0906, 60, 90);
    if (!hall.sun) {
      sun.castShadow = true;
      sun.shadow.mapSize.set(2048, 2048);
      sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.012;
      Object.assign(sun.shadow.camera, { left: -big * 2.1, right: big * 2.1, top: big * 2, bottom: -big * 1.6, near: 0.5, far: 14 * grand });
      sun.position.set(2.1 * grand, 4.7 * grand, 2.7 * grand);
      scene.add(sun, sun.target, sky);
    }
    scene.add(hall.root, hall.stage);
    let count = 0;
    g.scene?.traverseVisible((o) => { if (o.isPointLight) count++; });
    for (let i = 0; i < max(1, count); i++) { const l = new T.PointLight(hall.hue || 0xffb062, 0, hall.far || 7 * grand, 1.5); lamps.push(l); scene.add(l); }
    lamps[0].position.set(lx, ly - 0.22, lz + 0.1);
    LAMP.value = 1;

    // ---------- what stands there ----------
    const car = new T.Group(), body = new T.Group(), base = new T.Group();
    hall.stage.add(car);
    car.position.y = hall.high + kit.lift;
    car.add(base, body);
    // Against its wall: the stage looks along it, and does not turn.
    if (kit.leans) hall.stage.rotation.y = P / 2;
    kit.base?.(body);
    if (kit.nodes) { const b = new Shop(); kit.stand?.(b, { shut: false }); if (Object.keys(b.parts).length) b.mesh(base); }
    const spins = { far: 0, w: 0 };
    let lean = null;

    // ---------- above the picture ----------
    const el = document.createElement("div");
    el.id = "rig";
    el.innerHTML = '<header><h1>' + RIG[k].name + '</h1><small></small></header><div class="keep"></div><section class="bag"><div class="rows"></div><i class="thumb" hidden></i></section><button class="shut" data-r="shut" aria-label="Закрыть">' + glyph("close") + '</button><nav class="signs"></nav>' + (kit.nodes ? '<button class="all" data-r="all" hidden>Поставить всё</button>' : "") +
      '<p class="line" role="status"><span></span><button data-r="make" hidden>Сделать</button></p><i class="halo" hidden></i><i class="hint" hidden><i></i>' + glyph("next") + '</i><b class="won" hidden></b><i class="guide"></i><i class="held"></i><i class="dark"></i>';
    const $ = (q) => el.querySelector(q), bar = $(".line"), word = $(".line span"), make = $(".line button"), won = $(".won"), halo = $(".halo");
    let wants = "";
    function line(text, sec = 3, p = "") { word.textContent = text; wants = p; make.hidden = !p; bar.className = "line on"; told = sec; }
    // What is still missing for it can stay on his screen, see pins.js.
    const pin = () => { $(".keep").innerHTML = button(s, k === "grom" ? idOf(k) : "build:" + k, { glyph }); };
    // A ring of light at this spot of the glass, so wide.
    function ring(x, y, r) { halo.hidden = false; Object.assign(halo.style, { left: x + "px", top: y + "px" }); halo.style.setProperty("--r", r * 2 + "px"); halo.classList.remove("on"); void halo.offsetWidth; halo.classList.add("on"); }

    // ---------- sparks and dust ----------
    const dust = motes(90, false), glow = motes(150, true), rnd = (a, b) => a + Math.random() * (b - a);
    scene.add(dust.m, glow.m);
    // Dust that hangs in the light of the lamp all the time.
    const air = Array.from({ length: 46 }, () => ({ x: rnd(-0.75, 0.85), y: rnd(0.1, 2.2), z: rnd(-0.7, 0.9), a: rnd(0, 6), w: rnd(0.2, 0.7), s: rnd(0.004, 0.011) }));
    const floating = air.map((q) => glow.add({ x: q.x, y: q.y, z: q.z, life: 1e9, s: q.s, r: 1, g: 0.86, b: 0.62, a: 0.3 }));
    const sparks = (p, n, f = 1, hue = [1, 0.8, 0.44]) => { for (let i = 0; i < n; i++) { const a = rnd(0, 7), r = rnd(0.2, 1) * f; glow.add({ x: p.x, y: p.y, z: p.z, vx: cos(a) * r, vy: rnd(0.1, 1.2) * f, vz: sin(a) * r, life: rnd(0.2, 0.5), s: rnd(0.005, 0.012), r: hue[0], g: hue[1], b: hue[2], a: 1, fall: 4.2, drag: 1.2, low: hall.high }); } };
    const puff = (p, n, f = 1) => { for (let i = 0; i < n; i++) { const a = rnd(0, 7); dust.add({ x: p.x + cos(a) * 0.05, y: p.y, z: p.z + sin(a) * 0.05, vx: cos(a) * rnd(0.1, 0.5) * f, vy: rnd(0.02, 0.24) * f, vz: sin(a) * rnd(0.1, 0.5) * f, life: rnd(0.5, 1.1), s: 0.05 * f, grow: 0.2 * f, a: rnd(0.08, 0.18), r: 0.86, g: 0.76, b: 0.6, drag: 2.4 }); } };

    // ---------- his eye ----------
    // yaw: how far the stage is turned, pitch: how high he looks from, zoom: how near. to: where that goes by itself, or nothing.
    const eye = { yaw: kit.see[0] - 0.75, pitch: kit.leans ? 0.1 : 0.3, zoom: kit.leans ? 0.7 : 0.92, f: 0, w: 0, p: 0 }, focus = V(), aim = V(), mid = V(...kit.mid), v = V(), v2 = V();
    let to = null, hold = 0, free = { x: 0, y: 0, h: 0, w: 1 }, goal = free;
    const look = (yaw, pitch, zoom = 1, at = null, speed = 5, of = body) => { to = { yaw: kit.leans ? yaw : eye.yaw + near(eye.yaw, yaw), pitch, zoom, at, speed, of }; eye.w = eye.p = 0; };
    const rest = () => { work.calm?.(); if (to?.at || eye.zoom > 1.02) to = { yaw: eye.yaw, pitch: clamp(eye.pitch, 0.08, 0.34), zoom: 1, at: null, speed: 3.2 }; };
    // The picture has the glass to the right of his inventory for itself, down to the signs. In the end it has all of it.
    function share() {
      const css = getComputedStyle(document.documentElement), pad = (n) => parseFloat(css.getPropertyValue(n)) || 0, edge = phase === "won" ? pad("--sl") : work.bag.fit(), side = W - pad("--sr"), bottom = ($(".signs").offsetHeight || 24) + pad("--sb") * 0.6 + 22;
      goal = { x: (edge + side) / 2, y: (H - bottom) / 2 + 3, h: H - bottom - 12, w: side - edge - 12 };
      el.style.setProperty("--edge", edge + "px");
    }
    function fit() {
      W = innerWidth; H = innerHeight;
      share();
      if (!free.h) free = { ...goal };
      R.setPixelRatio(min(g.mild?.() ? 1.25 : 2, window.devicePixelRatio || 1));
      R.setSize(W, H);
      cam.aspect = W / H;
      const f = (H * R.getPixelRatio()) / (2 * Math.tan((FOV * P) / 360));
      for (const m of [dust.m, glow.m]) m.material.uniforms.high.value = f * 2;
      hall.size?.(f * 2);
      size = W + "x" + H;
    }
    // As far away that all of it fits into that. zoom: for so close a look.
    const reach = (zoom = 1) => { const t = Math.tan((FOV * P) / 360); return max((kit.high * 1.1 * H) / (2 * t * free.h), (kit.wide * (kit.nodes ? 1.95 : 2.1) * H) / (2 * t * free.w)) / zoom; };
    function place(dt) {
      const a = 1 - exp(-dt * (to?.speed || 5));
      if (to) {
        eye.yaw += (to.yaw - eye.yaw) * a; eye.pitch += (to.pitch - eye.pitch) * a; eye.zoom += (to.zoom - eye.zoom) * a; eye.f += ((to.at ? 1 : 0) - eye.f) * a;
        if (to.at) { v.set(...to.at); if (to.of !== body) body.worldToLocal(to.of.localToWorld(v)); aim.lerp(v, eye.f < 0.05 ? 1 : a); }
        if (!to.at && phase !== "won" && abs(to.yaw - eye.yaw) < 0.004 && abs(to.zoom - eye.zoom) < 0.004) to = null;
      } else if (!turn) {
        eye.yaw += eye.w * dt; eye.pitch = kit.leans ? eye.pitch + eye.p * dt : clamp(eye.pitch + eye.p * dt, LOW, HIGH);
        eye.w *= exp(-dt * 2.6); eye.p *= exp(-dt * 5);
        // Pulled too far it comes back softly.
        if (kit.leans) { const k = 1 - exp(-dt * 7); for (const [n, a2, b, w] of [["yaw", -WIDE, WIDE, "w"], ["pitch", DOWN, UP, "p"]]) { const q = clamp(eye[n], a2, b); if (q !== eye[n]) { eye[n] += (q - eye[n]) * k; eye[w] *= exp(-dt * 12); } } }
      }
      if (kit.leans) return around(dt);
      hall.stage.rotation.y = eye.yaw;
      hall.stage.updateMatrixWorld(true);
      const y0 = hall.high + kit.lift;
      focus.set(mid.x, mid.y + y0, mid.z);
      // Where the thing is that he puts on just now, as far as he looks at it.
      if (eye.f > 0.001) { const c = cos(eye.yaw), n = sin(eye.yaw); focus.lerp(v.set(aim.x * c + aim.z * n, aim.y + y0, -aim.x * n + aim.z * c), eye.f * 0.82); }
      for (const n of ["x", "y", "h", "w"]) free[n] += (goal[n] - free[n]) * (1 - exp(-dt * 4));
      cam.setViewOffset(W, H, W / 2 - free.x, H / 2 - free.y, W, H);
      const d = reach(eye.zoom);
      cam.position.set(focus.x, focus.y + sin(eye.pitch) * d, focus.z + cos(eye.pitch) * d);
      cam.lookAt(focus);
      cam.updateProjectionMatrix();
      cam.updateMatrixWorld();
    }
    // His eye goes round what leans there, and the picture stays where the yard is.
    function around(dt) {
      const az = held(eye.yaw, -WIDE, WIDE), p = held(eye.pitch, DOWN, UP);
      hall.stage.updateMatrixWorld(true);
      focus.copy(mid);
      if (eye.f > 0.001) focus.lerp(body.localToWorld(v.copy(aim)), eye.f * 0.82);
      for (const n of ["x", "y", "h", "w"]) free[n] += (goal[n] - free[n]) * (1 - exp(-dt * 4));
      cam.setViewOffset(W, H, W / 2 - free.x, H / 2 - free.y, W, H);
      const d = reach(eye.zoom), c = cos(p) * d;
      cam.position.set(focus.x + sin(az) * c, max(0.1, focus.y + sin(p) * d), focus.z + cos(az) * c);
      cam.lookAt(focus);
      cam.updateProjectionMatrix();
      cam.updateMatrixWorld();
      hall.step(dt, cam.position, p, az);
    }
    const pixels = (p) => { v.copy(p).project(cam); return [((v.x + 1) * W) / 2, ((1 - v.y) * H) / 2]; };
    // A point of the glass, so far away from his eye.
    const inside = (x, y, far, to = V()) => to.set((x / W) * 2 - 1, 1 - (y / H) * 2, 0.5).unproject(cam).sub(cam.position).normalize().multiplyScalar(far).add(cam.position);

    // ---------- what the parts do to it ----------
    const nudge = { y: 0, r: 0, t: 0, vy: 0, vr: 0, vt: 0 }, kick = (y, r = 0, t = 0) => { nudge.vy += y; nudge.vr += r; nudge.vt += t; };
    // Below whatever hangs in the air lies its shadow, on the stage or beside it. wide: how large the thing is, a: how dark.
    const shadow = hall.shade();
    scene.add(shadow);
    let shaded = 0;
    function shade(p, wide, a) { const on = !kit.leans && hypot(p.x, p.z) < (kit.room.round ?? 1.06) ? hall.high : 0, high = max(0, p.y - on); shaded = a; shadow.position.set(p.x, on + 0.006, p.z); shadow.scale.set(wide * (1 + high * 0.35), 1, wide * (0.62 + high * 0.3)); shadow.material.opacity = 0.62 * a * clamp(1.25 - high * 0.45, 0.35, 1); }

    // Warm lights at the places where something belongs: [where on the vehicle, how wide, in which part of it]. They shine through whatever
    // stands before them.
    const fires = [];
    let burn = 0;
    function beacons(list) {
      list.forEach(([at, wide, of = body], i) => { const q = (fires[i] ??= hall.sprite(1, 1, { opacity: 0, depthTest: false })); if (q.parent !== of) { q.renderOrder = 9; of.add(q); } q.position.copy(at); q.userData.wide = wide; });
      burn = list.length;
    }
    const flare = (dt) => fires.forEach((q, i) => { const m = q.material; m.opacity += ((i < burn ? 0.2 + 0.2 * sin(clock * 5) ** 2 : 0) - m.opacity) * min(1, dt * 7); q.visible = m.opacity > 0.01; q.scale.setScalar(q.userData.wide * (1.5 + 0.2 * sin(clock * 5) ** 2)); });

    // ---------- the lamp in front ----------
    let head = null;
    function lit(power) { const q = (work.nodes || work.pieces).find((o) => o.lamp && (o.in || o.shown >= 1)); if (!q) return; if (!head) { head = hall.sprite(0.6, 0.6, { opacity: 0 }); head.position.set(0, 0.0, 0.06).add(V(...(q.shine || [0, 0.985, 0.525])).sub(q.local || V())); head.renderOrder = 8; q.g.add(head); } head.userData.goal = power * (hall.level > 2 ? 0.34 : 1); }

    // ---------- it is done ----------
    function through() {
      phase = "won";
      left = kit.long || 3.9;
      told = min(told, 0.01);
      hold = 1e9;
      look(kit.see[0], 0.13, 1.04, null, 3);
      el.classList.add("won");
      share();
      g.play("rig-done");
      lit(1);
    }
    function celebrate(dt) {
      const t = (kit.long || 3.9) - left;
      // As long as he turns it with his finger it stays.
      if (left > 1 || turn?.how !== "turn") left -= dt;
      if (t > 0.42 && won.hidden) { won.textContent = DONE; won.hidden = false; }
      const up = soft(min(1, t / 0.7));
      LAMP.value = 1 + up * 0.26;
      spins.w += ((t > 0.35 && t < 2.3 ? 3.4 : 0) - spins.w) * min(1, dt * (t < 2.3 ? 2.4 : 1.3));
      spins.far += spins.w * dt;
      if (lean) leave(t);
      else if (to) { to.yaw = kit.see[0] - 2 * P * soft(clamp((t - 0.5) / (left + t - 1.1), 0, 1)); eye.yaw = to.yaw; }
      if (Math.random() < dt * 26 && t < 2.6) { const a = rnd(0, 7), r = rnd(0.3, big); glow.add({ x: cos(a) * r, y: hall.high + rnd(0, 0.2), z: sin(a) * r, vx: rnd(-0.1, 0.1), vy: rnd(0.5, 1.2), vz: rnd(-0.1, 0.1), life: rnd(0.7, 1.4), s: rnd(0.006, 0.013), r: 1, g: rnd(0.7, 0.9), b: 0.4, a: 0.9, fall: -0.2, drag: 0.6 }); }
      kit.cheer?.({ t, dt, play: g.play, puff: (at, n, f) => puff(body.localToWorld(v2.set(...at)), n, f), shake: (f) => kick(rnd(-f, f), rnd(-f, f), rnd(-f, f)), sprite: hall.sprite, body });
      if (!spins.rung && t > (lean ? 1.25 : 0.55)) { spins.rung = true; kit.ring(g.play); }
      if (left < 0.42) el.classList.add("out");
      if (left <= 0) shut();
    }

    // It comes away from its wall, its legs snap down, and for the first time it stands by itself: the front wheel looks to one side and to the
    // other, and his eye goes once along it.
    function leave(t) {
      const u = clamp((t - 0.25) / 0.85, 0, 1), sway = clamp((t - 1.15) / 1.5, 0, 1);
      lean.stand(u, sin(sway * 2 * P) * 0.42 * sin(sway * P));
      work.legs(soft(clamp((t - 0.62) / 0.3, 0, 1)));
      if (!spins.off && t > 0.28) { spins.off = true; g.play("rig-loose", 0.8); }
      if (!spins.down && t > 0.95) { spins.down = true; g.play("prop"); kick(-1.1); puff(v2.set(-0.05, 0.03, 0.12), 8, 1); }
      if (to) { to.pitch = 0.13 + 0.1 * soft(clamp((t - 1.2) / 2.4, 0, 1)); to.yaw = kit.see[0] - 0.62 * soft(clamp(t / 1.3, 0, 1)) + 1.02 * soft(clamp((t - 1.1) / (left + t - 1.5), 0, 1)); }
    }

    // ---------- fingers and keys ----------
    // turn: the finger that turns the stage. tip: the one that has come down on a sign or a button of the nodes.
    let turn = null, tip = null, awake = false, told2 = -1e9;
    const press = (b) => { const r = b.dataset.r; if (r === "shut") { g.play("click"); shut(); } else if (r === "make") { if (!wants) return; g.play("click"); const p = wants; shut(); g.workshop(p); } else if (phase === "work") work.press(b); };
    const touch = {
      pointerdown(e) {
        awake = true;
        if (e.button > 0 || over) return;
        work.bag.hush();
        if (e.isPrimary) tip = turn = null;
        if (phase === "work" && work.bag.down(e)) return;
        // Also while his other thumb rests on the picture: the browser makes no click of such a tap.
        const b = e.target.closest?.(".signs [data-r], .all");
        if (b) { tip ||= { id: e.pointerId, b, x: e.clientX, y: e.clientY }; return; }
        if (e.target.closest?.("[data-r], [data-op], .bag") || turn) return;
        e.preventDefault();
        turn = { id: e.pointerId, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t: performance.now(), how: "" };
        const j = work.thumb;
        if (j) { j.job.alone = 0; if (j.how === "hold") { j.job.down = true; turn.how = "hold"; } }
        try { el.setPointerCapture?.(e.pointerId); } catch { /* The finger is up again already. */ }
      },
      pointermove(e) {
        if (work.bag.move(e) || turn?.id !== e.pointerId) return;
        const dx = e.clientX - turn.x, dy = e.clientY - turn.y, X = e.clientX - turn.x0, Y = e.clientY - turn.y0, j = work.thumb, now = performance.now(), dt = max(0.004, (now - turn.t) / 1000);
        turn.x = e.clientX; turn.y = e.clientY; turn.t = now;
        if (!turn.how && hypot(X, Y) > 7) turn.how = j?.how === "push" && abs(Y) > abs(X) * 1.1 ? "push" : "turn";
        if (turn.how === "hold" && (abs(X) > 26 || abs(Y) > 40)) { turn.how = "turn"; if (j) j.job.down = false; }
        if (turn.how === "push" && j) { j.job.down = true; j.job.alone = 0; j.job.u = clamp((Y * j.way[1] - 6) / PUSH, 0, 1); return; }
        if (turn.how !== "turn") return;
        // The stage follows his finger, and keeps some of its run when he lets go.
        if (!to || to.at === null || hold < 1e8) to = null;
        // Around the bicycle his eye goes the other way, so that what he touches follows his finger here as well.
        const a = (dx / W) * (kit.leans ? -3.6 : 6.4), c = (dy / H) * 1.5;
        eye.yaw += a; eye.pitch = kit.leans ? eye.pitch + c : clamp(eye.pitch + c, LOW, HIGH);
        if (kit.leans) { eye.yaw = clamp(eye.yaw, -WIDE - 0.9, WIDE + 0.9); eye.pitch = clamp(eye.pitch, DOWN - 0.6, UP + 0.6); }
        eye.w = clamp(eye.w * 0.5 + (a / dt) * 0.5, -9, 9); eye.p = clamp(eye.p * 0.5 + (c / dt) * 0.5, -2, 2);
        if (to) { to.yaw = eye.yaw; to.pitch = eye.pitch; }
      },
      pointerup(e) {
        if (work.bag.up(e)) { told2 = performance.now(); return; }
        // Let go where he has pressed, even if his thumb has slipped a little: a tap. The click that may still come is the same one.
        if (tip?.id === e.pointerId) { const { b, x, y } = tip; tip = null; told2 = performance.now(); if (hypot(e.clientX - x, e.clientY - y) < 30) press(b); return; }
        if (turn?.id !== e.pointerId) return;
        const j = work.thumb;
        if (j) j.job.down = false;
        // A plain tap on the glass: the finish is over once he has seen it, everything else the parts know themselves.
        if (!turn.how && phase === "won") { if ((kit.long || 3.9) - left > 2.5) left = min(left, 0.42); } else if (!turn.how) work.glass(e.clientX, e.clientY);
        if (performance.now() - turn.t > 90) eye.w = eye.p = 0; turn = null;
      },
      pointercancel(e) { if (work.off(e)) return; if (tip?.id === e.pointerId) tip = null; if (turn?.id === e.pointerId) { const j = work.thumb; if (j) j.job.down = false; turn = null; } },
      // The finger that has opened all this is still on the glass: where it lets go nothing is meant.
      click(e) { const b = awake ? e.target.closest?.("[data-r], [data-op], [data-cell]") : null; if (b?.dataset.op) { g.pin(b.dataset.op.slice(4)); work.tray(); } else if (b && !(b.closest(".signs, .all, .bag") && e.detail && performance.now() - told2 < 700)) { if (b.dataset.cell) work.touch(b.dataset.cell); else press(b); } },
      contextmenu(e) { e.preventDefault(); },
      wheel(e) { if (work.bag.wheel(e)) return; eye.w += clamp(e.deltaY, -60, 60) * 0.02; to = null; },
    };
    for (const [name, fn] of Object.entries(touch)) el.addEventListener(name, fn, name === "wheel" ? { passive: true } : undefined);
    // The game behind it hears no key.
    const key = (e) => { if (e.type === "keydown" && !e.repeat) { if (e.code === "Escape") shut(); else if (e.code === "ArrowLeft" || e.code === "ArrowRight") { to = null; eye.w = (e.code === "ArrowLeft" ? -3 : 3) * (kit.leans ? -0.5 : 1); } else if (["Enter", "Space"].includes(e.code)) work.enter(); } e.stopImmediatePropagation(); if (e.code !== "F5" && !e.ctrlKey && !e.metaKey) e.preventDefault(); };
    addEventListener("keydown", key, true);
    addEventListener("keyup", key, true);
    const away = () => { const j = work.thumb; if (j) j.job.down = false; turn = tip = null; work.off(); };
    addEventListener("blur", away);

    // ---------- one picture ----------
    function step(dt) {
      clock += dt;
      // He has turned his phone: whatever hangs on his finger is back in its cell.
      if (size !== innerWidth + "x" + innerHeight) { away(); work.bag.end(); fit(); }
      if (hold < 1e8 && (hold -= dt) < 0) { hold = 1e9; if (phase === "work") rest(); }
      place(dt);
      for (const v of [...waits]) if ((v.t -= dt) <= 0) { waits.splice(waits.indexOf(v), 1); v.fn(); }
      shaded = 0;
      work.step(dt);
      shadow.visible = shaded > 0.02;
      flare(dt);
      if (over) return;
      if (phase === "won") { celebrate(dt); if (over) return; work.turn(spins.far); }
      const small = min(dt, 0.033);
      for (const [a, b, k0, c0] of [["y", "vy", 520, 20], ["r", "vr", 300, 14], ["t", "vt", 300, 15]]) { nudge[b] += (-k0 * nudge[a] - c0 * nudge[b]) * small; nudge[a] += nudge[b] * small; }
      if (lean) { lean.step(dt); body.position.y = nudge.y * 0.2; }
      else { car.position.y = hall.high + kit.lift + nudge.y * 0.3; car.rotation.set(nudge.t * 0.05, 0, nudge.r * 0.06); }
      GHOST.uniforms.t.value = clock;
      GHOST.uniforms.k.value = 0.86 + 0.14 * sin(clock * 2.1);
      air.forEach((q, i) => { const o = floating[i]; o.x = q.x + sin(clock * 0.13 * q.w + q.a) * 0.24; o.y = ((q.y + clock * 0.018 * q.w) % 2.2) + 0.06; o.z = q.z + cos(clock * 0.11 * q.w + q.a * 2) * 0.2; o.a = (0.16 + 0.2 * sin(clock * q.w + q.a) ** 2) * LAMP.value; });
      kit.step?.(dt, (at, n, f) => puff(body.localToWorld(v2.set(...at)), n, f));
      dust.step(dt); glow.step(dt);
      const flick = LAMP.value * (1 + 0.02 * sin(clock * 7.3) + 0.014 * sin(clock * 12.9 + 1));
      lamps[0].intensity = power * grand * flick; hall.bulb.material.opacity = (hall.shine ?? 0.55) * flick; hall.beam.material.opacity = 0.3 * flick; sun.intensity = bright * (0.55 + 0.45 * LAMP.value);
      if (head) { head.material.opacity += (head.userData.goal - head.material.opacity) * min(1, dt * 5); head.scale.setScalar(0.35 + head.material.opacity * 0.5); }
      if (told < 1e8 && told > -1) { told -= dt; if (told <= 0) { bar.className = "line"; told = -2; } }
    }
    // At its wall the sun draws the shadows anew only while something moves, and now and then in between: that is half of the work.
    let beat = 0;
    function paint() {
      const map = R.shadowMap, auto = map.autoUpdate;
      if (lean && phase === "work" && !work.busy && !lean.moving && beat++ % 5) map.autoUpdate = false;
      R.setClearColor(hall.clear ?? 0x0d0906, 1); R.render(scene, cam);
      map.autoUpdate = auto;
    }

    // ---------- he goes ----------
    function shut() {
      if (over) return;
      // What hangs on his finger is still his.
      work.bag.end();
      over = true;
      for (const [name, fn] of Object.entries(touch)) el.removeEventListener(name, fn);
      removeEventListener("keydown", key, true);
      removeEventListener("keyup", key, true);
      removeEventListener("blur", away);
      work.dispose();
      lean?.dispose();
      base.traverse((m) => m.isMesh && m.geometry.dispose());
      hall.dispose(); dust.dispose(); glow.dispose(); kit.dispose?.();
      sun.dispose(); for (const l of lamps) l.dispose();
      LAMP.value = 1;
      el.remove();
      on = null;
      document.body.classList.remove("rigging");
      g.resize();
      const panel = g.panel(), done = phase === "won" || phase === "last";
      if (panel.mode && !done) panel.open(panel.mode); else { panel.close(true); if (!panel.mode) g.resume(); }
      if (done) g.born(k); else { g.left?.(k); g.changed(); }
    }

    // ---------- everything stands there ----------
    document.body.classList.add("rigging");
    // What the yard has said last does not belong into this picture.
    document.getElementById("toast")?.removeAttribute("class");
    document.body.append(el);
    if (kit.leans) lean = createRest({ stage: hall.stage, car, body, far: -WALL, play: g.play, puff });
    work = (kit.nodes ? createNodes : createPieces)({
      g, k, kit, scene, hall, body, base, lean, cam, el, line, look, inside, pixels, ring, shade, beacons, sparks, puff, kick, lit, pin, through, play: g.play, reach, phase: () => phase, last() { phase = "last"; }, hold(sec) { hold = sec; }, later: (sec, fn) => waits.push({ t: sec, fn }),
      // Has his eye, or the stage, come round so far that he can aim at something there?
      still: () => !to || abs(to.yaw - eye.yaw) < 0.3, quiet: () => told < 0.4, hush() { told = min(told, 0.01); },
    });
    work.tray();
    fit();
    look(kit.see[0], kit.see[1], 1, null, 2.6);
    step(0.0001);
    paint();
    g.play("rig-open");
    work.start();
    return {
      k, pieces: work.pieces || [], work, scene, cam, eye, el, took: performance.now() - start, frame(dt) { step(min(dt, 0.1)); if (!over) paint(); }, step, paint, shut, look, pixels, hall, body, lean,
      tap(p) { work.tap(p); },
      get phase() { return phase; }, get told() { return told > 0 ? word.textContent : ""; }, get held() { return work.held || null; }, get busy() { return !!work.busy; }, get to() { return to; }, get left() { return left; },
      // For a robot: the thumb does what is asked for, and where on the glass something belongs.
      thumb() { const j = work.thumb; if (j) j.job.alone = 1e9; },
      place: (p) => work.place(p),
    };
  }
  return {
    has, open,
    get on() { return !!on; },
    get now() { return on; },
    frame(dt) { on?.frame(dt); },
    close() { on?.shut(); },
  };
}
