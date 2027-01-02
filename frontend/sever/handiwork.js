// Whoever cannot wait until his house has grown goes and helps: he builds the room with his own hands, seen through his eyes.
// A couple of boards by himself, then the hours fly and the rest is done, then a couple of bricks, then the furniture, and at
// the end something is hung on the wall and the lamps go on. There is one door to it: open(id, level, { from, done }). from: so
// much of it he has done another time, there he goes on. done(share) is called when he is through or has gone, share: how much of
// it he has done himself by now, from 0 to 1.
// The room: worksite.js, his hands: palms.js, his tools: handtools.js, what a thumb can do: deeds.js, what is done in a room:
// chores.js, which room gets what: scripts.js, how it sounds: handsound.js.
import * as T from "three";
import { Batch, U, fading } from "./batch.js";
import { glyph } from "./icons.js";
import { assemble, carve, daylight, glimmer, motes, raise } from "./worksite.js";
import { Hand, Puppet, V, around } from "./palms.js";
import { tool } from "./handtools.js";
import { clamp, ease, over, past, span, wait } from "./deeds.js";
import { CHORES, apartOven } from "./chores.js";
import { LAYERS } from "./layers.js";
import { LABOURS } from "./labours.js";
import { LOOKS } from "./data.js";
import { SCRIPTS } from "./scripts.js";
import "./handsound.js";

const P = Math.PI, { sin, cos, max, min, abs, hypot, exp } = Math, FOV = 56, EYE = 1.6;
const UP = V(0, 1, 0);
const DO = { ...CHORES, ...LAYERS, ...LABOURS };
// What he wears is on his arms; whoever wears nothing warm works in his shirt.
const CLOTH = { jacket: [0x98a26e, 0x7e8a5a], vest: [0x7e8a92, 0x626e76], armor: [0x7c8a78, 0x5e6c5c], titanarmor: [0x59656e, 0x434e56], suit: [0x8a9a62, 0x6c7a4a] };
const wearOf = (s) => { const c = CLOTH[s.gear?.body?.k]; return c ? { hex: c[0], trim: c[1] } : { bare: LOOKS.skin[s.look?.skin || 0] }; };
// The small hands that show what to do. They are shown until he has done it once, and again when nothing happens for a while. A pull
// that way is another one than a pull this way, and so is one of its own kind. sec: so long it takes the hand, shows(x, y, down): where it is, for
// whoever wants to go along with it. quiet: he has to find it out himself, only the robots are told. As a number: it only
// comes when he has done nothing for so many seconds.
const seen = new Set(), kindOf = (w) => w.how + (w.how === "pull" ? " " + w.dir : "") + (w.kind ? " " + w.kind : "");
const FINGER = '<svg viewBox="0 0 48 60"><path d="M17 33V9.5a4.6 4.6 0 0 1 9.2 0V25l12.4 3.2c3.4.9 5.4 3.4 5 6.9l-1.4 11.4c-.8 6.4-5.4 10.4-11.8 10.4h-4.6c-4.6 0-7.8-1.6-10.6-5.2L5.4 39.4c-1.7-2.3-1.2-5.2 1-6.7 2-1.4 4.5-1 6.3.9z"/></svg>';

// g: what the game lends: { R, scene, s, play }, and if it has them: resize, rest, resume, mild (a weak device), threat (somebody is
// at the gate), world, flow(dt) (what goes on meanwhile, true: the world itself).
// script.light(scene): another light than that of the day that goes by in here, see openair.js.
export function createHandiwork(g) {
  const { s } = g;
  let on = null;
  function open(id, level, o = {}) {
    const script = o.script || SCRIPTS[id]?.[level - 1];
    if (on || !script) return false;
    g.rest?.();
    undo.length = 0;
    // Whatever goes wrong in here: he stands in his yard again. false: there was no scene, and whoever has called sees to it.
    try { const w = work(id, level, script, o); on = w.over ? null : w; } catch (e) { console.error(e); on = null; tidy(); return false; }
    return true;
  }
  // What has to be put back when the picture belongs to the game again, the last thing first.
  const undo = [];
  function tidy() { for (const f of undo.splice(0).reverse()) try { f(); } catch (e) { console.error(e); } }

  function work(id, level, script, { done, from: begun = 0 }) {
    const start = performance.now(), { R } = g, scene = new T.Scene(), cam = new T.PerspectiveCamera(FOV, 2, 0.05, 130), junk = [], tools = new Map();
    // What all drawings share is put back as it was when he goes.
    const lent = { rise: U.rise.value.clone(), lift: U.lift.value, mark: U.mark.value.clone(), lure: U.lure.value, air: U.air.value.clone(), focus: U.focus.value.map((v) => v.clone()), wind: U.wind.value };
    undo.push(() => { g.resize?.(); g.resume?.(); });
    undo.push(() => { U.rise.value.copy(lent.rise); U.lift.value = lent.lift; U.mark.value.copy(lent.mark); U.lure.value = lent.lure; U.air.value.copy(lent.air); U.focus.value.forEach((q, i) => q.copy(lent.focus[i])); U.wind.value = lent.wind; });
    // For this picture, and again whenever the world has gone on meanwhile.
    const own = () => { U.rise.value.set(0, 0, 0, 0); U.lift.value = 99; U.mark.value.set(0, 0, 0, 0); U.lure.value = 0; U.focus.value.forEach((v) => v.set(0, -99, 0, 0)); };
    own();
    const site = script.open ? glade(script.open) : raise(g, id, level, script.room), light = script.light?.(scene) || daylight(scene, site, script);
    scene.add(site.root, cam);
    // The ground of the yard is lent as it is, and under the open sky everything that stands on it.
    const lawn = script.open ? [scenery(g.world?.(), script.open)] : borrow(g.world?.()).filter((m) => !script.shift || !m.isInstancedMesh);
    if (lawn.length) scene.add(...lawn);
    undo.push(() => {
      for (const m of lawn) m.removeFromParent();
      const mats = new Set();
      scene.traverse((m) => { if (m.isMesh || m.isPoints || m.isSprite) { m.geometry?.dispose(); if (m.userData.own) mats.add(m.material); } });
      for (const m of mats) m.dispose();
      for (const j of junk) j.dispose();
      light.dispose();
    });
    // As many lamps as the materials know already: another number would make all of them compile anew.
    let many = 0;
    g.scene?.traverseVisible((l) => { if (l.isPointLight) many++; });
    const bulbs = Array.from({ length: max(4, many) }, () => { const l = new T.PointLight(0xffc27a, 0, 8, 1.7); l.position.set(0, -20, 0); scene.add(l); return l; });
    let clock = 0, share = clamp(+begun || 0), from = 0, to = 0, phase = "work", quit = false, W = 0, H = 0, halt = 0, shut = 0, over2 = false, fade = 1, goal = 0, told = 0, size = "";

    // ---------- above the picture ----------
    const el = document.createElement("div");
    el.id = "hands";
    el.innerHTML = '<i class="dim"></i><p class="line" role="status"></p><i class="ring" hidden><b></b><i></i></i><i class="mark" hidden></i><i class="finger" hidden>' + FINGER + '</i><button class="shut" aria-label="Закрыть">' + glyph("close") + "</button>";
    const $ = (q) => el.querySelector(q), bar = $(".line"), ringEl = $(".ring"), markEl = $(".mark"), finger = $(".finger"), dim = $(".dim");
    const line = (text) => { if (!text) { bar.classList.remove("on"); return; } bar.textContent = text; bar.classList.add("on"); told = 3.4; };

    // ---------- his hands ----------
    const wear = wearOf(s), right = new Hand(1, wear), left2 = new Hand(-1, wear), hands = [right, left2];
    scene.add(right.mesh, left2.mesh);
    const free = new Map([[right, true], [left2, true]]);
    // What stays in the eye of his quick movements, when the hours fly: each hand as it was a moment ago, paler and paler.
    const mist = [0.34, 0.17].map((v) => { const m = fading(); m.opacity = v; m.depthWrite = false; return m; }), trail = hands.flatMap((h) => mist.map((m, i) => { const o = new T.Mesh(h.mesh.geometry.clone(), m); o.frustumCulled = false; o.visible = false; o.renderOrder = 5; o.userData.own = true; scene.add(o); return { o, h, i, t: 0 }; }));
    let fast = 0;
    function blur(dt) {
      for (const q of trail) {
        q.o.visible = fast > 0 && q.h.mesh.visible;
        if (!q.o.visible || (q.t -= dt) > 0) continue;
        q.t = 0.045 + q.i * 0.03;
        for (const n of ["position", "normal"]) { const a = q.o.geometry.attributes[n]; a.array.set(q.h.mesh.geometry.attributes[n].array); a.needsUpdate = true; }
      }
    }

    // ---------- his thumb ----------
    const thumb = { down: false, hit: false, x: 0, y: 0, x0: 0, y0: 0, id: null, t: 0, easy: false }, queue = [];

    // ---------- where he stands ----------
    const eye = { p: V(), at: V(), pp: V(), aa: V(), soft: 7, bob: 0, jolt: V(), jv: V(), tilt: 0, tv: 0, sway: 1, steps: 0 };
    const front = V(), turned = new T.Quaternion(), back = new T.Quaternion(), ray = new T.Raycaster(), plane = new T.Plane(), v = V(), v2 = V();
    const pixels = (p) => { v.copy(p).project(cam); return [((v.x + 1) * W) / 2, ((1 - v.y) * H) / 2, v.z]; };

    // ---------- dust, sparks, shavings ----------
    const soft = motes(110, false), glow = motes(130, true), chips = new Puppet(Array.from({ length: 34 }, (_, i) => (b) => (i < 22 ? b.box("wood", [0xf0d2a0, 0xe2bc84, 0xf6dfb4][i % 3], 0, 0, 0, 0.012 + (i % 4) * 0.007, 0.0035, 0.008 + (i % 3) * 0.004) : b.box("plain", [0x9a8a7a, 0xb06a48, 0x7a6a5c][i % 3], 0, 0, 0, 0.012, 0.009, 0.01))), { cast: false });
    const bits = Array.from({ length: 34 }, (_, i) => ({ i, life: 0, p: V(), v: V(), a: V(1, 0, 0), w: 0, r: 0 }));
    bits.forEach((q) => chips.hide(q.i));
    scene.add(soft.m, glow.m, chips.mesh);
    const TINT = { steel: [1, 0.82, 0.46], hot: [1, 0.5, 0.16], stone: [0.9, 0.84, 0.74], white: [1, 0.96, 0.88] }, rnd = (a, b) => a + Math.random() * (b - a);

    const k = {
      g, id, level, script, site, scene, cam, light, hands, right, left: left2, thumb, eye, front, up: UP, pixels, tools, U, clock: () => clock, want: null, V, junk, drops: [], keep: [], alive: [], glows: [], lights: {},
      play: (n, vol = 1, extra) => g.play(n, vol, extra),
      buzz(ms) { try { navigator.vibrate?.(ms); } catch { /* Not everywhere. */ } },
      ray(x, y, at, n) { ray.setFromCamera({ x: (x / W) * 2 - 1, y: 1 - (y / H) * 2 }, cam); plane.setFromNormalAndCoplanarPoint(n, at); const p = V(); return ray.ray.intersectPlane(plane, p) || p.copy(at); },
      tool(name) { let t = tools.get(name); if (!t) { tools.set(name, (t = tool(name))); scene.add(t); } return t; },
      // A tool in his hand, wherever the chore wants it.
      show(t, h, p, q) { free.set(h, false); for (const o of tools.values()) if (o !== t && o.userData.hand === h && o.userData.with !== t.userData.name) o.visible = false; t.visible = true; t.userData.hand = h; t.userData.goal = { p: V().copy(p), q: q.clone() }; },
      drop(p) { glow.add({ x: p.x, y: p.y, z: p.z, vx: rnd(-0.1, 0.1), vy: rnd(-0.6, -0.2), vz: rnd(-0.1, 0.1), life: 0.4, s: 0.012, r: 0.6, g: 0.78, b: 0.9, a: 0.8, fall: 7, low: 0.03 }); },
      // The hands let go of everything and sink out of the picture.
      rest(sec = 9) { for (const h of hands) { free.set(h, true); h.stiff = sec; } for (const t of tools.values()) { t.visible = false; t.userData.goal = null; } },
      busy(h) { free.set(h, false); },
      line,
      // A place for his thumb: that of p, but never over the edge of the glass, neither here nor so much further, and never under the
      // cross.
      safe(p, dx = 0, dy = 0) { const [a, b] = pixels(p), m = 34, x = clamp(a, max(m, m - dx), min(W - m, W - m - dx)), y = clamp(b, max(m + 14, m + 14 - dy), min(H - m, H - m - dy)); return [x > W - 84 ? min(x, y < 84 ? W - 84 : x) : x, y]; },
      // Where the ring closes, and how far it is. hot: now.
      ring(p, u = 0, hot = false) { ringEl.hidden = !p; if (!p) return; const [x, y] = pixels(p); ringEl.style.transform = "translate(" + x.toFixed(1) + "px," + y.toFixed(1) + "px)"; ringEl.lastChild.style.transform = "translate(-50%,-50%) scale(" + (2.5 - 1.5 * u).toFixed(3) + ")"; ringEl.lastChild.style.opacity = (0.25 + 0.75 * u).toFixed(2); ringEl.classList.toggle("hot", hot); },
      mark(p, u = 0, down = false) { markEl.hidden = !p; if (!p) return; const [x, y] = Array.isArray(p) ? p : pixels(p); markEl.style.transform = "translate(" + x.toFixed(1) + "px," + y.toFixed(1) + "px)"; markEl.style.setProperty("--u", clamp(u).toFixed(3)); markEl.classList.toggle("down", down); },
      glow(o, shown) { if (o) { o.visible = shown; o.userData.on = shown; } },
      // A blow goes through his arms.
      jolt(f, n, tilt = 0) { eye.jv.addScaledVector(n, f * 0.16); eye.jv.y -= f * 0.09; eye.tv += tilt * f * rnd(0.16, 0.26) * (Math.random() < 0.5 ? -1 : 1); },
      halt(sec) { halt = max(halt, sec); },
      // Sparks fly from steel, grit from stone, splinters from wood.
      burst(p, n, many2 = 8, kind = "steel", wide = 1) {
        const c = TINT[kind] || TINT.steel;
        if (kind !== "wood" && kind !== "soil") for (let i = 0; i < many2; i++) { const a = rnd(0, 7), r = rnd(0.2, 1.1) * wide; v.set(cos(a) * r, sin(a) * r + 0.5, 0); v2.set(rnd(-1, 1), rnd(-0.2, 1), rnd(-1, 1)).normalize().multiplyScalar(r).addScaledVector(n, rnd(0.5, 1.5)); glow.add({ x: p.x, y: p.y, z: p.z, vx: v2.x, vy: v2.y + 0.3, vz: v2.z, life: rnd(0.16, 0.42), s: rnd(0.006, 0.014), r: c[0], g: c[1], b: c[2], a: 1, fall: 4.6, drag: 1.4 }); }
        k.puff(p, n, 2, 0.5);
      },
      puff(p, n, many2 = 4, f = 1, c = [0.86, 0.76, 0.6]) { for (let i = 0; i < many2; i++) soft.add({ x: p.x + rnd(-0.03, 0.03) * f, y: p.y + rnd(-0.02, 0.02), z: p.z + rnd(-0.03, 0.03) * f, vx: n.x * rnd(0.1, 0.4) * f + rnd(-0.16, 0.16) * f, vy: rnd(0.02, 0.2) * f, vz: n.z * rnd(0.1, 0.4) * f + rnd(-0.16, 0.16) * f, life: rnd(0.5, 1.1), s: 0.05 * f, grow: 0.2 * f, a: rnd(0.12, 0.22), r: c[0], g: c[1], b: c[2], drag: 2.6 }); },
      ember(p, f = 1) { glow.add({ x: p.x + rnd(-0.1, 0.1), y: p.y, z: p.z + rnd(-0.1, 0.1), vx: rnd(-0.14, 0.14), vy: rnd(0.35, 1) * f, vz: rnd(-0.14, 0.14), life: rnd(0.7, 1.7), s: rnd(0.006, 0.013), r: 1, g: rnd(0.36, 0.7), b: 0.14, a: 0.95, fall: -0.1, drag: 0.4 }); },
      // stone: grit instead of splinters.
      chips(p, n, many2 = 4, f = 1, stone = false) { for (let i = 0; i < many2; i++) { const q = bits.find((o) => o.life <= 0 && (o.i < 22) !== stone); if (!q) return; q.life = rnd(0.7, 1.3); q.p.copy(p); q.v.set(rnd(-0.5, 0.5) * f, rnd(0.3, 1.3) * f, rnd(-0.5, 0.5) * f).addScaledVector(n, rnd(0.2, 0.8) * f); q.a.set(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).normalize(); q.w = rnd(6, 18); q.r = rnd(0, 6); } },
      // Where he stands and what he looks at. at once, or softly.
      stand(p, at, sec) { eye.p.copy(p); eye.at.copy(at); if (sec !== undefined) eye.soft = sec; },
      walk, day, lamp, bulbs, share(u) { share = max(share, from + (to - from) * clamp(u)); },
      // All the fingers that lie on the glass just now, for whoever pulls something apart with two of them.
      fingers: () => [...spots.values()],
      get W() { return W; }, get H() { return H; },
    };

    // He comes from a step or two behind, but never through a wall.
    const crosses = (a, b) => site.W.houses.some((h) => !h.l && (h.lines || []).some((l) => { const [u, v, x, y] = l.dir === "h" ? [a.z, b.z, a.x, b.x] : [a.x, b.x, a.z, b.z]; if ((u - l.at) * (v - l.at) > 0 || u === v) return false; const at = x + ((l.at - u) / (v - u)) * (y - x); return at > l.from - 0.4 && at < l.to + 0.4; }));
    const behind = (view) => { for (const d of [1.1, 0.75, 0.4]) { const q = view.p.clone().addScaledVector(view.n, d); if (!crosses(view.p, V().copy(q).addScaledVector(view.n, 0.25))) return q; } return view.p.clone().addScaledVector(view.n, 0.12); };
    k.lampAt = (p) => lampAt(p);
    k.oven = apartOven;
    // Goes there on his own feet: steps are heard, the picture sways.
    function* walk(p, at, sec = 1.5, via) {
      if (past.on) return void k.stand(p, at);
      const a = eye.p.clone(), b = eye.at.clone(), far = a.distanceTo(p) + (via ? 0.8 : 0), long = max(0.5, min(3.2, sec * (0.35 + far * 0.36))), mid = via ? V(...via) : null, dir = V();
      let n = 0;
      eye.soft = 30;
      yield* over(long, (u, t) => {
        const w = ease(u);
        if (mid) { eye.p.lerpVectors(a, p, w).addScaledVector(dir.copy(mid).sub(v.copy(a).add(p).multiplyScalar(0.5)), 2 * w * (1 - w)); } else eye.p.lerpVectors(a, p, w);
        eye.at.lerpVectors(b, at, ease(min(1, u * 1.12)));
        const g2 = far > 0.5 ? sin(min(1, u * 1.02) * P) : 0;
        eye.bob = t * 7.4;
        eye.steps = g2;
        if (far > 0.5 && Math.floor((eye.bob + 1.2) / P) > n) { n++; if (u < 0.94) k.play("hand-step", 0.8); }
      });
      eye.steps = 0;
      eye.soft = 7;
    }
    // The hour of the day, from 0 to 1.
    let hour = 0;
    function day(u, extra) { hour = u; light.set(u, extra); }
    // A lamp of the room: it gives light with a small flicker at the beginning.
    const lit = new Map();
    // Told as [x, z] it is the nearest one.
    function lampAt(p) { if (!Array.isArray(p)) return p; let best = -1, bd = 2.6; site.lamps.forEach((l, i) => { const d = hypot(l.x - p[0], l.z - p[1]); if (d < bd) { bd = d; best = i; } }); return best; }
    function lamp(i, power = 1) { i = lampAt(i); const l = site.lamps[i]; if (!l || lit.has(i)) return; lit.set(i, { t: 0, power }); }

    // ---------- the picture fits the screen ----------
    function fit() {
      W = innerWidth; H = innerHeight;
      R.setPixelRatio(min(g.mild?.() ? 1.25 : 2, window.devicePixelRatio || 1));
      R.setSize(W, H);
      cam.aspect = W / H;
      cam.updateProjectionMatrix();
      const f = (H * R.getPixelRatio()) / (2 * Math.tan((FOV * P) / 360));
      for (const m of [soft.m, glow.m]) m.material.uniforms.high.value = f * 2;
      light.size(f * 2);
      size = W + "x" + H;
    }

    // ---------- the lamps ----------
    // The bulbs in the drawing are dark until he switches them on.
    const dark = site.lamps.map((l) => { const q = glimmer(site.root, [l.x, l.y + 0.1, l.z, 0.34]); q.set(0); return q; });
    let slots = [];
    // What the sun throws back from the floor into the room.
    const [ax, az, bx, bz] = site.area, sunny = { p: V((ax + bx) / 2, 1, (az + bz) / 2), hex: 0xffb070, power: 3.4, far: 9, u: 1 };
    function lamps(dt) {
      sunny.u = max(0, 1 - max(0, hour - 0.6) / 0.35); sunny.p.set(eye.pp.x + front.x * 0.35, eye.pp.y - 0.75, eye.pp.z + front.z * 0.35);
      // The nearest of them get real light.
      const list = [...lit].map(([i, o]) => { o.t += dt; const l = site.lamps[i], u = min(1, o.t / 0.5), f = u < 1 ? u * (0.55 + 0.45 * sin(o.t * 46)) : 1 - (l.flicker || 0) * (0.3 + 0.3 * sin(clock * 11) * sin(clock * 7.3)); dark[i]?.set(max(0, f)); return { l, f: f * o.power }; }), extra = [...k.glows.filter((q) => q.u > 0.01), sunny];
      slots = [...extra.map((q) => ({ x: q.p.x, y: q.p.y, z: q.p.z, hex: q.hex, power: q.power * q.u, far: q.far })), ...list.sort((a, b) => hypot(a.l.x - eye.pp.x, a.l.z - eye.pp.z) - hypot(b.l.x - eye.pp.x, b.l.z - eye.pp.z)).map(({ l, f }) => ({ x: l.x, y: l.y, z: l.z, hex: l.hex, power: l.power * f * 1.35, far: l.far }))].slice(0, bulbs.length);
      bulbs.forEach((b, i) => { const q = slots[i]; if (!q) { b.intensity = 0; return; } b.position.set(q.x, q.y, q.z); b.color.setHex(q.hex); b.distance = q.far; b.intensity = q.power; });
    }

    // ---------- the story ----------
    // Everything in the room that is still to come is made ready first: one sees from the beginning what is missing.
    day(script.from ?? 0);
    // Parts that he carries himself are cut out of the thing they belong to. carve: [[thing, its new name, the box it lies in], ...].
    // Without a name it is gone: something of his own comes there.
    for (const [name, label, box] of script.carve || []) try { const c = carve(site, name, label || "gone", box), it = c.parent; if (!label) { c.used = true; c.g.visible = false; } else { it.used = true; k.keep.push(it); } } catch (e) { console.warn("Not carved:", id, level, label, e.message); }
    // A deed whose place is not to be found in this house is left out, and the others are done.
    const skipped = [], chores = script.rounds.map((r, i) => r.do.flatMap((c) => { const [name, o = {}] = Array.isArray(c) ? c : [c]; try { const f = script.deeds?.[name] || DO[name]; if (!f) throw new Error("No chore " + name); return [f(k, { ...o, i })]; } catch (e) { skipped.push(name + ": " + e.message); console.warn("Left out:", id, level, name, e.message); return []; } }));
    if (!chores.flat().length) throw new Error("Nothing to do in " + id + " " + level);
    const weights = chores.flat().map((c) => c.weight ?? 1), sum = weights.reduce((a, b) => a + b, 0);
    // What nobody carries in by hand comes in by itself, a few things every time the hours fly.
    const spare = site.items.filter((q) => !q.used && !k.keep.includes(q)), turns = max(1, chores.flat().filter((c) => c.rest).length);
    for (const q of site.items) { q.g.visible = k.keep.includes(q); scene.add(q.g); }
    // Nothing grows where he stands just now: that waits until he has gone on.
    const vast = (q) => q.size.x * q.size.z > 12, inWay = (q) => !vast(q) && q.box && eye.p.x > q.box.min.x - 0.75 && eye.p.x < q.box.max.x + 0.75 && eye.p.z > q.box.min.z - 0.75 && eye.p.z < q.box.max.z + 0.75;
    k.spare = (last) => { if (last) return spare.splice(0); const n = Math.ceil(spare.length / turns), got = []; for (let i = 0; i < spare.length && got.length < n;) if (inWay(spare[i])) i++; else got.push(...spare.splice(i, 1)); return got; };
    // As long as it has no roof the sky looks in.
    const roofed = (on2) => { for (const m of site.roofs) m.visible = on2; };
    if (script.roof !== undefined) roofed(false);
    function* story() {
      const all = chores.flat(), n = script.rounds.length, was = share;
      let run = 0, came = false;
      k.rest();
      for (let i = 0; i < n; i++) {
        const r = script.rounds[i];
        for (const c of chores[i]) {
          from = run; to = run + weights[all.indexOf(c)] / sum;
          run = to;
          // What he has done the last time is done.
          past.on = to <= was + 1e-4;
          if (past.on) { try { yield* c.own(); if (c.rest) yield* c.rest(); c.end?.(); } catch (e) { console.warn(e); } finally { past.on = false; } k.rest(); if (script.roof === i) roofed(true); continue; }
          const view = c.view();
          // He comes in and looks around.
          if (!came) {
            came = true;
            const a = script.enter && !was ? V(script.enter[0], EYE + site.W.floorAt(script.enter[0], script.enter[1], script.enter[2] || 0), script.enter[1]) : behind(view), b = script.look && !was ? V(...script.look) : view.at;
            eye.p.copy(a); eye.at.copy(b); eye.pp.copy(a); eye.aa.copy(b);
            goal = 0;
            yield* wait(0.5);
          }
          c.begin?.();
          yield* walk(view.p, view.at, 1.25, view.via);
          if (r.say && c === chores[i][0]) line(r.say); else if (c.say) line(c.say);
          // Whatever goes wrong with one deed: it counts, and he goes on to the next.
          try { yield* c.own(); } catch (e) { console.error(e); }
          k.share(1);
          k.ring(null); k.mark(null); k.want = null;
          try { if (c.rest) { line(r.then ?? "Дальше сам"); yield* c.rest(); } c.end?.(); } catch (e) { console.error(e); el.classList.remove("fast"); fast = 0; }
          k.rest();
          bar.classList.remove("on");
          if (script.roof === i && c === chores[i].at(-1)) yield* roofing();
        }
      }
      yield* finale();
    }
    // The roof comes on while he looks up: sheets, blows, and it is dim in here.
    function* roofing() {
      const h0 = hour, p = eye.p.clone(), at = eye.at.clone(), up = V(p.x - front.x * 1.2, p.y + 1.5, p.z - front.z * 1.2);
      line("Дальше сам");
      k.play("hand-rush", 0.8); el.classList.add("fast");
      let n = 0;
      yield* over(2.6, (u, t) => {
        k.stand(p, V().lerpVectors(at, up, ease(min(1, u * 2.2)) * (1 - ease(max(0, u * 3 - 2)))));
        day(h0 + 0.2 * ease(u), 20 * sin(u * P * 2));
        if (t * 11 > n) { n++; k.play(n % 6 === 0 ? "hand-sheet" : "hand-roll", 0.6, u); eye.tv += (Math.random() - 0.5) * 0.08; if (n % 2) k.puff(V(p.x + (Math.random() - 0.5) * 2.6, 2.5, p.z - front.z * 0.8 + (Math.random() - 0.5) * 2), V(0, -1, 0), 2, 1); }
        if (u > 0.42) roofed(true);
      });
      el.classList.remove("fast"); line(null);
      for (const q of k.spare()) k.pop(q, 1);
    }
    // The hours fly: his hands are everywhere, shadows wander, the pieces come faster than one can look. list: [{ go(u), at: V,
    // sound }]: go moves a piece from where it comes from (0) to its place (1).
    k.lapse = function* (list, { sec = 3.4, view, tool: name, hour2, front: f = front, also = [], quiet = false } = {}) {
      if (past.on) { list.forEach((q) => q.go(1)); for (const q of also) k.pop(q, 1); return void day(hour2 ?? min(1, hour + 0.24)); }
      const n = list.length, h0 = hour, h1 = hour2 ?? min(1, hour + 0.24), start2 = eye.p.clone(), at0 = eye.at.clone(), extra = [...also], pops = extra.map((q, i) => ({ q, t: vast(q) ? sec * 0.06 : sec * (0.12 + (0.62 * i) / max(1, extra.length)), long: vast(q) ? sec * 0.85 : q.size.x * q.size.y * q.size.z > 0.6 ? 1.1 : 0.6, on: false }));
      let last = -1, beat = 0, flip = 0;
      eye.soft = 9;
      k.play("hand-rush", 1);
      goal = 0.0;
      const spot = V(), spot2 = V();
      el.classList.add("fast");
      fast = 1;
      for (const h of hands) h.stiff = 34;
      const single = 0.16 / sec;
      yield* over(sec, (u, t) => {
        const e = u < 0.5 ? 2 * u * u * 0.8 + u * 0.2 : 1 - (1 - u) ** 2 * 1.6 * 1 - (1 - u) * 0.2, w = clamp(e);
        day(h0 + (h1 - h0) * ease(u), 26 * sin(u * P * 2));
        const at = w * (n + 1.5);
        for (let i = max(0, last - 3); i < n; i++) { const q = clamp((at - i) / max(1, single * n)); if (q <= 0) break; list[i].go(ease(q)); if (q >= 1 && !list[i].over) { list[i].over = true; if (list[i].puff !== 0 && i % 2 === 0) k.puff(list[i].at, f, 1, 0.6); } last = max(last, i); }
        const cur = list[clamp(Math.floor(at), 0, n - 1)];
        if (cur) spot.lerp(cur.at, 0.6);
        for (const p of pops) if (!p.on && t > p.t) { p.on = true; k.pop(p.q); }
        for (const p of pops) if (p.on) k.pop(p.q, (t - p.t) / (p.q.grow ? p.long : 0.22));
        // One hand holds, the other one strikes, and both change their place all the time.
        if ((beat -= k.dt) < 0) { beat = 0.085 - 0.03 * sin(u * P); flip++; if (!quiet) k.play("hand-roll", 0.55 + 0.45 * sin(u * P), sin(u * P)); else if (flip % 5 === 0) k.play("hand-brush", 0.5); eye.tv += rnd(-0.03, 0.03); if (cur && flip % 3 === 0 && !quiet) k.chips(cur.at, f, 2, 0.7, list.stone); }
        const j = (flip % 2) * 2 - 1;
        spot2.copy(spot).addScaledVector(k.side(f), 0.16 * j).addScaledVector(UP, 0.05 * sin(flip * 2.4));
        if (!quiet) k.pose2(spot2, f, name, flip % 2 ? 0 : 0.7, spot);
        const back = view || { p: start2.clone().addScaledVector(f, 0.55), at: at0 };
        const z = ease(min(1, u * 1.6));
        eye.p.lerpVectors(start2, back.p, z).addScaledVector(k.side(f), 0.06 * sin(u * 9));
        eye.at.lerpVectors(at0, back.at, z);
      });
      list.forEach((q) => q.go(1));
      for (const p of pops) k.pop(p.q, 1);
      el.classList.remove("fast");
      fast = 0;
      for (const h of hands) h.stiff = 14;
      k.rest();
      eye.soft = 7;
      yield* wait(0.35);
    };
    // Both hands at the work, in the quick time. s: how far the tool is drawn back.
    k.side = (f) => V(f.z, 0, -f.x).normalize();
    const near = (p) => { v2.copy(p).sub(eye.pp); const l = v2.length(), m = 0.8; return l > m ? V().copy(eye.pp).addScaledVector(v2, m / l) : p; };
    k.pose2 = (p, f, name, s2, hold) => {
      p = near(p); hold = near(hold);
      const flat = abs(f.y) > 0.7, sd = flat ? k.side(k.front) : k.side(f), a = flat ? k.front.clone().negate() : UP.clone();
      const at = p.clone().addScaledVector(f, 0.1 + 0.13 * s2).addScaledVector(a, -0.2 + 0.06 * s2).addScaledVector(sd, 0.12), ax = a.clone().multiplyScalar(cos(s2)).addScaledVector(f, sin(s2)), fr = f.clone().negate().multiplyScalar(cos(s2)).addScaledVector(a, sin(s2));
      if (name) k.wield(right, name, at, ax, fr); else { free.set(right, false); right.aim(p.clone().addScaledVector(sd, 0.12).addScaledVector(f, 0.05), Hand.turn(a.clone().addScaledVector(f, -0.35), f.clone().addScaledVector(sd, 0.4)), "claw"); }
      free.set(left2, false);
      left2.aim(hold.clone().addScaledVector(sd, -0.17).addScaledVector(f, 0.03), Hand.turn(a.clone().addScaledVector(sd, 0.35), f), "flat");
    };
    k.wield = (h, name, at, axis, fr, pose, deep = 0.03, ahead = 0.028) => {
      const t = k.tool(name), [p, q] = around(at, axis, h.elbow, h.side, deep, ahead);
      free.set(h, false);
      h.aim(p, q, pose || "fist");
      for (const o of tools.values()) if (o !== t && o.userData.hand === h) o.visible = false;
      t.visible = true;
      t.userData.hand = h;
      t.userData.goal = { p: V().copy(at), q: k.facing(axis, fr) };
      return t;
    };
    k.facing = (axis, fr) => { const y = V().copy(axis).normalize(), z = V().copy(fr).negate(), x = V().crossVectors(y, z).normalize(); z.crossVectors(x, y); return new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x, y, z)); };
    // A thing stands in the room all at once, with a small hop. u: how far that is.
    // A thing comes: what is large and made of many pieces grows from the ground up, the rest rises.
    k.pop = (q, u = 0) => {
      if (!q.g.visible) { q.g.visible = true; k.puff(q.mid, UP, 3, 1.2); }
      if (q.grow === undefined) q.grow = u < 1 && !q.whole && q.size.y > 0.5 && q.size.x * q.size.z > 0.25 ? assemble(q.g) : null;
      if (q.grow) return void q.grow(ease(clamp(u)));
      const e = u >= 1 ? 1 : 1 - (1 - clamp(u)) ** 3 * cos(clamp(u) * 5);
      q.g.scale.set(1, max(0.02, e), 1);
    };
    // It is done: evening, all lamps on, he turns around once.
    function* finale() {
      phase = "done";
      k.rest(5);
      line(null);
      for (const q of k.spare(true)) k.pop(q, 1);
      for (const c of chores.flat()) try { c.last?.(); } catch (e) { console.error(e); }
      const h0 = hour, a = script.end || {}, [x0, z0, x1, z1] = site.area, y = EYE + site.W.floorAt(a.at?.[0] ?? (x0 + x1) / 2, a.at?.[1] ?? (z0 + z1) / 2, a.at?.[2] || 0), mid = V(a.at?.[0] ?? (x0 + x1) / 2, y, a.at?.[1] ?? (z0 + z1) / 2), turn0 = Math.atan2(eye.at.x - eye.p.x, eye.at.z - eye.p.z), p0 = eye.p.clone(), low0 = eye.at.y - eye.p.y, far = hypot(eye.at.x - eye.p.x, eye.at.z - eye.p.z) || 1;
      // Once around, whatever he looks at then: face: [x, z, height] is what he sees last.
      let all = 2 * P, low = a.low ?? -0.1;
      {
        const [fx, fz, fy] = a.face || best(mid), d = (((Math.atan2(fx - mid.x, fz - mid.z) - turn0) % (2 * P)) + 2 * P) % (2 * P);
        all = [d, d + 2 * P, d - 2 * P, d - 4 * P].sort((p, q) => abs(abs(p) - 5.9) - abs(abs(q) - 5.9))[0];
        if (fy !== undefined) low = (fy - y) / hypot(fx - mid.x, fz - mid.z);
      }
      site.lamps.forEach((_, i) => { if (!a.lamps || a.lamps.includes(i)) setLater(0.25 + i * 0.4, () => { if (!lit.has(i)) k.play("hand-lamp", 0.5); lamp(i); }); });
      k.play("hand-breath", 1);
      eye.soft = 12;
      yield* over(a.sec || clamp((6.2 * abs(all)) / (2 * P), 4.4, 7), (u, t) => {
        const w = ease(u), an = turn0 + all * w;
        day(h0 + ((a.hour ?? 1) - h0) * ease(min(1, t / 1.8)));
        eye.p.lerpVectors(p0, mid, ease(min(1, u * 1.6)));
        const drop = (low0 / far) * (1 - ease(min(1, u * 3))) + -0.09 * ease(min(1, u * 3)) * (1 - ease(max(0, u * 2 - 1))) + low * ease(max(0, u * 2 - 1));
        eye.at.set(eye.p.x + sin(an) * 3, eye.p.y + drop * 3, eye.p.z + cos(an) * 3);
        eye.bob += k.dt * 3; eye.steps = 0.25 * sin(u * P);
      });
      k.play("hand-done", 1);
      phase = "end";
      eye.steps = 0;
      yield* wait(0.9);
      goal = 1;
      yield* wait(0.45);
    }
    // Where most of what he has built can be seen from there: things count by their size, and what he has set up himself most.
    function best(p) {
      const all = [...site.items.map((q) => ({ x: q.mid.x, z: q.mid.z, w: min(1.6, Math.sqrt(q.size.x * q.size.y + q.size.z * q.size.y)) * (q.used ? 2.4 : 0.5) })), ...chores.flat().map((c) => c.view().at).filter((q) => q.y < p.y + 0.9).map((q) => ({ x: q.x, z: q.z, w: 1.7 }))].map((q) => ({ ...q, d: hypot(q.x - p.x, q.z - p.z), an: Math.atan2(q.x - p.x, q.z - p.z) })).filter((q) => q.d > 0.9 && q.d < 10);
      let top = -1, an = 0;
      for (let i = 0; i < 48; i++) { const a = (i / 48) * 2 * P, sum = all.reduce((t, q) => { const e = abs(((q.an - a + 5 * P) % (2 * P)) - P); return t + (e < 0.74 ? q.w * cos(e * 1.7) * (q.d < 1.5 ? 0.5 : q.d > 6 ? 0.6 : 1) : 0); }, 0); if (sum > top) { top = sum; an = a; } }
      return [p.x + sin(an) * 3, p.z + cos(an) * 3];
    }
    const later = [];
    const setLater = (t, f) => later.push({ t, f });
    k.later = setLater;
    k.kindle = lamp;
    function* shift() { const c = chores.flat()[0], v = c.view(), a = behind(v); eye.p.copy(a); eye.at.copy(v.at); eye.pp.copy(a); eye.aa.copy(v.at); goal = 0; k.rest(); k.stand(v.p, v.at, 7); yield* c.own(); k.ring(null); k.mark(null); k.want = null; goal = 1; yield* wait(0.3); }
    const tale = script.shift ? shift() : story();

    // ---------- fingers and keys ----------
    // A finger that is down stays the one. But when somebody rings, the glass may never tell that it has gone: the next first finger takes over.
    // swap: every new finger takes over. "both": and when he lifts that one, the other one that still lies there goes on. And one that
    // moves takes over from one that only lies there: a palm, or the thumb he holds his phone with.
    const spots = new Map(), goes = (q) => (q ? hypot(q[0] - q[2], q[1] - q[3]) : 0), lifts = (e) => { spots.delete(e.pointerId); if (thumb.id !== e.pointerId) return false; thumb.id = null; return true; }, passes = () => { const next = k.swap === "both" && [...spots].pop(); if (next) { thumb.id = next[0]; queue.push(["down", ...next[1]]); } };
    const touch = {
      pointerdown(e) { if (e.target.closest?.(".shut")) return; e.preventDefault(); if (e.button > 0) return; if (e.isPrimary === true) spots.clear(); spots.set(e.pointerId, [e.clientX, e.clientY, e.clientX, e.clientY]); if (thumb.id !== null && !k.swap && e.isPrimary !== true) return; if (thumb.id !== null) queue.push(["up"]); thumb.id = e.pointerId; queue.push(["down", e.clientX, e.clientY]); try { el.setPointerCapture?.(e.pointerId); } catch { /* The finger is up again already. */ } },
      pointermove(e) {
        const q = spots.get(e.pointerId); if (q) { q[0] = e.clientX; q[1] = e.clientY; } if (thumb.id === e.pointerId) return void queue.push(["move", e.clientX, e.clientY]);
        if (q && k.swap === "both" && thumb.id !== null && goes(q) > 12 && goes(spots.get(thumb.id)) < 6) { queue.push(["up"]); thumb.id = e.pointerId; queue.push(["down", q[0], q[1]]); }
      },
      pointerup(e) { if (lifts(e)) { queue.push(["up", e.clientX, e.clientY]); passes(); } },
      pointercancel(e) { if (lifts(e)) { queue.push(["up"]); passes(); } },
      click(e) { if (e.target.closest?.(".shut")) { g.play("click"); leave(); } },
      contextmenu(e) { e.preventDefault(); },
    };
    const key = (e) => { if (e.type === "keydown" && e.code === "Escape") { g.play("click"); leave(); } e.stopImmediatePropagation(); if (e.code !== "F5" && !e.ctrlKey && !e.metaKey) e.preventDefault(); };
    const away = () => { spots.clear(); if (thumb.id !== null) { thumb.id = null; queue.push(["up"]); } };

    // ---------- one picture ----------
    // What the finger has done since the last picture. A tap that was shorter than a picture is still a tap.
    function feel() {
      thumb.hit = false;
      let far = false;
      while (queue.length) {
        const [what, x, y] = queue[0];
        if (what === "down") { if (thumb.down) { thumb.down = false; return; } queue.shift(); Object.assign(thumb, { down: true, hit: true, x, y, x0: x, y0: y, t: 0 }); finger.hidden = true; idle = 0; if (k.want && k.want.how !== "pull") seen.add(kindOf(k.want)); return; }
        // A quick pull counts to its very end: he has let go only in the next picture.
        if (what === "up" && thumb.down && (far || (x !== undefined && Math.hypot(x - thumb.x, y - thumb.y) > 2))) { if (x !== undefined) { thumb.x = x; thumb.y = y; } return; }
        queue.shift();
        if (what === "move") { far ||= Math.hypot(x - thumb.x, y - thumb.y) > 2; thumb.x = x; thumb.y = y; const w = k.want; if (w?.how === "pull" && (x - thumb.x0) * w.dir[0] + (y - thumb.y0) * w.dir[1] > w.long * 0.4) seen.add(kindOf(w)); } else { if (x !== undefined) { thumb.x = x; thumb.y = y; } thumb.down = false; }
      }
    }
    let idle = 0, show = 0;
    // The small hand.
    function hint(dt) {
      const w = k.want;
      if (!w || w.quiet === true || thumb.down || phase !== "work") { finger.hidden = true; if (thumb.down) idle = 0; show = 0; return; }
      idle += dt;
      if (idle < (w.quiet || (seen.has(kindOf(w)) ? 3.2 : 0.5))) { finger.hidden = true; return; }
      show += dt;
      let x = 0, y = 0, down = 0, a = 1;
      const at = (p) => (Array.isArray(p) ? p : pixels(p)), T0 = w.sec || 1.7, u = (show % T0) / T0;
      if (w.how === "tap") { [x, y] = at(w.at); if (w.due !== undefined && w.due > 0) down = w.due < 0.12 ? 1 : 0; else down = u > 0.4 && u < 0.6 ? 1 : 0; }
      else if (w.how === "hold") { [x, y] = at(w.at); down = u > 0.2 && u < 0.9 ? 1 : 0; }
      else if (w.how === "drag") { const p = at(w.from), q = at(w.to), e = ease(span(u, 0.2, 0.75)); x = p[0] + (q[0] - p[0]) * e; y = p[1] + (q[1] - p[1]) * e; down = u > 0.12 && u < 0.82 ? 1 : 0; a = u > 0.88 ? 0 : 1; }
      else if (w.how === "pull") { const p = at(w.at), e = ease(span(u, 0.2, 0.8)); x = p[0] + w.dir[0] * w.long * 0.8 * e; y = p[1] + w.dir[1] * w.long * 0.8 * e; down = u > 0.12 && u < 0.84 ? 1 : 0; a = u > 0.9 ? 0 : 1; }
      else if (w.how === "swipe") { const list = w.path.map(at), e = ease(span(u, 0.15, 0.85)) * (list.length - 1), i = min(list.length - 2, Math.floor(e)), f = e - i; x = list[i][0] + (list[i + 1][0] - list[i][0]) * f; y = list[i][1] + (list[i + 1][1] - list[i][1]) * f; down = u > 0.1 && u < 0.88 ? 1 : 0; a = u > 0.93 ? 0 : 1; }
      else if (w.how === "turn") { const p = at(w.at), an = show * 3.2 * (w.dir || 1) - 1.4; x = p[0] + cos(an) * w.r; y = p[1] + sin(an) * w.r; down = 1; }
      finger.hidden = false;
      finger.style.opacity = a * min(1, show * 4);
      finger.style.transform = "translate(" + x.toFixed(1) + "px," + y.toFixed(1) + "px) scale(" + (down ? 0.88 : 1) + ")";
      finger.classList.toggle("down", !!down);
      w.shows?.(x, y, down);
    }
    const idle2 = (h, dt) => {
      // Where a free hand is: at the lower edge of the picture, it swings when he walks.
      const w = 0.5 + 0.5 * sin(eye.bob + (h.side > 0 ? 0 : P)), st = eye.steps;
      v.set(h.side * (0.3 + 0.02 * st), -0.46 + 0.08 * st * w + 0.006 * sin(clock * 1.3 + h.side), -0.34 - 0.1 * st * w).applyMatrix4(cam.matrixWorld);
      h.aim(v, new T.Quaternion().copy(cam.quaternion).multiply(new T.Quaternion().setFromEuler(new T.Euler(0.5, h.side * 0.2, h.side * -0.9))), "rest");
      void dt;
    };
    function step(dt) {
      if (size !== innerWidth + "x" + innerHeight) fit();
      // A blow stands still for a blink.
      if (halt > 0) { halt -= dt; dt *= 0.12; }
      clock += dt;
      k.dt = dt;
      thumb.t += dt;
      U.wind.value = clock;
      feel();
      if (!quit) { const r = tale.next(dt); if (r.done && !over2) { finish(1); return; } }
      else { shut += dt; if (shut > 0.24) { finish(share); return; } }
      for (const q of later.splice(0)) { q.t -= dt; if (q.t <= 0) q.f(); else later.push(q); }
      // Something at the gate: he runs.
      if (!quit && g.threat?.()) leave();
      // The eye.
      const e = 1 - exp(-dt * eye.soft);
      eye.pp.lerp(eye.p, e); eye.aa.lerp(eye.at, e);
      eye.jv.addScaledVector(eye.jolt, -dt * 190).multiplyScalar(exp(-dt * 13)); eye.jolt.addScaledVector(eye.jv, dt);
      eye.tv += -eye.tilt * dt * 170; eye.tv *= exp(-dt * 12); eye.tilt += eye.tv * dt;
      const st = eye.steps, br = eye.sway;
      cam.position.copy(eye.pp).add(eye.jolt);
      cam.position.y += 0.0055 * br * sin(clock * 1.15) + st * 0.022 * -abs(sin(eye.bob));
      cam.lookAt(v.copy(eye.aa).addScaledVector(eye.jolt, 0.5));
      cam.rotateZ(eye.tilt * 0.5 + 0.0028 * br * sin(clock * 0.62) + st * 0.007 * sin(eye.bob));
      cam.rotateX(0.0032 * br * sin(clock * 1.15 + 0.7));
      cam.updateMatrixWorld();
      cam.getWorldDirection(front);
      front.y = 0;
      front.normalize().negate();
      // His hands.
      for (const h of hands) {
        h.elbow.set(h.side * 0.27, -0.5, 0.12).applyMatrix4(cam.matrixWorld);
        if (free.get(h)) idle2(h, dt);
        h.step(dt);
      }
      blur(dt);
      for (const t of tools.values()) if (t.visible) { const q = t.userData.goal, h = t.userData.hand; if (!q) continue; if (free.get(h)) { t.visible = false; continue; } // The tool stays in the hand that is on its way.
        const lag = turned.copy(h.q).multiply(back.copy(h.to.q).invert()); t.position.copy(q.p).sub(h.to.p).applyQuaternion(lag).add(h.p); t.quaternion.copy(lag).multiply(q.q); }
      lamps(dt);
      light.step(clock, dt, eye.pp);
      soft.step(dt); glow.step(dt);
      for (const q of bits) { if (q.life <= 0) continue; q.life -= dt; if (q.life <= 0) { chips.hide(q.i); continue; } q.v.y -= 6.5 * dt; q.p.addScaledVector(q.v, dt); q.r += q.w * dt; const low = 0.11; if (q.p.y < low) { q.p.y = low; q.v.set(q.v.x * 0.3, abs(q.v.y) * 0.2, q.v.z * 0.3); q.w *= 0.4; } chips.put(q.i, q.p, new T.Quaternion().setFromAxisAngle(q.a, q.r), min(1, q.life * 4)); }
      for (const f of k.alive) f(clock, dt);
      if (told > 0 && (told -= dt) <= 0) bar.classList.remove("on");
      hint(dt);
      const want = quit ? 1 : goal;
      fade += (want - fade) * (1 - exp(-dt * (want ? 9 : 5)));
      dim.style.opacity = fade < 0.01 ? 0 : fade.toFixed(3);
    }
    function paint() {
      R.setClearColor(scene.fog.color, 1);
      R.render(scene, cam);
    }

    // ---------- he goes ----------
    function leave() { if (quit || over2) return; quit = true; shut = 0; k.want = null; }
    function finish(u) {
      if (over2) return;
      over2 = true;
      try { tale.return?.(); } catch { /* It was over already. */ }
      tidy();
      on = null;
      done?.(clamp(u));
    }

    undo.push(() => {
      for (const [name, fn] of Object.entries(touch)) el.removeEventListener(name, fn);
      removeEventListener("keydown", key, true);
      removeEventListener("keyup", key, true);
      removeEventListener("blur", away);
      el.remove();
      document.body.classList.remove("handmade");
      for (const c of chores.flat()) c.drop?.();
      for (const f of k.drops) f();
      for (const h of hands) h.dispose();
      chips.dispose(); soft.dispose(); glow.dispose();
      for (const b of bulbs) b.dispose();
    });
    for (const [name, fn] of Object.entries(touch)) el.addEventListener(name, fn);
    addEventListener("keydown", key, true);
    addEventListener("keyup", key, true);
    addEventListener("blur", away);
    document.body.classList.add("handmade");
    document.body.append(el);
    fit();
    step(0);
    if (!over2) paint();
    const now = {
      id, level, k, scene, cam, site, took: performance.now() - start, step, paint, leave, el, eye,
      frame(dt) { const gone = g.flow?.(min(dt, 0.1)); if (over2) return; if (gone) own(); try { step(min(dt, 0.05)); if (!over2) paint(); } catch (e) { console.error(e); finish(1); } },
      get share() { return share; }, get phase() { return phase; }, get want() { return k.want; }, skipped, get clock() { return clock; }, get line() { return told > 0 ? bar.textContent : ""; }, get over() { return over2; }, get quit() { return quit; },
      pixels, drop: () => finish(share),
    };
    return now;
  }

  return {
    open,
    has: (id, level) => !!SCRIPTS[id]?.[level - 1],
    get on() { return !!on; },
    get now() { return on; },
    frame(dt) { on?.frame(dt); },
    // Somebody is at the gate, or the game wants the picture back: what he has done counts.
    close() { on?.leave(); },
    // At once, without a last look: he is needed out there in this very moment.
    drop() { on?.drop(); },
  };
}
// The ground and the grass of the yard, as they lie in the game just now.
function borrow(world) {
  const root = world?.place?.root, list = [];
  if (!root || world.place.W?.zone) return list;
  for (const m of root.children) {
    if (m.isInstancedMesh && m.count > 900) { const c = new T.InstancedMesh(m.geometry, m.material, 1); c.instanceMatrix = m.instanceMatrix; c.instanceColor = m.instanceColor; c.count = m.count; c.frustumCulled = false; c.receiveShadow = true; list.push(c); }
    else if (m.isMesh && String(m.material.customProgramCacheKey?.()).startsWith("land")) { const c = new T.Mesh(m.geometry, m.material); c.rotation.copy(m.rotation); c.position.copy(m.position); c.receiveShadow = true; list.push(c); }
  }
  return list;
}
// ---------- under the open sky ----------
// A place instead of a room: nothing is built there, and nothing stands in his way. at: [x, the height of the ground, z].
const glade = ({ at: [x, y, z] }) => ({ root: new T.Group(), W: { houses: [], floorAt: () => y }, items: [], lamps: [], holes: [], gaps: [], roofs: [], fires: [], area: [x - 2, z - 2, x + 2, z + 2], st: {} });
// What stands there in the game just now, as far as he sees it from his place: walls and roofs, trees, benches. Whoever walks about is left out. turn: so he sits there, with his
// back to it. not: what is drawn anew. far: what is farther away he does not miss, a single thing a little more. It is lent, so nothing of it is thrown away.
const FAR = 14, MORE = 1.5, BLADES = 1600, ELBOW = 0.6;
function scenery(world, { at: [x, , z], turn = 0, not = [], far = FAR }) {
  const out = new T.Group(), root = world?.root, things = new Map((world?.objects || []).filter((o) => o.g).map((o) => [o.g, o])), c = V();
  // What he has left there himself may be where his eyes are now: what he came on, a car he has pushed, his backpack from the time before. Then it is left out. From the thing before him to
  // behind his back, half a metre at a time.
  const his = new Set([...[...things].filter(([, o]) => ["bike", "moto", "pouch"].includes(o.t)).map(([g]) => g), ...(world?.cars || []).map((q) => q.model)]), box = new T.Box3();
  const blocks = (o) => his.has(o) && !!box.setFromObject(o) && [0, 0.5, 1, 1.5].some((k) => box.distanceToPoint(c.set(x + sin(turn) * k, clamp(0.5, box.min.y, box.max.y), z + cos(turn) * k)) < ELBOW);
  const lend = (m) => {
    const q = m.material, g = m.geometry;
    // A leaf on its way down would hang still in the air.
    if (m.userData.falls) return;
    if (!q || !g?.attributes.position || !(q.isMeshStandardMaterial || (q.isMeshBasicMaterial && !q.transparent))) return;
    if (!g.boundingSphere) g.computeBoundingSphere();
    const many = m.isInstancedMesh, r = many ? 0 : g.boundingSphere.radius; c.copy(g.boundingSphere.center).applyMatrix4(m.matrixWorld);
    const dx = c.x - x, dz = c.z - z, ahead = -(dx * sin(turn) + dz * cos(turn)), aside = abs(dx * cos(turn) - dz * sin(turn));
    if (!many && (hypot(dx, dz) - r > far || aside - r * 1.3 > max(1.6, (ahead + 1.2) * 1.5))) return;
    const o = many ? new T.InstancedMesh(g, q, 1) : new T.Mesh(g, q);
    // Of the grass a part is enough.
    if (many) { o.instanceMatrix = m.instanceMatrix; o.instanceColor = m.instanceColor; o.count = min(m.count, BLADES); }
    o.matrixAutoUpdate = false; o.matrix.copy(m.matrixWorld); o.matrixWorldNeedsUpdate = true;
    Object.assign(o, { receiveShadow: m.receiveShadow, renderOrder: m.renderOrder, frustumCulled: !many && m.frustumCulled });
    out.add(o);
  };
  const walk = (o) => { const q = things.get(o); if (!o.visible || (q && (q.rig || not.includes(q.t) || hypot(q.x - x, q.z - z) > far + MORE)) || blocks(o)) return; if (o.isMesh) lend(o); for (const v of o.children) walk(v); };
  if (root) { root.updateWorldMatrix(true, true); walk(root); }
  return out;
}
void Batch;
