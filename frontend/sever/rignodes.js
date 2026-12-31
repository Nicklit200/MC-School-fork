// Motorcycle and car in the large picture, node by node, see nodes.js and rig.js. In the tray lie the nodes, the one that is nearest to its end
// first. A tap on one of them, or on its place on the vehicle, and he stands before it: now its small parts lie there, bright whatever he has.
// He pulls a kind of them onto the node or just taps it, and all he has of it flies in, one after the other, and with every click the node
// grows a little out of its pale shape, see grow.js. One button puts on everything he has brought home.
// The stage, the light, his eye and the end of it belong to rigview.js, which lends them here as t.
import * as T from "three";
import { ITEMS } from "./data.js";
import { own } from "./cycle.js";
import { glyph } from "./icons.js";
import { item } from "./models.js";
import { growth } from "./grow.js";
import { nodesOf } from "./nodes.js";
import { GHOST, forged } from "./rigkit.js";
import { BIG, RIG, aim, bar, bigs, fill, fillBig, fits, full, into, isIn, lacks, made, nameOf, next, nodeOf, order, percent, ready, readyOf, share, size, whence } from "./rig.js";

const { min, max, sin, cos, hypot, PI: P } = Math, V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), out = (u) => 1 - (1 - u) ** 3, soft = (u) => u * u * (3 - 2 * u);
// However many there are, all of them are in after so many seconds. So long is each of them on its way, and so large is it on the glass.
const ALL = 0.8, STEP = 0.085, FLIGHT = 0.36, WIDE = 34, LIFTED = 34;
// The pale shape of the node he stands before, and that of all the others meanwhile. What flashes when a node is complete.
const like = (k) => Object.assign(GHOST.clone(), { uniforms: { t: GHOST.uniforms.t, k: { value: k } } }), HOT = like(1.5), FAINT = like(0.4);
const FLASH = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2, uniforms: { a: { value: 0 } }, vertexShader: "varying float f; void main() { vec4 q = modelViewMatrix * vec4(position, 1.); f = pow(1. - abs(dot(normalize(normalMatrix * normal), normalize(-q.xyz))), 1.4); gl_Position = projectionMatrix * q; }", fragmentShader: "uniform float a; varying float f; void main() { gl_FragColor = vec4(vec3(1., .82, .46) * (.35 + f * 1.1) * a, 1.); }" });
const seen = new Set();

export function createNodes(t) {
  // COUNT: so many pieces it takes in all.
  const { g, k, kit, body, cam, el, line, look, play } = t, COUNT = nodesOf(k).reduce((a, { id }) => a + size(k, id), 0), { s } = g, $ = (q) => el.querySelector(q), nav = $("nav"), all = $(".all"), where = $("header small");
  // focus: the node he stands before, or nothing. row: the nodes as they lie in the tray: as long as he looks at them nothing changes places.
  let focus = null, row = order(s, k), flights = [], rush = null, pull = null, after = 0, asked = "", clock = 0;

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
    for (const q of nodes) for (const m of q.ghost.children) m.material = q.hidden ? kit.veil(q) : !focus ? GHOST : q === focus ? HOT : FAINT;
  }

  // ---------- the tray ----------
  const art = (id) => g.art("node-" + k + "-" + id), tile = (key) => nav.querySelector('[data-key="' + key + '"]'), again = (e, name) => { if (e) { e.classList.remove(name); void e.offsetWidth; e.classList.add(name); } };
  const card = (key, cls, pic, low, badge = "", say = "") => '<button data-r="tile" data-key="' + key + '" class="' + cls + '" aria-label="' + say + '">' + pic + "<b>" + low + "</b>" + (badge ? "<u>" + badge + "</u>" : "") + "</button>";
  // So many pieces he has for a node.
  const has = (id) => Object.keys(nodeOf(k, id).need).reduce((a, p) => a + max(0, fits(s, k, id, p)), 0) + (bigs(s, k, id).length ? 1 : 0);
  function tray() {
    const shut = !!bar(s, k), list = [];
    if (!focus) for (const id of row) {
      const done = isIn(s, k, id), n = done ? 0 : has(id), u = done ? 100 : percent(s, k, id);
      list.push(card(id, "node " + (done ? "done" : n && !shut ? "lit" : n ? "wait" : "none"), art(id) + '<s style="--u:' + u + '%"></s>', done ? glyph("check") : u + "%", n ? "+" + n : "", nameOf(k, id) + ": " + u + "%"));
    } else {
      const { id } = focus, { need } = nodeOf(k, id);
      list.push('<button data-r="back" class="back" aria-label="Все узлы">' + art(id) + "<i>" + glyph("next") + "</i><b>" + nameOf(k, id) + "</b></button>");
      for (const p of bigs(s, k, id)) list.push(card("big:" + p, "big " + (shut ? "wait" : "lit"), g.art(p), p === "plan" ? "схема" : own(s, p) < BIG[k][id][p] ? own(s, p) + " из " + BIG[k][id][p] : "целиком", "", ITEMS[p].name));
      for (const p of Object.keys(need)) { const n = into(s, k, id, p), more = max(0, fits(s, k, id, p)); list.push(card(p, n >= need[p] ? "done" : more && !shut ? "lit" : more ? "wait" : "none", g.art(p), n >= need[p] ? glyph("check") : n + " из " + need[p], more ? "+" + more : "", ITEMS[p].name + ": " + n + " из " + need[p])); }
    }
    nav.style.setProperty("--n", list.length);
    nav.innerHTML = list.join("");
    all.hidden = shut || !(focus ? has(focus.id) : next(s, k));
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
    const e = !focus ? tile(q.id) : q === focus ? tile(p) : null;
    if (!focus) row.includes(q.id) && e && !isIn(s, k, q.id) && (e.querySelector("b").textContent = Math.floor(q.shown * 100) + "%", e.querySelector("s").style.setProperty("--u", q.shown * 100 + "%"));
    else if (e) { const all = nodeOf(k, q.id).need[p], n = into(s, k, q.id, p) - flights.filter((f) => f.q === q && f.p === p && !f.in).length; e.querySelector("b").innerHTML = n >= all ? glyph("check") : n + " из " + all; if (n >= all) e.className = "done"; }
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
  // How large a thing is that takes up so many pixels at this distance.
  const across = (px, far) => (px * far * 2 * Math.tan((cam.fov * P) / 360)) / innerHeight;
  const from = (key) => { const r = (tile(key) || nav).getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height * 0.4]; }, goal = V(), here = V();
  // One piece for a node is on its way. at: where it comes from on the glass, u: how far the node is once it is there.
  // w: so much of the whole vehicle it is.
  function send(q, p, u, wait, at, px = WIDE, w = 1 / COUNT) { flights.push({ q, p, u, w, t: -wait, at, px, o: null, turn: Math.random() * 6, far: 0.9 + Math.random() * 0.6, in: false }); }
  function fly(f, dt) {
    f.t += dt;
    if (f.t < 0) return;
    const { q } = f, u = min(1, f.t / FLIGHT), w = soft(u);
    if (!f.o) { f.o = model(f.p); f.at ||= from(focus ? f.p : q.id); }
    q.grown ? q.grown.at(f.u, goal) : goal.copy(q.spot);
    body.updateWorldMatrix(true, false);
    body.localToWorld(goal);
    const a = t.inside(...f.at, 1.5), far = here.lerpVectors(a, goal, w).distanceTo(cam.position);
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
    // As long as one node comes after the other nothing changes its place in the tray.
    if (!rush) tray();
    else { const e = tile(q.id), done = isIn(s, k, q.id); if (e) { e.className = "node " + (done ? "done" : "none"); e.querySelector("u")?.remove(); if (done) e.querySelector("b").innerHTML = glyph("check"); } }
  }

  // ---------- he puts something on ----------
  const pictures = (n) => min(STEP, ALL / max(1, n));
  // What he has done stands in his book at once, whatever happens to the picture. lot: [[thing, how many]] that have gone in.
  function away(q, lot, was, at) {
    const n = lot.reduce((a, [, m]) => a + m, 0), end = share(s, k, q.id), step = pictures(n);
    let i = 0;
    // It has to be taken apart before the first piece comes: later it would be seen.
    if (!q.grown && n) { q.grown = growth(q.real, q); q.grown.meshes.forEach((v, j) => { q.ghost.children[j].geometry = v.pale; }); grow(q, q.shown); }
    for (const [p, m] of lot) for (let j = 0; j < m; j++) { i++; send(q, p, i === n ? end : was + ((end - was) * i) / n, i * step, at || (focus ? null : from(q.id))); }
    play("rig-take", 0.7);
    kit.prepare?.();
    after = 1e9;
    told(q);
  }
  // It stands in his book: with the last node it is his at once, also if the page went away now.
  function told(q) { if (isIn(s, k, q.id)) { if (full(s, k)) { t.last(); g.finish(k); } g.learned?.(k); } g.save(); }
  // All he has of one thing, or of everything this node takes. at: where his finger has let go of it.
  function pour(q, kinds, at = null) {
    if (t.phase() !== "work") return false;
    const was = share(s, k, q.id), lot = kinds.map((p) => [p, fill(s, k, q.id, p)]).filter(([, n]) => n);
    if (!lot.length) return false;
    away(q, lot, was, at);
    return true;
  }
  // A whole big thing: the node is complete at once, or a good deal further, and what was in it is his again.
  function hoist(q, p, at = null) {
    if (t.phase() !== "work") return false;
    const was = share(s, k, q.id);
    let spare = 0, n = 0;
    while (n < BIG[k][q.id][p]) { const got = fillBig(s, k, q.id, p); if (!got) break; n++; spare += Object.values(got).reduce((a, m) => a + m, 0); }
    if (!n) return false;
    const u = share(s, k, q.id), c = of("carb"), more = c && c !== q && isIn(s, k, "carb") && c.shown < 1 ? c : null;
    if (u > was) for (let i = 0; i < n; i++) send(q, p, was + ((u - was) * (i + 1)) / n, i * 0.16, at || from(focus ? "big:" + p : q.id), 84, ((u - was) * size(k, q.id)) / COUNT / n);
    if (more) grow(more, 1);
    if (!q.grown && u < 1) grow(q, q.shown);
    play("rig-take", 0.8); play("rig-fly", 0.7);
    kit.prepare?.();
    after = 1e9;
    told(q);
    if (spare) t.later(1.5, () => line("Лишние детали вернулись на склад", 2.4));
    return true;
  }
  // The thing he has touched: on it goes, or he is told where it is to be had.
  function use(p, at = null) {
    const q = focus, why = bar(s, k), big = p.startsWith("big:") ? p.slice(4) : "";
    if (!q || t.phase() !== "work") return;
    asked = p;
    if (!why && (big ? hoist(q, big, at) : pour(q, [p], at))) return;
    if (!why && !big && into(s, k, q.id, p) >= nodeOf(k, q.id).need[p]) return line(ITEMS[p].name, 1.4);
    play("desk-no", 0.6);
    again(tile(p), "no");
    line(why || whence(k, p), 3.4, !why && made(p) ? p : "");
    head();
  }
  // Everything he has: node after node, first whatever becomes complete with it.
  function everything() {
    if (t.phase() !== "work" || rush || bar(s, k)) return;
    play("click");
    if (focus) return void whole(focus);
    rush = { wait: 0 };
    all.hidden = true;
  }
  function whole(q, at = null) {
    const [big] = bigs(s, k, q.id).filter((p) => own(s, p) >= BIG[k][q.id][p] || p === "plan" || !Object.keys(nodeOf(k, q.id).need).some((v) => fits(s, k, q.id, v) > 0));
    return big ? hoist(q, big, at) : pour(q, Object.keys(nodeOf(k, q.id).need), at);
  }
  function hurry() {
    const step = t.phase() === "work" ? next(s, k) : null, q = step && of(step.id);
    if (!q || !whole(q)) { rush = null; after = min(after, 0.5); row = order(s, k); return tray(); }
    look(q.see[0], q.see[1], 1 + (q.see[2] - 1) * 0.55, q.at, 6);
    again(tile(q.id), "bump");
  }

  // ---------- he goes to a node and back ----------
  function go(id, fast = 4.6) {
    const q = of(id);
    if (!q || t.phase() !== "work" || rush) return;
    focus = q; asked = "";
    play("rig-near", 0.7);
    look(...q.see, q.at, fast);
    t.hold(1e9);
    after = 0;
    tint(); tray();
    const why = bar(s, k);
    if (why) line(why, 3.4);
    else if (!seen.has("pull") && ready(s, k).includes(id)) { seen.add("pull"); line("Тяните детали на место", 2.6); }
  }
  function home() {
    if (focus) play("click");
    focus = null; asked = "";
    row = order(s, k);
    look(kit.see[0], kit.see[1], 1, null, 3.6);
    tint(); tray();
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
  // He may also pull a kind of parts from the tray onto the node: a handful of them hangs a little above his finger, and where he lets go they
  // fly home. Over the tray they fall back, and nothing has happened. A whole node he pulls out of the tray brings everything he has for it.
  const brim = () => nav.getBoundingClientRect().top;
  function lift() {
    const { key } = pull, q = focus || of(key), big = key.startsWith("big:"), kinds = !q || bar(s, k) ? [] : focus ? [key.replace("big:", "")] : [...bigs(s, k, q.id), ...Object.keys(nodeOf(k, q.id).need).filter((p) => fits(s, k, q.id, p) > 0)];
    const n = !focus ? kinds.length : !kinds.length ? 0 : big ? own(s, kinds[0]) : max(0, fits(s, k, q.id, kinds[0]));
    if (!n || rush) { pull.off = true; return focus ? use(key) : go(key); }
    const lot = focus ? Array.from({ length: min(n, 5) }, () => kinds[0]) : kinds.slice(0, 6);
    Object.assign(pull, { q, t: 0, big, lot: lot.map((p, i) => ({ p, o: model(p), a: (i / lot.length) * 2 * P + 0.5, r: lot.length > 1 ? 15 + (i % 2) * 4 : 0 })) });
    tile(key)?.classList.add("out");
    if (!focus) { look(q.see[0], q.see[1], 1 + (q.see[2] - 1) * 0.5, q.at, 5); t.hold(1e9); }
    play("rig-take", 0.7);
  }
  function hang(dt) {
    pull.t += dt;
    const far = 1.5, k0 = out(min(1, pull.t / 0.2)), px = pull.big ? 92 : 30;
    for (const v of pull.lot) {
      const a = v.a + pull.t * 0.7;
      v.o.position.copy(t.inside(pull.x + cos(a) * v.r * k0, pull.y - LIFTED + sin(a) * v.r * k0, far));
      v.o.rotation.set(0.5 + v.a, v.a * 2 + pull.t * 1.4, 0);
      v.o.scale.setScalar(across(px * (0.5 + 0.5 * k0), far));
    }
  }
  // no: the hand was taken away from it, by a call or by the X.
  function drop(no = false) {
    const { q, key, x, y, lot } = pull;
    pull = null;
    if (!lot) return false;
    tile(key)?.classList.remove("out");
    for (const v of lot) back(v.p, v.o);
    if (no || y > brim()) { play("drop", 0.5); if (!focus) t.hold(0.2); return true; }
    if (focus) use(key, [x, y - LIFTED]); else if (whole(q, [x, y - LIFTED])) again(tile(key), "bump");
    return true;
  }

  // ---------- what rigview.js asks of it ----------
  tint();
  return {
    nodes, tray, go, home, use, everything, under, whole,
    get focus() { return focus?.id || ""; }, get busy() { return !!flights.length || !!rush || after > 1; }, get row() { return row; },
    // What lies where his finger comes down: a tile he may pull, or nothing.
    down(e) { const b = e.target.closest?.('[data-r="tile"]'); if (!b || pull) return false; pull = { id: e.pointerId, key: b.dataset.key, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY }; return true; },
    move(e) { if (pull?.id !== e.pointerId) return false; pull.x = e.clientX; pull.y = e.clientY; if (!pull.lot && !pull.off && pull.y0 - pull.y > 18) lift(); return true; },
    up(e) { if (pull?.id !== e.pointerId) return false; const { key, x0, y0, off } = pull; if (!drop() && !off && hypot(e.clientX - x0, e.clientY - y0) < 34) this.tap(key); return true; },
    off(e) { if (!pull || (e && pull.id !== e.pointerId)) return false; drop(true); return true; },
    tap(key) { if (rush) return; if (focus) use(key); else go(key); },
    // A plain tap on the glass: whatever is in the air is there at once, else the node he has touched, and beside all of them back again.
    glass(x, y) { if (flights.length) { for (const f of [...flights]) { f.t = max(f.t, FLIGHT); f.at ||= [x, y]; } return; } if (rush) return; const q = under(x, y); if (q && q !== focus) go(q.id); else if (!q && focus) home(); },
    enter() { if (focus || next(s, k)) everything(); },
    start() { const why = bar(s, k); if (why) line(why, 3.4); else if (!seen.has("turn")) { seen.add("turn"); line("Крутите пальцем, узлы внизу", 3.2); } },
    turn(far) { for (const q of nodes) for (const h of q.turns) h.rotation.x = -far / 0.4; },
    step(dt) {
      clock += dt;
      HOT.uniforms.k.value = 1.35 + 0.3 * sin(clock * 3.6);
      for (const f of [...flights]) fly(f, dt);
      if (pull?.lot) hang(dt);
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
        if (focus && isIn(s, k, focus.id)) home();
        else if (!focus && !rush) { row = order(s, k); tray(); t.hold(0.4); }
      }
      if (rush && !flights.length && after < 0.75) { after = 0; hurry(); }
    },
    dispose() { for (const { wrap } of models.values()) wrap.traverse((m) => m.isMesh && m.geometry.dispose()); for (const q of nodes) q.g.traverse((m) => { if (m.isMesh && !m.userData.lent) m.geometry.dispose(); }); },
  };
}
