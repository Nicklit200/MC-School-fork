// He opens what stands on its stand at home and sees it large: he turns it with a finger all around, below lie the things it takes,
// and whatever he has he puts on. A wheel, and there is a wheel; a chain, and it runs. What is missing is a pale blue shape.
// Which things there are and what goes on when: rig.js. How they look: rigbike.js, rigmoto.js, riggrom.js, the corner around them:
// rigroom.js. The bicycle he puts together here part by part, motorcycle and car node by node, see rignodes.js. The world stands still
// meanwhile, the page is drawn by the renderer of the game with a scene of its own that is gone again as soon as he goes.
import * as T from "three";
import { ITEMS } from "./data.js";
import { glyph } from "./icons.js";
import { has, have, list, made, needs, no, on as onIt, opens, progress, put, ready, RIG, DONE, WORD, full } from "./rig.js";
import { GHOST, LAMP, Shop } from "./rigkit.js";
import { room } from "./rigroom.js";
import { motes } from "./worksite.js";
import { MODELS } from "./rigmodels.js";
import { createNodes } from "./rignodes.js";
import { button, idOf } from "./pins.js";
import "./rigicons.js";
import "./rigsound.js";

const P = Math.PI, { sin, cos, max, min, abs, hypot, exp } = Math, FOV = 30, V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const soft = (u) => u * u * (3 - 2 * u), out = (u) => 1 - (1 - u) ** 3, hard = (u) => u * u, clamp = (v, a, b) => (v < a ? a : v > b ? b : v), near = (a, b) => { let d = (b - a) % (2 * P); if (d > P) d -= 2 * P; if (d < -P) d += 2 * P; return d; };
// How far he can tip it: a little from below, and well from above. How long his thumb pushes or holds, and when it goes in by itself.
const LOW = -0.06, HIGH = 0.72, PUSH = 42, HOLD = 0.85, ALONE = 3.4;
const seen = new Set();

// g: what the game lends: { R, scene, s, play, say, save, changed, resize, mild, panel, rest, resume, art(k), finish(k), born(k), left(k),
// workshop(p): the window in which this can be made, garage(): is there one }.
// So long after the one before the next nut follows, and so many pixels above his finger hangs what he pulls out of the tray.
const STEP = 0.46, LIFTED = 34;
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
    const start = performance.now(), { R } = g, kit = typeof MODELS[k] === "function" ? MODELS[k](g) : MODELS[k], scene = new T.Scene(), cam = new T.PerspectiveCamera(FOV, 2, 0.05, 60), hall = room({ style: g.garage() ? "garage" : "shed", ...kit.room }), many = kit.nodes ? [] : list(k);
    let clock = 0, W = 0, H = 0, size = "", over = false, phase = "work", told = 0, left = 0, work = null, waits = [];

    // ---------- light ----------
    // The same kinds of light as in the yard: with others the renderer would have to build all its programs anew.
    const sun = new T.DirectionalLight(0xffdcae, 2.5), sky = new T.HemisphereLight(0xc2d0dc, 0x7a5a3e, 1.5), lamps = [], [lx, ly, lz] = hall.lamp, big = kit.room.round || 1.1, grand = max(1, big / 1.3);
    scene.fog = new T.Fog(0x0d0906, 60, 90);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.012;
    Object.assign(sun.shadow.camera, { left: -big * 2.1, right: big * 2.1, top: big * 2, bottom: -big * 1.6, near: 0.5, far: 14 * grand });
    sun.position.set(2.1 * grand, 4.7 * grand, 2.7 * grand);
    scene.add(sun, sun.target, sky, hall.root, hall.stage);
    let count = 0;
    g.scene?.traverseVisible((o) => { if (o.isPointLight) count++; });
    for (let i = 0; i < max(1, count); i++) { const l = new T.PointLight(0xffb062, 0, 7 * grand, 1.5); lamps.push(l); scene.add(l); }
    lamps[0].position.set(lx, ly - 0.22, lz + 0.1);
    LAMP.value = 1;

    // ---------- what stands there ----------
    const car = new T.Group(), body = new T.Group(), base = new T.Group();
    hall.stage.add(car);
    car.position.y = hall.high + kit.lift;
    car.add(base, body);
    kit.base?.(body);
    { const b = new Shop(); kit.stand?.(b, { shut: !kit.nodes && onIt(s, k, RIG[k].first) > 0 }); if (Object.keys(b.parts).length) b.mesh(base); }
    const tally = {}, spins = { wheel: [], crank: [], run: null, far: 0, w: 0 };
    const pieces = (kit.pieces || []).map((spec, i) => {
      const n = (tally[spec.k] = (tally[spec.k] || 0) + 1), q = { ...spec, i, n, g: new T.Group(), real: new T.Group(), ghost: new T.Group(), job: null, flash: 0 };
      q.local = V(...spec.at);
      q.in = onIt(s, k, spec.k) >= n;
      if (spec.chain) { const c = kit.chain(); q.chain = c; q.real.add(c.g); c.g.position.copy(q.local).negate(); }
      else for (const draw of spec.halves || [spec.draw]) { const h = new T.Group(), b = new Shop(); draw(b); b.mesh(h, { cast: !spec.small }); if (!spec.halves && !spec.local) h.position.copy(q.local).negate(); q.real.add(h); }
      // The same shape once more as pale light. It borrows the drawing, so it costs nothing but its picture.
      q.real.traverse((m) => { if (!m.isMesh) return; m.updateWorldMatrix(true, false); const o = m.isInstancedMesh ? Object.assign(new T.InstancedMesh(m.geometry, GHOST, m.count), { instanceMatrix: m.instanceMatrix, frustumCulled: false }) : new T.Mesh(m.geometry, GHOST); o.matrixAutoUpdate = false; o.matrix.copy(m.matrixWorld); o.matrixWorldNeedsUpdate = true; o.userData.lent = true; o.renderOrder = 4; q.ghost.add(o); });
      q.g.add(q.real, q.ghost);
      q.g.position.copy(q.local);
      body.add(q.g);
      dress(q);
      return q;
    });
    function dress(q) { q.real.visible = q.in || !!q.job; q.ghost.visible = !q.job && !q.in; }
    // What turns when he is through: wheels and pedals, and the chain between them.
    const turning = () => { work?.turn(spins.far); for (const q of pieces) if (q.in && !q.job) { if (q.spin) q.real.rotation.x = -spins.far / 0.4; if (q.crank) q.real.rotation.x = -spins.far / 0.92; if (q.chain) { q.chain.front.rotation.x = -spins.far / 0.92; q.chain.back.rotation.x = -spins.far / 0.4; q.chain.run(spins.far / (0.92 * 0.0254 / 0.094)); } } };

    // ---------- above the picture ----------
    const el = document.createElement("div");
    el.id = "rig";
    el.innerHTML = '<header><h1>' + RIG[k].name + '</h1><small></small></header><div class="keep"></div><button class="shut" data-r="shut" aria-label="Закрыть">' + glyph("close") + '</button><p class="line" role="status"><span></span><button data-r="make" hidden>Сделать</button></p><i class="hint" hidden><i></i>' + glyph("next") + '</i><b class="won" hidden></b>' + (kit.nodes ? '<button class="all" data-r="all" hidden>Поставить всё</button>' : "") + "<nav>" +
      many.map((p) => '<button data-r="put" data-p="' + p + '">' + g.art(p) + "<b></b><u hidden></u></button>").join("") + '</nav><i class="dark"></i>';
    const $ = (q) => el.querySelector(q), bar = $(".line"), word = $(".line span"), make = $(".line button"), hint = $(".hint"), won = $(".won");
    let wants = "";
    function line(text, sec = 3, p = "") { word.textContent = text; wants = p; make.hidden = !p; bar.className = "line on"; told = sec; }
    // What is still missing for it can stay on his screen, see pins.js.
    const pin = () => { $(".keep").innerHTML = button(s, k === "grom" ? idOf(k) : "build:" + k, { glyph }); };
    function tray() {
      if (work) return work.tray();
      $("header small").textContent = progress(s, k);
      pin();
      for (const b of el.querySelectorAll("nav button")) {
        const p = b.dataset.p, n = onIt(s, k, p), all = needs(k)[p], own = min(all - n, have(s, k, p)), can = !no(s, k, p);
        b.className = n >= all ? "done" : can ? "lit" : own ? "wait" : "none";
        b.querySelector("b").innerHTML = n >= all ? glyph("check") : n + "/" + all;
        const u = b.querySelector("u"); u.hidden = !own || all < 2; u.textContent = "+" + own;
        b.setAttribute("aria-label", ITEMS[p].name + ": " + n + " из " + all + (can ? ", можно поставить" : ""));
      }
    }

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
    const eye = { yaw: kit.see[0] - 0.75, pitch: 0.3, zoom: 0.92, f: 0, w: 0, p: 0 }, focus = V(), aim = V(), mid = V(...kit.mid), v = V(), v2 = V();
    let to = null, hold = 0, free = { x: 0, y: 0, h: 0 };
    const look = (yaw, pitch, zoom = 1, at = null, speed = 5) => { to = { yaw: eye.yaw + near(eye.yaw, yaw), pitch, zoom, at, speed }; eye.w = eye.p = 0; };
    const rest = () => { if (to?.at || eye.zoom > 1.02) to = { yaw: eye.yaw, pitch: clamp(eye.pitch, 0.08, 0.34), zoom: 1, at: null, speed: 3.2 }; };
    function fit() {
      W = innerWidth; H = innerHeight;
      const css = getComputedStyle(document.documentElement), pad = (n) => parseFloat(css.getPropertyValue(n)) || 0, bottom = ($("nav").offsetHeight || 78) + pad("--sb") * 0.6 + 4;
      free = { x: (pad("--sl") + W - pad("--sr")) / 2, y: (H - bottom) / 2 + 2, h: H - bottom - 14 };
      R.setPixelRatio(min(g.mild?.() ? 1.25 : 2, window.devicePixelRatio || 1));
      R.setSize(W, H);
      cam.aspect = W / H;
      cam.setViewOffset(W, H, W / 2 - free.x, H / 2 - free.y, W, H);
      const f = (H * R.getPixelRatio()) / (2 * Math.tan((FOV * P) / 360));
      for (const m of [dust.m, glow.m]) m.material.uniforms.high.value = f * 2;
      size = W + "x" + H;
    }
    // As far away that all of it fits between the upper edge and the tray.
    const reach = () => { const t = Math.tan((FOV * P) / 360); return max((kit.high * 1.12 * H) / (2 * t * free.h), (kit.wide * 2.1) / (2 * t * cam.aspect)); };
    function place(dt) {
      const a = 1 - exp(-dt * (to?.speed || 5));
      if (to) {
        eye.yaw += (to.yaw - eye.yaw) * a; eye.pitch += (to.pitch - eye.pitch) * a; eye.zoom += (to.zoom - eye.zoom) * a; eye.f += ((to.at ? 1 : 0) - eye.f) * a;
        if (to.at) aim.lerp(v.set(...to.at), eye.f < 0.05 ? 1 : a);
        if (!to.at && phase !== "won" && abs(to.yaw - eye.yaw) < 0.004 && abs(to.zoom - eye.zoom) < 0.004) to = null;
      } else if (!turn) {
        eye.yaw += eye.w * dt; eye.pitch = clamp(eye.pitch + eye.p * dt, LOW, HIGH);
        eye.w *= exp(-dt * 2.6); eye.p *= exp(-dt * 5);
      }
      hall.stage.rotation.y = eye.yaw;
      hall.stage.updateMatrixWorld(true);
      const y0 = hall.high + kit.lift;
      focus.set(mid.x, mid.y + y0, mid.z);
      // Where the thing is that he puts on just now, as far as he looks at it.
      if (eye.f > 0.001) { const c = cos(eye.yaw), n = sin(eye.yaw); focus.lerp(v.set(aim.x * c + aim.z * n, aim.y + y0, -aim.x * n + aim.z * c), eye.f * 0.82); }
      const d = reach() / eye.zoom;
      cam.position.set(focus.x, focus.y + sin(eye.pitch) * d, focus.z + cos(eye.pitch) * d);
      cam.lookAt(focus);
      cam.updateProjectionMatrix();
      cam.updateMatrixWorld();
    }
    const pixels = (p) => { v.copy(p).project(cam); return [((v.x + 1) * W) / 2, ((1 - v.y) * H) / 2]; };
    // A point of the glass, so far away from his eye.
    const inside = (x, y, far) => V((x / W) * 2 - 1, 1 - (y / H) * 2, 0.5).unproject(cam).sub(cam.position).normalize().multiplyScalar(far).add(cam.position);

    // ---------- he puts something on ----------
    let last = null;
    const nudge = { y: 0, r: 0, t: 0, vy: 0, vr: 0, vt: 0 }, kick = (y, r = 0, t = 0) => { nudge.vy += y; nudge.vr += r; nudge.vt += t; };
    const from = (q, u, to2) => to2.copy(q.local).add(v2.set(...(q.from || [0, 0.3, 0])).multiplyScalar(1 - u));
    // by: he has pulled it there with his finger and lets go at x and y: from there it goes straight to its place.
    function tap(p, by = null) {
      // What still hangs in the air goes in first. A second tap on its tile, or any tap after the last part, means just that.
      if (last?.job?.how && last.job.u < 1 && (phase === "last" || (last.k === p && no(s, k, p)))) return void (last.job.alone = 1e9);
      if (phase !== "work") return;
      const why = no(s, k, p);
      if (why) {
        if (onIt(s, k, p) >= needs(k)[p]) { const q = pieces.filter((o) => o.k === p).at(-1); look(...q.see, q.at); hold = 1.6; return line(ITEMS[p].name, 1.4); }
        g.play("desk-no", 0.6);
        shake(p);
        return line(why, 3.6, made(p) && !have(s, k, p) && !why.startsWith("Сначала") ? p : "");
      }
      // Whatever he had in his hand just now is on at once.
      if (last?.job && last.job.how && last.job.u < 1) last.job.alone = 1e9;
      // Nuts, tape and iron go on one after the other with a single tap, as many as he has: everything else piece by piece.
      const lot = [], same = pieces.filter((o) => o.k === p), little = same.length > 1 && !same.some((o) => o.how);
      for (let n; (!lot.length || (little && !no(s, k, p))) && (n = put(s, k, p)); ) lot.push(pieces.find((o) => o.k === p && o.n === n));
      if (!lot.length) return;
      told = min(told, 0.01);
      tray();
      bump(p);
      if (full(s, k)) { phase = "last"; g.finish(k); }
      g.learned?.(k);
      g.save();
      lot.forEach((q, i) => { q.in = true; q.job = { t: -i * (!little ? 0.34 : q.small ? STEP : STEP * 1.7), see: little && i > 0, way: "fly", u: 0, how: by || lot.length > 1 ? "" : q.how, from: by && !i ? [by.x, by.y] : null, far: by && !i ? by.far : 0, tile: p, long: by && !i ? 0.3 : q.small ? 0.42 : 0.58, alone: 0, down: false }; dress(q); last = q; });
      const q = lot[0];
      look(...q.see, q.at, q.small ? 6.5 : 5);
      hold = 1e9;
      g.play("rig-take", 0.8);
      if (p === RIG[k].first) jaws(true);
    }
    const tile = (p) => el.querySelector('nav [data-p="' + p + '"]');
    const again = (e, name) => { if (!e) return; e.classList.remove(name); void e.offsetWidth; e.classList.add(name); };
    const shake = (p) => again(tile(p), "no"), bump = (p) => again(tile(p), "bump");
    // The clamp closes around the frame.
    function jaws(shut) { const b = new Shop(); kit.stand?.(b, { shut }); for (const m of [...base.children]) { m.traverse((o) => o.isMesh && o.geometry.dispose()); m.removeFromParent(); } if (Object.keys(b.parts).length) b.mesh(base); }
    const turned = new T.Quaternion(), spin = new T.Quaternion(), euler = new T.Euler(), goal = V(), here = V(), q0 = new T.Quaternion(), s0 = V();
    // Everything that is on its way, one picture further.
    function carry(q, dt) {
      const j = q.job;
      j.t += dt;
      if (j.t < 0) { q.real.visible = false; return; }
      q.real.visible = true;
      if (j.way === "fly") {
        // One after the other he sees where each of them goes.
        if (!j.from && j.see) { look(...q.see, q.at, 5); hold = 1e9; }
        if (!j.from) { const r = tile(j.tile).getBoundingClientRect(); j.from = [r.left + r.width / 2, r.top + r.height * 0.4]; if (q.nut || q.wind) g.play("rig-fly", 0.35); else g.play("rig-fly", 0.7); }
        const u = min(1, j.t / j.long), w = soft(u), end = j.how ? 0 : hard(clamp((u - 0.55) / 0.45, 0, 1)), a = inside(...j.from, j.far || 1.5);
        // Its place moves while the stage turns under it: it is asked for anew in every picture.
        body.updateWorldMatrix(true, false);
        from(q, end, goal); body.localToWorld(goal); body.getWorldQuaternion(q0);
        here.lerpVectors(a, goal, w).add(v.set(0, sin(u * P) * 0.16, 0));
        const roll = j.far ? 0 : 1 - w;
        turned.copy(q0).multiply(spin.setFromEuler(euler.set(roll * 0.7, roll * (q.small ? 3 : 1.5), roll * -0.4)));
        const k0 = j.far ? 1 : 0.2 + 0.8 * out(u);
        put3(q, here, turned, k0);
        if (q.nut) q.real.rotation.x = -(1 - end) * 5 * P * q.nut;
        if (u >= 1) { j.t = 0; if (j.how) { j.way = "hand"; ask(q); } else sit(q); }
      } else if (j.way === "hand") {
        // His thumb brings it in. Left alone for a while it finds its way by itself.
        j.alone += dt;
        if (j.how === "hold") { if (j.down) { j.u = min(1, j.u + dt / HOLD); if ((j.tick = (j.tick || 0) - dt) < 0) { j.tick = q.chain ? 0.17 : 0.12; g.play(q.chain ? "hand-chain" : "hand-notch", 0.6, j.u); } } else if (j.alone <= ALONE) j.u = max(0, j.u - dt * 0.8); }
        else if (!j.down && j.alone <= ALONE && j.u > 0 && j.u < 0.78) j.u = max(0, j.u - dt * 2.4);
        else if (!j.down && j.u >= 0.78) j.u = min(1, j.u + dt * 5);
        if (!j.down && j.alone > ALONE) j.u = min(1, j.u + dt * (j.alone > 1e6 ? 9 : 2.2));
        const w = j.how === "hold" ? soft(j.u) : j.u;
        from(q, w, q.g.position); q.g.quaternion.identity(); q.g.scale.setScalar(1);
        if (!j.down && j.u === 0) q.g.position.y += sin(clock * 3.4) * 0.006;
        if (q.crank) { q.real.rotation.x = (1 - w) * 7; q.real.children.forEach((h, i) => { h.position.x = (i ? 1 : -1) * (1 - w) * 0.3; }); q.g.position.copy(q.local); }
        if (q.chain) { q.chain.run(-w * 26); q.chain.front.rotation.x = w * 26 * 0.0254 / 0.094; q.chain.back.rotation.x = w * 26 * 0.0254 / 0.041; }
        guide(q);
        if (j.u >= 1) { hint.hidden = true; sit(q); }
      } else {
        // It has just come to sit: it gives way once and swings back.
        const u = min(1, j.t / 0.34), a = exp(-u * 4) * sin(u * 3 * P);
        q.g.position.copy(q.local); q.g.quaternion.identity();
        q.g.scale.setScalar(1 + a * (q.small ? 0.1 : 0.018));
        if (q.wind) q.real.scale.set(1, 1, 1);
        if (u >= 1) { q.g.scale.setScalar(1); q.job = null; dress(q); if (phase === "last" && !pieces.some((o) => o.job)) through(); }
      }
    }
    // ---------- a thing on his finger ----------
    // He may also pull it from the tray with his finger, as at the table for the guns: it hangs a little above the finger, its place
    // glows, and where he lets go it flies home. Over the tray it goes back, and nothing has happened.
    let pull = null;
    const brim = () => $("nav").getBoundingClientRect().top;
    function lift() {
      const { p } = pull, q = pieces.find((o) => o.k === p && !o.in && !o.job);
      if (!q || no(s, k, p)) { pull.off = true; return tap(p); }
      if (last?.job && last.job.how && last.job.u < 1) last.job.alone = 1e9;
      Object.assign(pull, { q, t: 0 });
      body.add(q.ghost); q.ghost.position.copy(q.local);
      q.real.visible = true;
      tile(p).classList.add("out");
      look(...q.see, q.at, 5);
      hold = 1e9;
      g.play("rig-take", 0.7);
    }
    function hang(dt) {
      const { q } = pull;
      pull.t += dt;
      body.updateWorldMatrix(true, false);
      pull.far = cam.position.distanceTo(body.localToWorld(v.copy(q.local))) * 0.84;
      put3(q, inside(pull.x, pull.y - LIFTED, pull.far), body.getWorldQuaternion(turned), 0.35 + 0.65 * out(min(1, pull.t / 0.22)));
    }
    // back: the hand was taken away from it, by a call or by the X.
    function drop(back = false) {
      const { q, p, x, y, far } = pull;
      pull = null;
      if (!q) return false;
      tile(p)?.classList.remove("out");
      q.g.add(q.ghost); q.ghost.position.set(0, 0, 0);
      q.g.position.copy(q.local); q.g.quaternion.identity(); q.g.scale.setScalar(1);
      dress(q);
      if (back || y > brim()) { hold = 0.2; g.play("drop", 0.5); } else tap(p, { x, y: y - LIFTED, far });
      return true;
    }
    // Where it is in the world, though it hangs on the bicycle.
    function put3(q, p, a, k0) { q.g.position.copy(p); body.worldToLocal(q.g.position); q.g.quaternion.copy(body.getWorldQuaternion(q0).invert().multiply(a)); q.g.scale.setScalar(k0); }
    function sit(q) {
      const j = q.job;
      j.way = "sit"; j.t = 0;
      if (q.crank) q.real.children.forEach((h) => { h.position.x = 0; });
      q.g.position.copy(q.local); q.g.quaternion.identity(); q.g.scale.setScalar(1); q.real.rotation.x = 0;
      body.updateWorldMatrix(true, false);
      const p = body.localToWorld(v.copy(q.local)).clone(), d = q.from || [0, 1, 0], heavy = !q.small;
      g.play("rig-" + q.sound, 1);
      try { navigator.vibrate?.(heavy ? 14 : 7); } catch { /* Not everywhere. */ }
      sparks(p, heavy ? 14 : 8, heavy ? 1 : 0.6);
      if (heavy) puff(p, 6);
      kick(-(d[1] || 0) * (heavy ? 0.9 : 0.25), (heavy ? 0.5 : 0.18) * (Math.random() < 0.5 ? -1 : 1), d[0] * (heavy ? 1.6 : 0.6));
      if (q.lamp) lit(0.55);
      if (last === q) hold = phase === "last" ? 0.3 : q.small ? 0.75 : 0.95;
      if (heavy && !q.whole && WORD[q.k] && phase !== "last") line(ITEMS[q.k].name, 1.5);
    }

    // ---------- the small sign for his thumb ----------
    function ask(q) { hint.hidden = false; hint.className = "hint " + q.how; hint.style.setProperty("--turn", (q.way?.[1] < 0 ? -90 : 90) + "deg"); hint.style.setProperty("--way", q.way?.[1] < 0 ? -1 : 1); const way = q.how + (q.way?.[1] < 0 ? " up" : ""); if (!seen.has(way)) { seen.add(way); line(q.how === "push" ? (q.way?.[1] < 0 ? "Толкните вверх" : "Прижмите вниз") : "Держите палец", 2.6); } }
    function guide(q) { body.updateWorldMatrix(true, false); const [x, y] = pixels(body.localToWorld(v2.copy(q.g.position))); hint.style.transform = "translate(" + clamp(x, 60, W - 60).toFixed(1) + "px," + clamp(y, 46, H - 120).toFixed(1) + "px)"; hint.style.setProperty("--u", q.job.u.toFixed(3)); }

    // ---------- the lamp in front ----------
    let head = null;
    function lit(power) { const q = (work?.nodes || pieces).find((o) => o.lamp && (o.in || o.shown >= 1)); if (!q) return; if (!head) { head = hall.sprite(0.6, 0.6, { opacity: 0 }); head.position.set(0, 0.0, 0.06).add(V(...(q.shine || [0, 0.985, 0.525])).sub(q.local || V())); head.renderOrder = 8; q.g.add(head); } head.userData.goal = power; }
    if (pieces.some((o) => o.lamp && o.in && !o.job)) lit(0.4);

    // ---------- it is done ----------
    function through() {
      phase = "won";
      left = kit.long || 3.9;
      told = min(told, 0.01);
      hold = 1e9;
      look(kit.see[0], 0.13, 1.04, null, 3);
      el.classList.add("won");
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
      if (to) { to.yaw = kit.see[0] - 2 * P * soft(clamp((t - 0.5) / (left + t - 1.1), 0, 1)); eye.yaw = to.yaw; }
      if (Math.random() < dt * 26 && t < 2.6) { const a = rnd(0, 7), r = rnd(0.3, big); glow.add({ x: cos(a) * r, y: hall.high + rnd(0, 0.2), z: sin(a) * r, vx: rnd(-0.1, 0.1), vy: rnd(0.5, 1.2), vz: rnd(-0.1, 0.1), life: rnd(0.7, 1.4), s: rnd(0.006, 0.013), r: 1, g: rnd(0.7, 0.9), b: 0.4, a: 0.9, fall: -0.2, drag: 0.6 }); }
      kit.cheer?.({ t, dt, play: g.play, pieces, puff: (at, n, f) => puff(body.localToWorld(v2.set(...at)), n, f), shake: (f) => kick(rnd(-f, f), rnd(-f, f), rnd(-f, f)), sprite: hall.sprite, body });
      if (!spins.rung && t > 0.55) { spins.rung = true; kit.ring(g.play); }
      if (left < 0.42) el.classList.add("out");
      if (left <= 0) shut();
    }

    // ---------- fingers and keys ----------
    let turn = null, awake = false, told2 = -1e9;
    const press = (b) => { const r = b.dataset.r; if (r === "shut") { g.play("click"); shut(); } else if (r === "put") tap(b.dataset.p); else if (r === "tile") work.tap(b.dataset.key); else if (r === "back") work.home(); else if (r === "all") work.everything(); else if (r === "make" && wants) { g.play("click"); const p = wants; shut(); g.workshop(p); } };
    const touch = {
      pointerdown(e) {
        awake = true;
        if (work && !(e.button > 0) && !over && phase === "work" && work.down(e)) return;
        const put = e.target.closest?.('[data-r="put"]');
        // Also while his other thumb rests on the picture: the browser makes no click of such a tap.
        if (put && !(e.button > 0) && !pull && !over && phase === "work") { pull = { id: e.pointerId, p: put.dataset.p, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY }; return; }
        if (e.target.closest?.("[data-r], [data-op]") || e.button > 0 || turn || pull || over) return;
        e.preventDefault();
        turn = { id: e.pointerId, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t: performance.now(), how: "" };
        const j = last?.job;
        if (j?.way === "hand") { j.alone = 0; if (j.how === "hold") { j.down = true; turn.how = "hold"; } }
        try { el.setPointerCapture?.(e.pointerId); } catch { /* The finger is up again already. */ }
      },
      pointermove(e) {
        if (work?.move(e)) return;
        if (pull && pull.id === e.pointerId) { pull.x = e.clientX; pull.y = e.clientY; if (!pull.q && !pull.off && pull.y0 - pull.y > 18) lift(); return; }
        if (turn?.id !== e.pointerId) return;
        const dx = e.clientX - turn.x, dy = e.clientY - turn.y, X = e.clientX - turn.x0, Y = e.clientY - turn.y0, j = last?.job, now = performance.now(), dt = max(0.004, (now - turn.t) / 1000);
        turn.x = e.clientX; turn.y = e.clientY; turn.t = now;
        if (!turn.how && hypot(X, Y) > 7) turn.how = j?.way === "hand" && j.how === "push" && abs(Y) > abs(X) * 1.1 ? "push" : "turn";
        if (turn.how === "hold" && (abs(X) > 26 || abs(Y) > 40)) { turn.how = "turn"; if (j) j.down = false; }
        if (turn.how === "push" && j?.way === "hand") { j.down = true; j.alone = 0; j.u = clamp((Y * last.way[1] - 6) / PUSH, 0, 1); return; }
        if (turn.how !== "turn") return;
        // The stage follows his finger, and keeps some of its run when he lets go.
        if (!to || to.at === null || hold < 1e8) to = null;
        const a = (dx / W) * 6.4, c = (dy / H) * 1.5;
        eye.yaw += a; eye.pitch = clamp(eye.pitch + c, LOW, HIGH);
        eye.w = clamp(eye.w * 0.5 + (a / dt) * 0.5, -9, 9); eye.p = clamp(eye.p * 0.5 + (c / dt) * 0.5, -2, 2);
        if (to) { to.yaw = eye.yaw; to.pitch = eye.pitch; }
      },
      pointerup(e) {
        if (work?.up(e)) { told2 = performance.now(); return; }
        // Let go where he has pressed, even if his thumb has slipped a little: a tap. The click that may still come is the same one.
        if (pull && pull.id === e.pointerId) { const { p, x0, y0, off } = pull; told2 = performance.now(); if (!drop() && !off && hypot(e.clientX - x0, e.clientY - y0) < 34) tap(p); return; }
        if (turn?.id !== e.pointerId) return;
        const j = last?.job;
        if (j) j.down = false;
        // A plain tap on the glass: what hangs there goes in, and the finish is over once he has seen it.
        if (work && !turn.how && phase !== "won") work.glass(e.clientX, e.clientY);
        else if (!turn.how && phase === "won") { if ((kit.long || 3.9) - left > 2.5) left = min(left, 0.42); } else if (!turn.how && j?.way === "hand") j.alone = 1e9;
        if (performance.now() - turn.t > 90) eye.w = eye.p = 0; turn = null;
      },
      pointercancel(e) { if (work?.off(e)) return; if (pull && pull.id === e.pointerId) drop(true); else { if (turn?.id === e.pointerId) turn.how ||= "turn"; touch.pointerup(e); } },
      // The finger that has opened all this is still on the glass: where it lets go nothing is meant.
      click(e) { const b = awake ? e.target.closest?.("[data-r], [data-op]") : null; if (b?.dataset.op) { g.pin(b.dataset.op.slice(4)); tray(); } else if (b && !(["put", "tile", "back", "all"].includes(b.dataset.r) && e.detail && performance.now() - told2 < (work ? 350 : 700))) press(b); },
      contextmenu(e) { e.preventDefault(); },
      wheel(e) { eye.w += clamp(e.deltaY, -60, 60) * 0.02; to = null; },
    };
    for (const [name, fn] of Object.entries(touch)) el.addEventListener(name, fn, name === "wheel" ? { passive: true } : undefined);
    // The game behind it hears no key.
    const key = (e) => { if (e.type === "keydown" && !e.repeat) { if (e.code === "Escape") shut(); else if (e.code === "ArrowLeft" || e.code === "ArrowRight") { to = null; eye.w = e.code === "ArrowLeft" ? -3 : 3; } else if (["Enter", "Space"].includes(e.code)) { const p = work ? "" : ready(s, k)[0]; if (work) work.enter(); else if (p) tap(p); } } e.stopImmediatePropagation(); if (e.code !== "F5" && !e.ctrlKey && !e.metaKey) e.preventDefault(); };
    addEventListener("keydown", key, true);
    addEventListener("keyup", key, true);
    const away = () => { const j = last?.job; if (j) j.down = false; turn = null; work?.off(); if (pull) drop(true); };
    addEventListener("blur", away);

    // ---------- one picture ----------
    function step(dt) {
      clock += dt;
      if (size !== innerWidth + "x" + innerHeight) fit();
      if (hold < 1e8 && (hold -= dt) < 0) { hold = 1e9; if (phase === "work") rest(); }
      place(dt);
      for (const q of pieces) if (q.job) carry(q, dt);
      for (const v of [...waits]) if ((v.t -= dt) <= 0) { waits.splice(waits.indexOf(v), 1); v.fn(); }
      work?.step(dt);
      if (pull?.q) hang(dt);
      if (over) return;
      if (phase === "won") { celebrate(dt); if (over) return; turning(); }
      const small = min(dt, 0.033);
      for (const [a, b, k0, c0] of [["y", "vy", 520, 20], ["r", "vr", 300, 14], ["t", "vt", 300, 15]]) { nudge[b] += (-k0 * nudge[a] - c0 * nudge[b]) * small; nudge[a] += nudge[b] * small; }
      car.position.y = hall.high + kit.lift + nudge.y * 0.3;
      car.rotation.set(nudge.t * 0.05, 0, nudge.r * 0.06);
      GHOST.uniforms.t.value = clock;
      GHOST.uniforms.k.value = 0.86 + 0.14 * sin(clock * 2.1);
      air.forEach((q, i) => { const o = floating[i]; o.x = q.x + sin(clock * 0.13 * q.w + q.a) * 0.24; o.y = ((q.y + clock * 0.018 * q.w) % 2.2) + 0.06; o.z = q.z + cos(clock * 0.11 * q.w + q.a * 2) * 0.2; o.a = (0.16 + 0.2 * sin(clock * q.w + q.a) ** 2) * LAMP.value; });
      kit.step?.(dt, (at, n, f) => puff(body.localToWorld(v2.set(...at)), n, f));
      dust.step(dt); glow.step(dt);
      const flick = LAMP.value * (1 + 0.02 * sin(clock * 7.3) + 0.014 * sin(clock * 12.9 + 1));
      lamps[0].intensity = 7.5 * grand * flick; hall.bulb.material.opacity = 0.55 * flick; hall.beam.material.opacity = 0.3 * flick; sun.intensity = 2.5 * (0.55 + 0.45 * LAMP.value);
      if (head) { head.material.opacity += (head.userData.goal - head.material.opacity) * min(1, dt * 5); head.scale.setScalar(0.35 + head.material.opacity * 0.5); }
      if (told < 1e8 && told > -1) { told -= dt; if (told <= 0) { bar.className = "line"; told = -2; } }
    }
    function paint() { R.setClearColor(0x0d0906, 1); R.render(scene, cam); }

    // ---------- he goes ----------
    function shut() {
      if (over) return;
      if (pull) drop(true);
      work?.off();
      over = true;
      for (const [name, fn] of Object.entries(touch)) el.removeEventListener(name, fn);
      removeEventListener("keydown", key, true);
      removeEventListener("keyup", key, true);
      removeEventListener("blur", away);
      for (const q of pieces) { q.g.traverse((m) => { if (m.isMesh && !m.userData.lent) m.geometry.dispose(); if (m.isInstancedMesh) m.dispose(); }); }
      work?.dispose();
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
    document.body.append(el);
    if (kit.nodes) {
      work = createNodes({ g, k, kit, scene, body, cam, el, line, look, inside, pixels, sparks, puff, kick, lit, pin, through, play: g.play, phase: () => phase, last() { phase = "last"; }, hold(sec) { hold = sec; }, later: (sec, fn) => waits.push({ t: sec, fn }) });
      if (work.nodes.some((q) => q.lamp && q.shown >= 1)) lit(0.4);
    }
    tray();
    fit();
    look(kit.see[0], kit.see[1], 1, null, 2.6);
    step(0.0001);
    paint();
    g.play("rig-open");
    const can = work ? [] : ready(s, k);
    if (work) work.start();
    else if (!can.length && phase === "work") line(no(s, k, many.find((p) => onIt(s, k, p) < needs(k)[p])), 3.4);
    else if (!seen.has("turn")) { seen.add("turn"); line("Крутите пальцем, детали внизу", 3.2); }
    return {
      k, pieces, work, scene, cam, eye, el, took: performance.now() - start, frame(dt) { step(min(dt, 0.1)); if (!over) paint(); }, step, paint, shut, tap, look, pixels, hall, body,
      get phase() { return phase; }, get told() { return told > 0 ? word.textContent : ""; }, get held() { return last?.job?.way === "hand" ? last.k : null; }, get busy() { return pieces.some((q) => q.job) || !!work?.busy; }, get to() { return to; }, get left() { return left; },
      // For a robot: the thumb does what is asked for.
      thumb() { const j = last?.job; if (j?.way === "hand") j.alone = 1e9; },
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
