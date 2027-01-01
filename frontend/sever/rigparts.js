// The bicycle in the large picture, part by part. He pulls a part out of his inventory, see rigbag.js, and it hangs above his finger as it
// is, while his eye goes round until its place is well to be seen. Near the place, which glows like gold, the part is drawn in like by a magnet
// and lies in line with it: he lets go and it goes home, every part in its own way, the wheel into the fork, the chain over both rings, the
// tape around the tube. Or he pushes it home himself, as his thumb did before. Let go anywhere else it flies back into its cell.
// Nothing is taken from him before it is in its place, and then it stands in his book at once. The rules: rig.js. How the parts look and
// from where they come: rigbike.js, how it leans: rigrest.js. The light and his eye belong to rigview.js, which lends them here as t.
import * as T from "three";
import { ITEMS } from "./data.js";
import { WORD, full, good, have, list, lot, made, needs, no, on as onIt, progress, put, ready, spot, within } from "./rig.js";
import { createBag } from "./rigbag.js";
import { GHOST, Shop, pale } from "./rigkit.js";
import { UP } from "./mounts.js";

const { min, max, sin, cos, hypot, abs, exp, random, PI: P } = Math, V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), soft = (u) => u * u * (3 - 2 * u), out = (u) => 1 - (1 - u) ** 3, hard = (u) => u * u, clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
// How long his thumb pushes or holds, and when something that nobody brings in goes in by itself.
const PUSH = 42, HOLD = 0.85, ALONE = 3.4;
// So far from its place, in metres, a part hangs at the magnet, so long it is on the last bit of its way, and so long after it comes the
// next one of the same kind. So near on the glass the magnet takes hold of it, and so much farther it lets go.
const GAP = 0.09, WAY = { frame: 0.3, wheel: 0.3, chain: 1.1, bar: 0.32, seat: 0.3, pedal: 0.8, wood: 0.36, nut: 0.42, tape: 0.3, iron: 0.34 }, NEXT = { nut: 0.4, tape: 0.34, iron: 0.62 }, NEAR = 60, FAR = 125, LOOSE = 1.45;
// The place for what he has in his hand, and everything else that is missing meanwhile.
const HOT = pale(1.5, 1), FAINT = pale(0.36);
// What only the sun sees: it throws its shadow and is not drawn itself.
const UNSEEN = new T.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
// The roll of tape is a little larger than life, so that one sees it run around the tube.
const BIGGER = 1.35;
// How a part is turned in his painted picture, see rigicons.js: so it comes out of its cell. [to the side, towards him].
const POSE = { bikeframe: [P / 2 - 0.3, 0.12], wheel: [P / 2 - 0.5, 0.1], bikebar: [0.42, 0.34], bikeseat: [P / 2 + 0.55, 0.3], pedals: [0.42, 0.62], carrier: [P / 2 + 0.7, 0.3], chain: [P / 2 - 0.3, 0.4], ingot: [P / 2 - 0.5, 0.3], bolts: [0.5, 0.4], tape: [0.66, 0.16] };
// The painted picture of these is another thing than what it becomes: it stays small.
const FLAT = { ingot: 58, bolts: 52, tape: 52, chain: 70 };
const seen = new Set();

export function createPieces(t) {
  const { g, k, kit, body, cam, el, line, look, play, lean } = t, { s } = g, many = list(k), $ = (q) => el.querySelector(q), signs = $(".signs"), hint = $(".hint");
  // lights: the places that glow. last: what he has put on last. clock: for everything that breathes.
  // batch: what he has put on together goes one after the other, and his eye follows only the latest of them.
  let lights = [], last = null, clock = 0, shown = "", batch = 0;

  // ---------- what stands there ----------
  // Whatever turns with the front wheel hangs on that, everything else on the frame.
  const root = (q) => (q.turns ? lean.front : body);
  const tally = {};
  const pieces = kit.pieces.map((spec, i) => {
    const n = (tally[spec.k] = (tally[spec.k] || 0) + 1), q = { ...spec, i, n, g: new T.Group(), real: new T.Group(), ghost: new T.Group(), job: null, hand: false, m: 0, vel: 0, lean: 0, tint: GHOST };
    q.local = V(...spec.at);
    q.in = onIt(s, k, spec.k) >= n;
    const far = hypot(...(q.from ||= [0, 0.3, 0]));
    // So far on its way it is at the magnet, from 0, where it comes from, to 1, where it belongs.
    q.near = 1 - min(0.5, GAP / far);
    if (spec.chain) { const c = kit.chain(); q.chain = c; q.real.add(c.g); c.g.position.copy(q.local).negate(); }
    else for (const draw of spec.halves || [spec.draw]) { const h = new T.Group(), b = new Shop(); draw(b); b.mesh(h, { cast: !spec.small }); if (!spec.halves && !spec.local) h.position.copy(q.local).negate(); q.real.add(h); }
    // The same shape once more as pale light. It borrows the drawing, so it costs nothing but its picture.
    const pale2 = (m, at) => { const o = m.isInstancedMesh ? Object.assign(new T.InstancedMesh(m.geometry, GHOST, m.count), { instanceMatrix: m.instanceMatrix, frustumCulled: false }) : new T.Mesh(m.geometry, GHOST); o.userData.lent = true; o.renderOrder = 4; at.add(o); return o; };
    q.real.traverse((m) => { if (!m.isMesh) return; m.updateWorldMatrix(true, false); const o = pale2(m, q.ghost); o.matrixAutoUpdate = false; o.matrix.copy(m.matrixWorld); o.matrixWorldNeedsUpdate = true; });
    // What of it turns with the handlebar: the fork.
    if (spec.fork) {
      const b = new Shop(), forks = [q.real, q.ghost].map((to) => { const at = new T.Group(), turn = new T.Group(); at.position.copy(q.local).negate(); at.add(turn); to.add(at); lean.turning.push(turn); return turn; });
      spec.fork(b);
      b.mesh(forks[0], { cast: true });
      forks[0].traverse((m) => m.isMesh && pale2(m, forks[1]));
    }
    if (spec.shade) { const b = new Shop(), h = new T.Group(); spec.shade(b); b.mesh(h); h.traverse((m) => { if (m.isMesh) { m.material = UNSEEN; m.receiveShadow = false; } }); q.real.add(h); }
    q.g.add(q.real);
    for (const o of [q.g, q.ghost]) { o.position.copy(q.local); root(q).add(o); }
    return q;
  });
  // The pale shape stays until the thing itself is there.
  function dress(q) { q.real.visible = q.in || !!q.job || q.hand; q.ghost.visible = !q.in || (!!q.job && q.job.way !== "sit"); }
  for (const q of pieces) dress(q);
  const of = (p) => pieces.filter((q) => q.k === p);
  // The places that are filled with the next pull of this thing, as long as he has enough of it.
  const places = (p) => { const n = onIt(s, k, p), m = spot(s, k, p), h = have(s, k, p); return of(p).filter((q) => q.n > n && q.n <= n + (h ? min(m, h) : m)); };
  function glow(list = []) {
    lights = list;
    for (const q of pieces) { const m = !list.length ? GHOST : list.includes(q) ? HOT : FAINT; if (q.tint === m) continue; q.tint = m; q.ghost.traverse((o) => { if (o.isMesh) { o.material = m; o.renderOrder = m === HOT ? 5 : 4; } }); }
    // A warm light at the place itself: a nut behind a bag or a chain before its spokes would be seen by nobody.
    t.beacons(list.map((q) => [q.local, clamp(q.big * 1.1, 0.3, 0.9), root(q)]));
  }
  // What is on it, as far as it changes how it leans: with every such part it finds another rest.
  const has = () => { const n = (p) => pieces.filter((q) => q.k === p && q.in && (!q.job || q.job.way === "sit")).length; return { wheel: n("wheel"), bar: n("bikebar"), seat: n("bikeseat"), carrier: n("carrier") }; };
  lean.set(has(), true);
  // The rolls he winds from: one in his hand, and one that may still be busy with what he has put on before. They are drawn once.
  const rolls = [];
  let reel = null;
  function roll(q) {
    let r = rolls.find((v) => !v.userData.busy);
    if (!r) {
      if (!reel) {
        const b = new Shop();
        b.turned("tape", 0x2f7cc4, [[0.02, -0.011], [0.0325, -0.012], [0.0345, -0.009], [0.0345, 0.009], [0.0325, 0.012], [0.02, 0.011]].reverse(), [0, 0, 0], 30).turned("plain", 0xd0b485, [[0.0165, -0.0125], [0.0205, -0.0125], [0.0205, 0.0125], [0.0165, 0.0125], [0.0165, -0.0125]].reverse(), [0, 0, 0], 24);
        reel = b.mesh();
      }
      rolls.push((r = new T.Group()));
      r.add(reel.clone(true));
    }
    root(q).add(r);
    r.userData.busy = true;
    r.visible = false;
    return r;
  }
  const done = (r) => { if (r) r.userData.busy = r.visible = false; };

  // ---------- his inventory and the signs ----------
  const bag = createBag({
    s, el, art: g.art, play, state: (p) => good(s, k, p), kinds: () => many, tap: pick, lift, drop: let2,
    miss(h) { play("drop", 0.5); line(h.why || "Поднесите к светящемуся месту", 2.4); },
    end(h) { for (const q of h.set) { q.hand = false; q.m = 0; still(q); dress(q); } done(h.roll); if (lights === h.set0) glow(); hint.hidden = true; t.hold(0.25); },
    aim(p) { const [q] = places(p); return q ? glass(q) : null; }, point(p) { if (!bag.hand && !bag.picked) glow(p ? places(p) : []); }, free: () => t.phase() === "work" && !pieces.some((q) => q.job) && t.still(),
  });
  function tray() {
    $("header small").textContent = progress(s, k);
    t.pin();
    bag.draw();
    signs.innerHTML = many.map((p) => { const n = onIt(s, k, p), all = needs(k)[p]; return '<button data-r="sign" data-p="' + p + '" class="' + (n >= all ? "full" : n ? "half" : have(s, k, p) ? "own" : "none") + (shown === p ? " on" : "") + '" style="--u:' + Math.round((n / all) * 100) + '%" aria-label="' + ITEMS[p].name + ": " + n + " из " + all + '">' + g.art(p) + "</button>"; }).join("");
  }
  const sign = (p) => signs.querySelector('[data-p="' + p + '"]'), again = (e, name) => { if (e) { e.classList.remove(name); void e.offsetWidth; e.classList.add(name); } };
  // Which sign is meant just now.
  const mark = (p = "") => { shown = p; for (const e of signs.children) e.classList.toggle("on", e.dataset.p === p); };
  // Something else has to be there first: he sees in which cell that lies, if he has it.
  function before(why) { const p = many.find((q) => why === "Сначала " + WORD[q].toLowerCase()), c = p && bag.of(p); if (!c) return; mark(p); bag.reveal(c); bag.bump(c); }
  // He touches a sign: there it belongs, and this is what it is called, or where it is to be had.
  function ask(p) {
    const all = needs(k)[p], n = onIt(s, k, p), list = n >= all ? [] : places(p), q = list[0] || of(p).at(-1), c = bag.of(p), why = n >= all ? "" : no(s, k, p), lack = why && !c;
    hurry();
    bag.pick("");
    glow(list);
    look(...q.see, q.at, 5, root(q));
    t.hold(lack ? 3.6 : 2.6);
    mark(p);
    if (!lack) play("click"); else { play("desk-no", 0.6); again(sign(p), "no"); }
    if (c) { bag.reveal(c); bag.bump(c); }
    if (why && c) before(why);
    line(why || ITEMS[p].name + (all > 1 ? ": " + n + " из " + all : ""), lack ? 3.6 : 2, lack && made(p) && !why.startsWith("Сначала") ? p : "");
  }
  // A plain touch of a cell puts nothing on: the thing rises in its cell and its place glows. A touch of that place, and there it goes.
  function pick(c) {
    const { p } = c, state = good(s, k, p), twice = bag.picked?.id === c.id;
    if (t.phase() !== "work") return;
    if (state !== "fit") { const why = state && no(s, k, p); play("desk-no", 0.5); bag.shake(c); if (why) before(why); return line(why || ITEMS[p].name + ": сюда не подходит", why ? 3 : 1.8); }
    hurry();
    bag.pick(c.id);
    const list = places(p), q = list[0];
    glow(list);
    mark(p);
    look(...q.see, q.at, 5, root(q));
    t.hold(1e9);
    play("rig-near", 0.7);
    if (twice) { const [x, y, r] = glass(q); t.ring(x, y, r); line("Коснитесь светящегося места", 2.4); } else if (!seen.has("pick")) { seen.add("pick"); line("Тяните на светящееся место", 2.8); }
  }

  // ---------- where things are ----------
  const qb = new T.Quaternion(), qi = new T.Quaternion(), qh = new T.Quaternion(), q0 = new T.Quaternion(), qt = new T.Quaternion(), e0 = new T.Euler(), pa = V(), pb = V(), v = V(), v2 = V(), vd = V(), vs = V(), qo = new T.Quaternion();
  // How many metres so many pixels are, so far from his eye.
  const across = (px, far) => (px * far * 2 * Math.tan((cam.fov * P) / 360)) / innerHeight;
  const world = (q, to = V()) => root(q).localToWorld(to.copy(q.local));
  // So far it is on its way: where it is then, on the bicycle.
  const from = (q, w, to) => to.copy(q.local).add(v2.set(...q.from).multiplyScalar(1 - w));
  // Its place on the glass, and how near to it the magnet takes hold: of big things from farther away.
  function glass(q) { root(q).updateWorldMatrix(true, false); const p = world(q, v), [x, y] = t.pixels(p); return [x, y, clamp((q.big / across(1, cam.position.distanceTo(p))) * 0.4, NEAR, FAR)]; }
  const still = (q) => { q.g.position.copy(q.local); q.g.quaternion.identity(); q.g.scale.setScalar(1); q.real.rotation.x = q.angle || 0; if (q.crank) halves(q, 1); };
  const halves = (q, w) => q.real.children.forEach((h, i) => { h.position.x = (i ? 1 : -1) * (1 - w) * 0.3; });
  // Where it is in the world, though it hangs on the bicycle. lie(): and how it would lie there.
  const lie = (q, to) => { const r = root(q); r.updateWorldMatrix(true, false); r.matrixWorld.decompose(vd, to, vs); return to; };
  function put3(o, p, a, k0) { o.position.copy(p); o.parent.worldToLocal(o.position); o.parent.matrixWorld.decompose(vd, qt, vs); o.quaternion.copy(qt.invert()).multiply(a); o.scale.setScalar(k0); }
  // What belongs to it while it comes in: pedals and nuts turn on their thread, the chain runs, the tape is wound on.
  function works(q, w) {
    if (q.crank) { q.real.rotation.x = (1 - w) * 24; halves(q, w); }
    if (q.nut) q.real.rotation.x = -(1 - w) * 26 * q.nut;
    if (q.chain) runs(q, (w - q.near) * 40);
  }
  function runs(q, far) {
    const a = (-far * 0.0254) / 0.094, c = pieces.find((o) => o.crank);
    q.chain.run(far); q.chain.front.rotation.x = a; q.chain.back.rotation.x = (-far * 0.0254) / 0.041;
    if (c.in && !c.job) c.real.rotation.x = c.angle = a;
  }
  // So much of the tape is around its tube.
  function wind(q, u) { q.real.traverse((m) => { if (m.isMesh) { const all = m.geometry.index?.count ?? m.geometry.attributes.position.count; m.geometry.setDrawRange(0, u >= 1 ? Infinity : Math.ceil(u * 5) * Math.floor(all / 5)); } }); }
  const tube = { a: V(), b: V(), d: V(), x: V(1, 0, 0), n: V(), m: V() };
  // The roll beside the tube, so far along it and so far around it.
  function reeled(q, u, w) {
    const [a, c, r] = q.wind, { d, n, m } = tube;
    d.set(...c).sub(tube.a.set(...a)).normalize();
    n.set(0, 1, 0).cross(d); if (n.lengthSq() < 0.01) n.set(1, 0, 0); n.normalize(); m.copy(d).cross(n);
    const R = r + 0.034 * BIGGER;
    pb.set(...a).lerp(tube.b.set(...c), u).addScaledVector(n, cos(w) * R).addScaledVector(m, sin(w) * R);
    qi.setFromUnitVectors(tube.x, d);
    return pb;
  }

  // ---------- on his finger ----------
  // How it is turned in its painted picture, and how large and where its middle is then: so the one turns into the other without a jump.
  // In his windows every picture is taken from a little above and from the side, see icon() in game.js.
  const ABOVE = new T.Quaternion().setFromEuler(new T.Euler(0.42, 0.5, 0)), qp = new T.Quaternion();
  const poseOf = (p) => qp.copy(ABOVE).multiply(q0.setFromEuler(e0.set(POSE[p]?.[1] ?? 0.2, POSE[p]?.[0] ?? 0, 0, "XYZ")));
  function measure(q) {
    if (q.mid) return;
    const r = new T.Group(), b = new T.Box3();
    r.quaternion.copy(poseOf(q.k));
    r.add(q.real);
    r.updateMatrixWorld(true);
    b.setFromObject(r, true);
    q.g.add(q.real);
    const size = b.getSize(V());
    q.wide = max(size.x, size.y); q.mid = b.getCenter(V()).applyQuaternion(r.quaternion.invert());
  }
  function lift(c) {
    if (t.phase() !== "work") return null;
    const { p } = c, n = min(lot(s, k, p), within(s, c.where, p)), list = places(p), set = list.slice(0, n), q = set[0];
    if (!q) return null;
    hurry();
    t.hush();
    for (const o of set) { measure(o); o.hand = true; o.m = 0; dress(o); }
    glow(list);
    mark(p);
    look(...q.see, q.at, 5, root(q));
    t.hold(1e9);
    play("rig-take", 0.8);
    // As large as it is in its place, but never so large that it hides where it belongs. Of several each one is smaller.
    const px = (o) => o.big / across(1, t.reach(q.see[2])), one = set.length > 1 && !q.wind, size = q.wind ? 48 : one ? clamp(px(q), 30, 84) : clamp(px(q), 54, 140);
    return { n: q.wind ? n : set.length, set, set0: list, size, lift: clamp(size * 0.34 + 18, 36, 70), flat: FLAT[p] || 999, roll: q.wind ? roll(q) : null, turn: 0, u: 0, at: 0, sy: null, tick: 0 };
  }
  // The way from his finger to the magnet and home, in every picture anew: his eye goes round it meanwhile.
  function hang(h, dt) {
    const q = h.set[0], a = 1 - exp(-dt * 15);
    lie(q, qb);
    const d = cam.position.distanceTo(world(q, v)), [x, y, R] = glass(q), gap = min(hypot(h.x - x, h.y - y), hypot(h.fx - x, h.fy - y)), near = !h.back && gap < R * (h.snap ? LOOSE : 1) && (h.snap || t.still());
    h.gap = gap; h.R = R;
    if (near && !h.snap) { h.snap = true; h.u = h.at = 0; h.sy = null; play("rig-snap"); t.ring(x, y, R); } else if (!near && h.snap) { h.snap = false; hint.hidden = true; play("rig-loose", 0.5); }
    if (h.snap && thumb(h, q, dt)) return;
    // It comes out as it is painted. The nearer it is, the more it has turned into the direction in which it belongs.
    const loose = soft(clamp(h.free / 0.4, 0, 1));
    h.turn += ((h.back ? 0 : h.snap ? 1 : (1 - soft(clamp((gap - R) / 250, 0, 1))) * loose) - h.turn) * (1 - exp(-dt * (h.snap ? 16 : 4.5)));
    const far = d * 0.84, n = h.set.length, sway = loose * (1 - h.turn * 0.7);
    h.vx = (h.vx || 0) * 0.86 + ((h.x - (h.was ?? h.x)) / max(dt, 0.004)) * 0.14; h.was = h.x;
    poseOf(h.p);
    qh.copy(cam.quaternion).multiply(q0.setFromEuler(e0.set(sin(clock * 1.9) * 0.06 * sway, sin(clock * 1.3) * 0.2 * sway, clamp(h.vx * -0.0005, -0.3, 0.3) * loose, "XYZ"))).multiply(qp).slerp(qb, h.turn);
    if (q.wind) return unroll(h, q, far, a);
    // The magnet is felt a little before it has the thing: it leans over to its place.
    const pull = h.back || h.snap ? 0 : hard(clamp(2 - gap / R, 0, 1)) * 0.34, hx = h.x + (x - h.x) * pull, hy = h.y + (y - h.y) * pull;
    h.set.forEach((o, i) => {
      o.m += ((h.snap ? 1 : 0) - o.m) * a;
      const ang = (i / n) * 2 * P + clock * 0.9, r = n > 1 ? h.px * 0.5 : 0, w = q.near + (1 - q.near) * (h.u && !i ? h.u : 0.1 + 0.1 * sin(clock * 6 + i));
      t.inside(hx + cos(ang) * r, hy + sin(ang) * r * 0.8, far, pa);
      if (!i) t.shade(pa, across(h.px, far), (1 - o.m) * h.out);
      root(o).localToWorld(from(o, w, pb));
      const k0 = across(h.px, far) / o.wide, k1 = k0 + (1 - k0) * o.m;
      q0.copy(qh).slerp(lie(o, qo), o.m);
      // Its middle hangs there, not the point around which it is drawn.
      pa.sub(v2.copy(o.mid).multiplyScalar(k0).applyQuaternion(q0));
      put3(o.g, pa.lerp(pb, o.m), q0, k1);
      o.real.visible = h.out > 0;
      if (o.crank) { o.real.rotation.x = (1 - w) * 24 * o.m; halves(o, 0.9 + (w - 0.9) * o.m); } else works(o, w);
      if (o.nut && o.m < 1) o.real.rotation.x += (1 - o.m) * clock * 2;
    });
  }
  // The tape: what he has in his hand is the roll.
  function unroll(h, q, far, a) {
    q.m += ((h.snap ? 1 : 0) - q.m) * a;
    for (const o of h.set) o.real.visible = false;
    h.roll.visible = h.out > 0;
    beside(q);
    t.inside(h.x, h.y, far, pa);
    t.shade(pa, across(h.px, far), (1 - q.m) * h.out);
    qh.copy(cam.quaternion).multiply(q0.setFromEuler(e0.set(0.2, 0.7 + sin(clock * 1.3) * 0.3, 0)));
    const k0 = across(h.px, far) / 0.07;
    put3(h.roll, pa.lerp(pb, q.m), qh.slerp(qi, q.m), k0 + (BIGGER - k0) * q.m);
  }
  // The roll in the world, where it begins.
  function beside(q) { reeled(q, 0, -0.6); root(q).localToWorld(pb); qi.premultiply(qb); }
  // At the magnet his thumb can bring it home itself: he goes on pushing, or he holds still and it is screwed in.
  function thumb(h, q, dt) {
    h.at += dt;
    if (!q.how || h.set.length > 1 || h.at < 0.22) return false;
    if (q.how === "hold") { if (h.at > 0.4) { h.u = min(1, h.u + dt / HOLD); if ((h.tick -= dt) < 0) { h.tick = q.chain ? 0.17 : 0.12; play(q.chain ? "hand-chain" : "hand-notch", 0.6, h.u); } } }
    else { h.sy ??= h.fy; h.u = clamp(((h.fy - h.sy) * q.way[1] - 6) / PUSH, 0, 1); }
    if (h.at > 0.5) { if (hint.hidden) show(q); guide(q, h.u); }
    if (h.u < 1) return false;
    hint.hidden = true;
    if (fix(h)) bag.gone(); else { bag.off(); line(h.why, 3); }
    return true;
  }
  // He lets go of it. Close by is close enough, also when he was quicker than the magnet.
  function let2(h) {
    if (!h.snap) { const [x, y, R] = glass(h.set[0]); if (min(hypot(h.x - x, h.y - y), hypot(h.fx - x, h.fy - y)) > R) return false; }
    return fix(h);
  }
  // When each of them starts: one after the other, and a little later when his eye has to go a long way first.
  function starts(list) {
    let at = 0;
    return list.map((q, i) => { if (i) { const far = abs(q.see[0] - list[i - 1].see[0]) % (2 * P); at += (NEXT[q.sound] || 0.4) + (min(far, 2 * P - far) > 1.2 ? 0.3 : 0); } return at; });
  }
  // It is in its place: it stands in his book at once, and every piece of it goes the last bit of its way.
  function fix(h) {
    const list = give(h.p, h.cell.where), q = h.set[0], when = starts(list);
    if (!list.length) { h.why = no(s, k, h.p); return false; }
    hint.hidden = true;
    batch++;
    for (const o of h.set) { o.hand = false; if (!list.includes(o)) { still(o); dress(o); } }
    list.forEach((o, i) => {
      const mine = h.set.includes(o) || !!o.wind;
      o.job = { batch, i, way: "home", t: -when[i], u: i ? o.near : q.near + (1 - q.near) * h.u, late: !mine, cell: mine ? null : bag.middle(bag.of(h.p) || h.cell), p: mine ? o.g.position.clone() : null, q: o.g.quaternion.clone(), k: o.g.scale.x, roll: h.roll };
      dress(o);
    });
    last = list.at(-1);
    look(...q.see, q.at, 5, root(q));
    t.hold(1e9);
    return true;
  }
  // So many of it as belong to this spot, out of this cell and then from wherever he has more. With the last one the whole thing is his.
  function give(p, where) {
    const list = [];
    for (let n = lot(s, k, p), i; n-- > 0 && (i = put(s, k, p, where)); ) list.push(pieces.find((q) => q.k === p && q.n === i));
    if (!list.length) return list;
    for (const q of list) q.in = true;
    if (full(s, k)) { t.last(); g.finish(k); }
    g.learned?.(k);
    g.save();
    tray();
    return list;
  }
  // Without his finger: with a key, or with a second touch. hand: a part that wants to be pushed waits for his thumb, as long as it likes to.
  function send(p, where, hand) {
    const c = bag.of(p), at = c ? bag.middle(c) : [bag.edge / 2, innerHeight / 2], list = give(p, where);
    if (!list.length) return false;
    const thumbs = hand && list.length < 2 && list[0].how;
    const r = list[0].wind ? roll(list[0]) : null, when = starts(list);
    batch++;
    list.forEach((q, i) => { q.job = q.wind && i ? { batch, i, way: "home", t: -0.36 - when[i], u: q.near, roll: r } : { batch, i, roll: r, way: "fly", t: -when[i], at, how: thumbs ? q.how : "", u: 0, alone: 0, down: false, rung: false }; dress(q); });
    glow(list);
    last = list.at(-1);
    look(...list[0].see, list[0].at, list[0].small ? 6.5 : 5, root(list[0]));
    t.hold(1e9);
    play("rig-take", 0.8);
    return true;
  }
  // What still waits for his thumb goes in now.
  const hurry = () => { if (last?.job?.way === "hand" || (last?.job?.way === "fly" && last.job.how)) last.job.alone = 1e9; };
  // As it always was: one touch for the keys and for a robot. A second one brings in what hangs there.
  function tap(p) {
    if (last?.job?.how && last.job.u < 1 && (t.phase() === "last" || (last.k === p && no(s, k, p)))) return void (last.job.alone = 1e9);
    if (t.phase() !== "work") return;
    bag.end(); bag.pick("");
    if (no(s, k, p)) return ask(p);
    hurry();
    send(p, undefined, true);
  }

  // ---------- everything that is on its way ----------
  function carry(q, dt) {
    const j = q.job;
    j.t += dt;
    if (j.way === "fly") {
      if (j.t < 0) { q.real.visible = false; return; }
      if (!j.rung) { j.rung = true; play("rig-fly", q.small ? 0.35 : 0.7); if (j.i) turnTo(q); }
      q.real.visible = !q.wind;
      lie(q, qb);
      const long = q.small ? 0.36 : 0.5, u = min(1, j.t / long), w = soft(u), d = cam.position.distanceTo(world(q, v)) * 0.84;
      t.inside(...j.at, d, pa);
      poseOf(q.k); qh.copy(cam.quaternion).multiply(qp);
      const small = across(44, d) / (q.wind ? 0.07 : q.big);
      if (q.wind) { j.roll.visible = true; beside(q); put3(j.roll, pa.lerp(pb, w), qh.slerp(qi, w), small + (BIGGER - small) * w); }
      else { root(q).localToWorld(from(q, q.near, pb)); put3(q.g, pa.lerp(pb, w).add(v.set(0, sin(u * P) * 0.14, 0)), qh.slerp(qb, w), small + (1 - small) * w); works(q, q.near); }
      if (u >= 1) { j.t = 0; if (j.how) { j.way = "hand"; show(q, true); } else Object.assign(j, { way: "home", u: q.near, p: null }); }
    } else if (j.way === "hand") {
      // His thumb brings it in. Left alone for a while it finds its way by itself.
      j.alone += dt;
      if (j.how === "hold") { if (j.down) { j.u = min(1, j.u + dt / HOLD); if ((j.tick = (j.tick || 0) - dt) < 0) { j.tick = q.chain ? 0.17 : 0.12; play(q.chain ? "hand-chain" : "hand-notch", 0.6, j.u); } } else if (j.alone <= ALONE) j.u = max(0, j.u - dt * 0.8); }
      else if (!j.down && j.alone <= ALONE && j.u > 0 && j.u < 0.78) j.u = max(0, j.u - dt * 2.4);
      else if (!j.down && j.u >= 0.78) j.u = min(1, j.u + dt * 5);
      if (!j.down && j.alone > ALONE) j.u = min(1, j.u + dt * (j.alone > 1e6 ? 9 : 2.2));
      const w = q.near + (1 - q.near) * (j.how === "hold" ? soft(j.u) : j.u);
      from(q, w, q.g.position); q.g.quaternion.identity(); q.g.scale.setScalar(1);
      if (!j.down && j.u === 0) q.g.position.y += sin(clock * 3.4) * 0.006;
      works(q, w);
      guide(q, j.u);
      if (j.u >= 1) { hint.hidden = true; sit(q); }
    } else if (j.way === "home") home(q, j, dt);
    else {
      // It has just come to sit: it gives way once and swings back.
      const u = min(1, j.t / 0.36), a = exp(-u * 4) * sin(u * 3 * P);
      still(q);
      q.g.scale.setScalar(1 + a * (q.small ? 0.1 : 0.018));
      if (q.k === "carrier") q.g.rotation.x = a * 0.05;
      if (q.k === "bikeseat" || q.k === "bikebar") q.g.rotation.z = a * 0.03;
      if (u >= 1) { still(q); q.job = null; dress(q); rested(); }
    }
  }
  // The last bit, in its own way: pressed in, slid into its slot, laid over both rings and run once, screwed in, wound around.
  function home(q, j, dt) {
    if (j.t < 0) {
      // It waits in front of its place until it is its turn, or in its cell.
      q.real.visible = !j.late && !q.wind;
      if (!j.late) { mix(q, j, dt, q.near); if (q.nut) q.real.rotation.x = clock * 3; }
      return;
    }
    if (!j.begun) {
      j.begun = true;
      if (j.i) turnTo(q);
      if (j.late) { Object.assign(j, { way: "fly", t: 0, at: j.cell, how: "", rung: false }); return; }
      if (q.chain || q.crank) play(q.chain ? "hand-chain" : "hand-notch", 0.7, 0.3); else if (!q.small) play("rig-slide", 0.5);
    }
    q.real.visible = true;
    const long = WAY[q.sound] || 0.34, u = min(1, j.t / long);
    if (q.wind) {
      // The roll runs around the tube, and behind it lies the tape.
      const r = j.roll, w = j.p ? soft(min(1, j.t / 0.09)) : 1;
      if (r.parent !== root(q)) root(q).add(r);
      r.visible = true;
      wind(q, u);
      reeled(q, u, -0.6 + u * 2.6 * 2 * P);
      if (w < 1 && u < 0.3) { r.position.lerp(pb, w); r.quaternion.slerp(qi, w); } else { r.position.copy(pb); r.quaternion.copy(qi); }
      r.scale.setScalar(BIGGER);
      still(q);
    } else if (q.chain) {
      // Over both rings first, and then once around.
      const lay = min(1, u / 0.3), w = j.u + (1 - j.u) * soft(lay);
      mix(q, j, dt, w);
      runs(q, (1 - (1 - u) ** 2) * 46);
      if (lay >= 1 && !j.rung) { j.rung = true; strike(q); const o = pieces.find((w) => w.spin); if (o.in && !o.job) o.vel = max(o.vel, 7); }
    } else {
      const w = j.u + (1 - j.u) * (q.crank || q.nut ? u : hard(u));
      mix(q, j, dt, w);
      works(q, w);
      if (q.nut && random() < dt * 40) t.sparks(world(q, v), 1, 0.35);
      if (q.crank && (j.tick = (j.tick || 0) - dt) < 0) { j.tick = 0.11; play("hand-notch", 0.55, u); }
    }
    if (u >= 1) sit(q);
  }
  // Out of his hand it swings onto its way: no jump, wherever he has let go of it.
  function mix(q, j, dt, w) {
    from(q, w, pa);
    if (!j.p) { q.g.position.copy(pa); q.g.quaternion.identity(); q.g.scale.setScalar(1); return; }
    const a = soft(min(1, (j.mix = (j.mix || 0) + dt) / 0.13));
    q.g.position.copy(j.p).lerp(pa, a); q.g.quaternion.copy(j.q).slerp(qh.identity(), a); q.g.scale.setScalar(j.k + (1 - j.k) * a);
    if (a >= 1) j.p = null;
  }
  // One after the other he sees where each of them goes, as long as he has nothing else in his hand.
  const turnTo = (q) => { if ((bag.hand && !bag.hand.back) || q.job.batch !== batch) return; look(...q.see, q.at, 5, root(q)); t.hold(1e9); };
  // What one hears and feels of it.
  function strike(q) {
    const d = q.from, heavy = !q.small, p = world(q, V());
    play("rig-" + q.sound, 1);
    try { navigator.vibrate?.(heavy ? 14 : 7); } catch { /* Not everywhere. */ }
    t.sparks(p, q.wind ? 3 : heavy ? 14 : 8, heavy ? 1 : 0.6);
    if (heavy) t.puff(p, 6);
    t.kick(-(d[1] || 0) * (heavy ? 0.9 : 0.25), (heavy ? 0.5 : 0.18) * (random() < 0.5 ? -1 : 1), 0);
    // It is pushed off the wall, and falls back against it.
    lean.give(heavy ? 0.3 : 0.13);
  }
  function sit(q) {
    const j = q.job;
    if (!q.chain || !j.rung) strike(q);
    Object.assign(j, { way: "sit", t: 0 });
    q.angle = 0;
    if (q.wind) wind(q, 1);
    still(q);
    dress(q);
    lean.set(has());
    // It runs on for a while, as a wheel does.
    if (q.spin) q.vel = 11;
    if (q.lamp) t.lit(0.55);
    if (lights.includes(q)) { const rest = lights.filter((o) => o !== q); rest.length ? glow(rest) : glow(); }
    if (onIt(s, k, q.k) >= needs(k)[q.k] && !pieces.some((o) => o.k === q.k && o.job && o.job.way !== "sit")) again(sign(q.k), "bump");
    if (j.roll && !pieces.some((o) => o.job?.roll === j.roll && o.job.way !== "sit")) done(j.roll);
    if (last === q && !bag.hand && !bag.picked) { mark(); t.hold(t.phase() === "last" ? 0.3 : q.small ? 0.6 : 0.9); }
    // What it is called, unless he is told something else just now.
    if (!q.small && !q.whole && WORD[q.k] && t.phase() !== "last" && t.quiet()) line(ITEMS[q.k].name, 1.5);
  }
  function rested() { if (t.phase() === "last" && !pieces.some((o) => o.job)) t.through(); }

  // ---------- the small sign for his thumb ----------
  function show(q, say = false) { hint.hidden = false; hint.className = "hint " + q.how; hint.style.setProperty("--turn", (q.way?.[1] < 0 ? -90 : 90) + "deg"); hint.style.setProperty("--way", q.way?.[1] < 0 ? -1 : 1); const way = q.how + (q.way?.[1] < 0 ? " up" : ""); if (say && !seen.has(way)) { seen.add(way); line(q.how === "push" ? (q.way?.[1] < 0 ? "Толкните вверх" : "Прижмите вниз") : "Держите палец", 2.6); } }
  function guide(q, u) { root(q).updateWorldMatrix(true, false); const [x, y] = t.pixels(root(q).localToWorld(v2.copy(q.g.position))); hint.style.transform = "translate(" + clamp(x, bag.edge + 40, innerWidth - 60).toFixed(1) + "px," + clamp(y, 46, innerHeight - 70).toFixed(1) + "px)"; hint.style.setProperty("--u", u.toFixed(3)); }

  if (pieces.some((q) => q.lamp && q.in)) t.later(0, () => t.lit(0.4));
  bag.lay();
  return {
    pieces, bag, tray, tap, pick, ask,
    get busy() { return pieces.some((q) => q.job) || !!bag.hand; },
    // What waits for his thumb, and that what has to be pushed or held.
    get held() { return last?.job?.way === "hand" ? last.k : null; },
    get thumb() { return last?.job?.way === "hand" ? { how: last.job.how, way: last.way, job: last.job } : null; },
    // For a robot: where on the glass this thing belongs now, and how near is near enough.
    place(p) { const [q] = places(p); return q ? glass(q) : null; },
    press(b) { if (b.dataset.r === "sign") ask(b.dataset.p); },
    // For whoever has no finger for it: the first touch of a cell shows the place, the second one puts it there.
    touch(id) { const c = bag.cells.find((v) => v.id === id && v.n > 0); if (!c || t.phase() !== "work") return; if (bag.picked?.id === id) { bag.pick(""); send(c.p, c.where, true); } else pick(c); },
    // A plain tap on the glass: what hangs there goes in, and what he has touched in his inventory goes to its place.
    glass(x, y) {
      if (last?.job?.way === "hand") { last.job.alone = 1e9; return; }
      const c = bag.picked, q = c && places(c.p)[0];
      if (!q) return;
      const [X, Y, R] = glass(q), far = hypot(x - X, y - Y);
      // Beside it: he has thought better of it. Only just beside it: there it is.
      if (far > R * 2) { bag.pick(""); glow(); mark(); return t.hold(0.1); }
      if (far > R * 1.15) return t.ring(X, Y, R);
      bag.pick("");
      t.ring(X, Y, R);
      send(c.p, c.where, false);
    },
    enter() { const c = bag.picked, p = ready(s, k)[0]; if (c) this.touch(c.id); else if (p) tap(p); },
    off(e) { return bag.off(e); },
    start() {
      const can = ready(s, k);
      if (!can.length && t.phase() === "work") line(no(s, k, many.find((p) => onIt(s, k, p) < needs(k)[p])), 3.4);
      else if (!seen.has("turn")) { seen.add("turn"); line("Тяните деталь на её место", 3.2); }
    },
    // The two legs under the pedals, u: how far they are down.
    legs(u) { for (const q of pieces) if (q.legs && q.in && !q.job) q.real.rotation.x = q.angle = -UP * u; },
    // What turns when he is through: wheels and pedals, and the chain between them.
    turn(far) { for (const q of pieces) if (q.in && !q.job) { if (q.spin) q.real.rotation.x = (q.angle || 0) - far / 0.4; if (q.crank) q.real.rotation.x = (q.angle || 0) - far / 0.92; if (q.chain) { q.chain.front.rotation.x = -far / 0.92; q.chain.back.rotation.x = -far / 0.4; q.chain.run(far / ((0.92 * 0.0254) / 0.094)); } } },
    // The place he looked at fades when his eye goes back.
    calm() { if (!bag.hand && !bag.picked) { glow(); mark(); } },
    step(dt) {
      clock += dt;
      HOT.uniforms.k.value = 1.28 + 0.42 * sin(clock * 5) ** 2;
      bag.step(dt);
      if (bag.hand) hang(bag.hand, dt);
      for (const q of pieces) { if (q.job) carry(q, dt); else if (q.vel) { q.vel *= exp(-dt * 0.85); q.angle = (q.angle || 0) - q.vel * dt; q.real.rotation.x = q.angle; if (q.vel < 0.25) q.vel = 0; } }
    },
    dispose() { for (const q of pieces) q.g.traverse((m) => { if (m.isMesh && !m.userData.lent) m.geometry.dispose(); if (m.isInstancedMesh) m.dispose(); }); reel?.traverse((m) => m.isMesh && m.geometry.dispose()); },
  };
}
