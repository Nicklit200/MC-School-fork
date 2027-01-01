// What goes on at a door somebody knocks at. From outside all of them are alike: three knocks, the door trembles, dust falls, and
// nobody knows who it is. The boards come off or the bolt goes back, and then either the dead burst out before the last blow, or
// nobody is left but his things, or a living human being steps over the threshold. Who it is: knock.js, where: rooms.js, how it looks:
// bunk.js and booth.js. Somebody who comes to live with him goes on from here to den.js, moment.js and invite.js.
import * as T from "three";
import { ITEMS, SPOT, isTree } from "./data.js";
import { open as led, waits, there, heard } from "./people.js";
import { BEAT, BREATH, EAR, EMPTY, FIRST, GUESTS, HAND, OVER, SAYS, SHY, bag, knockAt, thanks } from "./knock.js";
import { BOXES, ROOMS, boxOf, boxesIn, bunk, doorAt, doorOf } from "./rooms.js";
import { belongings, boards, flames, latch, picture, rucksack, sleeper } from "./bunk.js";
import { pose } from "./models.js";
import { rest } from "./folk3d.js";
import { long } from "./bubble.js";
import { once } from "./haul.js";
import { more } from "./sound.js";

const P = Math.PI, { sin, cos, abs, hypot, max, min, atan2, floor } = Math, turned = (a) => atan2(sin(a), cos(a)), clamp = (v, a, b) => max(a, min(b, v)), ease = (u) => { const v = clamp(u, 0, 1); return v * v * (3 - 2 * v); };
const COS = cos(0.62), SIN = sin(0.62);

// Knuckles on wood and on iron, a bolt that goes back, and a door that flies out of its frame. far: 0 close by, 1 from the other end:
// then only the deep part of it is left, and the echo.
more(({ tone, hiss, growl, rnd, sfx, echo }) => ({
  tapwood(t, v, far = 0) { tone(rnd(142, 156), t, 0.11, 0.62 * v, "triangle", sfx(), 0.001, 0.62).connect(echo()); tone(rnd(78, 86), t, 0.14, 0.42 * v, "sine", sfx(), 0.002, 0.7); hiss(t, 0.035, 900, 0.5 * v * (1 - far * 0.8), { wet: 0.4 }); },
  tapiron(t, v, far = 0) { for (const [f, l, k] of [[196, 0.34, 0.24], [523, 0.28, 0.12], [1180, 0.2, 0.07 * (1 - far)]]) tone(f * rnd(0.98, 1.02), t, l, k * v, "triangle", sfx(), 0.001, 0.97).connect(echo()); tone(92, t, 0.1, 0.4 * v, "sine", sfx(), 0.002, 0.6); hiss(t, 0.04, 1500, 0.34 * v * (1 - far * 0.8), { wet: 0.4 }); },
  boltback(t) { hiss(t, 0.3, 620, 0.26, { q: 1.4, attack: 0.05, bend: 1.7 }); for (let i = 0; i < 3; i++) tone(rnd(150, 190) + i * 14, t + 0.04 + i * 0.09, 0.09, 0.05, "sawtooth", sfx(), 0.02, 1.15); tone(168, t + 0.33, 0.1, 0.24, "triangle", sfx(), 0.002, 0.55); },
  outburst(t) { tone(64, t, 0.34, 0.95, "sine", sfx(), 0.002, 0.45); hiss(t, 0.07, 1300, 1, { wet: 0.4, q: 0.5 }); hiss(t, 0.3, 380, 0.7, { type: "lowpass", wet: 0.4 }); for (let i = 0; i < 7; i++) hiss(t + 0.04 + i * 0.045 + rnd(0, 0.02), 0.04, rnd(900, 3000), 0.4); growl(t + 0.05, 128, 0.9, 0.9, 1.2); growl(t + 0.14, 92, 1.1, 0.6, 1.1); },
}));

// ---------- when the place is built ----------
// Called by createWorld() when everything else stands there. add: puts a thing into the world. Returns the doors that are knocked at, each with everything that belongs to it.
export function furnish({ s, zone, place, root, objects, spawns, add, start, edge, odd }) {
  if (!zone) return [];
  const p = Object.keys(SPOT).find((q) => SPOT[q].zone === zone && SPOT[q].box && waits(s, s.cast[q]) && there(s, q)), box = p && SPOT[p].box;
  // Somebody waits in a wagon or in a trailer, and there is none in this wood: then one stands there now.
  if (box && !boxOf(objects, p)) stand(box);
  const list = knockAt(s, zone, boxesIn(objects)), taps = [];
  function stand(t) {
    const { hw, hd } = BOXES[t], [x0, z0] = start, most = min(edge - 6, 15);
    let best = null, top = 1e9;
    for (let x = -most; x <= most; x += 1.5) for (let z = -most; z <= most; z += 1.5) for (const turn of [0, 0.35, -0.3]) {
      const d = hypot(x - x0, z - z0), c = cos(turn), n = sin(turn);
      if (d < 12) continue;
      // How much stands in its way, and in the way of whoever comes to its door. Trees and stones can go, nothing else.
      let bad = 0;
      if (place) for (let u = -hw - 0.6; u < hw + 0.7; u += 1.2) for (let v = -hd - 0.6; v < hd + 2.6; v += 1.1) if (place.hits(x + u * c + v * n, z + v * c - u * n, 0.3)) bad += 40;
      for (const o of objects) { const dx = o.x - x, dz = o.z - z, u = dx * c - dz * n, v = dx * n + dz * c; if (abs(u) < hw + 0.9 && v > -hd - 0.9 && v < hd + 3.2) bad += isTree(o.t) || o.node ? 1 : 40; }
      const worth = bad * 1.2 + abs(d - 21) * 0.12 + hypot(x, z) * 0.04;
      if (worth < top) { top = worth; best = [x, z, turn]; }
    }
    const [x, z, turn] = best, c = cos(turn), n = sin(turn);
    for (const o of [...objects]) { const dx = o.x - x, dz = o.z - z, u = dx * c - dz * n, v = dx * n + dz * c; if ((isTree(o.t) || o.node) && abs(u) < hw + 0.9 && v > -hd - 0.9 && v < hd + 3.2) { objects.splice(objects.indexOf(o), 1); o.g.removeFromParent(); } }
    add(t, x, z, turn);
  }
  for (const K of list) {
    // A wagon or a trailer that the wood has built itself has a real room behind a real door.
    const o = ROOMS[K.id] ? null : boxOf(objects, K.id), tap = ROOMS[K.id] || o?.door ? room(K, o) : o && boxed(K, o);
    if (tap) taps.push(tap);
  }
  // A place in the measures of the door: x to its right as it looks out, z out of it.
  function finish(tap) {
    const { K, x, z, turn } = tap, c = cos(turn), n = sin(turn), old = K.open && K.what !== "one";
    tap.at = (u, v) => ({ x: x + u * c + v * n, z: z + v * c - u * n, l: tap.l });
    tap.out = [n, c];
    const y = tap.base, g = (tap.things = new T.Group()), low = tap.box || tap.hut ? 0 : y;
    // In a little house of the wood his mattress, his lamp and his boxes stand already.
    if (!tap.hut) {
      const all = belongings(tap.lay, K.what, K.seed), { candle } = all.userData;
      g.add(all);
      if (candle) g.add((tap.fire = flames(candle, 0, tap.box ? 1.5 : 2.1)));
    }
    if (K.what === "left") g.add(sleeper(tap.lay.bed, 0, K.seed));
    g.visible = false;
    // The one of the five, for den.js: he is a thing at the door, and nobody runs into it.
    if (K.what === "one") {
      const o = add(K.id, x, z, turn, { who: K.who, body: new T.Group(), empty: false, open: led(s, K.who), hid: !led(s, K.who), l: tap.l, turn, base: low, step: y - low });
      Object.assign(o, { hw: 0, hd: 0, r: 0 });
      tap.person = o;
    }
    // What he has left behind lies in his bag.
    if (K.what === "left") {
      const id = zone + ":knock:" + K.id;
      if (s.taken[id] === undefined) {
        const [u, v] = tap.lay.bag, at = tap.world(u, v), body = picture((b) => rucksack(b), K.seed);
        tap.pouch = add("pouch", at.x, at.z, turn + 0.5, { body, lift: y, l: tap.l, id, name: "Рюкзак", loot: s.rests[id] || full(once(s, odd, (not) => bag(zone, Math.random, not))), hid: !old, skip: Infinity });
        body.scale.setScalar(1.15);
        // Into a box he only reaches from its door.
        if (tap.box) Object.assign(tap.pouch, tap.at(0, 0.05));
      }
    }
    // Those who have burst out and have not fallen yet, after a new start of the page.
    if (K.what === "dead" && K.open) K.team.forEach((kind, i) => { const q = tap.at((i - 1) * 0.5, tap.box ? 0.9 : -0.9); spawns.push({ kind, x: q.x, z: q.z, l: tap.l, id: "knock:" + K.id + ":" + i, guard: true }); });
    return tap;
  }
  // hut: the mark of a little house in the wood. Outside of it is no room.
  function room(K, hut) {
    const spec = ROOMS[K.id], d = hut ? place && doorAt(place.doors, hut) : place?.doors.find((q) => q.id === spec.door), R = d && (hut ? d.a || d.b : [d.a, d.b].find((q) => q?.name === spec.room));
    if (!R) return null;
    // Out of the room, whichever way the door was drawn.
    const mx = (R.r[0] + R.r[2]) / 2 - d.x, mz = (R.r[1] + R.r[3]) / 2 - d.z, turn = mx * sin(d.turn) + mz * cos(d.turn) < 0 ? d.turn : d.turn + P;
    // All rooms one gets to only through this door: where somebody has lived nobody else walks about.
    const behind = new Set([R]), W = place.W;
    for (const q of behind) if (behind.size < 7) { for (const v of q.next) behind.add(v); for (const e of q.doors) if (e !== d && e.a && e.b) { behind.add(e.a); behind.add(e.b); } }
    for (let i = spawns.length - 1; i >= 0; i--) { const q = spawns[i], at = place.roomAt(q.x, q.z, q.l || 0); if (at === R || (K.what !== "dead" && behind.has(at))) spawns.splice(i, 1); }
    const taken = (x, z, r) => !!place.hits(x, z, r, null, R.l), base = place.floor(d.x, d.z, d.l) || R.y + 0.1;
    const tap = finish({ K, door: d, R, x: d.x, z: d.z, l: d.l, w: d.w, turn, base, hut, iron: !!hut && !!BOXES[hut.t].metal, lay: bunk(R, { x: d.x, z: d.z, turn, w: d.w }, taken, hut ? W.beds.find(([x, z]) => place.roomAt(x, z, R.l) === R) : spec.bed), world: (x, z) => ({ x, z }) });
    // Over the storey he is on: it is put into the drawing of that storey, like everything that moves there.
    const old = [W.l, W.level, W.batch.base];
    [W.l, W.level, W.batch.base] = [d.l, d.h || R.h, R.h.y];
    const shell = new T.Group();
    shell.add(tap.things);
    W.own(shell, 0, base, 0);
    if (tap.pouch) W.own(tap.pouch.g, tap.pouch.x, base, tap.pouch.z, turn + 0.5);
    if (tap.fire) W.lamp(tap.lay.candle[0], 0.55, tap.lay.candle[1], 0xffa850, 7, 5.5, 0.5);
    // A door that was open to everybody has a bolt now, on its outer side.
    if (!K.open && K.lock === "latch") { const g = new T.Group(), m = latch(d.w); m.rotation.y = turn - d.turn; g.add(m); d.guard?.removeFromParent(); d.guard = W.own(g, d.x, d.y, d.z, d.turn); }
    [W.l, W.level, W.batch.base] = old;
    return tap;
  }
  function boxed(K, o) {
    const { t } = o, D = doorOf(o), v = o.g.userData, w = BOXES[t].w, own = !!v.leaf, c = cos(D.turn), n = sin(D.turn);
    // Whoever has drawn the box himself may have left out the leaf of its door: then it gets one of planks.
    const [dx, dz] = BOXES[t].door, lay = own ? v.at : { bed: [dx - 1, dz - 0.9, 0], candle: [dx - 0.1, dz - 1, 0.16], food: [dx + 0.3, dz - 0.7, 0.26], bag: [dx, dz - 0.4, 0.24], pile: [] };
    const tap = finish({ K, box: o, iron: !!BOXES[t].metal, door: { id: K.id, x: D.x, z: D.z, l: 0, turn: D.turn, w, lock: K.lock, free: !!K.open, leaves: [] }, x: D.x, z: D.z, l: 0, w, turn: D.turn, base: v.floor ?? BOXES[t].floor, lay, world: (x, z) => ({ x: D.x + (x - dx) * c + (z - dz) * n, z: D.z + (z - dz) * c - (x - dx) * n }) });
    // His things are drawn in the measures of the box.
    const shell = new T.Group();
    shell.add(tap.things);
    shell.position.set(-dx, tap.base, -dz);
    const frame = new T.Group();
    frame.position.set(D.x, 0, D.z);
    frame.rotation.y = D.turn;
    frame.add(shell);
    // Boards or a bolt before its door, on the side one comes from.
    if (!K.open) { tap.guard = K.lock === "bar" ? boards(w, K.seed) : latch(w); tap.guard.position.y = tap.base - 0.02; frame.add(tap.guard); }
    if (!own) { const leaf = new T.Group(); leaf.add(picture((b) => { for (let i = 0; i < 5; i++) b.box("wood", i % 2 ? 0x9a7048 : 0x8a6240, ((i + 0.5) * w) / 5, 0, 0, w / 5 - 0.015, 1.98, 0.06); for (const y of [0.3, 1.5]) b.box("wood", 0x6a4a30, w / 2, y, 0.045, w - 0.08, 0.15, 0.04); })); leaf.position.set(-w / 2, tap.base, 0.03); frame.add(leaf); tap.leaf = leaf; tap.hang = { slide: BOXES[t].slide ? w - 0.1 : 0, wide: 2.1 }; }
    else { tap.leaf = v.leaf; tap.hang = { slide: v.slide, wide: v.wide }; tap.lid = v.lid; }
    (place?.root || root).add(frame);
    tap.home = tap.leaf.position.x;
    swingTo(tap, K.open ? 1 : 0);
    return tap;
  }
  return taps;
}
// Things as they lie in a box: [thing, how many, how much of it is left].
function full(list) {
  const out = list.map(([k, n, part]) => ({ k, n: min(n, ITEMS[k].max || 1), ...(ITEMS[k].wear ? { w: max(1, Math.round(ITEMS[k].wear * (part ?? 1))) } : {}) }));
  while (out.length < 10) out.push(null);
  return out;
}
// How far the leaf of a box is open: 0 shut, 1 as far as it goes.
function swingTo(tap, u) { if (tap.hang.slide) tap.leaf.position.x = tap.home + tap.hang.slide * u; else tap.leaf.rotation.y = -tap.hang.wide * u; tap.swung = u; }

// ---------- in the game ----------
// The hand means the door from so near a point before it. PUSH: so far he is thrown back when they burst out, and in what time.
// FAIR: so long none of them strikes. PACE: how fast somebody walks out, and how fast he goes away.
const PUSH = [1.25, 0.24], FAIR = 0.8, PACE = [1.9, 2.9], GONE = 15;
export function createKnocks(g) {
  const { s } = g;
  let taps = [], clock = 0, bump = 0, shove = null, guest = null, crowd = null, said = 0, lent = 0;
  const far = (o) => hypot(o.x - s.x, o.z - s.z), level = (o) => (o.l || 0) - (s.l || 0), of = (o) => (o ? taps.find((t) => t.hand === o || t.person === o || o.door === t.door) : null) || null;
  const side = (o) => (0.9 * ((o.x - s.x) * COS - (o.z - s.z) * SIN)) / max(7, far(o)), pan = (o) => clamp(side(o), -0.9, 0.9);
  const closed = (t) => !t.K.open, crowbar = () => g.tool("crowbar");

  // ---------- he comes to the place ----------
  function enter() {
    leave();
    taps = g.world.taps || [];
    clock = bump = 0;
    shove = crowd = null;
    for (const [i, t] of taps.entries()) {
      Object.assign(t, { next: 1.2 + i * 2.1, count: 0, round: i, beat: 9, jolt: 0, seen: !closed(t) });
      const q = t.at(0, 0.2);
      t.hand = { t: "door", door: t.door, x: q.x, z: q.z, l: t.l, r: 0.6, size: 1, hw: 0, hd: 0, g: t.box?.g };
      if (!closed(t)) reveal(t);
      // The page was gone just when somebody wanted to give him something.
      if (t.K.due) hand(t, null);
    }
  }
  function leave() { if (guest) { g.leave(guest); guest = null; } taps = []; }
  function reveal(t) { t.things.visible = true; if (t.pouch) t.pouch.hid = false; if (t.guard) { t.guard.removeFromParent(); t.guard = null; } }

  // ---------- one knock ----------
  function rap(t) {
    const d = far(t), up = abs(level(t)), v = max(0, 1 - d / EAR) ** 0.9 * (up ? 0.45 : 1), away = min(1, d / EAR + up * 0.3), [n, c] = t.out;
    g.play(t.iron ? "tapiron" : "tapwood", v, away, pan(t));
    t.jolt = 0.16;
    if (t.R) t.door.rattle = max(t.door.rattle || 0, 0.26);
    if (up) return;
    if (d < 11) g.burst(t.x + n * 0.2 + (Math.random() - 0.5) * t.w * 0.8, t.base + 2.05, t.z + c * 0.2 + (Math.random() - 0.5) * t.w * 0.8, [0xd8c8a4, 0xa8987c, 0xc4b48c], 3, 0.18, 0.045);
    // On a phone without sound he has to see it.
    if (d < 9.5) g.tuk(t.at((t.count - 1) * 0.42, 0.1));
  }
  const shy = (t) => g.foes.some((f) => !f.sleep && !f.spec.timid && !g.hidden(f) && (f.l || 0) === t.l && hypot(f.x - t.x, f.z - t.z) < SHY);
  function knocking(t, dt) {
    t.beat += dt;
    if ((t.next -= dt) > 0) return;
    const d = far(t);
    if (d > EAR || abs(level(t)) > 1 || g.busy(t) || shy(t)) { t.next = 0.6; t.count = 0; return; }
    if (!t.count) t.beat = 0;
    rap(t);
    t.count++;
    t.next = t.count < 3 ? BEAT * (0.94 + Math.random() * 0.12) : BREATH[t.round++ % 2] * (0.85 + Math.random() * 0.3);
    if (t.count < 3) return;
    t.count = 0;
    t.known = true;
    // The first time in his life he says what everybody would think.
    if (!s.count["once:knock"] && d < 9 && !level(t) && !g.hunted(10) && !g.bubble.busy) { s.count["once:knock"] = 1; g.speak(FIRST); }
  }

  // ---------- his hand ----------
  function use(o) {
    const t = of(o);
    if (!t || !closed(t)) return false;
    if (g.hunted(9)) { g.fail("Сначала отбейтесь от зомби"); return true; }
    if (t.K.lock === "bar" && !crowbar()) { g.fail("Заколочено: нужен лом"); return true; }
    const bar = t.K.lock === "bar", time = bar ? 3 / (1 + g.skill()) : HAND;
    // They do not wait for the last blow. Nobody can say when it comes.
    t.bursts = t.K.what === "dead" ? time * (0.55 + Math.random() * 0.3) : 1e9;
    g.job = { o: o.door ? o : t.hand, t: 0, long: time, sound: bar ? "pry" : "boltback", loud: bar ? 9 : 5, word: SAYS.busy[t.K.lock], bite: () => bite(t), done: () => opened(t) };
    return true;
  }
  function bite(t) {
    const [n, c] = t.out, bar = t.K.lock === "bar";
    t.jolt = 0.12;
    if (t.R) t.door.rattle = max(t.door.rattle || 0, 0.16);
    g.shake(0.05);
    g.burst(t.x + n * 0.3 + (Math.random() - 0.5) * t.w * 0.7, t.base + (bar ? 0.6 + Math.random() : 1), t.z + c * 0.3 + (Math.random() - 0.5) * t.w * 0.7, bar ? [0xe6cfae, 0xb8946c] : [0xb8946c, 0x8a969a], bar ? 5 : 3, 0.8, 0.06);
  }
  // It is open: from now on it stays open, also after a new start of the page. outward: it flies at the one who stands before it.
  function swing(t, outward) {
    const { K, door: d } = t, from = (s.x - d.x) * sin(d.turn) + (s.z - d.z) * cos(d.turn) > 0 ? 1 : -1, way = outward ? -from : from;
    K.open = way;
    t.opened = clock;
    t.fast = outward ? 9 : 3.4;
    if (t.R) { if (K.lock === "bar") ((s.places[s.zone] ??= {}).cut ??= {})[d.id] = { t: s.time, g: 1 }; g.world.place.openDoor(d, way); s.open[d.id] = way; g.wake(d); } else d.free = true;
    reveal(t);
    if (t.person) t.person.hid = false;
    g.used(K.lock);
  }
  function opened(t) {
    const { K } = t;
    swing(t, false);
    g.burst(t.x, t.base + 1, t.z, K.lock === "bar" ? [0xe6cfae, 0xb8946c, 0x8f6843] : [0xb8946c, 0x8a969a], K.lock === "bar" ? 16 : 6, 1.3, 0.1);
    g.play(K.lock === "bar" ? "break" : "drop");
    g.play("door", 0.8);
    if (K.what === "one") { s.count[heard(K.id)] ||= 1; return g.unbar(t.person); }
    if (K.what === "guest") return come(t);
    if (K.what === "left") later(1, () => g.speak(EMPTY[K.seed % EMPTY.length]));
    g.changed();
  }
  // Before the last blow it flies open, they rush out, and he is thrown back. But none of them strikes before he has had time to roll.
  function burstOut(t) {
    const { K } = t, [n, c] = t.out;
    g.job = null;
    swing(t, true);
    g.play("outburst");
    g.shake(0.5);
    bump = 1;
    for (const y of [0.5, 1, 1.6]) g.burst(t.x + n * 0.3, t.base + y, t.z + c * 0.3, [0xe6cfae, 0xb8946c, 0x8f6843], 12, 1.9, 0.12, { x: n * 3, z: c * 3 });
    shove = { t: 0, n, c, l: s.l || 0 };
    g.stumble();
    crowd = { t, list: K.team.map((kind, i) => {
      const q = t.at(((i % 3) - (K.team.length - 1) / 2) * 0.42, t.box ? 0.15 - i * 0.05 : -0.55 - (i > 1 ? 0.6 : 0)), f = g.spawn(kind, q.x, q.z, { id: "knock:" + K.id + ":" + i, alert: true, l: t.l });
      Object.assign(f, { x: q.x, z: q.z, dir: atan2(n, c), wait: FAIR + i * 0.28, rush: 1.5, out: 1.1, act: 0, aim: 0 });
      return f;
    }) };
    g.combat = 6;
    s.count["once:burst"] = (s.count["once:burst"] || 0) + 1;
    g.changed();
  }

  // ---------- a stranger ----------
  function come(t) {
    const { K } = t, m = g.figure(GUESTS[K.face].face), at = t.at(0, -0.8), way = [1, -1].map((i) => [t.at(0, 0.62), t.at(i * 1.12, 1.3)]).find((w) => !g.world.blocked(w[1].x, w[1].z, 0.26, "hero", t.l)) || [t.at(0, 0.62), t.at(0.5, 1.4)];
    const gift = thanks(s, K.face);
    if (gift.gives) K.due = gift.gives;
    guest = Object.assign(m, { ...at, dir: t.turn, t0: 0, phase: 0, move: 0, idle: 0, out: way, gift, tap: t, wait: 0.5, step: "out", high: t.base });
    if (guest.rig) guest.g.position.set(m.x, t.base, m.z);
    g.changed();
  }
  // What he gives, or what he shows. m: he himself, or nobody any more.
  function hand(t, m) {
    const { K } = t, list = K.due || [];
    delete K.due;
    const lost = [];
    for (const [k, n] of list) { const rest = g.give(k, n); if (n - rest) g.float("+" + (n - rest) + " " + ITEMS[k].name, "good", k); if (rest) lost.push([k, rest]); }
    if (list.length) g.play("pick");
    // There is no room for it: he puts it down before the door.
    if (lost.length) { const q = t.at(-0.7, 1.1); g.lay(lost, { x: q.x, z: q.z, l: t.l || 0 }); }
    if (m?.gift.sign) { g.play("bell"); g.mark(m.gift.sign); }
    if (m) g.gainXp(20);
    g.changed();
  }
  function walk(dt) {
    const m = guest, w = g.world;
    m.idle += dt;
    m.t0 += dt;
    let go = null, pace = 0;
    if (m.step === "out") {
      if ((m.wait -= dt) < 0) { const p = m.out[0], d = hypot(p.x - m.x, p.z - m.z), v = min(d, dt * PACE[0]); if (d > 0.03) go = [(p.x - m.x) / d, (p.z - m.z) / d]; pace = PACE[0]; m.x += go ? go[0] * v : 0; m.z += go ? go[1] * v : 0; if (d < 0.05) m.out.shift(); }
      if (!m.out.length) { m.step = "talk"; m.wait = max(3, long(m.gift.says)); g.bubble.say(m, m.gift.says, m.wait, true); later(0.7, () => m === guest && hand(m.tap, m)); }
    } else if (m.step === "talk") { if ((m.wait -= dt) < 0) { m.step = "go"; m.path = null; m.think = 0; } } else {
      // Away, the way the hero has come, and out of the picture.
      const to = { x: w.start[0], z: w.start[1], l: 0 };
      if ((m.think -= dt) < 0) { m.think = 1.2; m.path = w.path(m, to); }
      while (m.path?.length && hypot(m.path[0].x - m.x, m.path[0].z - m.z) < 0.35) m.path.shift();
      const p = m.path?.[0] || to, d = max(0.01, hypot(p.x - m.x, p.z - m.z)), v = min(d, dt * PACE[1]), x = m.x, z = m.z;
      go = [(p.x - m.x) / d, (p.z - m.z) / d];
      pace = PACE[1];
      g.slide(m, go[0] * v, go[1] * v, 0.2, "hero");
      w.place?.step(m);
      m.still = hypot(m.x - x, m.z - z) < v * 0.15 ? (m.still || 0) + dt : 0;
      if (m.still > 1) { m.still = 0; m.x = p.x; m.z = p.z; g.unstick(m); }
      if (hypot(m.x - s.x, m.z - s.z) > GONE || abs(level(m)) > 1 || m.t0 > 26 || hypot(m.x - to.x, m.z - to.z) < 0.8) { g.leave(m); guest = null; return; }
    }
    const to = go ? atan2(go[0], go[1]) : atan2(s.x - m.x, s.z - m.z);
    m.dir += turned(to - m.dir) * min(1, dt * (go ? 9 : 6));
    m.phase += go ? dt * pace * 2.6 : 0;
    m.move += ((go ? min(1, pace / 3.4) : 0) - m.move) * min(1, dt * 9);
    const foot = g.foot(m), ground = m.step === "out" && (m.out.length > 1 || m.wait > 0) ? m.tap.base : foot;
    m.high = max(ground, m.high - dt * 1.8);
    if (ground > m.high) m.high = ground;
    pose(m.rig, { phase: m.phase, move: m.move, idle: m.idle, crouch: 0 });
    rest(m.rig, m.idle, 1 - m.move * 8, { taken: true });
    // He lifts his hand to say thank you.
    if (m.step === "talk") { m.rig.arms[1].up.rotation.set(-0.9, 0, 0.25); m.rig.arms[1].low.rotation.x = -1.5 + sin(m.idle * 5) * 0.12; }
    m.g.position.set(m.x, m.high, m.z);
    m.g.rotation.set(0, m.dir, 0);
    m.g.visible = g.seen(m);
  }

  // Something a moment later, by the clock of the game.
  const due = [];
  const later = (t, fn) => due.push({ t, fn });

  return {
    enter, leave, use,
    owns: (o) => !!of(o),
    get hands() { return taps.filter((t) => t.box && closed(t)).map((t) => t.hand); },
    get list() { return taps; },
    get guest() { return guest; },
    // What the hand says, and whether he can do it.
    label(o) { const t = of(o), able = t && (t.K.lock !== "bar" || crowbar()); return !t ? "" : SAYS.hear + ": " + (able ? SAYS[t.K.lock] : SAYS.none); },
    able(o) { const t = of(o); return !!t && (t.K.lock !== "bar" || !!crowbar()); },
    // Rings on the small map go out from a door that he can hear: [{ x, z, k }], k from 0 to 1.
    get waves() { return taps.filter((t) => closed(t) && t.beat < 1.5 && far(t) > 2.5).map((t) => ({ x: t.x, z: t.z, k: max(0.01, t.beat / 1.5) })); },
    // Where the golden mark stands when he looks for somebody here: over the nearest door that is still shut. He cannot know which one it is.
    mark() {
      const all = taps.filter(closed);
      if (!all.length) return null;
      const t = all.reduce((a, b) => (far(a) + abs(level(a)) * 30 < far(b) + abs(level(b)) * 30 ? a : b)), q = t.at(0, 0.6);
      return { x: q.x, z: q.z, l: t.l, high: 2.5 };
    },
    // How near the picture comes for a moment when a door flies open.
    get near() { return 1 - 0.13 * ease(bump); },
    // In every step of the clock.
    step(dt) {
      clock += dt;
      bump = max(0, bump - dt * 1.7);
      for (const q of due.splice(0)) if ((q.t -= dt) > 0) due.push(q); else q.fn();
      const { job } = g;
      for (const t of taps) if (closed(t)) {
        if (job?.o.door === t.door) { if (job.t >= t.bursts) { burstOut(t); break; } } else knocking(t, dt);
      }
      if (shove) {
        const u = shove.t / PUSH[1], v = min(dt, PUSH[1] - shove.t) * ((2 * PUSH[0]) / PUSH[1]) * (1 - u);
        g.slide(s, shove.n * v, shove.c * v, 0.24, "hero");
        if ((shove.t += dt) >= PUSH[1] || (s.l || 0) !== shove.l) shove = null;
      }
      if (crowd) {
        for (const f of crowd.list) if (f.out > 0 && (f.out -= dt) <= 0) f.rush = 1;
        if (!crowd.list.some((f) => g.foes.includes(f)) && !g.hunted(9)) { const { K } = crowd.t; crowd = null; if (Math.random() < 0.7) later(0.6, () => g.speak(OVER[K.seed % OVER.length])); }
      }
      if (guest) walk(dt);
    },
    // In every picture: the leaves of the boxes, the candles, and the roof that goes away.
    show(dt) {
      lent += dt;
      for (const t of taps) {
        t.jolt = max(0, t.jolt - dt * 0.7);
        t.fire?.userData.burn(lent + t.round);
        // Upstairs and in the cellar only whoever is there sees it.
        if (t.pouch && t.R) t.pouch.g.visible = !t.pouch.hid && (!t.l || t.R.h.shown);
        if (t.R) { const on = !!(t.R.open && t.K.open); if (t.things.visible !== on) t.things.visible = on; continue; }
        const goal = t.K.open ? 1 : 0;
        if (t.swung < goal) swingTo(t, min(1, t.swung + (goal - t.swung) * min(1, dt * (t.fast || 4)) + 0.004));
        if (!t.K.open) { const k = t.jolt * abs(sin(t.jolt * 95)); if (t.hang.slide) t.leaf.position.x = t.home + k * 0.1; else t.leaf.rotation.y = -k * 0.5; if (t.guard) t.guard.rotation.z = k * 0.12; }
        if (t.lid) {
          const want = t.K.open && far(t) < 7 ? 0 : 1;
          t.shown = (t.shown ?? 1) + (want - (t.shown ?? 1)) * min(1, dt * 5);
          t.lid.visible = t.shown > 0.03;
          if (t.shown !== t.was) { t.was = t.shown; t.lid.traverse((m) => { if (m.isMesh) { m.material.opacity = t.shown; m.material.depthWrite = t.shown > 0.6; m.castShadow = t.shown > 0.5; } }); }
        }
      }
    },
  };
}
