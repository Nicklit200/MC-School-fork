// He saws his boards himself: a log lies on his own table, and his thumb pushes it through the round blade. A slab of bark falls, then one
// board after the other comes free, bends away and lands on the pile. How much the blade can take he hears and sees: its voice sinks, its
// teeth can be counted, the log trembles in his hand. One long deed of handiwork.js. The rules: rip.js, the wood: timber.js, the blade:
// sawblade.js, what is told to the rest of the game: crafts.js.
import * as T from "three";
import { steps } from "./chores.js";
import { clamp, ease, hard, over, span, strike, tempo, wait } from "./deeds.js";
import { frame, mesh, EU } from "./layers.js";
import { Hand, V, around } from "./palms.js";
import { dusty, sawblade } from "./sawblade.js";
import { LEN, TH, Timber, drift, mix, wipe } from "./timber.js";
import { motes } from "./worksite.js";
import { voice } from "./craftsound.js";
import { WOOD, cut, feed, hardAt, knotsOf, LONG, LOT } from "./rip.js";

const P = Math.PI, E = P / 2, { sin, cos, max, min, abs, sqrt, exp } = Math, UP = V(0, 1, 0), I = new T.Quaternion();
// So many points of the glass his thumb goes for one log. The table, the blade and its axle, and where the log begins: right before the teeth.
const SWEEP = 231, TOP = 0.885, BR = 0.4, BY = 0.87, FROM = 0.405;
// A knot is at the teeth when it is hardest: they are a little behind the edge of the table.
const BEHIND = -0.04;
// Where the pile grows, and where the slab goes over the edge.
const PILE = (n) => [-0.5 + ((n * 7) % 5) * 0.006, TOP + (n + 0.5) * TH, 0.345 + ((n * 3) % 4) * 0.004, (((n * 5) % 7) - 3) * 0.007];
const GOLD = new T.Color(1, 0.8, 0.52);
const rnd = (a, b) => a + Math.random() * (b - a);

// The light of this place: the sun stands low and to his left, where the shed is open, and falls in through boards with gaps. They are not
// seen, only their shadows are: stripes over the table and the pile, and full light where the log meets the blade.
function shine(k, F, g, big) {
  const { light } = k, set = light.set, [az, el] = big ? [78, 15] : [56, 17], A = (az * P) / 180, L = (el * P) / 180;
  light.set = (u, e = 0) => {
    const r = set(u, e + az - 96), a = A + (e * P) / 180;
    light.dir.set(sin(a) * cos(L), sin(L), cos(a) * cos(L)); light.sun.position.copy(light.sun.target.position).addScaledVector(light.dir, 26);
    // More gold than red, and enough light from everywhere: he plays outside as well.
    light.sun.color.lerp(GOLD, 0.45); light.sky.intensity *= 1.5;
    return r;
  };
  k.day(k.script.from ?? 0.55);
  if (big) return [[], null];
  // They stand to his left and behind him, he never sees them.
  const FAR = 1.9, s = V(light.dir.dot(F.u), 0, light.dir.dot(F.h)).normalize(), side = V(s.z, 0, -s.x), slats = mesh((b) => { for (const [x, w] of [[-1.5, 0.5], [-0.98, 0.15], [-0.74, 0.13], [-0.52, 0.16], [-0.27, 0.12], [-0.05, 0.1]]) b.box("plain", 0x6a5038, x, 0, 0, w, 2.4, 0.03); });
  slats.position.copy(s).multiplyScalar(FAR); slats.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(side, UP, s));
  g.add(slats);
  // Between them the light stands in the dusty air, but not on a weak device.
  return [(k.g.mild?.() ? [] : [-1.1, -0.86, -0.62, -0.35, -0.13, 0.1]).map((x) => [0.1, 2.3].map((y) => V().copy(s).multiplyScalar(FAR).addScaledVector(side, x).add(V(0, y, 0)))), V(-light.dir.dot(F.u), -light.dir.y, -light.dir.dot(F.h)).multiplyScalar(3.6)];
}

export function sawing(k, o) {
  const it = k.site.items.find((q) => q.name === "sawtable"), big = k.level > 1, F = frame(k, { item: "sawtable", free: true }), w = WOOD[o.k], g = F.group(), { thumb } = k;
  // The table is his own. The boards that lie about on it are cleared away, and a blade that turns comes in the place of the still one.
  steps(it, [], (x, y, z, s) => (z < -0.25 && y > 0.88 && s.x > 1.8) || (y > 0.88 && y < 0.95 && s.x > 0.7 && s.x < 1.2) || (abs(z) < 0.05 && y > 0.45 && y < 1.22 && abs(x) < 0.4 && s.x < 0.7) || (big && y > 1.2 && x < 0.3));
  it.used = true; k.keep.push(it);
  const [sheets, way0] = shine(k, F, g, big);
  const saw = sawblade(k, BR, big ? 0.7 : 1), air = dusty(k, 0.46, sheets, way0), { jet } = air, dust = motes(520, false), bed = mix(o.k);
  saw.mesh.position.set(0, BY, 0.0015);
  // Sawdust: a heap where it falls, less and less of it further away, and some on his glove.
  const pile = (x, z) => exp(-((x - 0.47) ** 2) / 0.016 - ((z - 0.15) ** 2) / 0.006), film = (x, z) => exp(-((x - 0.42) ** 2) / 0.12 - ((z - 0.12) ** 2) / 0.05);
  const heap = drift(bed, [-0.2, -0.28, 1.0, 0.49], [34, 22], (x, z) => min(1.6, 0.62 * film(x, z) + 1.6 * pile(x, z)), (x, z) => 0.002 + 0.042 * pile(x, z) + 0.004 * film(x, z) * (0.5 + 0.5 * sin(x * 60) * sin(z * 70)));
  heap.position.y = TOP + 0.001;
  const speck = drift(bed, [-0.046, -0.048, 0.046, 0.05], [10, 10], (x, z) => 0.62 + 0.2 * sin(x * 90 + z * 60), (x, z) => (0.0205 + z * 0.02) * max(0, 1 - abs(x / 0.05) ** 2.6) ** 0.4 + 0.0016, 3);
  // The stick he pushes with, so that no hand comes near the teeth. It begins at its mouth.
  const TILT = 0.36, stick = mesh((b) => b.frame(0, 0, 0, 0, 0, TILT, () => b.box("grain", 0xd8ac74, 0.17, -0.02, 0, 0.33, 0.04, 0.026).box("grain", 0xc0925c, 0.012, -0.045, 0, 0.03, 0.05, 0.026).box("*metal", 0x59646b, 0.045, -0.0215, 0, 0.012, 0.043, 0.029)));
  // What stands still: an iron rail behind, and a plate of steel around the blade.
  const still = mesh((b) => { b.box("*metal", 0x4a555c, 0, TOP - 0.005, -0.3, 1.92, 0.055, 0.045).box("*metal", 0x6a767d, 0, TOP + 0.05, -0.3, 1.92, 0.006, 0.05).box("*plain", 0x59646b, 0, TOP - 0.004, 0, 1.06, 0.0055, 0.15).box("plain", 0x07080a, 0, TOP - 0.004, 0, 0.84, 0.0062, 0.014); for (const x of [-0.5, 0.5]) for (const z of [-0.055, 0.055]) b.cyl("*metal", 0x9aa6ac, x, TOP + 0.001, z, 0.008, 0.0022, 8); });
  still.traverse((m) => { m.castShadow = false; });
  const wedge = mesh((b) => b.lathe("*plain", 0x8d989e, [[0.002, -0.075], [0.021, 0.03], [0, 0.03]], 0, 0, 0, 4, 0, P / 4, 0, 1.5, 0.75).box("*metal", 0xc4ced2, 0, 0.03, 0, 0.044, 0.004, 0.022));
  wedge.visible = false;
  g.add(saw.mesh, still, heap, stick, wedge, jet);
  if (air.beams) g.add(air.beams);
  k.scene.add(dust.m, speck);
  k.drops.push(() => { saw.dispose(); air.dispose(); dust.dispose(); wipe(bed); for (const l of born) l.dispose(); });
  heap.geometry.computeBoundingSphere();

  // ---------- what there is just now ----------
  // logs: the one that is sawn and those whose boards lie on the pile. piece: the slice before the blade, x: how much of it is through.
  const logs = [], view = F.view({ look: [0.17, 1.0], c: 0.02, far: 0.8, side: 0.01, eye: 1.5 });
  const at = (p) => F.at(p.x, p.y, p.z);
  let log = null, piece = 0, x = 0, turn = 0.8, spin = 20, held = false, now = null, load = 0, high = 0, lean = 0, tremble = 0, given = 0, laid = 0, gild = 0, clean = 0, rush = null;
  const flying = [], born = new Set();
  // A log of m boards, spare: one more is in it. And it is gone again.
  const grow = (m, spare, list) => { const L = new Timber(o.k, m, spare, list.map((q) => ({ ...q, off: BEHIND })), { axle: TOP - BY, reach: BR }); born.add(L); logs.push(L); g.add(L.mesh); return L; }, gone = (L) => { born.delete(L); L.dispose(); };
  // rush: while the hours fly it saws all by itself, there.
  // For the robots of the tests: what lies where just now.
  k.saw = { logs, get log() { return log; }, get piece() { return piece; }, get x() { return x; }, get turn() { return turn; }, get laid() { return laid; }, get knots() { return knots; }, get flying() { return flying.length; }, blade: saw.mesh, at };
  const X = () => FROM + LEN / 2 - x * LEN, way = (a, b, c) => V().addScaledVector(F.u, a).addScaledVector(UP, b).addScaledVector(F.h, c);
  // What comes out of the wood behind the teeth gives way, and more and more the less still holds it.
  const bow = (tooth, much) => (v) => { const s = tooth - v; return s > 0 ? 0.003 * min(1, s * 40) + much * s * s : 0; };
  // The log lies so that the next cut meets the blade.
  function lay(L = log, i = piece, u = x, { z = -L.edges[i + 1], roll = 0, much = 0, yaw = 0 } = {}) {
    const p = V(FROM + LEN / 2 - u * LEN, TOP + L.R, z), q = roll || yaw ? EU(roll, yaw, 0) : I, t = tremble;
    if (t > 0) { p.x += t * sin(k.clock() * 171); p.y += abs(t * sin(k.clock() * 233)); }
    L.bend(i, much || u > 0.01 ? bow(BR * 0.86 - p.x, much) : null);
    for (let j = i; j < L.n; j++) L.put(j, p, q, j === L.gold && j > i ? V(1, 1 + 0.13 * L.uni.gold.value.y, 1) : undefined);
  }
  // His right hand holds the stick, the stick the end of the log. pull: so far it is drawn back. When he needs that hand, it lies behind the log.
  let lying = false; const rests = () => { lying = true; stick.position.set(X() + LEN / 2 + 0.03, TOP + 0.026, -0.02); stick.rotation.z = -TILT; };
  function grip(pull = 0) {
    const m = V(X() + LEN / 2 + 0.002 + pull, TOP + max(0.05, (log?.R || 0.1) * 1.05), -0.035), a = V(cos(TILT), sin(TILT), 0);
    m.x += tremble * sin(k.clock() * 171) * 1.4; m.y += tremble * sin(k.clock() * 190) * 1.4;
    const [p, q] = around(at(m.clone().addScaledVector(a, 0.25)), way(-a.x, -a.y, 0), k.right.elbow, 1, 0.03, 0.02);
    // Where he has laid it down it lies until his hand is back.
    if (lying && k.right.p.distanceTo(p) > 0.09) rests(); else { lying = false; stick.position.copy(m); stick.rotation.z = 0; }
    k.busy(k.right); k.right.stiff = 30; k.right.aim(p, q, "fist");
  }
  // Where the blade comes out of the top of the log: that is where it throws the dust from.
  const lip = () => { const y = TOP + log.R + sqrt(max(0, log.R ** 2 - log.edges[min(log.n, piece + 1)] ** 2)); return V(sqrt(max(0.02, BR * BR - (y - BY) ** 2)), y, 0); };
  // A fan of it, away from the teeth and towards him, and a little that runs out over the table.
  const paint = new T.Color(bed.userData.uni.pale.value).lerp(new T.Color(1, 0.9, 0.7), 0.35);
  air.hue.copy(paint).multiplyScalar(0.92); jet.rotation.y = -0.32;
  let due = 0, blown = 0;
  function spray(dt, v, mouth = lip()) {
    blown = min(1, v * 2.1); jet.position.copy(mouth).add(V(-0.03, -0.02, 0.004));
    given = min(1, given + v * dt * 0.1);
    for (due += dt * (60 + 760 * v) * min(1, v * 6); due > 0; due--) {
      const low = Math.random() < 0.25, p = low ? V(BR + rnd(-0.02, 0.03), TOP + 0.012, 0.012) : mouth.clone().add(V(rnd(-0.03, 0.01), rnd(-0.01, 0.01), rnd(-0.004, 0.006))), f = 0.55 + 0.9 * min(1, v * 1.5), an = rnd(0.35, 1.25), fast = rnd(0.5, 2.1) * f, q = low ? way(rnd(0.1, 0.9) * f, rnd(0.1, 0.6), rnd(0.2, 1.1) * f) : way(cos(an) * fast, sin(an) * fast, rnd(-0.12, 0.5) * f), cloud = Math.random() < 0.09, r = at(p), hue = rnd(0.72, 1.02);
      dust.add({ x: r.x, y: r.y, z: r.z, vx: q.x, vy: q.y, vz: q.z, life: cloud ? rnd(0.5, 1.1) : rnd(0.35, 0.8), s: cloud ? 0.03 : rnd(0.0022, 0.0052), grow: cloud ? 0.16 : 0, a: cloud ? 0.085 : 0.96, r: paint.r * hue, g: paint.g * hue, b: paint.b * hue * rnd(0.8, 1), fall: cloud ? 0.5 : 5.6, drag: cloud ? 2.6 : 1.5, low: TOP + F.org.y + 0.004 });
    }
    if (Math.random() < dt * 14 * v) k.chips(at(mouth), way(0.7, 0.4, 0.8).normalize(), 1, 0.7);
  }

  const smoke = (p, n = 1, f = 1) => { for (let i = 0; i < n; i++) dust.add({ x: p.x + rnd(-0.02, 0.02), y: p.y + rnd(-0.01, 0.03), z: p.z + rnd(-0.02, 0.02), vx: rnd(-0.06, 0.12), vy: rnd(0.16, 0.42) * f, vz: rnd(-0.05, 0.08), life: rnd(0.8, 1.7), s: 0.035 * f, grow: 0.17 * f, a: rnd(0.05, 0.1), r: 0.3, g: 0.28, b: 0.27, drag: 0.7 }); };

  // ---------- his left hand ----------
  // It takes the board that comes free at its upper edge, turns it over and presses it on the pile. e: how far it is over.
  const LEFT = [Hand.turn(way(0.25, -0.4, -1), way(0.1, 1, -0.3)), Hand.turn(way(0.55, -0.12, -0.9), way(-0.1, 1, 0.15))];
  const take = (p, e, stiff = 22) => { k.busy(k.left); k.left.stiff = stiff; k.left.aim(at(p), LEFT[0].clone().slerp(LEFT[1], e), e > 0.6 ? "flat" : "claw"); };
  const away = () => { k.left.stiff = 7; k.left.aim(F.at(-0.62, 0.62, 0.95), LEFT[1], "rest"); };

  // ---------- what flies to the pile ----------
  // From where it stands to its place in the pile: it springs off, tips over to him and lies with its fresh side up. n: its place.
  function toPile(L, i, n, from) {
    const mid = (L.edges[i] + L.edges[i + 1]) / 2, [px, py, pz, yaw] = PILE(n), q1 = EU(E, yaw, 0), p1 = V(px, py, pz).sub(V(0, 0, mid).applyQuaternion(q1)), h = sqrt(max(0, L.R ** 2 - mid ** 2)), p = V(), q = new T.Quaternion();
    return { h, mid, move(u) { const e = ease(clamp((u - 0.1) / 0.78)), jump = u > 0.88 ? 0.007 * sin((u - 0.88) * 26) * (1 - u) * 8 : 0; p.lerpVectors(from, p1, e).addScaledVector(UP, 0.13 * sin(e * P) + max(0, jump)); p.z += 0.05 * sin(min(1, u * 2.2) * P); q.slerpQuaternions(I, q1, e); L.put(i, p, q); return e; }, edge: (e) => V(-0.24, h * (1 - 0.35 * e), mid).applyQuaternion(q).add(p).add(V(0, 0.022 + 0.014 * (1 - e), 0.05 * (1 - e))) };
  }
  function falls(i, scar) {
    const L = log, from = V(X(), TOP + L.R, -L.edges[i + 1]), n = laid++, F2 = toPile(L, i, n, from), tooth = BR * 0.86 - from.x; let down = false;
    k.play("craft-free", scar ? 0.7 : 1);
    if (!scar) L.uni.gleam.value.set(i, -0.7, 0.55, 0);
    flying.push({ t: 0, sec: 0.62, board: true, go(u) {
      L.bend(i, u < 0.4 ? bow(tooth, 0.13 * (1 - u * 2.5) * cos(u * 26)) : null);
      const e = F2.move(u);
      if (u < 0.94) take(F2.edge(e), e);
      if (!scar) L.uni.gleam.value.y = -0.7 + 1.5 * u;
      // A clean one is heard: every time a note higher.
      if (u > 0.86 && !down) { down = true; k.play("hand-board", 0.9); if (scar) k.play("craft-dull"); else k.play("craft-clean", 1, min(6, clean++)); k.jolt(0.16, F.h); k.puff(F.at(-0.3, PILE(n)[1], 0.36), F.h, 3, 0.7, [0.95, 0.84, 0.6]); }
    }, end() { L.uni.gleam.value.z = 0; if (flying.length < 2) away(); } });
  }
  // The slab with the bark tips over, slides along the table and is gone over its edge.
  // back: what is left of the log goes the other way.
  function slides(i, back = false) {
    const L = log, end = back ? L.n - 1 : i, from = V(X(), TOP + L.R, back ? -L.edges[i] - 0.004 : -L.edges[i + 1]), mid = (L.edges[i] + L.edges[end + 1]) / 2, q1 = EU(back ? -E : E, 0.1, 0), q2 = EU(back ? -E * 1.6 : E * 1.55, 0.3, -0.3), flat = V(back ? -0.45 : -0.5, TOP + abs(L.edges[i] - L.edges[end + 1]) / 2 + 0.004, back ? -0.36 : 0.33).sub(V(0, 0, mid).applyQuaternion(q1)), off = V(back ? -1.3 : -0.86, 0.1, back ? -0.8 : 0.98), tooth = BR * 0.86 - from.x, p = V(), q = new T.Quaternion(); let hit = false;
    k.play("craft-free", 0.8);
    flying.push({ t: 0, sec: 0.95, go(u) {
      L.bend(i, u < 0.25 && !back ? bow(tooth, 0.15 * (1 - u * 4)) : null);
      const e = ease(clamp(u / 0.42)), s = hard(clamp((u - 0.42) / 0.58));
      p.lerpVectors(from, flat, e).addScaledVector(UP, 0.05 * sin(e * P)).lerp(off, s); q.slerpQuaternions(I, q1, e).slerp(q2, s);
      if (e >= 1 && !hit) { hit = true; k.play("hand-wood", 0.9); }
      for (let j = i; j <= end; j++) L.put(j, p, q);
    }, end() { for (let j = i; j <= end; j++) L.hide(j); if (!back) k.play("hand-heavy", 0.35); } });
  }

  // ---------- a log comes ----------
  // m: boards of it, spare: one more could be won. It rolls on from his side of the table, and what lay on the pile is carried away.
  function* comes(m, spare) {
    const old = logs.splice(0); knots = o.knots || knotsOf(o.k, Math.random);
    log = grow(m, spare, knots);
    piece = 0; x = 0; turn = max(turn, 0.8); clean = 0; let down = false;
    const far = 0.86; k.play("craft-roll");
    yield* over(0.62, (u) => {
      const e = u < 0.8 ? 1.0 - (1 - u / 0.8) ** 1.7 : 1, s = far * (1 - e) + (u > 0.8 ? 0.012 * sin((u - 0.8) * 5 * P) : 0);
      lay(log, 0, 0, { z: -log.edges[1] + s, roll: s / log.R, yaw: 0.62 * max(0, s) });
      for (const l of old) l.mesh.position.set(-1.5 * ease(clamp(u * 1.6)), 0, 0.12 * u);
      if (u > 0.8 && !down) { down = true; k.play("craft-log"); k.jolt(0.75, F.h, 0.4); for (const d of [0.5, 0.75, 1]) k.puff(F.at(d, TOP + 0.01, 0.05), F.h, 1, 0.9, [0.42, 0.32, 0.22]); }
      k.busy(k.right); k.right.stiff = 26; stick.visible = false;
      k.right.aim(F.at(0.98, TOP + log.R * 1.3 + 0.03, -log.edges[1] + s + log.R + 0.045), Hand.turn(way(-0.35, 0.75, -0.55), way(0.2, 0.55, 0.8)), "flat");
    });
    old.forEach(gone);
    laid = 0; stick.visible = true; lay();
  }
  let knots = [];

  // ---------- one cut ----------
  // The log goes with his thumb wherever that lies, as fast as the blade can take it. q: the cut, see rip.js.
  let jams = 0;
  function* pass(q) {
    // Maple closes on the blade in every board. The bark comes off without that, or it would be one blow more than fun.
    const pinch = w.pinch && piece ? w.pinch[0] + Math.random() * (w.pinch[1] - w.pinch[0]) : 9, a = [k.W * 0.82, k.H * 0.78]; let was = 0, shut = pinch, mark = "", since = 0, wide = -1;
    now = q; q.turn = turn;
    for (;;) {
      const dt = yield;
      if (thumb.hit) was = thumb.x;
      const move = thumb.down ? (was - thumb.x) / SWEEP : 0; was = thumb.x;
      const done = feed(q, dt, move, thumb.down), near = max(...[0, 0.03, 0.06].map((v) => hardAt(w, q.knots, min(LONG, q.x + v)))) / w.hard, pace = (0.62 / w.hard ** 0.9) / (1 + 0.55 * (near - 1));
      turn = q.turn; x = q.x; high = -X();
      // What he does to the wood stays on it, where he did it: the first and the last notch, one torn place, a burn from here to there.
      if (q.stuck) { if (mark !== "stuck") { mark = "stuck"; since = high; } log.scar(piece + 1, mark, since, high); }
      else if (q.scar && mark !== "stuck") { if (!mark) { mark = q.scar; since = high - (mark === "burnt" ? 0.09 : 0); } if (q.slow > 0) wide = high; log.scar(piece + 1, mark, since, mark === "burnt" ? wide : since); }
      load += (clamp((q.hard - 1) * 0.55 * min(1, q.v * 5) + max(0, 0.62 - turn) * 2.6) - load) * min(1, dt * 14);
      tremble = 0.0032 * load; lean += (span(near, 1.25, 2.8) - lean) * min(1, dt * 5);
      k.stand(V().copy(view.p).lerp(view.at, 0.055 * lean), view.at, 6);
      if (load > 0.35 && Math.random() < dt * 22) k.jolt(0.1 * load, F.u, 0.3);
      const free = 0.03 + 0.075 * x * x + 0.09 * span(x, 0.84, 1) ** 2;
      lay(log, piece, x, { much: free + (wedge.visible ? 0.02 : 0) });
      grip(-0.006 * load);
      if (wedge.visible) wedge.position.x = X() + wedge.userData.x;
      // The board that will be free in a moment is waited for.
      if (piece && x > 0.86) take(V(X() - LEN / 2 + 0.19, TOP + log.R + sqrt(max(0, log.R ** 2 - log.edges[piece] ** 2)) + 0.034, 0.075 + free * 0.45), 0, 12);
      // Where a good thumb is a ninth of a second later.
      k.want = { how: "swipe", path: [a, [a[0] - SWEEP * 0.98, a[1]]], next: q.jam > 0 ? [thumb.down ? thumb.x : a[0], thumb.down ? thumb.y : a[1]] : thumb.down ? [thumb.x - (pace * SWEEP) / 9, thumb.y] : a };
      if (q.v > 0.03) spray(dt, q.v);
      const mouth = lip();
      // Whoever goes on forcing it is told why it stands, once in every go.
      if (q.stuck && ++jams === 2) k.line("Тише, пила вязнет");
      if (q.stuck) { k.play("craft-stuck"); k.jolt(1, F.u, 1); k.halt(0.05); saw.stain(); smoke(at(mouth), 12); k.burst(at(mouth), way(0.6, 0.8, 0.4), 12, "hot", 1); }
      if (q.jam > 0 && Math.random() < dt * 26) smoke(at(mouth), 1, 0.8);
      if (q.slow > 0.15 && Math.random() < dt * 34) smoke(at(mouth), 1, 0.8);
      if (q.turn < 0.52 && thumb.down && Math.random() < dt * 60 * (0.6 - q.turn) * 6) k.burst(at(mouth), way(0.7, 0.5, 0.5), 1, "hot", 0.7);
      if (x > shut) { shut = 9; yield* pinched(q); was = thumb.x; }
      if (done) break;
    }
    now = null; k.want = null; load = tremble = 0; wedge.visible = false;
  }
  // The wood closes on the blade, and it stands. A wedge into the cut, one blow, and it is free again.
  function* pinched(q) {
    k.want = null; now = null; held = true; turn = 0.05;
    k.play("craft-pinch"); k.jolt(0.8, F.u, 1);
    const top = lip().y, spot = V(X() - LEN / 2 + 0.15, top + 0.052, 0.012), show = (d) => { wedge.position.set(spot.x, spot.y - 0.05 * d, spot.z); };
    yield* over(0.22, (u) => { tremble = 0.004 * (1 - u); lay(log, piece, x, { much: 0.03 * (1 - ease(u)) + 0.001 }); grip(); });
    tremble = 0; wedge.visible = true; show(0);
    rests(); k.play("hand-wood", 0.4);
    if (o.talk) k.line("Вбейте клин");
    const pinch = Hand.turn(way(0.85, -0.35, -0.35), way(0.1, 0.5, 0.85));
    k.busy(k.left); k.left.stiff = 24; k.left.aim(at(spot.clone().add(V(-0.085, -0.028, 0.045))), pinch, "pinch");
    yield* strike(k, { tool: "mallet", blows: 1, beat: 0.5, at: (d) => F.at(spot.x, spot.y + 0.034 - 0.05 * d, spot.z), axis: way(-0.42, 0.16, -1), front: V(0, -1, 0), show, sound: "hand-wood", last: "craft-wedge", dull: true, spark: "wood", force: 1.5 });
    k.tool("mallet").visible = false; k.want = null;
    wedge.userData.x = spot.x - X();
    k.chips(at(spot), way(0, 0.6, 0.7), 8, 1); k.puff(at(spot), UP, 5, 0.8, [0.95, 0.84, 0.6]);
    away(); held = false; q.turn = turn = 0.7; q.u = q.x; now = q;
  }
  // Two of them are torn: the golden edge goes out, with a last glimmer along the log.
  function loses() { const L = log, z = -L.edges[piece + 1] + (L.edges[L.gold] + L.edges[L.gold + 1]) / 2, y = TOP + L.R + 1.1 * sqrt(max(0, L.R ** 2 - L.edges[L.gold] ** 2)); gild = 0; k.play("craft-lost"); for (let i = 0; i < 9; i++) k.burst(F.at(X() + (i / 8 - 0.5) * LEN * 0.96, y, z), UP, 2, "steel", 0.45); }
  // Back to the beginning, and over by the thickness of a board: the next cut waits.
  function* draws(i) {
    const L = log, a = -L.edges[i + 1], b = -(L.edges[i + 2] ?? L.edges[i + 1]);
    piece = i + 1;
    yield* over(0.36, (u) => { const e = ease(u); x = LONG * (1 - e); lay(L, piece, x, { z: a + (b - a) * e }); grip(0.03 * sin(u * P)); });
    x = 0;
  }

  // ---------- all of it ----------
  // The first picture is dark still. It shows the room, the blade comes with the second one, then the wood, then the air: so none of them has to
  // mix all the paints, and his tap is answered at once.
  let nth = 0;
  k.alive.push((t, dt) => {
    if (nth < 5) { nth++; saw.mesh.visible = nth > 1; heap.visible = nth > 2; for (const l of logs) l.mesh.visible = nth > 2; if (air.beams) air.beams.visible = nth > 3; }
    for (const q of [...flying]) { q.t += dt * tempo.of; const u = min(1, q.t / q.sec); q.go(u); if (u >= 1) { flying.splice(flying.indexOf(q), 1); q.end?.(); } }
    // Its load is seen and heard: full speed melts the teeth, in a knot they can be counted and its voice is low.
    const speed = held ? 0 : clamp(turn - 0.27 * load);
    spin += ((held ? 0 : 1.6 + 33 * speed ** 2.6) - spin) * min(1, dt * (held ? 26 : 11));
    saw.step(dt, spin, now && turn < 0.6 ? clamp((0.6 - turn) * 4) : 0);
    saw.mesh.position.x = tremble * 0.6 * sin(t * 160);
    if (rush) spray(dt, 0.9, rush);
    const v = rush ? 0.45 + 0.35 * sin(t * 30) : now && !(now.jam > 0) ? now.v : 0;
    voice("blade", held ? 0.02 : 0.3 + 0.34 * turn + 0.2 * load, speed);
    voice("cut", v > 0.02 ? clamp(0.12 + v * 1.25 + 0.3 * load) : 0, clamp(0.4 + 0.45 * v - 0.42 * load), load);
    voice("ring", held ? 0 : turn * (1 - min(1, v * 6)), turn);
    if (log) { const q = log.uni.gold.value; q.z = t; q.y += (gild - q.y) * min(1, dt * 7); }
    bed.userData.uni.cover.value = given;
    speck.position.copy(k.right.p); speck.quaternion.copy(k.right.q); speck.visible = given > 0.06 && nth > 2;
    dust.m.material.uniforms.high.value = k.light.dust.m.material.uniforms.high.value;
    dust.step(dt); air.step(t, dt, blown); blown = 0;
  });
  return {
    weight: 1, view: () => view,
    *own() {
      it.g.visible = true;
      const told = (k.log = []); let goes = 0;
      while (o.left > 0) {
        // The first log by his own hands, or as many boards of it as this wood asks for, the rest goes by itself.
        const all = min(2 * LOT, o.left), lot = min(LOT, all), own = min(lot, o.deft ? 3 : w.own), most = own > 3 ? 1 : 0, spare = lot === LOT, t0 = k.clock(), passes = [], say = (text) => { if (!goes && o.talk) k.line(text); }, mild = o.first || o.talk; let bad = 0; jams = 0;
        k.stand(view.p, view.at, 7);
        if (goes) k.line(o.words());
        log = null;
        yield* comes(lot, spare);
        gild = spare ? 1 : 0; log.gold = lot + 1; log.uni.gold.value.x = lot + 1;
        say("Толкайте бревно");
        for (let j = 0; j <= own; j++) {
          const q = cut(o.k, knots, mild, o.brief), t1 = k.clock();
          yield* pass(q);
          passes.push([+(k.clock() - t1).toFixed(2), q.scar]);
          // What is through is his at once.
          if (j) { o.piece(); if (q.scar) bad++; falls(j, q.scar); } else slides(0);
          if (gild && bad > most) loses();
          if (!j) say(o.k === "birchplank" ? "Не останавливайтесь" : knots.length ? "На сучке потише" : "");
          yield* draws(j);
        }
        const gift = spare && bad <= most;
        if (gift && own === lot) {
          k.play("craft-gold"); gild = 1; if (o.talk) k.line("Хватит ещё на доску");
          yield* pass(cut(o.k, knots, mild, o.brief)); o.gift(); gild = 0.35; falls(lot + 1, ""); yield* draws(lot + 1);
        }
        told.push({ lot, take: all, own, passes, gift, all: +(k.clock() - t0).toFixed(1) });
        yield* rest(all, lot, own, gift);
        if (bad <= most) o.clean?.();
        o.went(); goes++;
      }
      // The last board lies, he sees it for a moment.
      while (flying.some((q) => q.board)) yield;
      yield* wait(0.45);
    },
  };
  // What he does not saw himself: the hours fly, and the boards with them.
  function* rest(all, lot, own, gift) {
    const more = lot > own, twice = all > lot, from = own + 1, last = lot + (gift && more ? 1 : 0);
    if (!more) { slides(piece, true); if (!twice) return; }
    // All of it is his before it is shown.
    for (let j = 0; j < all - own; j++) o.piece();
    for (let j = (gift && more ? 1 : 0) + (gift && all === 2 * LOT ? 1 : 0); j > 0; j--) o.gift();
    while (flying.some((q) => q.board)) yield;
    gild = 0; k.line("Дальше сам"); away();
    const list = [], add = (L, i, end) => {
      const n = laid++, fly = toPile(L, i, n, V(FROM - LEN / 2, TOP + L.R, -L.edges[i + 1])), rest2 = V(0, TOP + L.R); let over2 = false;
      list.push({ at: F.at(n % 2 ? 0.75 : -0.35, TOP + 0.16, 0.12), go(u) {
        if (over2) return;
        if (u < 0.5) return lay(L, i, ease(u * 2));
        // The board to the pile, what is left of the log back to the beginning.
        const r = (u - 0.5) * 2; L.bend(i, null); fly.move(0.2 + 0.8 * r);
        for (let j = i + 1; j < L.n; j++) if (i < end) L.put(j, rest2.set(FROM + LEN / 2 - LEN * (1 - r), TOP + L.R, -L.edges[i + 1] - r * (L.edges[i + 2] - L.edges[i + 1])), I); else L.hide(j);
        over2 = u >= 1;
      } });
    };
    if (more) for (let i = from; i <= last; i++) add(log, i, last);
    if (twice) {
      const m = all - LOT, spare = gift && m === LOT, L = grow(m, spare, knotsOf(o.k, Math.random));
      for (let i = 1; i <= m + (spare ? 1 : 0); i++) add(L, i, m + (spare ? 1 : 0));
    }
    rush = lip(); held = false; turn = 1; stick.visible = false; piece = log.n;
    yield* k.lapse(list, { sec: 1.6, tool: null, hour2: k.script.from, view: { p: V().copy(view.p).addScaledVector(F.h, 0.12), at: V().copy(view.at).addScaledVector(F.u, -0.1) } });
    rush = null; stick.visible = true;
  }
}
