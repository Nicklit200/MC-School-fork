// What his hand does at the table between two parts, and with the last touch: it sews, cuts, rubs, winds, turns, pulls, strikes and
// holds. Every one of these movements forgives: near the work he takes the tool itself, anywhere else on the glass it follows his
// movement. What changes under it is told by the recipe: show(u, c), see kits.js. What sewing, winding and cutting leave behind is
// drawn here. The table itself: tabletop.js.
import * as T from "three";
import { Kit, M } from "./models.js";
import { brush, wire } from "./gunparts.js";
import { steps } from "./brushes.js";
import { TOOLS } from "./tabletools.js";

const P = Math.PI, { sin, cos, max, min, abs, hypot, exp, floor } = Math, V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const clamp = (v, a = 0, b = 1) => max(a, min(b, v)), soft = (u) => u * u * (3 - 2 * u), out = (u) => 1 - (1 - u) ** 3, hard = (u) => u * u, span = (v, a, b) => clamp((v - a) / (b - a));
const GOLD = 0xffc65a, FEEL = { stone: 0, file: 1, plane: 2, brush: 3, rag: 3, roller: 4, knife: 2 };
// Which movements he has done already: the small hand shows a new one soon, a known one only to somebody who waits.
const seen = new Set(), kindOf = (w) => w.how + (w.how === "pull" ? " " + w.dir.map((v) => Math.round(v)) : "");
export const FINGER = '<svg viewBox="0 0 48 60"><path d="M17 33V9.5a4.6 4.6 0 0 1 9.2 0V25l12.4 3.2c3.4.9 5.4 3.4 5 6.9l-1.4 11.4c-.8 6.4-5.4 10.4-11.8 10.4h-4.6c-4.6 0-7.8-1.6-10.6-5.2L5.4 39.4c-1.7-2.3-1.2-5.2 1-6.7 2-1.4 4.5-1 6.3.9z"/></svg>';

// A line on the paper: how long it is, and where he is after so much of it.
function track(path) {
  const long = [0];
  for (let i = 1; i < path.length; i++) long.push(long[i - 1] + hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]));
  const all = long.at(-1) || 1e-6, at = (t) => { const d = clamp(t) * all; let i = 1; while (i < path.length - 1 && long[i] < d) i++; const u = clamp((d - long[i - 1]) / (long[i] - long[i - 1] || 1)); return [path[i - 1][0] + (path[i][0] - path[i - 1][0]) * u, path[i - 1][1] + (path[i][1] - path[i - 1][1]) * u]; };
  return { all, at, way: (t) => { const a = at(t - 0.01), b = at(t + 0.01); return Math.atan2(b[1] - a[1], b[0] - a[0]); } };
}

// Nothing of his movement is lost: where his finger has been the tool comes after it, also when the finger has gone already, and a blow that comes
// while the hammer still swings is the next one.
// h: what the table lends: { S, pace: how fast everything goes by now, scene, gun, whole, light, ink, keep, move, wait, play, buzz, fly, push, line, el, height(), scale(): how
// many pixels a point has, pixel(world): on the glass, paper(x, y, high): back to the paper, of(id), lie, first }.
export function createGestures(h) {
  const { S, scene, gun, el } = h, world = (a, b, x = 0) => gun.localToWorld(V(x, a, b)), spots = (a, b, x) => h.pixel(world(a, b, x));
  const ringEl = el.querySelector(".ring"), markEl = el.querySelector(".mark"), finger = el.querySelector(".finger");
  const put = (e, [x, y]) => { e.style.transform = "translate(" + x.toFixed(1) + "px," + y.toFixed(1) + "px)"; };

  // ---------- what flies about ----------
  // Chips, shavings, crumbs: they fall on the cloth and stay there.
  const bits = [], many = 70, heap = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), new T.MeshStandardMaterial({ roughness: 0.9 }), many), m4 = new T.Matrix4(), tint = new T.Color();
  heap.count = 0;
  // Until it flies for the first time a new one is nothing: as it comes it would be a box as large as the table, for one picture.
  heap.instanceMatrix.array.fill(0);
  heap.frustumCulled = false;
  heap.castShadow = heap.receiveShadow = true;
  heap.setColorAt(0, tint);
  scene.add(heap);
  function chip(p, n, hex, { far = 0.42, size = 5.5, long = 2.2, up = 1 } = {}) {
    for (let i = 0; i < n; i++) {
      const b = bits.length < many ? bits[bits.push({ i: bits.length }) - 1] : bits[floor(Math.random() * many)], a = Math.random() * 2 * P, r = (0.3 + Math.random() * 0.7) * far, s = (size * (0.5 + Math.random() * 0.7)) / S;
      Object.assign(b, { p: p.clone(), v: V(cos(a) * r, (0.6 + Math.random()) * up * far, sin(a) * r), r: new T.Euler(Math.random() * 6, Math.random() * 6, Math.random() * 6), w: V(Math.random() * 9, Math.random() * 9, Math.random() * 9), s: V(s * long, s * 0.32, s * 0.8), lies: false });
      heap.setColorAt(b.i, tint.setHex(hex).multiplyScalar(0.8 + Math.random() * 0.4));
    }
    heap.count = bits.length;
    heap.instanceColor.needsUpdate = true;
  }
  const clouds = Array.from({ length: 7 }, () => { const o = new T.Sprite(h.keep(new T.SpriteMaterial({ map: h.light.steam, depthWrite: false, fog: false, transparent: true, opacity: 0 }))); o.visible = false; o.renderOrder = 8; scene.add(o); return { o, t: 1, all: 1 }; });
  function cloud(p, hex, { size = 60, up = 0.12, sec = 1.1, thick = 0.4 } = {}) { const c = clouds.reduce((a, b) => (a.t / a.all > b.t / b.all ? a : b)); Object.assign(c, { t: 0, all: sec, p: p.clone(), up, size, thick, side: (Math.random() - 0.5) * 0.05 }); c.o.material.color.setHex(hex); c.o.material.rotation = Math.random() * 6; }

  // Hot iron lights up everything around it: its light breathes, and now and then a thread of smoke rises.
  const fires = [];
  function fire(q, name, a, b, wide, power, hex = 0xffffff) {
    const all = (q.fires ??= {}), f = (all[name] ??= (() => { const o = new T.Sprite(h.keep(new T.SpriteMaterial({ map: h.light.glow, blending: T.AdditiveBlending, depthWrite: false, depthTest: false, fog: false, opacity: 0 }))), v = { o, t: Math.random() * 9, smoke: 0.4 }; o.renderOrder = 5; q.body.add(o); fires.push(v); return v; })());
    f.o.position.set(-0.02, a - q.c.y, b - q.c.z); f.o.scale.setScalar(wide); f.o.material.color.setHex(hex); f.power = power; f.o.visible = power > 0.01;
  }

  // ---------- how a thing changes ----------
  // Every corner of a group on the paper, [along, down], as it was drawn, wherever it has been moved since; g: a group of the part q.
  const m5 = new T.Matrix4(), p5 = V();
  function each(g, q, fn) { g?.traverse((m) => { if (!m.isMesh) return; if (!m.userData.spots) { m5.identity(); for (let o = m; o && o !== q.body; o = o.parent) { const at = o.userData.at; if (at) m5.premultiply(m4.makeTranslation(at)); else { o.updateMatrix(); m5.premultiply(o.matrix); } } const p = m.geometry.attributes.position, l = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++) { p5.fromBufferAttribute(p, i).applyMatrix4(m5); l[i * 2] = p5.y + q.c.y; l[i * 2 + 1] = p5.z + q.c.z; } m.userData.spots = l; } fn(m, m.userData.spots); }); }
  // How far along the way from a to b each of them lies, from 0 to 1 between the first and the last of the whole group.
  function rank(g, q, [a, b]) {
    const key = [...a, ...b].join(), d = [b[0] - a[0], b[1] - a[1]], list = [];
    let lo = 1e9, hi = -1e9;
    each(g, q, (m, l) => { if (m.userData.way !== key) { m.userData.way = key; m.userData.far = Float32Array.from({ length: l.length / 2 }, (_, i) => l[i * 2] * d[0] + l[i * 2 + 1] * d[1]); m.userData.order = null; } list.push(m); for (const v of m.userData.far) { lo = min(lo, v); hi = max(hi, v); } });
    return [list, lo, hi - lo || 1];
  }
  // Another colour, all over or creeping over it along a line. The light and the shade that are painted on stay.
  function dye(g, q, hex, u, line, soft = 0.12) {
    const to = new T.Color(hex), [list, lo, all] = line ? rank(g, q, line) : [[], 0, 1];
    if (!line) each(g, q, (m) => list.push(m));
    let mean = 0, n = 0;
    for (const m of list) { const c = m.geometry.attributes.color; if (!c) continue; m.userData.hue ??= c.array.slice(); const h = m.userData.hue; for (let i = 0; i < h.length; i += 3) { mean += h[i] * 0.3 + h[i + 1] * 0.59 + h[i + 2] * 0.11; n++; } }
    mean = mean / n || 1;
    for (const m of list) { const c = m.geometry.attributes.color, h = m.userData.hue; if (!h) continue; for (let i = 0; i < c.count; i++) { const j = i * 3, v = line ? clamp((u * (1 + soft) - (m.userData.far[i] - lo) / all) / soft) : u, k = min(1.7, (h[j] * 0.3 + h[j + 1] * 0.59 + h[j + 2] * 0.11) / mean); c.array[j] = h[j] + (to.r * k - h[j]) * v; c.array[j + 1] = h[j + 1] + (to.g * k - h[j + 1]) * v; c.array[j + 2] = h[j + 2] + (to.b * k - h[j + 2]) * v; } c.needsUpdate = true; }
  }
  // It comes up, or goes, along a line: its triangles are put in order once, then only so many of them are drawn.
  function along(g, q, u, line, gone) {
    const [list, lo, all] = rank(g, q, line);
    for (const m of list) {
      const { geometry: geo, userData: d } = m;
      if (!d.order) {
        const f = d.far, x = geo.index?.array, n = (x ? x.length : f.length) / 3, at = (i, j) => (x ? x[i * 3 + j] : i * 3 + j), mid = Float32Array.from({ length: n }, (_, i) => (f[at(i, 0)] + f[at(i, 1)] + f[at(i, 2)]) / 3), o = [...mid.keys()].sort((a, b) => mid[a] - mid[b]), idx = new Uint32Array(n * 3);
        o.forEach((i, k) => { for (let j = 0; j < 3; j++) idx[k * 3 + j] = at(i, j); });
        geo.setIndex(new T.BufferAttribute(idx, 1));
        d.order = Float32Array.from(o, (i) => mid[i]);
      }
      const edge = lo + all * u, n = d.order.length;
      let a = 0, b = n;
      while (a < b) { const c = (a + b) >> 1; if (d.order[c] < edge) a = c + 1; else b = c; }
      if (u >= 1) a = n;
      if (u <= 0) a = 0;
      geo.setDrawRange(gone ? a * 3 : 0, gone ? (n - a) * 3 : a * 3);
      m.visible = gone ? a < n : a > 0;
    }
  }
  const clear = new Map();
  function fade(g, v) { g?.traverse((m) => { if (!m.isMesh) return; const own = (m.userData.solid ??= m.material); if (v >= 1) { m.material = own; m.visible = true; return; } let c = clear.get(m); if (!c) { c = h.keep(own.clone()); c.transparent = true; c.depthWrite = false; clear.set(m, c); } c.opacity = v; m.material = c; m.visible = v > 0.01; }); }

  // ---------- what a recipe may do ----------
  let live = false;
  const pets = new WeakMap();
  // q: the part it belongs to. Everything that only happens while he works is quiet when a saved game is laid out again.
  function ctx(q) {
    if (pets.has(q)) return pets.get(q);
    // What begins under his finger goes on by itself, and is seen and heard to its end.
    const when = (fn) => (...a) => { if (live) fn(...a); }, top = () => q.box.min.x, still = (fn) => (fn && live ? (...a) => { const was = live; live = true; fn(...a); live = was; } : fn);
    const c = {
      // live: it happens now, under his finger. tool: where that is on the paper, [along, down], see progress().
      get live() { return live; }, tool: null,
      T, S, q, body: q.body, own: (name) => q.own[name], part: (id) => { const p = h.of(id); return { q: p, body: p.body, own: (name) => p.own[name] }; }, world,
      grow(g, v) { if (!g) return; g.visible = v > 0.01; g.scale.setScalar(max(0.01, v)); },
      slide(g, a, b, x = 0) { if (!g) return; const at = (g.userData.home ??= g.position.clone()); g.position.set(at.x + x, at.y + a, at.z + b); },
      spin(g, angle, axis = "up") { if (g) g.rotation.set(axis === "up" ? angle : 0, axis === "along" ? angle : 0, axis === "down" ? angle : 0); },
      hide(g, off) { if (g) g.visible = !off; },
      tint: (g, hex, u, line, soft) => dye(g, q, hex, u, line, soft),
      come: (g, u, line) => along(g, q, u, line, false),
      go: (g, u, line) => along(g, q, u, line, true),
      fade: (g, v) => fade(g, v),
      // The light of something hot, as wide as said around this place, and how strong it is: 0 puts it out.
      fire: (name, a, b, wide, power, hex) => fire(q, name, a, b, wide, power, hex),
      quake: when((n = 1) => { h.quake(n); h.buzz(20); }),
      // A blow so hard that everything on the bench jumps.
      hop: when((n = 1) => { h.hop?.(n); for (const b of bits) if (b.lies) { b.lies = false; b.v.set((Math.random() - 0.5) * 0.12, (0.25 + Math.random() * 0.35) * n, (Math.random() - 0.5) * 0.12); } }),
      sparks: when((a, b, n = 6, hex = 0xffd890) => h.fly(...world(a, b, top()).toArray(), n, 190 / S, hex)),
      chip: when((a, b, n = 2, hex = 0xe0b67c, more) => chip(world(a, b, top()), n, hex, more)),
      dust: when((a, b, n = 1, hex = 0xd8c8a8) => { for (let i = 0; i < n; i++) cloud(world(a, b, top()), hex, { size: 46, up: 0.03, sec: 0.7, thick: 0.34 }); }),
      steam: when((a, b) => cloud(world(a, b, top()), 0xffffff, { size: 74, up: 0.16, sec: 1.5, thick: 0.3 })),
      play: when((name, v, x) => h.play(name, v, x)),
      move: (sec, fn, then) => h.move(sec, still(fn), still(then)), wait: (sec, then) => h.wait(sec, still(then)), push: h.push,
    };
    pets.set(q, c);
    return c;
  }

  // ---------- what stays behind: stitches, windings, the line of a cut ----------
  const traces = new Map();
  function trace(step, q) {
    if (traces.has(step)) return traces.get(step);
    const kit = new Kit(), o = brush(kit), top = (step.x ?? q.box.min.x) - 0.002, list = [];
    // The materials of the game take their colour from the corners.
    const own = (geo, mat, hue) => { if (hue) { const n = geo.attributes.position.count, all = new Float32Array(n * 3); for (let i = 0; i < n; i++) hue.toArray(all, i * 3); geo.setAttribute("color", new T.BufferAttribute(all, 3)); } geo.translate(-q.c.x, -q.c.y, -q.c.z); const m = new T.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; m.userData.all = geo.index ? geo.index.count : geo.attributes.position.count; q.body.add(m); list.push(m); };
    if (step.do === "sew") {
      const { all } = track(step.path), n = step.n || 8, gap = all / n;
      for (const [a, b, , w] of steps(step.path, gap / 2).filter((_, i) => i % 2)) { const d = gap * 0.32; o.wire("plain", step.hex ?? 0xf2e6c8, [[top, a - cos(w) * d, b - sin(w) * d], [top - 0.005, a, b], [top, a + cos(w) * d, b + sin(w) * d]], step.r || 0.0045, 6); }
      for (const g of kit.mesh().children) own(g.geometry, g.material);
      list.forEach((m) => { m.userData.step = m.userData.all / n; });
    // "own": what he winds is a piece of the part itself, see show().
    } else if (step.do === "wind" && step.what !== "own") {
      const t = track(step.path), turns = step.turns || 4, [rb, rx] = [step.r].flat().length > 1 ? step.r : [step.r, step.r], thick = step.thick || 0.016, what = step.what || "rope", w = t.way(0.5), n = turns * 18, mid = step.x ?? 0;
      const ring = (i, more = 0, along = 0) => { const v = (i / n) * turns * 2 * P + P / 2, [a, b] = t.at(i / n), side = cos(v) * (rb + more); return [mid - sin(v) * (rx + more), a - sin(w) * side + cos(w) * along, b + cos(w) * side + sin(w) * along]; };
      if (what === "rope") {
        const c = new T.Color(step.hex ?? 0xc9a566);
        for (let s = 0; s < 3; s++) own(wire(Array.from({ length: n + 1 }, (_, i) => { const a = i * 0.9 + (s * 2 * P) / 3; return ring(i, thick * 0.5 + cos(a) * thick * 0.24, sin(a) * thick * 0.24); }), thick * 0.3, 5), M.plain, s ? c : c.clone().multiplyScalar(0.8));
      } else {
        const pos = [], nor = [], idx = [], wide = (t.all / turns) * 1.3;
        for (let i = 0; i <= n; i++) { const v = (i / n) * turns * 2 * P + P / 2, s = cos(v), up = [-sin(v), -sin(w) * s, cos(w) * s]; for (const e of [-0.5, 0.5]) { pos.push(...ring(i, 0.003 + (i / n) * 0.002, e * wide)); nor.push(...up); } if (i) { const k = i * 2; idx.push(k - 2, k - 1, k, k - 1, k + 1, k, k - 2, k, k - 1, k - 1, k, k + 1); } }
        const g = new T.BufferGeometry();
        g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new T.Float32BufferAttribute(nor, 3)); g.setAttribute("uv", new T.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2)); g.setIndex(idx);
        own(g, what === "tape" ? M.shiny : M.plain, new T.Color(step.hex ?? (what === "tape" ? 0x2f6fb0 : 0x6b4326)));
      }
    } else if (step.do === "cut") {
      o.wire("plain", step.hex ?? 0x2a2018, steps(step.path, 0.02).map(([a, b]) => [top, a, b]), 0.0028, 4);
      for (const g of kit.mesh().children) own(g.geometry, g.material);
    }
    const set = (u) => { for (const m of list) { const { all, step: one } = m.userData, n = one ? floor(u * (all / one) + 0.02) * one : floor((u * all) / 6) * 6; m.geometry.setDrawRange(0, n); m.visible = n > 0 && !(step.do === "cut" && step.falls && u >= 1); } };
    set(0);
    const v = { set };
    traces.set(step, v);
    return v;
  }

  // How a step looks after so much of it: from 0, before he has begun, to 1. What a part does by itself is told in the same way.
  function set(step, q, u) {
    if (step.do) trace(step, q).set(u);
    step.show?.(u, ctx(q));
    fall(step, q, u);
  }

  // The same while it happens, with everything that flies and sounds.
  function play(step, q, u) { live = true; step.show?.(u, ctx(q)); fall(step, q, u); live = false; }
  // What a movement takes away: a cut lets it go at its end, everything else rubs it off bit by bit, in the order of the names.
  const loose = (step, q) => [step.falls].flat().filter((n) => n && q.own[n]);
  function fall(step, q, u) { const l = loose(step, q); l.forEach((n, i) => { const g = q.own[n], gone = step.do === "cut" ? u >= 1 : u >= (i + 0.7) / l.length; (q.gone ??= {})[n] = gone; g.visible = !gone; if (g.userData.home) g.position.copy(g.userData.home); }); }

  // ---------- his hand ----------
  const arrow = (list) => new T.Mesh(new T.ShapeGeometry(new T.Shape(list.map(([a, b]) => new T.Vector2(a / S, b / S)))).rotateX(P / 2), h.keep(new T.MeshBasicMaterial({ color: GOLD, transparent: true, opacity: 0, depthWrite: false, depthTest: false, fog: false, toneMapped: false, side: T.DoubleSide })));
  // A band along a line, for the way he has to go.
  function ribbon(pts, wide, mat) {
    const pos = [], at = [], idx = [], all = pts.slice(1).reduce((a, p, i) => a + p.distanceTo(pts[i]), 0) || 1;
    let far = 0;
    pts.forEach((p, i) => { const a = pts[max(0, i - 1)], b = pts[min(pts.length - 1, i + 1)], u = b.x - a.x, v = b.z - a.z, d = hypot(u, v) || 1, x = ((-v / d) * wide) / 2 / S, z = ((u / d) * wide) / 2 / S; if (i) far += p.distanceTo(a === p ? pts[i - 1] : pts[i - 1]); pos.push(p.x + x, p.y, p.z + z, p.x - x, p.y, p.z - z); at.push(far / all, far, 1, far / all, far, -1); if (i) { const k = i * 2; idx.push(k - 2, k - 1, k, k - 1, k + 1, k); } });
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.setAttribute("at", new T.Float32BufferAttribute(at, 3)); g.setIndex(idx);
    const m = new T.Mesh(g, mat);
    m.frustumCulled = false; m.renderOrder = 6;
    return m;
  }

  // step: what he does, q: the part it belongs to, end: what happens then. from: so much of it is done.
  function start(step, q, end) {
    const c = ctx(q), tool = step.tool ?? { sew: "needle", cut: "knife", rub: "stone", wind: "hand", turn: "hand", hit: "hammer", hold: "hand", pull: "hand" }[step.do], spec = TOOLS[tool] || null, holder = new T.Group(), hinge = new T.Group(), guide = new T.Group(), way = h.ink(GOLD, { blending: T.AdditiveBlending, depthTest: step.do === "rub" && step.x !== undefined });
    // What is rubbed may lie deeper than the rest of the part: the edge of a thick stone.
    const top = (step.do === "rub" && step.x !== undefined ? step.x : min(q.box.min.x, step.x ?? 9)) - 0.004, high = () => world(0, 0, top).y, path = step.path && track(step.path);
    let goal = 0, there = 0, again = false, u = 0, over = false, grip = null, t = 0, idle = 0, show = 0, want = null, said = 0, turned = 0, dir = 1, spot = 0, blow = 0, raise = 1, lately = 0, angle = 0;
    // The tool: drawn once, moved with his finger.
    let limbs = {};
    if (spec) {
      const kit = new Kit(), more = [], own = (name, at = [0, 0, 0]) => { const k = new Kit(); more.push({ name, at, k }); return brush(k, own); };
      spec.draw(brush(kit, own));
      kit.mesh(hinge);
      for (const m of more) { const w = new T.Group(); w.position.set(m.at[2], m.at[0], m.at[1]); m.k.mesh(w).children.forEach((o) => o.geometry.translate(-m.at[2], -m.at[0], -m.at[1])); hinge.add(w); limbs[m.name] = w; }
      if (step.do === "hit") { hinge.position.y = 0.34; hinge.children.forEach((o) => { o.position.y -= 0.34; }); }
    }
    const lean = new T.Group();
    lean.add(hinge);
    holder.add(lean);
    holder.quaternion.copy(h.lie);
    holder.scale.setScalar(clamp(400 / S, 0.8, 1.35));
    scene.add(holder, guide);
    // It is not seen before it has its place, or it would flash up in the middle of the table.
    holder.visible = false;
    const setAt = (a, b, x = top) => { holder.visible = true; holder.position.copy(world(a, b, x)); }, aim = (w) => { lean.rotation.x = w; };

    // Where he has to go: a dashed line, a ring that turns, an arrow.
    let sign = null;
    const over2 = 1.5 / S, lay = (a, b) => { const p = world(a, b, top); p.y += over2; return p; };
    if (path) { const l = steps(step.path, 0.02).map(([a, b]) => lay(a, b)); sign = ribbon(l, step.do === "rub" ? 13 : 8, way); if (way.uniforms) { way.uniforms.dash.value = step.do === "rub" ? 0 : 13 / S; way.uniforms.ink.value = 0; } guide.add(sign); }
    if (step.do === "wind" || step.do === "turn") {
      const R = 44, l = [];
      for (let i = 0; i <= 26; i++) { const w = (i / 26) * 4.7; l.push([cos(w) * (R + 5), sin(w) * (R + 5)]); }
      const w = 4.7, tip = [[cos(w) * (R + 15), sin(w) * (R + 15)], [cos(w + 0.42) * R, sin(w + 0.42) * R], [cos(w) * (R - 15), sin(w) * (R - 15)]];
      for (let i = 26; i >= 0; i--) { const v = (i / 26) * 4.7; if (i === 26) l.push(...tip); l.push([cos(v) * (R - 5), sin(v) * (R - 5)]); }
      sign = arrow(l); sign.renderOrder = 6; const [a, b] = step.at || path.at(0.5); sign.position.copy(lay(a, b)); guide.add(sign);
    }
    if (step.do === "pull") { const [a, b] = step.from, [d, e] = step.to, w = Math.atan2(e - b, d - a); sign = arrow([[-30, -6], [8, -6], [8, -16], [32, 0], [8, 16], [8, 6], [-30, 6]]); sign.renderOrder = 6; sign.rotation.y = -w; sign.userData.home = lay((a + d) / 2, (b + e) / 2); sign.position.copy(sign.userData.home); guide.add(sign); }
    const lift = () => (grip && !grip.mouse ? 24 : 0) * h.scale();
    const tip = () => h.paper(grip.x, grip.y - lift(), high());

    function progress(v) {
      v = clamp(v);
      if (v <= u && v < 1) return;
      u = v;
      live = true;
      if (path) c.tool = path.at(step.do === "rub" ? turned : u);
      trace(step, q).set(u);
      step.show?.(u, c);
      if (step.do !== "cut") fall(step, q, u);
      live = false;
    }
    function done() {
      if (over) return;
      over = true;
      grip = null;
      progress(1);
      const cut = step.do === "cut" ? loose(step, q) : [], off = cut.length;
      h.play("desk-good", 0.8);
      h.buzz(12);
      const p = path ? path.at(1) : step.to || (step.do === "hit" ? step.at.at(-1) : step.at) || [q.c.y, q.c.z];
      h.fly(...world(p[0], p[1], top).toArray(), 6, 170 / S);
      ringEl.hidden = markEl.hidden = finger.hidden = true;
      for (const name of cut) {
        // What was cut off slides away from the rest and is gone.
        const off = q.own[name], from = (off.userData.home ??= off.position.clone()).clone(), m = path.at(0.5), w = path.way(0.5), mid = new T.Box3().setFromObject(off).getCenter(V()), side = gun.worldToLocal(mid), s = Math.sign((side.y - m[0]) * -sin(w) + (side.z - m[1]) * cos(w)) || 1;
        off.visible = true;
        (q.gone ??= {})[name] = true;
        h.move(0.42, (v) => { const d = 0.16 * out(v); off.position.set(from.x + 0.01 * v, from.y - sin(w) * s * d, from.z + cos(w) * s * d); off.scale.setScalar(max(0.01, 1 - hard(span(v, 0.45, 1)))); }, () => { off.visible = false; off.scale.setScalar(1); off.position.copy(from); });
      }
      h.move(0.16, (v) => { holder.scale.multiplyScalar(1 - 0.12 * v); holder.position.y += (3 * v) / S; }, () => close());
      // rest: so long he looks at what he has done before it goes on, and nothing is said meanwhile.
      if (step.rest) h.line(step.text, 0.05);
      h.wait(step.rest || (off ? 0.34 : 0.2), end);
    }
    function close() {
      holder.removeFromParent(); guide.removeFromParent();
      for (const g of [holder, guide]) g.traverse((m) => { if (m.isMesh) m.geometry.dispose(); });
      ringEl.hidden = markEl.hidden = finger.hidden = true;
    }

    // ---------- the finger ----------
    // So far along the line his finger has been: the nearest place ahead, only that far, and never back.
    function follow() {
      const p = tip(), at = [p[0] + grip.off[0], p[1] + grip.off[1]];
      let best = goal, bd = 1e9;
      for (let i = 0; i <= 24; i++) { const v = goal + (i / 24) * 0.34, w = path.at(v), d = hypot(w[0] - at[0], w[1] - at[1]); if (d < bd - 1e-5 && v <= 1.001) { bd = d; best = v; } }
      if (bd * S * h.scale() < 90) goal = clamp(max(goal, best));
    }
    // And the same for what goes to and fro: how far along it is now.
    function across() {
      const p = tip(), a = path.at(0), b = path.at(1), at = [p[0] + grip.off[0], p[1] + grip.off[1]], v = clamp(((at[0] - a[0]) * (b[0] - a[0]) + (at[1] - a[1]) * (b[1] - a[1])) / ((b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2 || 1));
      there = v;
      // Beyond the end he only has to turn round, wherever his finger is by then.
      if (v <= 0 || v >= 1) { const w = path.at(v), k = 0.5; grip.off = [grip.off[0] + (w[0] - at[0]) * k, grip.off[1] + (w[1] - at[1]) * k]; }
    }
    function down(e) {
      if (over) return;
      grip = { id: e.pointerId, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, mouse: e.pointerType === "mouse", off: [0, 0], near: true };
      idle = 0;
      if (want && want.how !== "pull") seen.add(kindOf(want));
      if (path && step.do !== "wind") {
        // Near the tool he takes it, elsewhere it goes along with him.
        const at = path.at(step.do === "rub" ? turned : u), p = tip(), d = hypot(p[0] - at[0], p[1] - at[1]) * S * h.scale();
        grip.off = [at[0] - p[0], at[1] - p[1]];
        grip.near = d < 74;
      }
      if (step.do === "wind" || step.do === "turn") {
        const m = spots(...(step.at || path.at(u)), top), d = hypot(e.clientX - m[0], e.clientY - m[1]);
        grip.c = d > 14 && d < 125 * h.scale() ? m : [e.clientX + ((m[0] - e.clientX) / (d || 1)) * 46, e.clientY + ((m[1] - e.clientY) / (d || 1)) * 46];
        grip.a = Math.atan2(e.clientY - grip.c[1], e.clientX - grip.c[0]);
      }
      if (step.do === "hit") strike();
      h.play("desk-take", 0.5);
    }
    function move(e) {
      if (!grip || over) return;
      const dx = e.clientX - grip.x, dy = e.clientY - grip.y;
      grip.x = e.clientX; grip.y = e.clientY;
      if (step.do === "sew" || step.do === "cut") follow();
      if (step.do === "wind" || step.do === "turn") {
        const a = Math.atan2(grip.y - grip.c[1], grip.x - grip.c[0]);
        let d = a - grip.a;
        d -= Math.round(d / (2 * P)) * 2 * P;
        grip.a = a;
        if (step.at) c.tool = [step.at[0] + cos(a) * 0.1, step.at[1] + sin(a) * 0.1];
        // A circle is best, but to and fro does it as well.
        const go = max(min(abs(d), 1.2), hypot(dx, dy) / (74 * h.scale()));
        turned += go;
        angle += d || go;
        progress(turned / (2 * P * (step.turns || 3)));
        if (turned - said > (step.do === "wind" ? 1.5 : 1.1)) { said = turned; h.play(step.sound || (step.do === "wind" ? "desk-wind" : ["spoon", "whisk"].includes(tool) ? "desk-stir" : "desk-screw"), 0.8, u); h.buzz(5); }
        if (u >= 1) done();
      }
      if (step.do === "pull") {
        const [a, b] = [spots(...step.from, top), spots(...step.to, top)], w = [b[0] - a[0], b[1] - a[1]], l = hypot(...w) || 1, long = max(44, l * 0.92), d = ((grip.x - grip.x0) * w[0] + (grip.y - grip.y0) * w[1]) / l, v = clamp((d - 3) / long);
        if (d > long * 0.4 && want) seen.add(kindOf(want));
        u = 0; progress(max(v, 0.0001));
        if (floor(v * 6) > said) h.play(step.sound || "desk-pull", 0.7, v);
        said = floor(v * 6);
        if (v >= 0.94) done();
      }
    }
    // Where he lets go counts as well, e: of a quick flick nothing else may have been told.
    function up(e) {
      if (!grip) return;
      if (e && hypot(e.clientX - grip.x, e.clientY - grip.y) > 1) { move(e); if (grip && step.do === "rub") across(); }
      grip = null;
      if (over) return;
      if (step.do === "pull" && u > 0) { const from = u; h.move(0.2, (v) => { if (over || grip) return; u = from * (1 - out(v)); live = false; set(step, q, u); }); }
    }
    function strike() {
      if (blow > 0) return void (again = true);
      // Whoever has done it a few times strikes as he likes: every blow is a good one.
      const good = h.pace > 1.3 || abs(t - 0.62) < 0.2, at = step.at[min(step.at.length - 1, floor(spot + 0.01))];
      blow = 0.0001;
      ringEl.hidden = true;
      const s0 = raise;
      h.move(0.065, (v) => { raise = s0 * (1 - hard(v)); }, () => {
        spot = min(step.at.length, good ? floor(spot + 0.01) + 1 : spot + 0.5);
        h.play(step.sound || "desk-hit", good ? 1 : 0.55, tool === "mallet" ? 1 : tool === "rock" ? 2 : 0);
        h.buzz(good ? 16 : 7);
        h.push(0, good ? 90 : 40, 0.1);
        progress(spot / step.at.length);
        h.fly(...world(at[0], at[1], top).toArray(), good ? 8 : 3, 200 / S);
        h.move(0.2, (v) => { raise = out(v); }, () => { blow = 0; t = 0; if (spot > step.at.length - 0.1) done(); else if (again) { again = false; strike(); } });
      });
    }

    // ---------- one picture ----------
    function tick(dt) {
      if (over) return;
      t += dt;
      const f = h.scale(), glow = grip ? 0.3 : 0.6 + 0.3 * sin(t * 5);
      if (step.do === "sew" || step.do === "cut") {
        if (grip) { if (grip.near) { const k = exp(-dt * 11); grip.off = [grip.off[0] * k, grip.off[1] * k]; } follow(); }
        if (grip || goal > u) {
          progress(u + clamp(goal - u, 0, dt * 1.25));
          const n = floor(u * (step.do === "sew" ? step.n || 8 : 9));
          if (n > said) { said = n; h.play(step.sound || (step.do === "sew" ? "desk-stitch" : "desk-snip"), 0.8, tool === "scissors" ? 1 : tool === "saw" ? 2 : 0); h.buzz(5); if (step.do === "cut" && tool === "saw") c.chip(...path.at(u), 0); }
          if (limbs.one) { const w = 0.28 * abs(sin(u * 26)); limbs.one.rotation.x = -w; limbs.two.rotation.x = w; }
          if (u >= 0.985) return done();
        }
        const [a, b] = path.at(u);
        setAt(a, b, top - (step.do === "sew" ? 0.016 * abs(sin(u * (step.n || 8) * P)) : 0.002));
        aim(spec?.turn ?? 0.6);
        want = { how: "swipe", path: [0, 0.34, 0.67, 1].map((v) => { const p = spots(...path.at(u + (1 - u) * v), top); return [p[0], p[1] + 24 * f]; }), next: (() => { const p = spots(...path.at(min(1, u + 0.16)), top); return [p[0], p[1] + 24 * f]; })() };
      } else if (step.do === "rub") {
        if (grip) { if (grip.near) { const k = exp(-dt * 11); grip.off = [grip.off[0] * k, grip.off[1] * k]; } across(); }
        if (grip || abs(there - turned) > 0.002) {
          const d = clamp(there - turned, -dt * 7, dt * 7);
          turned += d;
          lately += abs(d);
          if (abs(d) > 0.0005) dir = Math.sign(d);
          progress(lately / (step.times || 3));
          angle += d * path.all;
          if (lately - said > 0.3) { said = lately; h.play(step.sound || "desk-rub", clamp(0.4 + (abs(d) / dt) * 0.12, 0.4, 1), FEEL[tool] ?? 0); h.buzz(4); }
          if (limbs.spin) limbs.spin.rotation.y = -angle / 0.036;
          if (u >= 1) return done();
        }
        const [a, b] = path.at(turned);
        setAt(a, b, top - 0.002);
        aim((spec?.flat ? path.way(clamp(turned, 0.02, 0.98)) + (spec.across ? P / 2 : 0) : 0) + (spec?.turn ?? 0));
        const ends = [spots(...path.at(0), top), spots(...path.at(1), top)].map((p) => [p[0], p[1] + 24 * f]), goal = turned > 0.93 ? 0 : turned < 0.07 ? 1 : dir > 0 ? 1 : 0, here = spots(a, b, top), p = grip ? ends[goal] : [here[0], here[1] + 24 * f];
        want = { how: "swipe", path: [ends[0], ends[1], ends[0], ends[1]], next: p };
      } else if (step.do === "wind" || step.do === "turn") {
        const [a, b] = step.at || path.at(u), r = step.r?.[0] ?? step.r ?? 0.05, m = spots(a, b, top);
        if (spec?.orbit) setAt(a + cos(angle) * r * 0.62, b + sin(angle) * r * 0.62, top + (step.deep || 0));
        else setAt(a, b, top);
        aim((spec?.spins ? angle : 0) + (spec?.turn ?? 0));
        want = { how: "turn", at: m, r: 46 * f };
        sign.position.copy(lay(a, b));
        sign.rotation.y = -t * 2.6;
        sign.material.opacity = grip ? 0.22 : 0.45 + 0.3 * sin(t * 5);
      } else if (step.do === "pull") {
        // hand(u): where the tool is and how it is turned, if what he pulls at does not go straight.
        const v = u, [a, b, w] = step.hand ? step.hand(v) : [step.from[0] + (step.to[0] - step.from[0]) * v, step.from[1] + (step.to[1] - step.from[1]) * v], p = spots(...step.from, top), z = spots(...step.to, top), l = hypot(z[0] - p[0], z[1] - p[1]) || 1;
        setAt(a, b); aim(w ?? spec?.turn ?? 0.5);
        want = { how: "pull", at: p, dir: [(z[0] - p[0]) / l, (z[1] - p[1]) / l], long: max(44, l * 0.92) * 1.06, free: true };
        const go = (((t * 0.9) % 1) * 18 - 9) / S;
        sign.position.copy(sign.userData.home).add(V(want.dir[0] * go, 0, want.dir[1] * go));
        sign.material.opacity = grip ? 0.12 : 0.5 + 0.4 * sin(t * 5);
      } else if (step.do === "hit") {
        const at = step.at[min(step.at.length - 1, floor(spot + 0.01))], p = spots(at[0], at[1], top);
        if (t > 0.95 && !blow) t = 0;
        const v = min(1, t / 0.62), hot = abs(t - 0.62) < 0.2;
        setAt(at[0], at[1]); aim(spec?.turn ?? 0.5);
        hinge.rotation.z = -raise * 0.62;
        if (!blow) { ringEl.hidden = false; put(ringEl, p); ringEl.lastChild.style.transform = "translate(-50%,-50%) scale(" + (2.5 - 1.5 * v).toFixed(3) + ")"; ringEl.lastChild.style.opacity = (0.25 + 0.75 * v).toFixed(2); ringEl.classList.toggle("hot", hot); }
        want = blow ? null : { how: "tap", at: p, good: hot, due: max(0, 0.62 - t) };
      } else if (step.do === "hold") {
        const p = spots(...step.at, top), sec = step.sec || 1.1;
        if (grip) { u = clamp(u + dt / sec); live = true; step.show?.(u, c); live = false; if (floor(u * 6) > said) { said = floor(u * 6); h.play(step.sound || "desk-press", 0.6, u); } if (u >= 1) return done(); } else if (u > 0) { u = max(0, u - dt * 0.5); step.show?.(u, c); said = floor(u * 6); }
        setAt(step.at[0], step.at[1], top + (grip ? 0.006 : -0.02)); aim(spec?.turn ?? 0);
        markEl.hidden = false; put(markEl, p); markEl.style.setProperty("--u", u.toFixed(3)); markEl.classList.toggle("down", !!grip);
        want = { how: "hold", at: p };
      }
      // The line of a stroke is gone while his finger is on it: on white things it would blind him.
      if (sign && way.uniforms && path) { way.uniforms.ink.value = step.do === "rub" && grip ? 0 : glow; if (step.do !== "rub") { const all = sign.geometry.index.count, from = floor((u * all) / 6) * 6; sign.geometry.setDrawRange(from, all - from); } }
      hint(dt);
    }
    // The small hand.
    function hint(dt) { if (grip) { idle = show = 0; finger.hidden = true; return; } idle += dt; show = small(want, idle, show, dt); }
    set(step, q, 0);
    if (step.text) h.line(step.text, 1e9);
    return { step, of: q, down, move, up, tick, close, cancel() { up(); goal = u; there = turned; again = false; }, get id() { return grip?.id; }, get want() { return over ? null : want; }, get u() { return u; }, get over() { return over; } };
  }

  // The small hand that shows a movement. Returns for how long it has been seen.
  function small(w, idle, show, dt, late = 3.4) {
    if (!w || idle < (seen.has(kindOf(w)) ? late : 0.55)) { finger.hidden = true; return 0; }
    show += dt;
    const T0 = 1.7, v = (show % T0) / T0;
    let x, y, on = false, a = 1;
    if (w.how === "tap") { [x, y] = w.at; on = w.due < 0.12; }
    else if (w.how === "hold") { [x, y] = w.at; on = v > 0.2 && v < 0.9; }
    else if (w.how === "drag") { const e = soft(span(v, 0.2, 0.75)); x = w.from[0] + (w.to[0] - w.from[0]) * e; y = w.from[1] + (w.to[1] - w.from[1]) * e; on = v > 0.12 && v < 0.82; a = v > 0.88 ? 0 : 1; }
    else if (w.how === "pull") { const e = soft(span(v, 0.2, 0.8)); x = w.at[0] + w.dir[0] * w.long * 0.9 * e; y = w.at[1] + w.dir[1] * w.long * 0.9 * e; on = v > 0.12 && v < 0.84; a = v > 0.9 ? 0 : 1; }
    else if (w.how === "swipe") { const e = soft(span(v, 0.15, 0.85)) * (w.path.length - 1), i = min(w.path.length - 2, floor(e)), k = e - i; x = w.path[i][0] + (w.path[i + 1][0] - w.path[i][0]) * k; y = w.path[i][1] + (w.path[i + 1][1] - w.path[i][1]) * k; on = v > 0.1 && v < 0.88; }
    else { const n = show * 3.6 - 1.4; x = w.at[0] + cos(n) * w.r; y = w.at[1] + sin(n) * w.r; on = true; }
    finger.hidden = false;
    finger.style.opacity = a * min(1, show * 4);
    finger.style.transform = "translate(" + x.toFixed(1) + "px," + y.toFixed(1) + "px) scale(" + (on ? 0.88 : 1) + ")";
    finger.classList.toggle("down", on);
    return show;
  }

  // Chips fall, steam rises.
  function tick(dt) {
    let any = false;
    for (const b of bits) {
      if (b.lies) continue;
      any = true;
      b.v.y -= 2.6 * dt;
      b.p.addScaledVector(b.v, dt);
      b.r.x += b.w.x * dt; b.r.y += b.w.y * dt; b.r.z += b.w.z * dt;
      const low = 2.4 / S + b.s.y / 2;
      if (b.p.y < low) { b.p.y = low; b.lies = true; b.r.x = b.r.z = 0; }
      heap.setMatrixAt(b.i, m4.compose(b.p, new T.Quaternion().setFromEuler(b.r), b.s));
    }
    if (any) heap.instanceMatrix.needsUpdate = true;
    for (const f of fires) { f.t += dt; f.o.material.opacity = f.power * (1 + 0.08 * sin(f.t * 6.1) + 0.05 * sin(f.t * 13.7)); if (f.power > 0.3 && f.o.parent && (f.smoke -= dt) < 0) { f.smoke = 0.3 + Math.random() * 0.5; const p = f.o.getWorldPosition(V()); p.x += (Math.random() - 0.5) * f.o.scale.x * 0.4; cloud(p, 0xe8ddd0, { size: 30, up: 0.15, sec: 1.3, thick: 0.1 }); } }
    for (const q of clouds) { if (q.t >= q.all) { q.o.visible = false; continue; } q.t += dt; const v = min(1, q.t / q.all); q.o.visible = true; q.o.position.set(q.p.x + q.side * v, q.p.y + q.up * v, q.p.z - q.up * 0.4 * v); q.o.scale.setScalar((q.size * (0.5 + v)) / S); q.o.material.opacity = q.thick * sin(v * P); }
  }
  return { start, set, play, tick, small, ctx, seen: (w) => seen.add(kindOf(w)), dispose() { heap.geometry.dispose(); heap.material.dispose(); heap.dispose(); } };
}
