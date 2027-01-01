// Motorcycle and car in the large picture, node by node, see nodes.js and rig.js. Along the lower edge there is a small round sign for each
// node, the one that is nearest to its end first. A tap on one of them, or on its place on the vehicle, and he stands before it: now his
// inventory shows what fits this node, see rigbag.js. He pulls a kind of things out of it, the node glows like gold and draws them in like a
// magnet, and all he has of them fly in, one after the other, and with every click the node grows a little out of its pale shape, see
// grow.js. One button puts on everything he has brought home.
// The stage, the light, his eye and the end of it belong to rigview.js, which lends them here as t.
import * as T from "three";
import { ITEMS } from "./data.js";
import { own } from "./cycle.js";
import { glyph } from "./icons.js";
import { item } from "./models.js";
import { growth } from "./grow.js";
import { nodesOf } from "./nodes.js";
import { createBag } from "./rigbag.js";
import { GHOST, forged, pale } from "./rigkit.js";
import { BIG, RIG, aim, bar, bigs, fill, fillBig, fits, full, good, into, isIn, kindsOf, lacks, made, nameOf, next, nodeOf, order, percent, ready, readyOf, share, size, whence, within } from "./rig.js";

const { min, max, sin, cos, hypot, PI: P } = Math, V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), out = (u) => 1 - (1 - u) ** 3, soft = (u) => u * u * (3 - 2 * u);
// However many there are, all of them are in after so many seconds. So long is each of them on its way, and so large is it on the glass.
const ALL = 0.8, STEP = 0.085, FLIGHT = 0.36, WIDE = 34, clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
// So near on the glass a node draws in what he holds, large ones from farther away, and so much farther it lets go again.
const NEAR = 60, FAR = 120, LOOSE = 1.45;
// The pale shape of the node he stands before, the golden one of where his things belong, and that of all the others meanwhile. What flashes
// when a node is complete.
const CLEAR = pale(1.5), HOT = pale(1.5, 1), FAINT = pale(0.4);
const FLASH = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2, uniforms: { a: { value: 0 } }, vertexShader: "varying float f; void main() { vec4 q = modelViewMatrix * vec4(position, 1.); f = pow(1. - abs(dot(normalize(normalMatrix * normal), normalize(-q.xyz))), 1.4); gl_Position = projectionMatrix * q; }", fragmentShader: "uniform float a; varying float f; void main() { gl_FragColor = vec4(vec3(1., .82, .46) * (.35 + f * 1.1) * a, 1.); }" });
const seen = new Set();

export function createNodes(t) {
  // COUNT: so many pieces it takes in all.
  const { g, k, kit, body, cam, el, line, look, play } = t, COUNT = nodesOf(k).reduce((a, { id }) => a + size(k, id), 0), { s } = g, $ = (q) => el.querySelector(q), signs = $(".signs"), all = $(".all"), where = $("header small");
  // focus: the node he stands before, or nothing. row: the nodes as their signs stand there: as long as he looks at them nothing changes
  // places. glows: the nodes where the thing belongs that he has in his hand.
  let focus = null, row = order(s, k), flights = [], rush = null, glows = [], after = 0, asked = "", clock = 0;

  // ---------- what stands there ----------
  const nodes = kit.nodes.map((spec) => {
    const q = { ...spec, spot: V(...spec.at), g: new T.Group(), real: new T.Group(), ghost: new T.Group(), inner: spec.hidden ? new T.Group() : null, turns: [], grown: null, shown: share(s, k, spec.id), flash: 0, shine: null };
    for (const { at = [0, 0, 0], batch, spin } of spec.bits) { const h = new T.Group(); h.position.set(...at); h.add(forged(batch)); q.real.add(h); if (spin) q.turns.push(h); }
    q.real.updateMatrixWorld(true);
    const twin = (m, to, of) => { const o = new T.Mesh(m.geometry, of); o.matrixAutoUpdate = false; o.matrix.copy(m.matrixWorld); o.matrixWorldNeedsUpdate = true; o.userData.lent = true; o.renderOrder = 4; to.add(o); };
    // The same shape once more as pale light: it borrows the drawing. What disappears inside the car shines through the metal.
    q.real.traverse((m) => { if (m.isMesh) { twin(m, q.ghost, GHOST); if (q.inner) twin(m, q.inner, kit.within()); } });
    q.g.add(q.real, q.ghost);
    if (q.inner) q.g.add(q.inner);
    body.add(q.g);
    { const b = new T.Box3(); for (const m of q.ghost.children) { m.geometry.computeBoundingBox(); b.union(m.geometry.boundingBox.clone().applyMatrix4(m.matrix)); } q.wide = b.getSize(V()).length() * 0.6; }
    grow(q, q.shown);
    return q;
  });
  const of = (id) => nodes.find((q) => q.id === id);
  // So much of it is there now.
  function grow(q, u) {
    q.shown = u;
    if (u > 0 && u < 1 && !q.grown) { q.grown = growth(q.real, q); q.grown.meshes.forEach((v, i) => { q.ghost.children[i].geometry = v.pale; }); }
    q.grown?.set(u);
    q.real.visible = u > 0; q.ghost.visible = u < 1;
    if (q.inner) q.inner.visible = u > 0;
  }
  // Which of the pale shapes shines: the one he stands before. What stands in his way becomes glass for so long.
  function tint() {
    for (const q of nodes) { const glass = !!focus?.clear?.includes(q.id) && !focus.hidden; if (glass !== !!q.glass) { q.glass = glass; if (glass) { q.grown?.set(0); q.real.visible = false; q.ghost.visible = true; } else grow(q, q.shown); } }
    for (const q of nodes) { const hot = glows.includes(q); for (const m of q.ghost.children) { m.material = q.hidden ? kit.veil(q, hot) : hot ? HOT : !focus && !glows.length ? GHOST : q === focus ? CLEAR : FAINT; m.renderOrder = hot ? 5 : 4; } }
  }
  const glow = (list = []) => { glows = list; tint(); t.beacons(list.map((q) => [q.spot, clamp(q.wide * 0.45, 0.25, 1.1)])); };

  // ---------- his inventory and the signs ----------
  const again = (e, name) => { if (e) { e.classList.remove(name); void e.offsetWidth; e.classList.add(name); } }, sign = (key) => signs.querySelector('[data-key="' + key + '"]');
  const bag = createBag({
    s, el, art: g.art, play, state: (p) => good(s, k, p, focus?.id), kinds: () => kindsOf(k, focus?.id), tap: pick, lift, drop,
    miss(h) { play("drop", 0.5); line(h.why || "Поднесите к светящемуся месту", 2.4); },
    end(h) { for (const v of h.lot) back(v.p, v.o); if (glows === h.to) glow(); if (!focus) t.hold(0.3); },
    aim(p) { const [q] = takers(p); return q ? glass(q) : null; }, point(p) { if (!bag.hand && !bag.picked) glow(p ? takers(p).slice(0, 1) : []); }, free: () => t.phase() === "work" && !flights.length && !rush && t.still(),
  });
  const card = (key, cls, pic, u, say) => '<button data-r="tile" data-key="' + key + '" class="' + cls + '" style="--u:' + u + '%" aria-label="' + say + '">' + pic + (say.includes(" из ") ? "<b>" + say.split(": ").at(-1).replace(" из ", "/") + "</b>" : "") + "</button>", stage = (n, all, has) => (n >= all ? "full" : n ? "half" : has ? "own" : "none");
  // So many pieces he has for a node.
  const has = (id) => Object.keys(nodeOf(k, id).need).reduce((a, p) => a + max(0, fits(s, k, id, p)), 0) + (bigs(s, k, id).length ? 1 : 0);
  function tray() {
    const list = [];
    if (!focus) for (const id of row) {
      const u = isIn(s, k, id) ? 100 : percent(s, k, id);
      list.push(card(id, "node " + stage(u, 100, has(id)) + (has(id) && u < 100 ? " lit" : ""), g.art("node-" + k + "-" + id), u, nameOf(k, id) + ": " + u + "%"));
    } else {
      const { id } = focus, { need } = nodeOf(k, id);
      list.push('<button data-r="back" class="back" aria-label="Все узлы">' + glyph("next") + "<b>" + nameOf(k, id) + "</b></button>");
      for (const p of Object.keys(need)) { const n = into(s, k, id, p); list.push(card(p, stage(n, need[p], fits(s, k, id, p) > 0) + (asked === p ? " on" : ""), g.art(p), Math.round((n / need[p]) * 100), ITEMS[p].name + ": " + n + " из " + need[p])); }
    }
    signs.innerHTML = list.join("");
    all.hidden = !!bar(s, k) || !(focus ? has(focus.id) : next(s, k));
    bag.draw();
    head();
  }
  // The head line, and below it where the next missing thing is found: of the tile he has touched, else of what he is after.
  function head() {
    $("header h1").innerHTML = RIG[k].name + " <em></em>";
    sum();
    const id = focus?.id || aim(s, k), miss = id ? lacks(s, k, id) : [], p = miss.some(([v]) => v === asked) ? asked : miss[0]?.[0];
    where.textContent = p ? whence(k, p) : "";
    t.pin();
  }
  // What is still in the air is not on it yet: the number climbs with every click.
  function sum() { const n = percent(s, k), up = flights.reduce((a, f) => a + f.w, 0); $("header em").textContent = (up ? min(n, Math.max(0, Math.floor((share(s, k) - up) * 100))) : n) + "%"; }
  // Only the numbers change while things are on their way.
  function count(q, p) {
    const e = !focus ? sign(q.id) : q === focus ? sign(p) : null, u = !e ? 0 : !focus ? q.shown : (into(s, k, q.id, p) - flights.filter((f) => f.q === q && f.p === p && !f.in).length) / nodeOf(k, q.id).need[p];
    if (!e) return;
    e.style.setProperty("--u", u * 100 + "%");
    if (focus) { const need = nodeOf(k, q.id).need[p]; e.querySelector("b").textContent = Math.round(u * need) + "/" + need; }
    e.classList.remove("own", "none", "half", "full"); e.classList.add(stage(u, 1, true));
  }

  // ---------- small things in the air ----------
  // Each kind is drawn once, as large as one unit, and all that fly are copies of it.
  const models = new Map();
  function model(p) {
    let q = models.get(p);
    if (!q) {
      const root = new T.Group(), m = item(p).mesh(root), box = new T.Box3().setFromObject(root, true), l = box.getSize(V());
      m.position.sub(box.getCenter(V()));
      root.traverse((o) => { o.castShadow = false; });
      const wrap = new T.Group(); wrap.add(root); root.scale.setScalar(1 / max(l.x, l.y, l.z, 1e-3)); models.set(p, (q = { wrap, free: [] }));
    }
    const o = q.free.pop() || q.wrap.clone(true);
    o.visible = true;
    t.scene.add(o);
    return o;
  }
  const back = (p, o) => { o.removeFromParent(); models.get(p).free.push(o); };
  // So far from his eye is what hangs before this node, however close he looks at it.
  const before = (q) => min(1.5, cam.position.distanceTo(body.localToWorld(here.copy(q.spot))) * 0.72);
  // How large a thing is that takes up so many pixels at this distance.
  const across = (px, far) => (px * far * 2 * Math.tan((cam.fov * P) / 360)) / innerHeight;
  const from = (p) => { const c = bag.cells.find((v) => v.p === p); return c ? bag.middle(c) : [bag.edge / 2, innerHeight / 2]; }, goal = V(), here = V();
  // One piece for a node is on its way. at: where it comes from on the glass, u: how far the node is once it is there.
  // w: so much of the whole vehicle it is.
  function send(q, p, u, wait, at, px = WIDE, w = 1 / COUNT) { flights.push({ q, p, u, w, t: -wait, at, px, o: null, turn: Math.random() * 6, far: 0.9 + Math.random() * 0.6, in: false }); }
  function fly(f, dt) {
    f.t += dt;
    if (f.t < 0) return;
    const { q } = f, u = min(1, f.t / FLIGHT), w = soft(u);
    if (!f.o) { f.o = model(f.p); f.at ||= from(f.p); }
    q.grown ? q.grown.at(f.u, goal) : goal.copy(q.spot);
    body.updateWorldMatrix(true, false);
    body.localToWorld(goal);
    const a = t.inside(...f.at, before(q)), far = here.lerpVectors(a, goal, w).distanceTo(cam.position);
    here.y += sin(u * P) * across(46 * f.far, far);
    f.o.position.copy(here);
    f.o.rotation.set(f.turn + u * 5, f.turn * 2 + u * 7, 0);
    f.o.scale.setScalar(across(f.px * (u < 0.18 ? 0.4 + (u / 0.18) * 0.6 : 1 - 0.5 * w), far));
    if (u >= 1) land(f);
  }
  let rang = -1;
  function land(f) {
    const { q, p } = f;
    f.in = true;
    if (f.o) back(p, f.o);
    if (f.u > q.shown) grow(q, f.u);
    q.grown ? q.grown.at(f.u, goal) : goal.copy(q.spot);
    body.updateWorldMatrix(true, false);
    t.sparks(body.localToWorld(goal), 2, 0.5);
    t.kick(-0.05, 0.03 * (Math.random() - 0.5));
    // A small click for each of them, higher and higher, but never so many at once that it is only noise.
    if (clock - rang > 0.034) { rang = clock; play("rig-tick", 0.8, f.u); }
    count(q, p);
    flights.splice(flights.indexOf(f), 1);
    sum();
    if (!flights.some((v) => v.q === q)) arrived(q);
  }
  // Everything that was on its way to this node is there.
  function arrived(q) {
    kit.seated?.();
    if (isIn(s, k, q.id)) {
      grow(q, 1);
      q.flash = 1;
      const last = t.phase() === "last";
      play("rig-ready", last ? 0.7 : 1);
      try { navigator.vibrate?.(16); } catch { /* Not everywhere. */ }
      body.updateWorldMatrix(true, false);
      t.sparks(body.localToWorld(goal.copy(q.spot)), 26, 1.3);
      t.puff(goal, 7, 1);
      t.kick(-0.7, 0.4 * (Math.random() < 0.5 ? -1 : 1));
      if (q.lamp) t.lit(0.5);
      line(readyOf(k, q.id), 2);
      after = last ? 0.75 : 1.25;
    } else after = 0.35;
    tray();
  }

  // ---------- he puts something on ----------
  const pictures = (n) => min(STEP, ALL / max(1, n));
  // What he has done stands in his book at once, whatever happens to the picture. lot: [[thing, how many, from where]] that have gone in.
  // at: where his finger has let go of them, and so many of them he had in his hand: the others follow out of their cell.
  function away(q, lot, was, at, held = 0) {
    const n = lot.reduce((a, [, m]) => a + m, 0), end = share(s, k, q.id), step = pictures(n);
    let i = 0;
    // It has to be taken apart before the first piece comes: later it would be seen.
    if (!q.grown && n) { q.grown = growth(q.real, q); q.grown.meshes.forEach((v, j) => { q.ghost.children[j].geometry = v.pale; }); grow(q, q.shown); }
    for (const [p, m, cell] of lot) for (let j = 0; j < m; j++) { i++; send(q, p, i === n ? end : was + ((end - was) * i) / n, i * step, at && i <= held ? at : cell); }
    play("rig-take", 0.7);
    kit.prepare?.();
    after = 1e9;
    told(q);
  }
  // It stands in his book: with the last node it is his at once, also if the page went away now.
  function told(q) { if (isIn(s, k, q.id)) { if (full(s, k)) { t.last(); g.finish(k); } g.learned?.(k); } g.save(); bag.draw(); }
  // All he has of one thing, or of everything this node takes: first out of the cell he has reached into.
  function pour(q, kinds, at = null, cell = null, held = 0) {
    if (t.phase() !== "work") return false;
    const was = share(s, k, q.id), lot = kinds.map((p) => { const o = bag.cells.find((c) => c.p === p && c.n > 0 && c.id !== (held ? cell?.id : "")), side = o ? bag.middle(o) : from(p); return [p, fill(s, k, q.id, p, Infinity, cell?.where), side]; }).filter(([, n]) => n);
    if (!lot.length) return false;
    away(q, lot, was, at, held);
    return true;
  }
  // A whole big thing: the node is complete at once, or a good deal further, and what was in it is his again.
  function hoist(q, p, at = null, cell = null) {
    if (t.phase() !== "work") return false;
    const was = share(s, k, q.id), side = from(p);
    let spare = 0, n = 0;
    while (n < BIG[k][q.id][p]) { const got = fillBig(s, k, q.id, p, cell?.where); if (!got) break; n++; spare += Object.values(got).reduce((a, m) => a + m, 0); }
    if (!n) return false;
    const u = share(s, k, q.id), c = of("carb"), more = c && c !== q && isIn(s, k, "carb") && c.shown < 1 ? c : null;
    if (u > was) for (let i = 0; i < n; i++) send(q, p, was + ((u - was) * (i + 1)) / n, i * 0.16, i || !at ? side : at, 84, ((u - was) * size(k, q.id)) / COUNT / n);
    if (more) grow(more, 1);
    if (!q.grown && u < 1) grow(q, q.shown);
    play("rig-take", 0.8); play("rig-fly", 0.7);
    kit.prepare?.();
    after = 1e9;
    told(q);
    if (spare) t.later(1.5, () => line("Лишние детали вернулись на склад", 2.4));
    return true;
  }
  const isBig = (q, p) => !!BIG[k][q.id]?.[p];
  // This thing into this node, from where his finger has let go of it, or out of its cell.
  const use = (q, p, at = null, cell = null, held = 0) => (isBig(q, p) ? hoist(q, p, at, cell) : pour(q, [p], at, cell, held));
  // He touches the sign of a kind of parts: so many of it are in, or where it is to be had.
  function ask(p) {
    const q = focus, n = into(s, k, q.id, p), need = nodeOf(k, q.id).need[p], why = bar(s, k) || (n >= need || fits(s, k, q.id, p) > 0 ? "" : whence(k, p)), c = bag.cells.find((v) => v.p === p && v.n > 0);
    asked = p;
    bag.pick("");
    for (const e of signs.children) e.classList.toggle("on", e.dataset.key === p);
    if (why) { play("desk-no", 0.6); again(sign(p), "no"); } else { play("click"); if (c && n < need) { bag.reveal(c); bag.bump(c); } }
    line(why || ITEMS[p].name + ": " + n + " из " + need, why ? 3.4 : 2, why && !bar(s, k) && made(p) ? p : "");
    head();
  }
  // Where this thing belongs: the node he stands before, or every one that can take it, the one that is nearest to its end first.
  const takers = (p) => (bar(s, k) ? [] : (focus ? [focus] : order(s, k).map(of)).filter((q) => !isIn(s, k, q.id) && (fits(s, k, q.id, p) > 0 || bigs(s, k, q.id).includes(p))));
  // A plain touch of a cell: the thing rises in it, and where it belongs it glows. A touch of that place, and there it goes.
  function pick(c) {
    const { p } = c, why = bar(s, k), to = takers(p), twice = bag.picked?.id === c.id;
    if (t.phase() !== "work" || rush) return;
    if (!to.length) { play("desk-no", 0.5); bag.shake(c); return line(good(s, k, p, focus?.id) && why ? why : ITEMS[p].name + ": сюда не подходит", why ? 3 : 1.8); }
    bag.pick(c.id);
    glow(to);
    play("rig-near", 0.7);
    if (!focus) { const q = to[0]; look(q.see[0], q.see[1], 1 + (q.see[2] - 1) * 0.4, q.at, 4.6); t.hold(1e9); }
    if (twice) { const [x, y, r] = glass(to[0]); t.ring(x, y, r); line("Коснитесь светящегося места", 2.4); } else if (!seen.has("pick")) { seen.add("pick"); line("Тяните на светящееся место", 2.8); }
  }
  // Everything he has: node after node, first whatever becomes complete with it.
  function everything() {
    if (t.phase() !== "work" || rush || bar(s, k)) return;
    play("click");
    if (focus) return void whole(focus);
    bag.pick("");
    glow();
    rush = { wait: 0 };
    all.hidden = true;
  }
  function whole(q, at = null) {
    const [big] = bigs(s, k, q.id).filter((p) => own(s, p) >= BIG[k][q.id][p] || p === "plan" || !Object.keys(nodeOf(k, q.id).need).some((v) => fits(s, k, q.id, v) > 0));
    return big ? hoist(q, big, at) : pour(q, Object.keys(nodeOf(k, q.id).need), at);
  }
  function hurry() {
    const step = t.phase() === "work" ? next(s, k) : null, q = step && of(step.id);
    if (!q || !whole(q)) { rush = null; after = 0.45; row = order(s, k); return bag.lay(), tray(); }
    look(q.see[0], q.see[1], 1 + (q.see[2] - 1) * 0.55, q.at, 6);
    again(sign(q.id), "bump");
  }

  // ---------- he goes to a node and back ----------
  function go(id, fast = 4.6) {
    const q = of(id);
    if (!q || t.phase() !== "work" || rush) return;
    bag.end(); bag.pick("");
    focus = q; asked = "";
    play("rig-near", 0.7);
    look(...q.see, q.at, fast);
    t.hold(1e9);
    after = 0;
    glow(); bag.lay(); tray();
    const why = bar(s, k);
    if (why) line(why, 3.4);
    else if (!seen.has("pull") && ready(s, k).includes(id)) { seen.add("pull"); line("Тяните детали на место", 2.6); }
  }
  function home() {
    if (focus) play("click");
    bag.end(); bag.pick("");
    focus = null; asked = "";
    row = order(s, k);
    look(kit.see[0], kit.see[1], 1, null, 3.6);
    glow(); bag.lay(); tray();
  }
  // Which node lies under his finger. A finger is wide: what lies close to it counts as well.
  const ray = new T.Raycaster(), RIM = [[0, 0], [13, 0], [-13, 0], [0, 13], [0, -13], [20, 14], [-20, 14], [20, -14], [-20, -14]];
  function under(x, y) {
    for (const [dx, dy] of RIM) {
      ray.setFromCamera(new T.Vector2(((x + dx) / innerWidth) * 2 - 1, 1 - ((y + dy) / innerHeight) * 2), cam);
      let best = null, near = 1e9;
      for (const q of nodes) for (const v of [q.real, q.ghost]) if (v.visible) { const [hit] = ray.intersectObject(v, true); if (hit && hit.distance < near) { near = hit.distance; best = q; } }
      if (best) return best;
    }
    const close = nodes.map((q) => { const [a, b] = t.pixels(body.localToWorld(here.copy(q.spot))); return [hypot(a - x, b - y), q]; }).sort((a, b) => a[0] - b[0])[0];
    return close[0] < 34 ? close[1] : null;
  }

  // ---------- things on his finger ----------
  // Its place on the glass, and how near is near enough.
  function glass(q) { body.updateWorldMatrix(true, false); const p = body.localToWorld(here.copy(q.spot)), [x, y] = t.pixels(p); return [x, y, clamp((q.wide / across(1, cam.position.distanceTo(p))) * 0.34, NEAR, FAR)]; }
  // A handful of what he has pulled out hangs a little above his finger, or the one big thing.
  function lift(c) {
    const { p } = c, to = takers(p);
    if (!to.length || rush || t.phase() !== "work") return null;
    const big = isBig(to[0], p), n = min(c.where === "home" || !big ? within(s, c.where, p) : 1, big ? BIG[k][to[0].id][p] : max(...to.map((q) => fits(s, k, q.id, p)))), lot = Array.from({ length: big ? 1 : min(n, 5) }, (_, i, all = big ? 1 : min(n, 5)) => ({ p, o: model(p), a: (i / all) * 2 * P + 0.5, r: all > 1 ? 15 + (i % 2) * 4 : 0 }));
    t.hush();
    glow(to);
    if (!focus) { const q = to[0]; if (to.length < 2) look(q.see[0], q.see[1], 1 + (q.see[2] - 1) * 0.5, q.at, 5); t.hold(1e9); }
    play("rig-take", 0.7);
    return { n, lot, to, big, size: big ? 92 : 62, lift: big ? 52 : 40, flat: 60, near: 0, at: null };
  }
  function hang(h, dt) {
    // The one of its places that is nearest to what he holds has it.
    const all = h.back ? [] : h.to.map((q) => { const [x, y, R] = glass(q); return { q, x, y, R, gap: min(hypot(h.x - x, h.y - y), hypot(h.fx - x, h.fy - y)) }; }).sort((a, b) => a.gap - b.gap), m = all[0], held = h.snap && all.find((v) => v.q === h.at);
    const best = held && held.gap < held.R * LOOSE && held.gap < m.gap + 26 ? held : m && m.gap < m.R && (h.snap || t.still()) ? m : null;
    if (best && (!h.snap || h.at !== best.q)) { h.at = best.q; play("rig-snap"); t.ring(best.x, best.y, best.R); } else if (!best && h.snap) play("rig-loose", 0.5);
    h.snap = !!best;
    h.near += ((best ? 1 : 0) - h.near) * (1 - Math.exp(-dt * 14));
    const far = before(h.at || h.to[0]), grown = h.px / h.size, px = (h.big ? 92 : 30) * grown;
    t.inside(h.x, h.y, far, goal);
    t.shade(goal, across(h.px, far) * 2.2, (1 - h.near) * h.out);
    if (h.at) { const [x, y] = glass(h.at); h.x += (x - h.x) * h.near; h.y += (y - h.y) * h.near; }
    for (const v of h.lot) {
      const a = v.a + h.t * 0.7, r = v.r * grown * (1 - h.near * 0.35);
      t.inside(h.x + cos(a) * r, h.y + sin(a) * r, far, v.o.position);
      v.o.rotation.set(0.5 + v.a, v.a * 2 + h.t * 1.4, 0);
      v.o.scale.setScalar(across(px, far));
      v.o.visible = h.out > 0;
    }
  }
  function drop(h) {
    let q = h.snap ? h.at : null;
    if (!q) { const near = h.to.map((v) => { const [x, y, R] = glass(v); return [min(hypot(h.x - x, h.y - y), hypot(h.fx - x, h.fy - y)) - R, v]; }).sort((a, b) => a[0] - b[0])[0]; if (near?.[0] < 0) q = near[1]; }
    if (!q) return false;
    if (!use(q, h.p, [h.x, h.y], h.cell, h.n)) { h.why = bar(s, k); return false; }
    for (const v of h.lot) back(v.p, v.o);
    glow();
    return true;
  }

  // ---------- what rigview.js asks of it ----------
  tint();
  bag.lay();
  // Whose lamp is on already shines.
  if (nodes.some((q) => q.lamp && q.shown >= 1)) t.later(0, () => t.lit(0.4));
  return {
    nodes, bag, tray, go, home, everything, under, whole,
    get focus() { return focus?.id || ""; }, get busy() { return !!flights.length || !!rush || after > 1; }, get row() { return row; }, get thumb() { return null; },
    // For a robot: where on the glass this thing, or this node, belongs now, and how near is near enough.
    place(key) { const q = of(key) || takers(key)[0]; return q ? glass(q) : null; },
    press(b) { const { r, key } = b.dataset; if (r === "back") home(); else if (r === "all") everything(); else if (r === "tile" && !rush) { if (focus) ask(key); else go(key); } },
    // All he has of it at once, for the keys and for a robot.
    tap(p) { const q = takers(p)[0]; if (rush) return; if (of(p) && !focus) return go(p); if (!q) return focus && nodeOf(k, focus.id).need[p] ? ask(p) : undefined; bag.end(); bag.pick(""); glow(); use(q, p, null, bag.cells.find((c) => c.p === p && c.n > 0)); },
    // For whoever has no finger for it: the first touch of a cell shows the place, the second one puts it there.
    touch(id) { const c = bag.cells.find((v) => v.id === id && v.n > 0); if (!c) return; if (bag.picked?.id === id) this.tap(c.p); else pick(c); },
    off(e) { return bag.off(e); },
    // His eye goes back to all of it.
    calm() { if (!bag.hand && !bag.picked && glows.length) glow(); },
    // A plain tap on the glass: whatever is in the air is there at once. What he has touched in his inventory goes to its place. Else it is the
    // node he has touched, and beside all of them he goes back again.
    glass(x, y) {
      if (flights.length) { for (const f of [...flights]) { f.t = max(f.t, FLIGHT); f.at ||= [x, y]; } return; }
      if (rush || t.phase() !== "work") return;
      const c = bag.picked, q = under(x, y), to = c ? takers(c.p) : [];
      if (c) {
        const near = to.includes(q) ? q : to.find((v) => { const [X, Y, R] = glass(v); return hypot(x - X, y - Y) < R * 1.1; });
        if (near) { const [X, Y, R] = glass(near); bag.pick(""); glow(); t.ring(X, Y, R); return void use(near, c.p, null, c); }
      }
      if (q && q !== focus) go(q.id); else if (!q && focus) home(); else if (!q && c) { bag.pick(""); glow(); t.hold(0.2); }
    },
    enter() { if (focus || next(s, k)) everything(); },
    start() { const why = bar(s, k); if (why) line(why, 3.4); else if (!seen.has("turn")) { seen.add("turn"); line("Выберите узел или тяните деталь", 3.2); } },
    turn(far) { for (const q of nodes) for (const h of q.turns) h.rotation.x = -far / 0.4; },
    step(dt) {
      clock += dt;
      CLEAR.uniforms.k.value = 1.35 + 0.3 * sin(clock * 3.6);
      HOT.uniforms.k.value = 1.28 + 0.42 * sin(clock * 5) ** 2;
      for (const f of [...flights]) fly(f, dt);
      bag.step(dt);
      if (bag.hand) hang(bag.hand, dt);
      for (const q of nodes) if (q.flash > 0) {
        if (!q.shine) { q.shine = new T.Group(); q.real.traverse((m) => { if (m.isMesh) { const o = new T.Mesh(m.geometry, FLASH); o.matrixAutoUpdate = false; o.matrix.copy(q.g.matrixWorld).invert().multiply(m.matrixWorld); o.userData.lent = true; o.renderOrder = 6; q.shine.add(o); } }); q.g.add(q.shine); }
        q.flash = max(0, q.flash - dt / 0.8);
        FLASH.uniforms.a.value = q.flash ** 1.6;
        if (!q.flash) { q.shine.removeFromParent(); q.shine = null; }
      }
      // What comes after a node is as far as it gets for now: the next one, all of them again, or the great moment.
      if (after > 0 && after < 1e8 && !flights.length && (after -= dt) <= 0) {
        after = 0;
        if (t.phase() === "last") { focus = null; tint(); return t.through(); }
        if (bag.hand) after = 0.3;
        else if (focus && isIn(s, k, focus.id)) home();
        else if (!focus && !rush && !bag.picked) { row = order(s, k); tray(); t.hold(0.4); }
      }
      if (rush && !flights.length && after < 0.75) hurry();
    },
    dispose() { for (const { wrap } of models.values()) wrap.traverse((m) => m.isMesh && m.geometry.dispose()); for (const q of nodes) q.g.traverse((m) => { if (m.isMesh && !m.userData.lent) m.geometry.dispose(); }); },
  };
}
