// With the wrench in his hand he bends down to a car, and it is still the same place around him: the street, the evening, and the dead behind
// the fence. The world goes on while he works, they hear him and come nearer, and he sees them come. He goes around the car with a finger.
// Golden rings show what can be undone: he touches one, the wrench sits down on the nut, his finger goes around in a circle, nut after nut
// jumps off, then he pulls, and what was a wheel falls apart into what he can use and flies into his backpack.
// What is on a car and what comes out of it: strip.js. How it looks: stripcar.js. Everything that is off stands in his book in the same moment,
// whatever happens to the picture: a call, a blow from behind, the phone turned over.
import * as T from "three";
import "./strip.css";
import "./stripsound.js";
import { BRIGHT, MAT, U, fading, setCut } from "./batch.js";
import { ITEMS } from "./data.js";
import { looks } from "./gunmods.js";
import { seen, spot as beside } from "./drive.js";
import { glyph } from "./icons.js";
import { slotCount } from "./inventory.js";
import { item } from "./models.js";
import * as strip from "./strip.js";
import { nutOf, shine, spanner, stripCar } from "./stripcar.js";
import { lineOf } from "./wear.js";
import { motes } from "./worksite.js";

const { abs, asin, atan2, cos, exp, hypot, max, min, round, sign, sin, tan, PI: P } = Math, { COST, LOUD, OFF, SAYS, SPOTS } = strip;
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v), mix = (a, b, t) => a + (b - a) * t, soft = (u) => { u = clamp(u); return u * u * (3 - 2 * u); }, out = (u) => 1 - (1 - clamp(u)) ** 3, near = (a, b) => { let d = (b - a) % (2 * P); if (d > P) d -= 2 * P; if (d < -P) d += 2 * P; return d; }, rnd = (a, b) => a + Math.random() * (b - a);
// How far he looks from above and from below while he goes around it. So long he takes to bend down, to get up again, and to get up with
// somebody behind him.
const FOV = 30, LOW = 0.05, HIGH = 0.62, DOWN = 0.85, UP = 0.36, FLED = 0.16;
// So far his finger has to go around for one nut. Until STIFF it sits fast. TOOTH: one click of the ratchet. HOP: from one nut to the next.
const TURN = 5.5, STIFF = 0.2, TOOTH = 0.4, HOP = 0.14;
// So far he pulls on the glass until something comes free, and that takes at least so long.
const PULL = 84, HEAVE = 0.44;
// From so far away he notices somebody who is after him. So far apart two rings are on the glass.
const WATCH = 9, APART = 38;

// g: the helpers of game.js, and { R, lamp, live(dt): the world goes on, hide(on): what belongs to the other picture, art(k), give(k, n): what
// found no room, took(k, n), lay(list, at), panel(), cars }.
export function createStrip(g) {
  const { s } = g;
  let on = null;
  // At its nose or at a wheel. What does not roll any more is there for nothing else, whichever side he stands on.
  const at = (c, u, v) => v > c.m.hd - 0.35 || (abs(u) > c.m.hw - 0.15 && (abs(abs(v) - c.m.axle) < 0.62 || !strip.rolls(s, c)));
  // What his hand means here: "strip", "none" when he lacks the wrench, or nothing.
  const means = (c) => { const [u, v] = seen(c, s); return !strip.can(s, c) || strip.stripped(s, c) || !at(c, u, v) || g.hunted(strip.THROAT) ? "" : strip.wrench(s) ? "strip" : "none"; };
  function open(c) {
    if (on || !strip.can(s, c) || strip.stripped(s, c)) return false;
    if (!strip.wrench(s)) { g.fail(SAYS.none); return false; }
    try { on = show(c); } catch (e) { console.error(e); on = null; document.body.classList.remove("stripping"); g.hide(false); document.getElementById("strip")?.remove(); return false; }
    return true;
  }

  function show(c) {
    const start = performance.now(), { R, scene, world } = g, st = strip.begin(s, c), { hw, hd } = c.m, l = c.l || 0, cam = new T.PerspectiveCamera(FOV, 2, 0.08, 150);
    const car = stripCar(c, st), { body, spots, parts, nuts, left } = car.strip, tool = spanner(), ground = (c.y || 0) + (c.thing?.lift || 0);
    let clock = 0, phase = "round", over = false, W = 0, H = 0, size = "", came = 0, gone = 0, fled = false, life = s.hp, free = { x: 0, y: 0, w: 1 }, edge = 186, done = false;
    const v = V(), v2 = V(), v3 = V(), q1 = new T.Quaternion(), q2 = new T.Quaternion(), m4 = new T.Matrix4();

    // ---------- the place he is in ----------
    g.still();
    g.hush();
    g.hide(true);
    shine(world.mood);
    car.position.set(c.x, ground, c.z);
    car.rotation.y = c.rot;
    const dust = motes(110, false), glow = motes(150, true), air = dome(world.mood), fog = scene.fog, was = { near: fog.near, far: fog.far, lamp: g.lamp.intensity, hex: g.lamp.color.getHex(), long: g.lamp.distance, at: g.lamp.position.clone() };
    scene.add(car, tool, dust.m, glow.m, air);
    car.updateMatrixWorld(true);
    // The one of the map is not there meanwhile. Nobody has touched it yet: then its corners lie together for so long, see take() in places.js.
    const hidden = new Map();
    function veil(o, on2) {
      if (!!hidden.get(o) === on2) return;
      if (o.g || o.model) { const m = o.model || o.g; if (on2) { if (!m.visible) return; m.visible = false; } else m.visible = true; return void (on2 ? hidden.set(o, true) : hidden.delete(o)); }
      const kept = on2 ? [] : hidden.get(o);
      for (const [i, [k, a, b]] of (o.trace || []).entries()) { const m = sheets().get(k), q = m?.geometry.index; if (!q) continue; if (on2) { kept[i] = q.array.slice(a, b); q.array.fill(0, a, b); } else if (kept[i]) q.array.set(kept[i], a); q.addUpdateRange?.(a, b - a); q.needsUpdate = true; }
      if (on2) hidden.set(o, kept); else hidden.delete(o);
    }
    let drawn = null;
    const sheets = () => (drawn ??= new Map([world.place?.root, world.place?.deep].flatMap((r) => r?.children || []).filter((m) => m.userData.square).map((m) => [m.userData.square.slice(2) + "|" + m.userData.type, m])));
    veil(c, true);
    const others = g.cars.list.filter((q) => q !== c && (q.l || 0) === l && hypot(q.x - c.x, q.z - c.z) < 11), houses = (world.place?.W.houses || []).filter((h) => h.l === l);

    // ---------- over the picture ----------
    const el = document.createElement("div");
    el.id = "strip";
    el.innerHTML = '<i class="edge l"></i><i class="edge r"></i><i class="edge t"></i><i class="edge b"></i><div class="spots"></div><div class="gauge" hidden><i></i></div><header><h1></h1><small></small></header><section class="bag"><p>' + glyph("pack") + '</p><div class="cells"></div></section><div class="way" hidden><i></i>' + glyph("hand") + '</div><p class="said" role="status"></p><b class="won" hidden></b><button class="back" data-r="back" aria-label="Назад" hidden>' + glyph("next") + '</button><button class="shut" data-r="shut" aria-label="Закрыть">' + glyph("close") + "</button>";
    const $ = (q) => el.querySelector(q), line = $(".said"), cells = $(".cells"), bag = $(".bag"), wayOf = $(".way"), gauge = $(".gauge"), won = $(".won"), edges = [..."lrtb"].map((k) => $(".edge." + k));
    // lesson: the line on the glass teaches him something, and is wiped off as soon as he does something else.
    let told = 0, lesson = false;
    const say = (text, sec = 2.2, bad = false) => { line.textContent = text; line.className = "said on" + (bad ? " bad" : ""); told = sec; lesson = false; };
    // What he has to know is said once in his life, after that he sees it.
    const once = (k, text, sec) => { const key = "hint:strip:" + k; if (s.count[key]) return; s.count[key] = 1; say(text, sec); lesson = true; };
    const wipe = () => { if (lesson) told = min(told, 0.02); };
    // So often he has done this with his own hand: after that the hand on the glass waits before it shows him how.
    const did = (k) => { const key = "hint:strip:did:" + k; if ((s.count[key] || 0) < 9) s.count[key] = (s.count[key] || 0) + 1; };
    const again = (e, name) => { if (e) { e.classList.remove(name); void e.offsetWidth; e.classList.add(name); } };
    function head() {
      const all = Object.keys(SPOTS).filter((k) => k !== "lid" && (parts[k] || strip.gone(st, k)) && !strip.fast(c, st, k)), n = all.filter((k) => strip.gone(st, k)).length;
      $("h1").textContent = focus ? strip.nameOf(focus) : "Разборка";
      $("header small").textContent = focus ? "" : n + " из " + all.length;
    }

    // ---------- his backpack ----------
    // shown: what the cells show. A thing is his at once, but its cell fills only when it has flown there.
    let shown = [];
    const got = {};
    function lay() { const n = slotCount(s); shown = Array.from({ length: n }, (_, i) => (s.bag[i] ? { ...s.bag[i] } : null)); cells.innerHTML = '<i class="cell"></i>'.repeat(n); shown.forEach((_, i) => cell(i)); }
    function cell(i) { const e = cells.children[i], o = shown[i]; if (e) e.innerHTML = o ? g.art(looks(o)) + (o.n > 1 || (ITEMS[o.k].max || 1) > 1 ? "<b>" + o.n + "</b>" : "") + lineOf(o) + (got[o.k] ? "<u>+" + got[o.k] + "</u>" : "") : ""; }
    const cellAt = (i) => { const r = cells.children[i]?.getBoundingClientRect(), w = 43; return r?.width ? [r.left + r.width / 2, r.top + r.height / 2] : [32 + (max(0, i) % 4) * w, 82 + Math.floor(max(0, i) / 4) * w]; };
    // It is his in this moment. Returns where each of them flies: [{ k, i: the cell, or -1 for the ground }]. What finds no room lies down beside
    // the car, see dropped.js.
    function pocket(list, where) {
      const fly = [], lie = [];
      for (const [k, n] of list) {
        const before = s.bag.map((o) => (o?.k === k ? o.n : 0)), rest = g.give(k, n);
        if (n - rest > 0) g.took(k, n - rest);
        s.bag.forEach((o, i) => { for (let j = before[i]; o?.k === k && j < o.n; j++) fly.push({ k, i }); });
        for (let j = 0; j < rest; j++) fly.push({ k, i: -1 });
        if (rest) lie.push([k, rest]);
      }
      if (lie.length) {
        const h = heap(where), old = h.o, o = (h.o = g.lay(lie, { x: h.x, z: h.z, l }, old));
        // A new heap is seen when the last of it has come down.
        fly.filter((f) => f.i < 0).forEach((f, i, a) => { f.to = h; if (i === a.length - 1 && !old && o?.g) { o.g.visible = false; f.then = () => { if (h.o === o) o.g.visible = true; }; } });
        bag.classList.add("full"); again(bag, "shake"); g.play("full", 0.5); say(SAYS.full, 2.6);
      }
      return fly;
    }
    // A free place on the ground beside the spot it came from, and never two heaps in one place. Where one lies already it gets this as well.
    const heaps = [];
    function heap(where) {
      const far = (h) => hypot(h.x - where.x, h.z - where.z), old = heaps.filter((h) => s.rests[h.o?.id] && h.o.loot.length < 7).sort((a, b) => far(a) - far(b))[0];
      if (old && far(old) < 2.6) return old;
      const [u, w] = seen(c, where), a0 = atan2(u, w);
      for (let r = 0.55; r < 1.5; r += 0.3) for (let i = 0; i < 12; i++) { const a = a0 + ((i % 2 ? 1 : -1) * Math.ceil(i / 2) * P) / 9, q = rim(a, r); if (!world.blocked(q.x, q.z, 0.2, null, l) && heaps.every((h) => hypot(h.x - q.x, h.z - q.z) > 0.5)) { heaps.push(q); return q; } }
      const q = { x: s.x, z: s.z };
      heaps.push(q);
      return q;
    }

    // ---------- his eye ----------
    // Everything in the world: what he looks at, from which side, how high, how near.
    const other = () => { const to = V(g.camAt.x, g.camAt.y + 0.7, g.camAt.z), d = g.cam.position.distanceTo(to) || 18; return { at: to, az: atan2(g.cam.position.x - to.x, g.cam.position.z - to.z), el: asin(clamp((g.cam.position.y - to.y) / d, -1, 1)), d }; };
    const [u0, w0] = seen(c, s), eye = { yaw: clamp(atan2(u0 * 1.3, w0), -P, P), pitch: 0.24, w: 0, p: 0 }, first = other(), look = { at: first.at.clone(), az: first.az, el: first.el, d: first.d }, kick = { x: 0, y: 0, vx: 0, vy: 0 };
    let away = null;
    const jolt = (n) => { kick.vx += rnd(-1, 1) * n; kick.vy -= n * 0.8; };
    function fit() {
      W = innerWidth; H = innerHeight;
      const css = getComputedStyle(document.documentElement), pad = (n) => parseFloat(css.getPropertyValue(n)) || 0;
      edge = bag.getBoundingClientRect().right || 186;
      el.style.setProperty("--edge", edge + 4 + "px");
      free = { x: (edge + W - pad("--sr")) / 2 + 4, y: (H - pad("--sb") * 0.5) / 2 + 2, w: W - pad("--sr") - edge - 18 };
      cam.aspect = W / H;
      for (const m of [dust.m, glow.m]) m.material.uniforms.high.value = (H * R.getPixelRatio()) / tan((FOV * P) / 360);
      size = W + "x" + H;
    }
    // As far away that all of it fits beside his backpack, whichever side he looks at: its eight corners are asked.
    const S = car.strip.S, high = (S.nose - S.tail) / 2, mid = S.van ? 0.94 : 0.64, half = tan((FOV * P) / 360);
    function reach() {
      const a = sin(eye.yaw), b = cos(eye.yaw), e = sin(eye.pitch), f = cos(eye.pitch);
      let d = 5.1;
      for (const x of [-hw, hw]) for (const z of [-high, high]) for (const y of [0.1 - mid, S.roof - mid]) { const to = x * a + z * b, deep = y * e + to * f; d = max(d, deep + (abs(x * b - z * a) * H * 1.03) / (half * free.w), deep + (abs(y * f - to * e) * 1.06) / half); }
      return d;
    }
    const inWorld = (id, p) => (spots[id].ground ? car : body).localToWorld(v3.set(...p)).clone();
    function goal() {
      if (!focus) return { at: car.localToWorld(V(0, mid, 0)), az: c.rot + eye.yaw, el: eye.pitch, d: reach() };
      const p = spots[focus], to = inWorld(focus, p.at), q = phase === "nuts" && now ? nutAt(now) : null;
      // With every nut he moves on a little, so that it lies in the middle under his finger.
      if (q) to.lerp(q, 0.72);
      return { at: to, az: c.rot + p.see[0] + sin(clock * 0.5) * 0.02, el: p.see[1] + sin(clock * 0.37) * 0.012, d: p.see[2] * (phase === "free" ? 1.25 : 1) };
    }
    function place(dt) {
      const to = goal(), k = over ? 1 - soft(gone / (fled ? FLED : UP)) : soft(came / DOWN);
      if (over) { away ??= { ...look, at: look.at.clone() }; const b = other(); look.at.lerpVectors(b.at, away.at, k); look.az = b.az - near(away.az, b.az) * k; look.el = mix(b.el, away.el, k); look.d = mix(b.d, away.d, k); }
      else if (came < DOWN) { look.at.lerpVectors(first.at, to.at, k); look.az = first.az + near(first.az, to.az) * k; look.el = mix(first.el, to.el, k); look.d = mix(first.d, to.d, k); }
      else { const a = 1 - exp(-dt * (focus ? 7.5 : 6)); look.at.lerp(to.at, a); look.az += near(look.az, to.az) * (focus || turned > 0 ? a : 1 - exp(-dt * 16)); look.el += (to.el - look.el) * a; look.d += (to.d - look.d) * a; }
      const small = min(dt, 0.033);
      for (const [a, b] of [["x", "vx"], ["y", "vy"]]) { kick[b] += (-420 * kick[a] - 17 * kick[b]) * small; kick[a] += kick[b] * small; }
      cam.position.set(look.at.x + sin(look.az) * cos(look.el) * look.d, max(ground + 0.1, look.at.y + sin(look.el) * look.d), look.at.z + cos(look.az) * cos(look.el) * look.d);
      cam.lookAt(look.at);
      cam.translateX(kick.x * 0.02 * look.d); cam.translateY(kick.y * 0.02 * look.d);
      cam.setViewOffset(W, H, (W / 2 - free.x) * k, (H / 2 - free.y) * k, W, H);
      cam.updateMatrixWorld();
      fog.near = mix(was.near, 11, k); fog.far = mix(was.far, 50, k);
      el.style.setProperty("--k", k.toFixed(3));
      air.position.copy(cam.position); air.material.uniforms.k.value = k;
      // The lamp he carries on himself: a little light where he looks.
      g.lamp.color.setHex(0xffe2b8); g.lamp.distance = 7;
      const close = clamp(1.6 - look.d * 0.34); g.lamp.intensity = (0.25 + close * 1.9) * k; g.lamp.position.set(0.35, 0.3, -look.d * 0.42).applyMatrix4(cam.matrixWorld);
      clear(dt, k);
    }
    const pixels = (p) => { v.copy(p).project(cam); return [((v.x + 1) * W) / 2, ((1 - v.y) * H) / 2, v.z]; };
    // A point of the glass, so far away from his eye. And how large something is there that takes up so many pixels.
    const inside = (x, y, far, to = V()) => to.set((x / W) * 2 - 1, 1 - (y / H) * 2, 0.5).unproject(cam).sub(cam.position).normalize().multiplyScalar(far).add(cam.position);
    const across = (px, far) => (px * far * 2 * tan((FOV * P) / 360)) / H;

    // ---------- nothing stands in his way ----------
    // What is nearer to his eye than the car is not drawn, see gap in batch.js: the fence he looks through, the next car, the wall of a house. He
    // looks into a house that is cut open like this, and no roof and no wall sinks as it does when he walks past.
    const aims = [[0, 0], [1, 1], [-1, 1], [1, -1], [-1, -1]].map(([i, j]) => { const u = i * hw * 0.9, w = j * hd * 0.9, n = sin(c.rot), m = cos(c.rot); return [c.x + u * m + w * n, c.z + w * m - u * n]; });
    function clear(dt, k) {
      const dx = sin(look.az), dz = cos(look.az), n = sin(c.rot), m = cos(c.rot), wide = (q) => abs(dx * cos(q.rot) - dz * sin(q.rot)) * q.m.hw + abs(dx * sin(q.rot) + dz * cos(q.rot)) * q.m.hd, lim = c.x * dx + c.z * dz + abs(dx * m - dz * n) * hw + abs(dx * n + dz * m) * hd + 0.34 + (1 - soft(k * 1.6 - 0.5)) * 14;
      const [way, here, size1] = U.gap.value, grown = soft(k * 2 - 0.9);
      way.set(dx, dz, lim, ground + 0.13); here.set(c.x, c.z, n, m); size1.set((S.wide(0) + 0.16) * grown, (S.roof / 2 + 0.06) * grown, (high + 0.15) * grown, ground + S.roof / 2);
      for (const q of U.focus.value) q.w = 0;
      // A thing is there as a whole or not at all: gone when it stands nearer than the car, or in the line from his eye to one of its corners.
      const eye2 = cam.position, hides = (x, z, r) => k > 0.5 && aims.some(([ax, az]) => { const ex = ax - eye2.x, ez = az - eye2.z, t = ((x - eye2.x) * ex + (z - eye2.z) * ez) / (ex * ex + ez * ez); return t < 0.97 && hypot(eye2.x + ex * t - x, eye2.z + ez * t - z) < r; });
      for (const q of others) veil(q, q.x * dx + q.z * dz + wide(q) > lim + 0.22 || [-1, 0, 1].some((i) => hides(q.x + sin(q.rot) * i * q.m.hd * 0.6, q.z + cos(q.rot) * i * q.m.hd * 0.6, 0.8)));
      for (const o of world.objects) if (o.g && o.t !== "pouch" && !o.car && hypot(o.x - c.x, o.z - c.z) < 16 && (o.l || 0) === l) { const r = min(1.4, max(o.hw || 0, o.hd || 0, o.r || 0)); veil(o, o.x * dx + o.z * dz + r > lim + 0.3 || hides(o.x, o.z, r * 0.8)); }
      for (const f of [...g.foes, ...(g.mate ? [g.mate] : [])]) { const tight = hypot(f.x - cam.position.x, f.z - cam.position.z) < 0.85; if (tight || hidden.has(f)) { f.g.visible = !tight; tight ? hidden.set(f, true) : hidden.delete(f); } }
      for (const h of houses) {
        const [x0, z0, x1, z1] = h.box, cut = max(x0 * dx, x1 * dx) + max(z0 * dz, z1 * dz) > lim;
        for (const q of h.lines) if (q.now !== q.high && q.top === undefined) { q.now = min(q.high, q.now + dt * 7); setCut(q.id, q.now === q.high && !q.hurt ? 99 : q.now); }
        for (const q of h.tops) if (q.shown < 1 && !q.wait) { q.shown = min(1, q.shown + dt * 3.4); const mat = q.shown < 1 ? (q.mat ??= fading()) : MAT.solid; if (q.mat) q.mat.opacity = q.shown; for (const o of world.place.W.groups.get(q.name) || []) { o.visible = q.shown > (o.userData.type === "solid" ? 0.02 : 0.6); if (o.userData.type === "solid") { o.material = mat; o.castShadow = q.shown > 0.5; } } }
        for (const q of h.rooms) if (q.id && !q.open && !!q.laid !== cut) { q.laid = cut; setCut(q.id, cut ? BRIGHT : (q.q = h.y + h.high + 0.012)); }
      }
    }
    function restore() {
      U.gap.value[0].w = 0;
      for (const o of [...hidden.keys()]) if (o !== c) { if (o.spec) { o.g.visible = true; hidden.delete(o); } else veil(o, false); }
      for (const h of houses) for (const q of h.rooms) if (q.laid !== undefined) { delete q.laid; q.set = false; }
      fog.near = was.near; fog.far = was.far;
      g.lamp.intensity = was.lamp; g.lamp.color.setHex(was.hex); g.lamp.distance = was.long; g.lamp.position.copy(was.at);
    }

    // ---------- where he kneels ----------
    // He goes around the car with his eye: who is after him comes to where he is. Only as far as the way around it is free.
    const ROUND = 28, rim = (a, d) => { const x = sin(a), z = cos(a), k = min((hw + d) / max(1e-4, abs(x)), (hd + d) / max(1e-4, abs(z))); return beside(c, x * k, z * k); };
    const stands = Array.from({ length: ROUND }, (_, i) => rim((i / ROUND) * 2 * P, 0.5)), index = (a) => ((round((a / (2 * P)) * ROUND) % ROUND) + ROUND) % ROUND, can = Array(ROUND).fill(false);
    { const here = index(atan2(u0, w0)), ok = (i, b) => !world.blocked(stands[i].x, stands[i].z, 0.27, null, l) && !world.between({ ...stands[b], l }, { ...stands[i], l }); can[here] = true; for (const way of [1, -1]) for (let i = 1; i < ROUND; i++) { const a = (here + way * i + ROUND * 2) % ROUND; if (can[a] || !ok(a, (a - way + ROUND) % ROUND)) break; can[a] = true; } }
    let step = 0, where = index(atan2(u0, w0));
    function walk(dt) {
      if ((step -= dt) > 0) return;
      step = 0.16;
      const to = index(look.az - c.rot);
      let best = where, bd = 99;
      for (let i = 0; i < ROUND; i++) if (can[i]) { const d = min((i - to + ROUND) % ROUND, (to - i + ROUND) % ROUND); if (d < bd) { bd = d; best = i; } }
      if (best === where) return;
      const on2 = (best - where + ROUND) % ROUND, way = on2 < ROUND / 2 ? 1 : -1, next = [way, -way].map((d) => (where + d + ROUND) % ROUND).find((i) => can[i]);
      if (next === undefined) return;
      where = next; s.x = stands[where].x; s.z = stands[where].z;
      g.facing = atan2(c.x - s.x, c.z - s.z);
    }

    // ---------- dust and sparks ----------
    const sparks = (p, n, f = 1, dir = null) => { for (let i = 0; i < n; i++) { const a = rnd(0, 7), r = rnd(0.2, 1.1) * f; glow.add({ x: p.x, y: p.y, z: p.z, vx: cos(a) * r + (dir?.x || 0) * f, vy: rnd(0.1, 1.3) * f + (dir?.y || 0) * f, vz: sin(a) * r + (dir?.z || 0) * f, life: rnd(0.16, 0.42), s: rnd(0.0035, 0.008), r: 1, g: rnd(0.42, 0.72), b: 0.16, a: 1, fall: 5.5, drag: 1.4, low: ground + 0.01 }); } };
    // Flakes of rust fall, and dust hangs in the air for a while.
    const flakes = (p, n, f = 1, wide = 0.03) => { for (let i = 0; i < n; i++) { const a = rnd(0, 7); dust.add({ x: p.x + rnd(-wide, wide), y: p.y + rnd(-wide, wide), z: p.z + rnd(-wide, wide), vx: cos(a) * rnd(0.05, 0.5) * f, vy: rnd(-0.1, 0.6) * f, vz: sin(a) * rnd(0.05, 0.5) * f, life: rnd(0.5, 1), s: rnd(0.004, 0.011), r: rnd(0.3, 0.5), g: rnd(0.13, 0.2), b: 0.06, a: 1, fall: 4.4, drag: 0.9, low: ground + 0.008 }); } };
    const puff = (p, n, f = 1, wide = 0.1) => { for (let i = 0; i < n; i++) { const a = rnd(0, 7); dust.add({ x: p.x + cos(a) * wide, y: p.y + rnd(-wide, wide) * 0.5, z: p.z + sin(a) * wide, vx: cos(a) * rnd(0.08, 0.5) * f, vy: rnd(0, 0.26) * f, vz: sin(a) * rnd(0.08, 0.5) * f, life: rnd(0.6, 1.3), s: 0.045 * f, grow: 0.2 * f, a: rnd(0.07, 0.17), r: 0.72, g: 0.6, b: 0.45, drag: 2.3 }); } };

    // ---------- the rings ----------
    const rings = new Map(), spotsEl = $(".spots");
    function mark(dt) {
      const list = phase === "round" && !over && came > DOWN * 0.72 ? strip.open(c, st).filter((id) => id === "lid" || parts[id]) : [];
      for (const id of Object.keys(SPOTS)) {
        let q = rings.get(id);
        if (!list.includes(id)) { if (q?.a > 0) { q.a = max(0, q.a - dt * 7); q.e.style.opacity = q.a; if (!q.a) q.e.hidden = true; } continue; }
        if (!q) { const e = document.createElement("div"); e.className = "spot"; e.dataset.id = id; e.innerHTML = "<i></i>"; spotsEl.append(e); rings.set(id, (q = { id, e, a: 0, x: 0, y: 0, dx: 0, dy: 0 })); }
        const p = spots[id], to = markAt(id), w = v2.set(...p.way).normalize().transformDirection(car.matrixWorld).dot(v.subVectors(cam.position, to).normalize()), [x, y] = pixels(to), want = w > 0.16 && x > edge + 6 && x < W - 4 && y > 4 && y < H - 4 ? clamp((w - 0.16) * 5) : 0;
        q.a += (want - q.a) * min(1, dt * 10);
        if (want > 0.3 && !q.on) q.dx = q.dy = 0;
        q.on = want > 0.3; q.px = x; q.py = y; q.x = x + q.dx; q.y = y + q.dy;
        q.e.hidden = q.a < 0.02;
        q.e.className = "spot" + (strip.fast(c, st, id) ? " fast" : strip.rusty(c, st, id) ? " rust" : "") + (id === "lid" ? " open" : "") + (q.no > 0 ? " no" : "");
        if (q.no > 0) q.no -= dt;
        q.e.style.opacity = q.a.toFixed(2);
        q.e.style.transform = "translate(" + q.x.toFixed(1) + "px," + q.y.toFixed(1) + "px)";
      }
      // Two that would lie on top of each other make room, so that a thumb finds each of them.
      const seen1 = [...rings.values()].filter((q) => q.on), want = seen1.map((q) => [q.px, q.py]);
      for (let n = 0; n < 5; n++) for (let i = 0; i < want.length; i++) for (let j = 0; j < i; j++) { const [a, b] = [want[i], want[j]], dx = a[0] - b[0], dy = a[1] - b[1], d = hypot(dx, dy) || 1, k = (APART - d) / 2; if (k > 0) { a[0] += (dx / d) * k; a[1] += (dy / d) * k; b[0] -= (dx / d) * k; b[1] -= (dy / d) * k; } }
      seen1.forEach((q, i) => { const k = min(1, dt * 9); q.dx += (want[i][0] - q.px - q.dx) * k; q.dy += (want[i][1] - q.py - q.dy) * k; });
    }
    // The bonnet has its ring where its edge is, whether it is open or not.
    const markAt = (id) => inWorld(id, spots[id].mark);
    const pick = (x, y, far = 46) => { let best = null, bd = far; for (const q of rings.values()) if (q.on && !q.e.hidden) { const d = hypot(q.x - x, q.y - y); if (d < bd) { bd = d; best = q; } } return best?.id || ""; };

    // ---------- the nuts and the wrench ----------
    let focus = "", now = null, hop = 1, hopFrom = null, angle = 0.5, held = 0, idle = 0, strikeAt = -1, turned = 0;
    const wrench = { k: 0, want: 0 };
    const nutAt = (q) => { v3.copy(q.at).addScaledVector(q.n, q.out); if (q.rides) { q.rides.updateMatrix(); v3.applyMatrix4(q.rides.matrix); } return (spots[q.id].ground ? car : body).localToWorld(v3).clone(); };
    const nutWay = (q) => { v3.copy(q.n); if (q.rides) v3.applyQuaternion(q.rides.quaternion); return v3.transformDirection((spots[q.id].ground ? car : body).matrixWorld).clone(); };
    const rows = (id) => nuts.of(id), rest1 = (id) => rows(id).filter((q) => !q.hidden && !q.away);
    // The wrench over this nut, its handle looks to where his finger is: in the plane of the nut, whichever way that lies.
    function aim(pos, way, r, a, tip = 0.16, lift = 0) {
      const X = v.setFromMatrixColumn(cam.matrixWorld, 0), Y = v2.setFromMatrixColumn(cam.matrixWorld, 1), N = way, u = X.clone().addScaledVector(N, -X.dot(N)).normalize(), w = N.clone().cross(u), ax = u.dot(X), ay = u.dot(Y), bx = w.dot(X), by = w.dot(Y), d = ax * by - bx * ay || 1e-4, p = (cos(a) * by - sin(a) * bx) / d, q = (sin(a) * ax - cos(a) * ay) / d, D = u.multiplyScalar(p).addScaledVector(w, q).normalize(), side = D.clone().cross(N);
      tool.quaternion.setFromRotationMatrix(m4.makeBasis(side, D, N));
      const flat = q1.copy(tool.quaternion).clone();
      tool.quaternion.multiply(q2.setFromAxisAngle(v3.set(1, 0, 0), tip));
      tool.position.copy(pos).addScaledVector(N, lift);
      tool.scale.setScalar(r);
      return flat;
    }
    function tools(dt) {
      wrench.k += (wrench.want - wrench.k) * min(1, dt * 11);
      tool.visible = wrench.k > 0.02;
      if (!tool.visible || !focus) return;
      const gone2 = (1 - wrench.k) ** 2;
      if (phase === "hit" || strikeAt >= 0) {
        // Raised, and down on it with all his weight: on the hub of a wheel, everywhere else on a nut and never on the glass.
        const list = rest1(focus), n = list[0] && nutWay(list[0]), mid = target();
        if (!n) return;
        const t = strikeAt < 0 ? 0 : (clock - strikeAt) / 0.13, raise = strikeAt < 0 ? 1 + sin(clock * 3) * 0.05 : t < 1 ? 1 - t * t : min(0.5, (t - 1) * 0.35), r = list[0].r;
        aim(mid, n, r * 1.15, -0.7 - gone2 * 0.4, 0.1 + raise * 0.85, r * 1.2 + raise * r * 2.6);
        v3.setFromMatrixColumn(cam.matrixWorld, 0); tool.position.addScaledVector(v3, gone2 * 0.5 + raise * r * 2.4).addScaledVector(v2.setFromMatrixColumn(cam.matrixWorld, 1), -gone2 * 0.4 + raise * r * 2.2);
        return;
      }
      if (now) {
        const to = nutAt(now), way = nutWay(now), u = soft(hop), r = now.r;
        if (hopFrom && hop < 1) to.lerpVectors(hopFrom, to, u).addScaledVector(way, sin(hop * P) * r * 2.4);
        const flat = aim(to, way, r, angle, spots[now.id].ground ? 0.3 : 0.16);
        v3.setFromMatrixColumn(cam.matrixWorld, 0); tool.position.addScaledVector(v3, gone2 * 0.45).addScaledVector(v2.setFromMatrixColumn(cam.matrixWorld, 1), -gone2 * 0.35);
        // The nut turns with it, flat on flat.
        if (hop >= 1 && wrench.k > 0.9) { const own = q1.setFromUnitVectors(v3.set(0, 0, 1), now.n); if (now.rides) own.premultiply(now.rides.quaternion); own.premultiply((spots[now.id].ground ? car : body).getWorldQuaternion(q2)); const rel = own.invert().multiply(flat); now.turn = 2 * atan2(rel.z, rel.w); nuts.draw(now); }
      } else { v3.setFromMatrixColumn(cam.matrixWorld, 0); tool.position.addScaledVector(v3, dt * 1.6).addScaledVector(v2.setFromMatrixColumn(cam.matrixWorld, 1), -dt * 1.2); }
    }

    // Where the blow goes.
    function target() { const list = rest1(focus), p = V(); if (!list.length) return p; if (!spots[focus].ground) return nutAt(list.reduce((a, q) => { const [x, y] = pixels(nutAt(q)), k = x * 0.6 + y; return k > a[1] ? [q, k] : a; }, [list[0], -1e9])[0]); for (const q of list) p.add(nutAt(q)); return p.divideScalar(list.length); }

    // ---------- he touches a ring ----------
    const swings = new Map();
    const swing = (id, to, long = 0.34) => swings.set(id, { from: turnOf(id), to, t: 0, long });
    const turnOf = (id) => (id === "lid" ? parts.hood?.g.rotation.x ?? 0 : parts[id].g.rotation.y);
    function turnTo(id, a) { if (id === "lid") { if (parts.hood) parts.hood.g.rotation.x = a; } else { parts[id].g.rotation.y = a; for (const q of rows(id)) nuts.draw(q); } }
    const restOf = (id) => (id === "d0" && c.o?.open ? -0.95 : 0);
    function go(id) {
      if (over || phase !== "round" || !id) return false;
      if (strip.fast(c, st, id)) { const q = rings.get(id); if (q) q.no = 0.3; g.play("strip-fast", 0.8); flakes(markAt(id), 7, 0.6); jolt(0.16); say(SAYS.seized, 1.5); return false; }
      if (!strip.free(c, st, id)) return false;
      focus = id; now = null; idle = 0; turned = 0; held = 0; hop = 1;
      g.play("strip-near", 0.8);
      if (SPOTS[id].kind === "door") { swing(id, spots[id].swing); g.play("hinge", 0.8); }
      next();
      head();
      return true;
    }
    // What there is to be done here now.
    function next() {
      const id = focus, { nuts: n, kind } = SPOTS[id];
      pullOf = null; ratchet = null; wipe();
      if (kind === "lid") { phase = "pull"; wrench.want = 0; once("open", SAYS.open, 3); return; }
      if (strip.rusty(c, st, id)) { phase = "hit"; strikeAt = -1; wrench.want = 1; now = null; once("hit", SAYS.hit, 3); return; }
      const list = rest1(id);
      if (strip.undone(st, id) < n && list.length) { phase = "nuts"; wrench.want = 1; grab(list[0]); once("turn", SAYS.turn, 3); return; }
      phase = "pull"; wrench.want = 0; now = null; once("pull", SAYS.pull, 2.6);
    }
    function grab(q) { const old = now; hopFrom = old ? nutAt(old) : null; now = q; q.u ??= 0; hop = hopFrom ? 0 : 1; teeth = 0; g.play("strip-set", 0.7); }
    function back() {
      if (!focus) return;
      const id = focus;
      for (const q of rows(id)) if (q.u && !q.hidden) { q.u = 0; q.out = 0; nuts.draw(q); }
      if (parts[id]) { parts[id].g.position.copy(parts[id].home); parts[id].g.rotation.x = id === "hood" ? spots.lid.swing : parts[id].base.x; parts[id].g.rotation.z = 0; }
      if (id === "lid") swing("lid", 0);
      if (SPOTS[id].kind === "door" && parts[id]) { swing(id, restOf(id)); g.play("shut", 0.5); }
      leave();
    }
    function leave() {
      // He looks at it from where he was, and a little further round.
      const id = focus, a = near(0, spots[id].see[0]);
      eye.yaw = abs(near(eye.yaw, a)) > 0.9 ? a : mix(eye.yaw, eye.yaw + near(eye.yaw, a), 0.6);
      eye.pitch = clamp(SPOTS[id].after === "lid" || id === "lid" ? 0.5 : eye.pitch, LOW, HIGH); eye.w = eye.p = 0;
      focus = ""; now = null; phase = "round"; wrench.want = 0; strikeAt = -1; pullOf = null; turned = 0.6;
      wipe();
      head();
      if (!strip.rest(c, st).length) through();
    }

    // ---------- a blow against the rust ----------
    function hit() {
      if (phase !== "hit" || strikeAt >= 0) return;
      strikeAt = clock;
      g.play("strip-swing", 0.8);
    }
    function struck() {
      const id = focus, list = rest1(id);
      strip.strike(st, id);
      did("hit");
      for (const q of list) { q.shed = 0.7; const p = nutAt(q), n = nutWay(q); sparks(p, 9, 1.5, n); flakes(p, 16, 1.5, 0.03); puff(p, 2, 0.5, 0.03); }
      g.play("strip-hit");
      jolt(1.5);
      shakeBody(0.9);
      g.noise(LOUD.blow);
      spend(COST.blow);
      fresh = true;
    }
    // It wears out while he works with it. Should it break he goes on with the next one he has, or he has to stop.
    function spend(n) {
      if (!strip.wear(s, n)) return;
      g.play("break");
      lay();
      if (strip.wrench(s)) return say(SAYS.broke, 1.8, true);
      say(SAYS.broke, 2, true);
      wrench.want = 0;
      done = true;
      later(1.1, () => shut());
    }

    // ---------- his finger goes around ----------
    // ratchet: how far it has gone, and which way loosens. A circle that does not run around the middle counts as well, by the bend of its way.
    let ratchet = null, teeth = 0, creak = 0;
    function around(x, y) {
      const f = finger, ax = x - free.x, ay = free.y - y, r = hypot(ax, ay), a = atan2(ay, ax);
      ratchet ??= { dir: 0, acc: 0, back: 0, d: 0, b: 0 };
      let d = 0, b = 0;
      if (r > 14 && f.r > 14) d = clamp(near(f.a, a), -0.9, 0.9);
      const mx = x - f.hx, my = f.hy - y, far = hypot(mx, my);
      if (far > 7) { const h = atan2(my, mx); if (f.h !== null) { b = near(f.h, h); if (abs(b) > 1.3) b = 0; } f.h = h; f.hx = x; f.hy = y; }
      f.a = a; f.r = r;
      ratchet.d = ratchet.d * 0.9 + d; ratchet.b = ratchet.b * 0.9 + b;
      const true1 = abs(ratchet.d) >= abs(ratchet.b) * 0.7, w = true1 ? d : b;
      // The handle follows his finger, or turns with the bend of its way.
      if (true1 && r > 14) held = 1; else held = 0;
      aimed = true1 && r > 14 ? a : aimed + w;
      turn(w);
    }
    let aimed = 0.5;
    function turn(w) {
      if (phase !== "nuts" || !now || now.hidden || hop < 1 || wrench.k < 0.55 || !w) return;
      const q = now, k = ratchet;
      idle = 0;
      if (!k.dir) { k.acc += w; if (abs(k.acc) < 0.3) return; k.dir = sign(k.acc); w = k.acc; }
      // The other way round the ratchet only slips. Whoever goes on like that means it.
      if (sign(w) !== k.dir) { k.back += abs(w); if ((teeth += abs(w)) > TOOTH) { teeth = 0; g.play("strip-back", 0.5); } if (k.back > 2.2) { k.dir = -k.dir; k.back = 0; } return; }
      k.back = max(0, k.back - abs(w) * 1.5);
      const was1 = q.u, stiff = q.u < STIFF;
      q.u = min(1, q.u + (abs(w) / TURN) * (stiff ? 0.62 : 1.24));
      q.out = soft((q.u - 0.05) * 1.05) * q.r * 0.95;
      const p = nutAt(q);
      if (stiff) { if ((creak += abs(w)) > 0.5) { creak = 0; g.play("strip-stiff", 0.55); flakes(p, 2, 0.5, 0.02); jolt(0.07); } }
      else if ((teeth += abs(w)) > TOOTH) { teeth = 0; g.play("strip-click", 0.62 + q.u * 0.2, q.u); sparks(p, q.rust > 0.2 ? 3 : 1, 0.55, nutWay(q)); flakes(p, 1, 0.5, 0.02); }
      if (was1 < STIFF && q.u >= STIFF) { g.play("strip-crack", 0.8); sparks(p, 8, 0.9, nutWay(q)); flakes(p, 7, 0.9, 0.025); jolt(0.34); }
      if (q.u >= 1) offNut(q);
    }
    function offNut(q) {
      did("nuts");
      const list = strip.nut(c, st, q.id) || [], p = nutAt(q), n = nutWay(q), left1 = rest1(q.id).length - 1, all = SPOTS[q.id].nuts;
      q.hidden = true; nuts.draw(q);
      g.play("strip-nut", 0.85, 1 - left1 / all);
      sparks(p, 10, 1.1, n); flakes(p, 6, 0.8, 0.02);
      jolt(0.3);
      g.noise(LOUD.nut);
      spend(COST.nut);
      fresh = true;
      const fly = pocket(list, p);
      if (fly.length) send(fly, p, 0, 52); else drop(q, p, n);
      if (done) return;
      const rest2 = rest1(q.id);
      if (rest2.length) grab(rest2[0]);
      else { now = q; later(0.1, () => { if (phase === "nuts" && focus === q.id) { now = null; if (finger) Object.assign(finger, { ax: finger.x, ay: finger.y }); next(); } }); wrench.want = 0; }
    }
    // A nut he has no use for jumps away over the ground.
    const loose = [];
    function drop(q, p, n) { const m = new T.Mesh(nutOf(), car.strip.skin); m.scale.setScalar(q.r); m.position.copy(p); m.castShadow = true; scene.add(m); loose.push({ m, v: n.clone().multiplyScalar(rnd(0.25, 0.5)).add(v3.setFromMatrixColumn(cam.matrixWorld, 0).multiplyScalar((Math.random() < 0.5 ? -1 : 1) * rnd(0.25, 0.7))).add(V(0, rnd(0.5, 1), 0)), w: V(rnd(-14, 14), rnd(-14, 14), rnd(-14, 14)), t: 0, n: 0 }); }

    // ---------- he pulls ----------
    let pullOf = null;
    function heave(x, y) {
      const f = finger, k = (pullOf ??= { u: 0, said: 0 }), d = hypot(x - f.ax, y - f.ay);
      k.want = clamp(d / PULL); k.x = x; k.y = y;
      idle = 0;
    }
    function pulling(dt) {
      const k = pullOf, id = focus;
      if (!k) return;
      const lid = id === "lid", was1 = k.u, to = finger ? k.want || 0 : 0;
      // Heavy: it comes no faster than it can, and goes back when he lets go.
      k.u = to > k.u ? min(to, k.u + dt / HEAVE) : max(to, k.u - dt * 3.4);
      for (const q of [0.22, 0.5, 0.76]) if (was1 < q && k.u >= q) { g.play("strip-pull", 0.7, k.u); const p = lid ? markAt("lid") : inWorld(id, spots[id].at); flakes(p, 7, 0.7, 0.16); jolt(0.3 + q * 0.4); shakeBody(0.3 + q * 0.3); }
      if (lid) { if (!swings.has("lid")) turnTo("lid", spots.lid.swing * 0.42 * k.u ** 1.6); if (k.u >= 1) lift(); return; }
      const part = parts[id], p = spots[id], far = k.u ** 1.7 * 0.07 * (0.6 + p.size), tremble = k.u * 0.004;
      part.g.position.set(part.home.x + p.out[0] * far + rnd(-tremble, tremble), part.home.y + p.out[1] * far + rnd(-tremble, tremble), part.home.z + p.out[2] * far);
      part.g.rotation.z = part.base.z + sin(k.u * 9) * 0.02 * k.u; part.g.rotation.x = (id === "hood" ? spots.lid.swing : part.base.x) + k.u * 0.035;
      if (k.u >= 1) comes();
    }
    // The bonnet stands open, and all of the engine lies before him.
    function lift() {
      st.n.lid = OFF;
      did("pull");
      fresh = true;
      swing("lid", spots.lid.swing, 0.5);
      g.play("strip-lid");
      g.noise(LOUD.nut);
      const p = markAt("lid"); puff(p, 8, 0.8, 0.4); flakes(p, 12, 0.7, 0.4);
      jolt(0.5); shakeBody(0.8);
      phase = "free";
      later(0.34, () => { if (!over) leave(); });
    }
    // It is free, with a jerk: his in this moment, and for a moment it hangs in his hand.
    let flying = null;
    function comes() {
      const id = focus, part = parts[id], p = spots[id], at1 = inWorld(id, p.at), list = strip.take(c, st, id) || [], x = pullOf.x ?? free.x, y = pullOf.y ?? free.y;
      phase = "free"; pullOf = null;
      did("pull");
      spend(COST.part);
      fresh = true;
      const fly = pocket(list, at1);
      g.play("strip-free", 1, p.size);
      g.noise(LOUD.part);
      g.gainXp(strip.XP);
      jolt(1.3);
      puff(at1, 9, 1, p.size * 0.5); flakes(at1, 22, 1, p.size * 0.5); sparks(at1, 6, 0.9);
      shakeBody(1.1);
      scene.attach(part.g);
      const d = max(0.55, look.d * 0.66);
      flying = { id, part, t: 0, d, x: mix(free.x, clamp(x, free.x - 120, free.x + 130), 0.5), y: mix(free.y, clamp(y, 70, H - 70), 0.4), from: part.g.position.clone(), turn: part.g.quaternion.clone(), spin: V(rnd(0.1, 0.3), (Math.random() < 0.5 ? -1 : 1) * rnd(0.5, 0.75), 0), fly, bits: null, size: p.size };
      delete parts[id];
      if (left[id]) left[id].visible = true;
      if (p.ground) { sink = 0.13; stance = car.strip.stand(); }
      later(0.86, () => { if (!over) leave(); });
    }
    function carry(dt) {
      const f = flying;
      if (!f) return;
      f.t += dt;
      const u = out(f.t / 0.22), to = inside(f.x, f.y + sin(min(1, f.t / 0.3) * P) * -14, f.d, v2);
      if (!f.bits) {
        f.part.g.position.lerpVectors(f.from, to, u);
        f.part.g.quaternion.copy(f.turn).premultiply(q1.setFromAxisAngle(v3.set(0, 1, 0), f.spin.y * u + sin(f.t * 5) * 0.06)).multiply(q2.setFromAxisAngle(v3.set(1, 0, 0), f.spin.x * u));
        const wide = across(H * 0.34, f.d) / max(0.15, f.size); f.part.g.scale.setScalar(mix(1, min(1, wide), u));
        if (f.t < 0.44) return;
        // It falls apart: every piece of it goes its own way, and out of the middle comes what he can use.
        const mid = f.part.g.position.clone(); f.mid = mid;
        f.bits = f.part.bits.map((m) => { scene.attach(m); m.geometry.computeBoundingSphere(); const a = rnd(0, 7), c1 = m.localToWorld(m.geometry.boundingSphere.center.clone()); return { m, c: c1, v: c1.clone().sub(mid).multiplyScalar(1.6).add(V(cos(a) * 0.5, rnd(0.2, 0.9), sin(a) * 0.5)).multiplyScalar(0.5 + f.size), w: V(rnd(-5, 5), rnd(-5, 5), rnd(-5, 5)), k: m.scale.x }; });
        for (const m of [...f.part.g.children]) { m.removeFromParent(); m.traverse((o) => o.isMesh && o.geometry.dispose()); }
        f.part.g.removeFromParent();
        g.play("strip-burst", 0.9);
        puff(mid, 8, 0.7, f.size * 0.3); flakes(mid, 16, 1, f.size * 0.3);
        send(f.fly, mid, 0.02, 78);
        return;
      }
      const t = f.t - 0.44, k = 1 - soft((t - 0.1) / 0.3);
      for (const b of f.bits) {
        b.v.y -= 4.5 * dt;
        b.m.scale.setScalar(max(1e-3, b.k * k));
        // Around its own middle, wherever that lies in its drawing.
        b.c.addScaledVector(b.v, dt);
        b.m.quaternion.premultiply(q1.setFromAxisAngle(v3.copy(b.w).normalize(), b.w.length() * dt));
        b.m.position.set(0, 0, 0); b.m.updateMatrixWorld(true);
        b.m.position.copy(b.c).sub(b.m.localToWorld(v3.copy(b.m.geometry.boundingSphere.center)));
      }
      if (t > 0.42) { for (const b of f.bits) { b.m.removeFromParent(); b.m.geometry.dispose(); } flying = null; }
    }

    // ---------- small things on their way ----------
    const models = new Map(), flights = [];
    function model(k) {
      let q = models.get(k);
      if (!q) { const root = new T.Group(), m = item(k).mesh(root), box = new T.Box3().setFromObject(root, true), n = box.getSize(V()); m.position.sub(box.getCenter(V())); root.traverse((o) => { o.castShadow = false; }); root.scale.setScalar(1 / max(n.x, n.y, n.z, 1e-3)); const wrap = new T.Group(); wrap.add(root); models.set(k, (q = { wrap, free: [] })); }
      const o = q.free.pop() || q.wrap.clone(true);
      o.visible = true;
      scene.add(o);
      return o;
    }
    // They jump out in a bow so that he sees what they are, and then each of them flies into its cell.
    function send(list, p, wait, px) {
      const [x, y] = pixels(p), n = list.length, far = min(1.05, max(0.5, look.d * 0.62));
      list.forEach((f, i) => { const a = -P / 2 + (i - (n - 1) / 2) * min(0.62, 2.9 / n), r = n > 1 ? 58 + (i % 2) * 22 : 20; flights.push({ ...f, t: -wait - i * 0.03, x, y, mx: clamp(x + cos(a) * r, edge + 30, W - 40), my: clamp(y + sin(a) * r, 34, H - 40), px, far, hold: 0.27 + i * 0.065, turn: rnd(0, 6), o: null }); });
    }
    function fly(f, dt) {
      if ((f.t += dt) < 0) return;
      if (!f.o) { f.o = model(f.k); f.shine = new T.Sprite(shineOf()); f.shine.renderOrder = 7; scene.add(f.shine); }
      const a = out(f.t / 0.2), b = clamp((f.t - f.hold) / 0.34), w = b * b * (3 - 2 * b), [cx, cy] = f.i >= 0 ? cellAt(f.i) : f.to ? pixels(v3.set(f.to.x, ground + 0.15, f.to.z)) : cellAt(0);
      const x = mix(mix(f.x, f.mx, a), cx, w), y = mix(mix(f.y, f.my, a), cy, w) - sin(b * P) * 30, px = mix(mix(8, f.px, a), 30, w);
      inside(x, y, f.far, f.o.position);
      f.o.rotation.set(0.5 + f.t * 1.1, f.turn + f.t * 2.6 + b * 4, 0.2);
      f.o.scale.setScalar(across(px, f.far));
      inside(x, y, f.far * 1.25, f.shine.position); f.shine.scale.setScalar(across(px * 2.1, f.far * 1.25) * (0.94 + 0.06 * sin(clock * 9)));
      if (b < 1) return;
      f.o.visible = false; f.o.removeFromParent(); f.shine.removeFromParent(); models.get(f.k).free.push(f.o);
      flights.splice(flights.indexOf(f), 1);
      if (f.i < 0) { g.play("strip-ground", 0.7); return void f.then?.(); }
      got[f.k] = (got[f.k] || 0) + 1;
      const o = shown[f.i];
      if (o?.k === f.k) o.n++; else shown[f.i] = { ...s.bag[f.i], k: f.k, n: 1 };
      shown.forEach((q, i) => { if (q?.k === f.k) cell(i); });
      const e = cells.children[f.i];
      again(e, "in"); later(0.34, () => e?.classList.remove("in"));
      g.play("strip-bag", 0.8, flights.length ? Math.random() : 0.9);
    }

    // ---------- the car under his hands ----------
    let stance = car.strip.stand(), sink = 0;
    const lies = { ...stance, vy: 0, vx: 0, vz: 0 }, shakeBody = (n) => { lies.vx += rnd(-0.06, 0.06) * n; lies.vz += rnd(-0.1, 0.1) * n; lies.vy -= 0.06 * n; };
    let settledAt = stance;
    function settle(dt) {
      if (sink > 0 && (sink -= dt) <= 0) { settledAt = stance; lies.vy -= 0.5; g.play("strip-sink"); jolt(1.6); for (const id of ["w0", "w1", "w2", "w3"]) if (strip.gone(st, id)) puff(inWorld(id, [spots[id].pin[0], 0.05, spots[id].pin[2]]), 5, 1.1, 0.2); }
      const n = min(dt, 0.033);
      for (const [a, b] of [["y", "vy"], ["x", "vx"], ["z", "vz"]]) { lies[b] += (-240 * (lies[a] - settledAt[a]) - 15 * lies[b]) * n; lies[a] += lies[b] * n; }
      car.strip.set(lies);
      car.updateMatrixWorld(true);
    }

    // ---------- nothing is left on it ----------
    let wonAt = 0;
    function through() {
      phase = "won"; wonAt = 0;
      g.play("strip-done");
      g.noted?.("strip");
      later(0.3, () => { told = 0; line.className = "said"; won.textContent = SAYS.done; won.hidden = false; });
      eye.pitch = 0.26; eye.w = 0;
    }

    // ---------- he watches his back ----------
    function danger() {
      const a = [0, 0, 0, 0];
      let tight = false;
      for (const f of g.foes) {
        if (!f.alert || f.sleep || g.hidden(f) || f.spec.timid || (f.l || 0) !== l) continue;
        const d = hypot(f.x - s.x, f.z - s.z);
        if (d > WATCH) continue;
        if (d < 5) tight = true;
        const x = f.x - cam.position.x, z = f.z - cam.position.z, ahead = -(x * sin(look.az) + z * cos(look.az)), side = x * cos(look.az) - z * sin(look.az), n = clamp((WATCH - d) / 6.4), beat = n * (0.62 + 0.38 * sin(clock * (4 + n * 9)));
        const i = ahead > 0 && abs(side) < ahead * 0.5 ? 2 : abs(side) > abs(ahead) * 0.8 ? (side < 0 ? 0 : 1) : 3;
        a[i] = max(a[i], beat * (i === 2 ? 0.8 : 1));
      }
      edges.forEach((e, i) => { const t = (e.at ??= 0) + (a[i] - e.at) * 0.3; e.at = t; e.style.setProperty("--a", over ? 0 : t.toFixed(3)); });
      el.classList.toggle("near", tight);
    }

    // ---------- the way is shown ----------
    function hints(dt) {
      if (!finger) idle += dt;
      const wait = s.count["hint:strip:did:" + phase] > 2 ? 1.5 : 0.25, show1 = !over && idle > wait && look.d < 2.4 && (phase === "nuts" || phase === "hit" || phase === "pull");
      wayOf.hidden = !show1;
      gauge.hidden = !(phase === "nuts" && now && now.u > 0.01 && !now.hidden && hop >= 1);
      if (!gauge.hidden) { const [x, y] = pixels(nutAt(now)); gauge.style.transform = "translate(" + x.toFixed(1) + "px," + y.toFixed(1) + "px)"; gauge.style.setProperty("--r", round((now.r * 1.75 * H) / (2 * tan((FOV * P) / 360) * look.d) + 7) + "px"); gauge.style.setProperty("--u", now.u.toFixed(3)); }
      if (!show1) return;
      const kind = phase === "nuts" ? "turn" : phase === "hit" ? "hit" : "pull";
      let x = free.x, y = free.y;
      if (kind === "hit") [x, y] = pixels(target());
      if (kind === "pull") { const lid = focus === "lid", p0 = pixels(inWorld(focus, lid ? spots.lid.mark : spots[focus].at)), a = inWorld(focus, lid ? spots.lid.mark : spots[focus].at), o = v2.set(...spots[focus].out).transformDirection(car.matrixWorld), p1 = pixels(a.addScaledVector(o, 0.3)), d = hypot(p1[0] - p0[0], p1[1] - p0[1]); [x, y] = p0; const dx = lid ? 0 : d > 26 ? ((p1[0] - p0[0]) / d) * 70 : 22, dy = lid ? -70 : d > 26 ? ((p1[1] - p0[1]) / d) * 70 : 66; wayOf.style.setProperty("--x", dx.toFixed(0) + "px"); wayOf.style.setProperty("--y", dy.toFixed(0) + "px"); }
      if (!wayOf.classList.contains(kind)) { wayOf.className = "way " + kind; wayOf.style.setProperty("--r", "78px"); }
      wayOf.style.transform = "translate(" + clamp(x, edge + 40, W - 40).toFixed(1) + "px," + clamp(y, 40, H - 40).toFixed(1) + "px)";
    }

    // ---------- fingers and keys ----------
    let finger = null, woke = false;
    const waits = [], later = (t, fn) => waits.push({ t, fn });
    const press = (b) => { const r = b.dataset.r; g.play("click"); if (r === "shut") shut(); else if (r === "back" && ["hit", "nuts", "pull"].includes(phase)) back(); };
    const touch = {
      pointerdown(e) {
        woke = true;
        if (e.button > 0 || over || e.target.closest?.("[data-r]") || finger) return;
        e.preventDefault();
        finger = { id: e.pointerId, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, ax: e.clientX, ay: e.clientY, hx: e.clientX, hy: e.clientY, h: null, a: atan2(free.y - e.clientY, e.clientX - free.x), r: hypot(e.clientX - free.x, e.clientY - free.y), t: performance.now(), how: phase === "round" ? "" : "work" };
        if (ratchet) ratchet.d = ratchet.b = 0;
        if (phase === "hit") hit();
        try { el.setPointerCapture?.(e.pointerId); } catch { /* The finger is up again already. */ }
      },
      pointermove(e) {
        const f = finger;
        if (f?.id !== e.pointerId) return;
        const x = e.clientX, y = e.clientY, dx = x - f.x, dy = y - f.y, t = performance.now(), dt = max(0.004, (t - f.t) / 1000);
        f.x = x; f.y = y; f.t = t;
        if (over) return;
        if (phase === "round" || phase === "won") {
          if (f.how === "work") { f.how = "turn"; f.x0 = x; f.y0 = y; }
          if (!f.how && hypot(x - f.x0, y - f.y0) > 8) f.how = "turn";
          if (f.how !== "turn") return;
          // He goes around it, and some of the run stays when he lets go.
          const a = (-dx / W) * 7, p = (dy / H) * 1.4;
          eye.yaw = near(0, eye.yaw + a); eye.pitch = clamp(eye.pitch + p, LOW, HIGH); turned = 0;
          eye.w = clamp(eye.w * 0.5 + (a / dt) * 0.5, -8, 8); eye.p = clamp(eye.p * 0.5 + (p / dt) * 0.5, -2, 2);
          return;
        }
        if (phase === "nuts") around(x, y); else if (phase === "pull") heave(x, y);
      },
      pointerup(e) {
        const f = finger;
        if (f?.id !== e.pointerId) return;
        finger = null;
        if (performance.now() - f.t > 90) eye.w = eye.p = 0;
        if (over || hypot(e.clientX - f.x0, e.clientY - f.y0) > 14) return;
        if (phase === "won" && wonAt > 0.9) return shut();
        // A touch: the ring under it, or the nearest one.
        if (phase === "round" && f.how !== "turn" && performance.now() - f.t < 1e4) { const id = pick(e.clientX, e.clientY); if (id) go(id); }
      },
      // His hand was taken from it: what is off is off, what hangs on a nut stays as it is.
      pointercancel(e) { if (finger?.id === e.pointerId) finger = null; },
      click(e) { const b = woke ? e.target.closest?.("[data-r]") : null; if (b && !over) press(b); },
      contextmenu(e) { e.preventDefault(); },
      wheel(e) { if (phase === "round") eye.w += clamp(e.deltaY, -60, 60) * 0.02; },
    };
    for (const [name, fn] of Object.entries(touch)) el.addEventListener(name, fn, name === "wheel" ? { passive: true } : undefined);
    const key = (e) => { if (e.type === "keydown" && !e.repeat) { if (e.code === "Escape") focus && phase !== "free" ? back() : shut(); else if (["ArrowLeft", "ArrowRight"].includes(e.code)) eye.w = e.code === "ArrowLeft" ? -3 : 3; } e.stopImmediatePropagation(); if (e.code !== "F5" && !e.ctrlKey && !e.metaKey) e.preventDefault(); };
    addEventListener("keydown", key, true);
    addEventListener("keyup", key, true);
    const blur = () => { finger = null; };
    addEventListener("blur", blur);

    // ---------- one picture ----------
    let fresh = false;
    function frame1(dt) {
      clock += dt;
      if (size !== innerWidth + "x" + innerHeight) { finger = null; fit(); }
      if (over) gone += dt; else came = min(DOWN + 1, came + dt);
      for (const q of [...waits]) if ((q.t -= dt) <= 0) { waits.splice(waits.indexOf(q), 1); q.fn(); }
      if (!finger && phase === "round") { eye.yaw = near(0, eye.yaw + eye.w * dt); eye.pitch = clamp(eye.pitch + eye.p * dt, LOW, HIGH); eye.w *= exp(-dt * 2.8); eye.p *= exp(-dt * 5); }
      if (phase === "won") { wonAt += dt; eye.yaw = near(0, eye.yaw + dt * 1.15 * soft(wonAt / 0.5) * soft((2.7 - wonAt) / 0.8)); if (wonAt > 2.7 && !over) shut(); }
      turned = max(0, turned - dt);
      if (hop < 1) hop = min(1, hop + dt / HOP);
      angle += near(angle, aimed) * min(1, dt * 26);
      for (const [id, q] of swings) { q.t += dt; const u = min(1, q.t / q.long), w = 1 + 2.2 * (u - 1) ** 3 + 1.2 * (u - 1) ** 2; if (id === "lid" || parts[id]) turnTo(id, mix(q.from, q.to, u >= 1 ? 1 : w)); if (u >= 1) swings.delete(id); }
      if (strikeAt >= 0 && clock - strikeAt >= 0.13 && phase === "hit") { struck(); phase = "nuts"; later(0.2, () => { strikeAt = -1; if (!over && focus && phase === "nuts") next(); }); }
      for (const q of nuts.list) if (q.shed > 0) { q.shed -= dt * 2.2; q.rust = max(0.1, q.rust - dt * 2.4); nuts.draw(q); }
      if (phase === "pull") pulling(dt);
      settle(dt);
      place(dt);
      if (!over) walk(dt);
      tools(dt);
      carry(dt);
      for (const f of [...flights]) fly(f, dt);
      for (const q of [...loose]) { q.t += dt; q.v.y -= 7.5 * dt; q.m.position.addScaledVector(q.v, dt); q.m.rotation.x += q.w.x * dt; q.m.rotation.y += q.w.y * dt; if (q.m.position.y < ground + 0.012 && q.v.y < 0) { q.m.position.y = ground + 0.012; q.v.y *= -0.36; q.v.x *= 0.5; q.v.z *= 0.5; q.w.multiplyScalar(0.4); } if (q.t > 2.2) { q.m.scale.multiplyScalar(0.8); if (q.t > 2.6) { q.m.removeFromParent(); loose.splice(loose.indexOf(q), 1); } } }
      mark(dt);
      hints(dt);
      danger();
      $(".back").hidden = over || !["hit", "nuts", "pull"].includes(phase);
      dust.step(dt); glow.step(dt);
      if (told > 0 && (told -= dt) <= 0) line.className = "said";
      // Written down in the same picture: the page may go away without a word.
      if (fresh) { fresh = false; g.save(); }
      if (over && gone >= (fled ? FLED : UP)) finish();
    }
    function paint() { R.setClearColor(fog.color, 1); R.render(scene, cam); }

    // ---------- he gets up ----------
    // fast1: somebody has hit him, or is about to.
    function shut(fast1 = false) {
      if (over) return;
      over = true; fled = fast1 || el.classList.contains("near"); finger = null;
      for (const [name, fn] of Object.entries(touch)) el.removeEventListener(name, fn);
      removeEventListener("keydown", key, true);
      removeEventListener("keyup", key, true);
      removeEventListener("blur", blur);
      wrench.want = 0;
      for (const f of flights) f.then?.();
      g.play("strip-open", 0.7);
      document.body.classList.remove("stripping");
      g.save();
    }
    function finish() {
      if (!on) return;
      on = null;
      restore();
      for (const o of [tool, dust.m, glow.m, air, ...loose.map((q) => q.m), ...flights.flatMap((f) => [f.o, f.shine]).filter(Boolean)]) o.removeFromParent();
      if (flying) { for (const b of flying.bits || []) { b.m.removeFromParent(); b.m.geometry.dispose(); } flying.part.g.removeFromParent(); }
      for (const q of models.values()) q.wrap.traverse((m) => m.isMesh && m.geometry.dispose());
      tool.wipe(); dust.dispose(); glow.dispose(); air.geometry.dispose(); air.material.dispose();
      car.removeFromParent();
      car.strip.dispose();
      el.remove();
      // On the map it stands from now on as he has left it.
      veil(c, false);
      if (strip.touched(s, c)) g.cars.refit(c);
      document.body.classList.remove("stripping");
      // He takes in his hand again what he had there.
      g.still();
      g.hide(false);
      g.changed();
    }

    // ---------- he is there ----------
    document.body.classList.add("stripping");
    document.body.append(el);
    if (c.o?.open && parts.d0) turnTo("d0", -0.95);
    lay();
    fit();
    head();
    g.play("strip-open");
    frame1(0.0001);
    g.save();
    if (!s.count["hint:strip:first"]) later(DOWN + 0.2, () => phase === "round" && once("first", SAYS.first, 2.6));
    return {
      c, st, car, cam, eye, el, took: performance.now() - start, go, back, shut, paint, step: frame1, pixels,
      // real: the world goes on first, and then he looks at it again.
      frame(real) {
        const dt = min(real, 0.05);
        g.live(dt);
        // A window has come, he is dead, or somebody has got at him.
        if (g.panel().mode || s.hp <= 0) { over = true; return finish(); }
        if (s.hp < life - 0.5 && !over) shut(true);
        life = s.hp;
        frame1(dt);
        if (on) paint();
      },
      finish,
      get phase() { return phase; }, get focus() { return focus; }, get over() { return over; }, get now() { return now; }, get busy() { return !!flying || flights.length > 0; }, get flights() { return flights.length; }, get free() { return free; }, get look() { return look; }, get told() { return told > 0 ? line.textContent : ""; }, get came() { return came >= DOWN; }, get heaps() { return heaps; }, get loose() { return loose; },
      // For a robot: where a ring is on the glass, and can it be seen from here?
      ring(id) { const q = rings.get(id); return q?.on ? [q.x, q.y] : null; },
      get rings() { return [...rings.values()].filter((q) => q.on).map((q) => q.id); },
    };
  }

  return {
    means, open, can: (c) => strip.can(s, c),
    label: SAYS.take, lacks: SAYS.none, sub: SAYS.push,
    // Something of it is missing: on the map it gets a body of its own that shows it.
    touched: (c) => strip.can(s, c) && strip.touched(s, c),
    body: (c) => { shine(g.world.mood); return stripCar(c, strip.stateOf(s, c), { plain: true }); },
    rolls: (c) => !strip.can(s, c) || strip.rolls(s, c), seat: (c) => !strip.can(s, c) || strip.seat(s, c),
    get on() { return !!on; }, get now() { return on; },
    frame(dt) { on?.frame(dt); },
    close() { on?.finish(); },
  };
}

// A soft warm light behind a small dark thing, so that it is seen against anything.
let glowing = null;
function shineOf() {
  if (glowing) return glowing;
  const q = document.createElement("canvas"), x = q.getContext("2d"), n = (q.width = q.height = 96), r = x.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
  for (const [at, hue] of [[0, "rgba(255,236,190,.95)"], [0.3, "rgba(255,206,120,.55)"], [0.62, "rgba(255,170,70,.16)"], [1, "rgba(255,150,50,0)"]]) r.addColorStop(at, hue);
  x.fillStyle = r; x.fillRect(0, 0, n, n);
  const t = new T.CanvasTexture(q); t.colorSpace = T.SRGBColorSpace;
  return (glowing = new T.SpriteMaterial({ map: t, blending: T.AdditiveBlending, depthWrite: false, fog: false, transparent: true, opacity: 0.85 }));
}
// The sky behind it all: at the horizon the colour of the haze, above it deeper, and a glow where the sun is. k: 1 he is down there.
export function dome(mood) {
  const c = (hex, k = 1) => { const q = new T.Color(hex).multiplyScalar(k), o = {}; q.getRGB(o, T.SRGBColorSpace); return V(o.r, o.g, o.b); }, sun = V(...mood.dir).normalize();
  const m = new T.Mesh(new T.SphereGeometry(70, 24, 16), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, fog: false, uniforms: { haze: { value: c(mood.fog) }, high: { value: c(mood.sky, 0.42) }, warm: { value: c(mood.sun) }, way: { value: sun }, k: { value: 0 } }, vertexShader: "varying vec3 d; void main() { d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }", fragmentShader: "uniform vec3 haze, high, warm, way; uniform float k; varying vec3 d; void main() { vec3 a = normalize(d); float up = clamp(a.y * 1.9, 0., 1.), s = max(0., dot(normalize(vec3(a.x, a.y * .6 + .06, a.z)), normalize(vec3(way.x, way.y * .35, way.z)))); vec3 q = mix(haze, high, up * up * (3. - 2. * up)) + warm * (pow(s, 6.) * .26 + pow(s, 40.) * .3) * (1. - up * .5) * k; gl_FragColor = vec4(mix(haze, q, k), 1.); }" }));
  m.renderOrder = -10;
  m.frustumCulled = false;
  return m;
}
