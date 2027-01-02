// What the dead at his own house do. Behind a whole fence they stand in a crowd at one or two places and at a gate, arms through the bars, and
// push in waves until the piece gives way. Without one they bang at his doors and windows, and a door that has been banged at for long breaks.
// How many they are, how long what holds and what is written down: siege.js. His people who fight them: guards.js.
import { U } from "./batch.js";
import { isTree } from "./data.js";
import { fortHp, isFort } from "./inventory.js";
import { ARRIVE, DOOR, LINE } from "./plot.js";
import { more } from "./sound.js";
import { createGuards } from "./guards.js";
import { ARM, BENT, CROWD, NEXT, SAID, SCRATCH, SLIM, batter, comes, gather, hears, indoors, leaves, level, one, outward, pressure, slots, stands, stateOf, whole } from "./siege.js";

const { min, max, abs, sin, cos, atan2, hypot, random, round, PI } = Math, mix = (a, b, k) => a + (b - a) * k, ease = (u) => { const v = max(0, min(1, u)); return v * v * (3 - 2 * v); };
const gap = (a, b) => hypot(a.x - b.x, a.z - b.z), turned = (a) => atan2(sin(a), cos(a)), COS = cos(0.62), SIN = sin(0.62);
// One blow of a fist, and one wave of a crowd: so long they gather, lean in, and let go. SWAY: so many metres the top of the fence gives way
// under them, by what it is made of, and the more the less of it is left. LOST: whoever has not found his place after so long stands there.
const PUNCH = 0.34, WAVE = 5.4, SWAY = [0, 0.15, 0.13, 0.05], LOST = 45;
// From so far they hear somebody of his people who fights beside them.
const NOTICE = 3.4;

more(({ tone, hiss, growl, rnd, sfx }) => ({
  // Many of them together, low and never quite at the same time.
  moan(t, v, many = 3) { for (let i = 0; i < Math.min(4, many); i++) growl(t + i * rnd(0.18, 0.5), rnd(52, 84), rnd(1.5, 2.6), (0.2 * v) / Math.sqrt(i + 1), rnd(0.8, 1.08)); hiss(t, 2, 260, 0.05 * v, { type: "lowpass", attack: 0.7 }); },
  // A whole crowd leans against it: logs groan, bars ring, stone only grinds. lvl: what it is made of.
  lean(t, v, lvl = 1) {
    tone(rnd(58, 70), t, 0.32, 0.5 * v, "sine", sfx(), 0.02, 0.6);
    if (lvl === 2) for (let i = 0; i < 5; i++) for (const f of [248, 570, 1180]) tone(f * rnd(0.94, 1.06), t + i * 0.07 + rnd(0, 0.03), 0.22, 0.05 * v, "triangle", sfx(), 0.002, 0.96);
    else if (lvl > 2) { hiss(t, 0.5, 210, 0.34 * v, { type: "lowpass", attack: 0.08 }); hiss(t + 0.1, 0.3, 1300, 0.07 * v, { attack: 0.1 }); }
    else for (let i = 0; i < 4; i++) tone(rnd(112, 150) + i * 17, t + i * 0.09 + rnd(0, 0.04), 0.16, 0.075 * v, "sawtooth", sfx(), 0.04, 1.2);
  },
}));

// g: what it needs of the game, see game.js.
export function createSiege(g) {
  const { s } = g;
  // places: where they gather at the fence: { i, q, slots, t, push, n }. fronts: his doors and windows: { d, x, z, w, along, out, posts }.
  let q = null, on = false, clock = 0, think = 0, kept = 0, places = [], fronts = [], tell = 0, over = 0, thumped = 0, called = 0, asked = -1, first = false;
  const mine = () => g.foes.filter((f) => f.siege), pressed = (f) => !!f.siege?.slot && f.siege.there, joined = (a, b) => g.world.joined(a, b, "dead");
  const loud = (o, far = 22) => max(0, 1 - gap(o, s) / far) ** 1.3, side = (o) => max(-0.9, min(0.9, ((o.x - s.x) * COS - (o.z - s.z) * SIN) / 9));
  // Is it in the yard, or is there nothing between it and the yard?
  const inYard = (f) => indoors(f) || !whole(s), loose = () => on && g.foes.some((f) => f.siege && inYard(f));
  const guards = createGuards(Object.setPrototypeOf({ pressed, roused(f, m) { const v = f.siege; if (!v || v.slot) return; Object.assign(v, { prey: m, sore: m, soreAt: clock }); f.alert = true; } }, g));

  // ---------- what there is to stand at ----------
  function survey() {
    // Where they can walk to while every door is shut, and where not. That is so before the house, and also in a workshop whose gate stands
    // open all day: there they bang at the door to the next room.
    const { place } = g.world, yard = { x: ARRIVE[0], z: ARRIVE[1] }, list = [], free = (x, z) => joined({ x, z }, yard);
    const put = (o, nx, nz, n) => {
      const a = free(o.x + nx * 0.75, o.z + nz * 0.75), b = free(o.x - nx * 0.75, o.z - nz * 0.75);
      if (a === b) return;
      const out = a ? [nx, nz] : [-nx, -nz], posts = stands({ ...o, out }, n).filter((p) => !g.world.blocked(p.x, p.z, 0.22, "dead"));
      if (posts.length) list.push({ ...o, out, inner: g.world.inHouse(o.x + out[0] * 0.5, o.z + out[1] * 0.5), posts: posts.map((p) => ({ ...p, f: null })), next: 0 });
    };
    for (const d of place.doors) if (!d.l && d.leaves.length) { const c = cos(d.turn), n = sin(d.turn); put({ d, x: d.x, z: d.z, w: d.w, along: abs(c) > 0.5 }, n, c, CROWD); }
    for (const w of place.W.walls) if (w.see && !w.l && max(w.hw, w.hd) > 0.4) put({ x: w.x, z: w.z, w: max(w.hw, w.hd) * 2, along: w.hw > w.hd }, w.hw > w.hd ? 0 : 1, w.hw > w.hd ? 1 : 0, 1);
    // First the door he comes in by, then the others, those on the side of the yard before those behind the house.
    const worth = (o) => (o.d ? 0 : 7) + (o.inner ? 9 : 0) + hypot(o.x - DOOR[0], o.z - DOOR[1]) * 0.5 - o.out[1] * 2 + random() * 2.5;
    fronts = list.map((o) => [worth(o), o]).sort((a, b) => a[0] - b[0]).map((v) => v[1]);
  }
  const fits = (p) => !g.world.blocked(p.x, p.z, 0.27, "dead") && max(abs(p.x), abs(p.z)) < g.world.edge - 0.3;
  const placeAt = (i) => ({ i, q: LINE[i], slots: slots(i, level(s)).filter(fits).map((p) => ({ ...p, f: null })), t: random() * WAVE, push: 0, n: 0, moan: random() * 2, id: g.world.place.W.palings?.[i]?.id ?? -1, x: LINE[i].x + outward(i)[0] * 0.8, z: LINE[i].z + outward(i)[1] * 0.8 });
  // Where they gather: where there is room for them outside, and where he can get at them from inside. In the north and in the west he sees
  // their faces, in the south their backs.
  function choose(n) {
    const near = (i) => {
      const o = LINE[i], [nx, nz] = outward(i), at = (d) => [-1.4, -0.7, 0, 0.7, 1.4].map((u) => [o.x - nx * d + (o.along ? u : 0), o.z - nz * d + (o.along ? 0 : u)]).filter(([x, z]) => !g.world.blocked(x, z, 0.3, "hero") && !g.world.inHouse(x, z)).length;
      // A tree before them would hide them from him, and in the alley behind his storehouse nobody would find them.
      const trees = g.world.objects.filter((v) => isTree(v.t) && hypot(v.x - o.x + nx * 1.6, v.z - o.z + nz * 1.6) < 3.2).length;
      return at(1) < 3 ? 0 : (nz < 0 || nx < 0 ? 0.8 : 0.55) + (o.gate ? 0.2 : 0) - hypot(o.x, o.z - 2) * 0.006 - min(0.3, trees * 0.15) - (at(2.7) < 2 ? 0.3 : 0);
    };
    return gather(n, (i) => slots(i, level(s)).filter((p) => p.row < 2 && fits(p)).length, near);
  }
  const built = (i) => s.built.find((b) => b.mod === "fence" && b.i === i), thing = (i) => g.world.objects.find((o) => isFort(o.built) && o.built.i === i);

  // ---------- everybody gets his place ----------
  function leave(f) { const v = f.siege; if (v.slot) v.slot.f = null; if (v.post) v.post.f = null; Object.assign(v, { slot: null, post: null, place: null, front: null, there: false, way: null }); }
  function atFence(list) {
    // The pieces they had chosen are still there, or they choose anew. Who comes later goes to the place with the most room.
    if (!places.length || places.some((p) => !built(p.i))) {
      for (const f of list) leave(f);
      const old = q.spots.length > 0 && q.spots.every((i) => built(i)), all = old ? q.spots.map((i) => [i, Math.ceil(list.length / q.spots.length)]) : choose(list.length);
      places = all.map(([i, m]) => { const p = placeAt(i); return Object.assign(p, { want: min(m, p.slots.length) }); });
      q.spots = places.map((p) => p.i);
    }
    for (const f of list) if (!f.siege.slot) {
      if (f.siege.post) leave(f);
      const open = places.filter((p) => p.slots.some((o) => !o.f)), p = open.filter((o) => o.slots.filter((v) => v.f).length < o.want).sort((a, b) => (f.siege.fresh ? 0 : gap(a, f) - gap(b, f)))[0] || open.sort((a, b) => a.slots.filter((v) => v.f).length - b.slots.filter((v) => v.f).length)[0], o = p?.slots.find((v) => !v.f);
      if (!o) continue;
      o.f = f;
      Object.assign(f.siege, { place: p, slot: o, there: false, way: null });
    }
    // Somebody has fallen in the first row: the next one steps over him into the gap.
    for (const p of places) p.slots.forEach((o, i) => {
      if (o.f) return;
      const last = p.slots.slice(i + 1).filter((v) => v.f && (v.row > o.row || abs(v.u) > abs(o.u) + 0.3)).sort((a, b) => b.row - a.row || gap(a, o) - gap(b, o))[0];
      if (!last || (last.row === o.row && o.row)) return;
      o.f = last.f;
      last.f = null;
      Object.assign(o.f.siege, { slot: o, there: false });
    });
  }
  function atDoors(list) {
    const free = list.filter((f) => !f.siege.post && !f.siege.in), n = list.length, some = fronts.filter((o) => !o.d?.broke);
    // Two or three at a door, so many doors as there are enough of them for, one at a window here and there, and the rest roams the yard.
    const doors = some.filter((o) => o.d).slice(0, n < 6 ? 1 : n < 9 ? 2 : 3), panes = some.filter((o) => !o.d && !o.inner).slice(0, n < 5 ? 1 : round(n * 0.34)), roam = n < 4 ? +(n > 2 && !panes.length) : round(n * 0.22);
    for (const f of free) {
      if (f.siege.slot) leave(f);
      if (list.filter((o) => !o.siege.post && !o.siege.in && !o.alert).length <= roam && !(f.siege.stray < clock)) { f.siege.stray ??= clock + 20 + random() * 25; continue; }
      const open = doors.map((o) => [o, o.posts.filter((p) => p.f).length]).filter(([o, k]) => k < min(CROWD, o.posts.length)).sort((a, b) => a[1] - b[1] + (gap(a[0], f) - gap(b[0], f)) * 0.08)[0]?.[0] || panes.find((o) => !o.posts[0].f), p = open?.posts.find((v) => !v.f);
      if (!p) continue;
      p.f = f;
      Object.assign(f.siege, { front: open, post: p, there: false, way: null, stray: 0 });
    }
  }
  function assign() {
    const list = mine(), out = [], yard = [], safe = whole(s);
    for (const f of list) (safe && !indoors(f) ? out : yard).push(f);
    if (out.length) atFence(out); else if (places.length) still();
    for (const f of yard) if (f.siege.slot) leave(f);
    if (yard.length) atDoors(yard.filter((f) => !f.alert || f.siege.post));
    return { out, yard };
  }
  // The fence stands still again. What they have only bent is straight as soon as they are gone: nobody has to mend every scratch.
  function still() {
    for (const p of places) { const b = built(p.i); if (b && b.hp > fortHp(b, s) * BENT) b.hp = fortHp(b, s); }
    if (places.length) g.world.wear();
    for (const p of places) { const o = p.q.gate && thing(p.i); if (o) { o.g.position.x = o.x; o.g.position.z = o.z; g.world.latch(o, true); } }
    for (const v of U.quake.value) v.x = -1;
    places = [];
  }
  // How his doors are: shut for them, unless he stands in them or they have broken them. His people slam them behind themselves.
  function latches(off) {
    for (const d of g.world.place?.doors || []) {
      if (d.l || !d.leaves.length) continue;
      const r = (d.near || d.w / 2 + 0.7) - 0.15, open = off || !!d.broke || (!(s.l || 0) && abs(s.x - d.x) < r && abs(s.z - d.z) < r);
      g.world.latch(d, !open);
      if (off) d.broke = null;
    }
  }

  // ---------- they are there ----------
  // v: what is written down of him, at: where he stands.
  function raise(v, at) {
    const f = g.spawn(v.k, at.x, at.z, { id: "siege" + v.n, v: v.v }), had = isFinite(v.x);
    if (v.hp > 0) f.hp = min(f.hp, v.hp);
    // Everybody at his house is worth half of what he is out there: going out and in again is no way to learn something.
    f.spec = { ...f.spec, xp: round(f.spec.xp / 2) };
    f.siege = { n: v.n, v: v.v, k: v.k, place: null, slot: null, front: null, post: null, there: false, blind: true, prey: null, look: random() * 0.3, up: 0, want: 0, claw: -random(), fist: random(), blows: 2, in: had && !!v.in, fresh: !had };
    Object.assign(f, { guard: false, fist: random(), blows: 2 });
    return f;
  }
  function enter() {
    for (const v of U.quake.value) v.x = -1;
    guards.enter();
    places = [];
    fronts = [];
    tell = over = think = 0;
    on = false;
    q = s.zone || s.wave ? null : stateOf(s);
    if (!q?.list.length) return;
    on = first = true;
    latches();
    survey();
    // A door that had given way before the page went away hangs open still.
    for (const o of fronts) if (o.d && q.doors[o.d.id] >= 1) { o.d.broke = { x: o.x + o.out[0], z: o.z + o.out[1] }; g.world.latch(o.d, false); }
    const fresh = q.list.filter((v) => !isFinite(v.x)), safe = whole(s);
    // Who has just come stands where he belongs already, and who was there before the page went away where he was. Of those who roam the
    // yard the first one is in sight, the others come later.
    let far = 4;
    for (const v of q.list) raise(v, isFinite(v.x) ? v : { x: 0, z: 0 });
    for (const f of mine()) if (f.siege.fresh) { const [x, z] = safe ? [0, g.world.edge - 1] : [DOOR[0] + random(), DOOR[1] + 2]; Object.assign(f, { x, z }); }
    assign();
    for (const f of mine()) {
      const v = f.siege, p = v.slot || v.post;
      if (!v.fresh) continue;
      if (p) Object.assign(f, { x: p.x, z: p.z, dir: p.look }); else { const at = somewhere(f, min(11, (far += 2.5)), { x: ARRIVE[0], z: ARRIVE[1] }); Object.assign(f, { x: at.x, z: at.z, dir: random() * 6 }); }
      Object.assign(v, { there: !!p, fresh: false });
      f.g.position.set(f.x, g.foot(f), f.z);
      f.home = { x: f.x, z: f.z };
    }
    // Until each of them has looked for himself: whoever stands outside of a fence sees nobody.
    for (const f of mine()) f.siege.blind = !!f.siege.slot;
    tell = fresh.length === q.list.length && !q.done ? 0.5 : 0;
  }
  // A point in the yard where he can walk about, not nearer to the hero than far.
  function somewhere(f, far = 0, from = s) {
    let at = null;
    for (let i = 0; i < 24; i++) {
      const a = random() * 7, r = max(4, far) + random() * 7, x = max(-16, min(16, 1 + sin(a) * r)), z = max(-16, min(15.5, 3 + cos(a) * r));
      if (g.world.blocked(x, z, 0.35, "dead") || g.world.inHouse(x, z) || hypot(x - from.x, z - from.z) < far) continue;
      at = { x, z };
      if (!f || joined(f, at)) break;
    }
    return at || { x: 6 + random() * 3, z: 6 + random() * 3 };
  }

  // ---------- what one of them does ----------
  // Whom he can get at. Behind a whole fence and before a shut door he sees nobody.
  function mind(f, dt) {
    const v = f.siege;
    if ((v.look -= dt) < 0) {
      v.look = 0.18 + random() * 0.14;
      v.blind = !!(f.l || 0) !== !!(s.l || 0) ? true : !joined(f, s);
      // Somebody stands right beside him and strikes: he turns to him, unless the hero is nearer still. Never more than two for each of
      // those who fight, all the others go on with the door.
      const mine1 = (m) => v.prey === m || (v.sore === m && clock - v.soreAt < 3) || g.foes.filter((o) => o.siege?.prey === m).length < 2, near = (m) => gap(m, f) < (v.prey === m ? 6 : NOTICE) && mine1(m), m = v.slot ? null : guards.out.filter((o) => near(o) && !g.world.between(f, o)).sort((a, b) => gap(a, f) - gap(b, f))[0];
      v.prey = m && !(f.alert && !v.blind && gap(f, s) + 1.2 < gap(f, m)) ? m : null;
      if (v.prey) f.alert = true;
    }
    if (v.prey && (!guards.out.includes(v.prey) || gap(v.prey, f) > 7)) v.prey = null;
    if (v.blind && !v.prey) f.alert = false;
    // Whoever is after somebody has left his place.
    if (f.alert && (v.slot || v.post)) leave(f);
  }
  function walk(f, to, dt) {
    const v = f.siege, d = gap(f, to);
    // A way through the yard is dear: one for all of them in every picture, and who has to wait for his goes straight on meanwhile.
    if (d > 1.2) { if (((v.think = (v.think || 0) - dt) < 0 || v.to !== to) && asked !== clock) { asked = clock; v.to = to; v.think = 1.6 + random(); v.way = g.world.path(f, to, 30000, "dead"); } while (v.way?.length && gap(v.way[0], f) < 0.35) v.way.shift(); } else v.way = null;
    const n = v.way?.[0] || to, l = max(0.01, gap(n, f));
    return [(n.x - f.x) / l, (n.z - f.z) / l];
  }
  const turn = (f, a, k) => { f.dir += turned(a - f.dir) * min(1, k); };
  // Returns where he goes and how fast.
  function lead(f, dt) {
    const v = f.siege, { spec } = f, p = v.slot || v.post;
    f.beat = 0;
    f.busy = false;
    if (!p) return prowl(f, dt);
    const d = gap(f, p);
    // Nobody waits for him in the second row: the last step he takes between the others.
    if (d > (v.there ? 0.5 : 0.1)) {
      v.there = false;
      if ((v.late = (v.late || 0) + dt) > LOST && gap(f, s) > 13 && gap(p, s) > 13) { f.x = p.x; f.z = p.z; }
      return [walk(f, p, dt), spec.speed * (d > 1.5 ? 0.85 : 0.5)];
    }
    v.there = f.busy = true;
    v.late = 0;
    if (!f.push || hypot(f.push.x, f.push.z) < 0.2) { f.x = mix(f.x, p.x, min(1, dt * 5)); f.z = mix(f.z, p.z, min(1, dt * 5)); }
    if (v.slot) {
      // His eyes and his arms follow the hero along the fence.
      const a = turned(atan2(s.x - f.x, s.z - f.z) - p.look), far = gap(f, s);
      v.want += ((far < 10 && abs(a) < 1.5 ? ease((10 - far) / 6) : 0) - v.want) * min(1, dt * 2);
      turn(f, p.look + max(-0.5, min(0.5, a)) * v.want, dt * 4);
      if (!p.slit && !p.row) fists(f, dt, () => knock(f));
    // Where the door has gone he only waits for his turn.
    } else { turn(f, p.look, dt * 6); if (!v.front.d?.broke) fists(f, dt, () => knock(f)); }
    return [null, 0];
  }
  // Two to five blows, a breath, and again.
  function fists(f, dt, hit) {
    if ((f.fist -= dt) < -PUNCH * f.blows) { f.blows = 2 + Math.floor(random() * 4); f.fist = 0.4 + random() * 1.7; }
    if (f.fist > 0) return;
    const u = (-f.fist / PUNCH) % 1, was = ((-f.fist - dt) / PUNCH) % 1;
    f.beat = u < 0.55 ? 0.28 + u * 0.24 : 0.42 + (u - 0.55) * 0.31;
    if (was < 0.78 && u >= 0.78) hit();
  }
  // One blow at the door, the window or the stones: it is heard from where he stands, and the door shakes.
  function knock(f) {
    const o = f.siege.front, v = loud(f) * (f.spec.size > 1.2 ? 1.3 : 1), x = f.x + sin(f.dir) * 0.45, z = f.z + cos(f.dir) * 0.45;
    if (o?.d) o.d.rattle = max(o.d.rattle || 0, 0.42);
    if (v > 0.04 && clock - thumped > 0.07) { thumped = clock; g.play(!o ? "thump" : o.d ? "slam" : "pane", v * (o ? 0.8 : 0.4), 0, side(f)); }
    if (gap(f, s) < 14 && random() < 0.3) g.burst(x, 1.2, z, o && !o.d ? [0xeee0c4, 0xb8b0a0] : o ? [0xb98a5c, 0x8f6843] : [0xc8c0b4, 0xa8a098], 2, 0.45, 0.04);
  }
  // He drags himself about in the yard.
  function prowl(f, dt) {
    const v = f.siege;
    if ((v.idle = (v.idle || 0) - dt) > 0) return [null, 0];
    // Inside he goes from the door into the room, outside from here to there, as far as nothing is in his way: no path is looked for.
    v.goal ??= ahead(f);
    if (!v.goal || gap(f, v.goal) < 0.25 || f.still > 0.6) { v.idle = v.goal?.sure ? 0 : 0.6 + random() * 2.6; v.goal = null; return [null, 0]; }
    const l = gap(f, v.goal);
    return [[(v.goal.x - f.x) / l, (v.goal.z - f.z) / l], f.spec.speed * 0.45];
  }
  function ahead(f) {
    // First before the middle of the door, or he would hang on its frame, then through it.
    const v = f.siege, in1 = v.in, k = v.door?.pop();
    if (k) return { ...k, sure: true };
    for (let i = 0; i < 10; i++) {
      const a = random() * 7, d = 2 + random() * 4.5, n = Math.ceil(d / 0.4), x = f.x + sin(a) * d, z = f.z + cos(a) * d;
      // Whoever has got in stays in the house, and nobody else strays into it.
      if (g.world.inHouse(x, z) !== in1 || !indoors({ x, z }, -1)) continue;
      let free = true;
      for (let k = 1; k <= n && free; k++) free = !g.world.blocked(f.x + ((x - f.x) * k) / n, f.z + ((z - f.z) * k) / n, 0.3, "dead");
      if (free) return { x, z };
    }
    return null;
  }
  // How he stands in the crowd: leaning against the one before him, arms through the bars or over the logs. After the pose of everybody.
  function stand(f, dt) {
    const v = f.siege, r = f.rig, in1 = pressed(f) && !(f.stun > 0) && !r.beast && f.kind !== "leaper";
    v.up += ((in1 ? 1 : 0) - v.up) * min(1, dt * 5);
    // Whoever lies there he steps over.
    if (v.slot && !v.there && g.corpses.some((c) => gap(c, f) < 0.7)) f.g.position.y += 0.15;
    if (v.up < 0.02 || !v.slot) return;
    const p = v.slot, t = f.idle * 1.15 + v.n * 1.7, k = v.up, push = v.place.push, want = v.want, lvl = level(s), row = p.row, beats = f.beat > 0, [L, R] = r.arms;
    const lean = 0.1 + push * 0.2 + want * 0.1 + sin(t * 0.8) * 0.03;
    r.torso.rotation.x = mix(r.torso.rotation.x, lean, k);
    r.torso.rotation.y += sin(t * 0.9) * 0.1 * k;
    r.hips.position.z = (push * 0.1 - 0.02 + sin(t * 0.7) * 0.015) * k;
    // One foot back: he pushes with all he has.
    r.legs.forEach((l, i) => { l.up.rotation.x += (i ? 0.34 : -0.16) * push * k; l.low.rotation.x += (i ? 0.1 : 0.26) * push * k; });
    const a = turned(atan2(s.x - f.x, s.z - f.z) - f.dir), eye = max(-0.9, min(0.9, a)) * want;
    r.head.rotation.set(mix(r.head.rotation.x, -lean * 0.4 - 0.05 + sin(t * 0.6) * 0.1 * (1 - want), k), mix(0, eye, k), r.head.rotation.z * (1 - want * 0.4));
    if (beats) return;
    // Over the logs, straight through between bars, and behind somebody over his shoulders. Without him in sight their hands only hang in it.
    const high = row ? -2.3 : lvl === 1 ? -2.5 : lvl > 2 && !p.slit ? -2.25 : -1.62, low = row ? -1.5 : high + 0.38, grab = sin(t * (2 + want * 3.4)) * (0.07 + want * 0.16), grab2 = cos(t * (1.7 + want * 3)) * (0.07 + want * 0.16), reach = mix(0.35, 1, max(want, push * 0.8));
    const up = mix(low, high, reach) - lean * 0.6, wide = row ? 0.3 : 0.16, aim = eye * 0.5;
    L.up.rotation.set(mix(L.up.rotation.x, up + grab, k), 0, mix(L.up.rotation.z, -wide + aim + grab2 * 0.5, k));
    R.up.rotation.set(mix(R.up.rotation.x, up - grab2 + (v.n % 3) * 0.1, k), 0, mix(R.up.rotation.z, wide + aim + grab * 0.5, k));
    L.low.rotation.set(mix(L.low.rotation.x, -0.12 - (1 - reach) * 0.5 + grab2 * 0.6, k), 0, 0);
    R.low.rotation.set(mix(R.low.rotation.x, -0.1 - (1 - reach) * 0.6 + grab * 0.6, k), 0, 0);
  }

  // ---------- the crowd at the fence ----------
  // They gather, lean in all together, and let go. At the height of it the piece loses what all of it since the last wave was worth.
  function press(p, k, dt) {
    const b = built(p.i), o = thing(p.i);
    p.n = p.slots.filter((v) => v.f && v.f.siege.there && v.row < 3).length;
    if (!b || !p.n) { p.push = 0; if (k < 3) U.quake.value[k].x = -1; return; }
    const was = p.t, lvl = level(s), [nx, nz] = outward(p.i), v = loud(p, 26), at = { x: p.q.x, z: p.q.z };
    p.t += dt;
    const u = p.t / WAVE;
    p.push = u < 0.2 ? ease(u / 0.2) : u < 0.42 ? 1 : 1 - ease((u - 0.42) / 0.16);
    if (p.t >= WAVE) p.t = random() * -0.8;
    if (was < WAVE * 0.2 && p.t >= WAVE * 0.2) {
      b.hp -= pressure(lvl, p.n) * WAVE * fortHp(b, s);
      if (v > 0.05) { g.play("lean", v, lvl, side(at)); g.burst(at.x + (random() - 0.5) * 2, 1.1, at.z, lvl === 1 ? [0xb98a5c, 0x8f6843] : lvl === 2 ? [0xffd27a, 0x8a9aa2] : [0xc8c0b4, 0xa8a098], 3, 0.5, 0.045); }
      if (gap(at, s) < 5) g.shake(0.05);
      g.world.wear();
      if (b.hp <= 0) return give(p, b);
    }
    // The whole piece trembles as long as they lean against it.
    const give1 = p.push * min(1, 0.3 + p.n / 6), soft = SWAY[lvl] * (1.7 - 0.7 * (b.hp / fortHp(b, s))), x = soft * (give1 * 0.85 + sin(clock * 43) * 0.17 * give1 + (0.5 + 0.5 * sin(clock * 2.3 + p.i)) * 0.15 * min(1, p.n / 3));
    if (k < 3) U.quake.value[k].set(p.id, -nx * x, -nz * x, 1.8);
    if (p.q.gate && o) { o.g.position.x = o.x - nx * x; o.g.position.z = o.z - nz * x; }
    if ((p.moan -= dt) < 0) { p.moan = 2.2 + random() * 2.4; if (v > 0.03) g.play("moan", v * 1.1, round(p.n / 2) + 1, side(p)); }
  }
  // It has given way: all of them pour in.
  function give(p, b) {
    const list = p.slots.map((v) => v.f).filter(Boolean);
    g.hitWall(b, 1);
    for (const f of list) { leave(f); f.siege.rush = 5; f.wait = random() * 0.5; if (joined(f, s) && gap(f, s) < 15) f.alert = true; }
    still();
    think = 0;
  }
  // Too near to the bars, and they have him.
  function claws(f, dt) {
    const v = f.siege;
    if (!pressed(f) || v.slot.row || gap(f, s) > ARM || g.rolls || g.hides || (s.l || 0)) { v.claw = min(v.claw, 0) - dt * 0.2; v.claw = max(-0.5, v.claw); return; }
    v.want = 1;
    if ((v.claw += dt) < 0.5) return;
    v.claw = -0.8 - random() * 0.6;
    g.play("attack", 0.5);
    g.damage(max(1, f.spec.hit * SCRATCH), f.spec.name.toLowerCase(), f);
  }

  // ---------- the doors ----------
  function bang(o, dt) {
    const { d } = o, n = o.posts.filter((p) => p.f?.siege.there).length;
    if (!d) return;
    if (d.broke) {
      // One after the other they come in by it.
      if ((o.next -= dt) < 0) { const f = o.posts.map((p) => p.f).filter((v) => v && !v.alert)[0]; o.next = NEXT * (0.8 + random() * 0.5); if (f) { leave(f); Object.assign(f.siege, { in: true, door: [1.7, -0.3].map((k) => ({ x: o.x - o.out[0] * k, z: o.z - o.out[1] * k })), goal: null, idle: 0 }); } }
      return;
    }
    if (!n) return;
    const gone = (q.doors[d.id] = (q.doors[d.id] || 0) + batter(s.estate.house || 0, n) * dt);
    if (gone < 1) return;
    d.broke = { x: d.x + o.out[0], z: d.z + o.out[1] };
    d.still = false;
    d.rattle = 0;
    o.next = 0.3;
    g.world.latch(d, false);
    g.play("break", 1);
    g.say(SAID.door);
    if (loud(o) > 0.05) { g.play("slam", loud(o), 0, side(o)); g.burst(o.x, 1.1, o.z, [0xb98a5c, 0x8f6843], 14, 1.2, 0.12); }
  }

  // ---------- one step of the clock ----------
  function step(dt) {
    clock += dt;
    // First what he has been thinking meanwhile, then this.
    if (over > 0 && (over -= dt) <= 0 && !s.zone) { if (g.bubble.speaks(s)) over = 0.4; else g.speak(SAID.over[+(Object.keys(s.folk).length > 0)]); }
    if (!on) return;
    if (s.zone) return void (on = false);
    // A horde comes: whoever was there goes with it.
    if (s.wave) return void release();
    if (!g.foes.some((f) => f.siege)) return end();
    if (tell > 0 && (tell -= dt) <= 0) announce();
    if ((think -= dt) < 0) {
      think = 0.24;
      const { yard } = assign();
      if (yard.length) guards.fight(yard.length, first ? beside1 : null);
      first = false;
    }
    latches();
    for (const f of g.foes) if (f.siege) { if (f.siege.rush > 0) f.siege.rush -= dt; claws(f, dt); if (g.gone) return; }
    for (let k = 0, now = places; k < now.length && now === places; k++) press(now[k], k, dt);
    for (const o of fronts) bang(o, dt);
    guards.step(dt, !loose() && !guards.list.some((m) => m.state === "bars"));
    for (const p of places) if (p.q.gate) { const o = thing(p.i); if (o) g.world.latch(o, !opens(o)); }
    if ((kept -= dt) < 0) { kept = 0.8; write(); }
  }
  // He is in the middle of it, and only then a gate with a crowd before it opens.
  const opens = (o) => [s, ...(g.front ? [g.front] : [])].some((v) => abs(v.x - o.x) < o.hw && abs(v.z - o.z) < o.hd + 0.12);
  const write = () => { q.list = mine().map((f) => ({ n: f.siege.n, k: f.siege.k, v: f.siege.v, hp: Math.ceil(f.hp), x: +f.x.toFixed(2), z: +f.z.toFixed(2), ...(f.siege.in ? { in: 1 } : {}) })); };
  // Where one of his people stands when he comes home in the middle of the fight: beside those who bang at a door.
  function beside1() {
    const list = mine().filter((f) => inYard(f) && !f.siege.slot).sort((a, b) => gap(a, s) - gap(b, s)), f = list[guards.list.length % max(1, min(3, list.length))];
    for (let i = 0; f && i < 18; i++) { const a = f.dir + PI + (i % 2 ? 1 : -1) * i * 0.18, x = f.x + sin(a) * 1.75, z = f.z + cos(a) * 1.75; if (!g.world.blocked(x, z, 0.3, "hero") && !g.world.inHouse(x, z) && hypot(x - s.x, z - s.z) > 1.5 && !guards.list.some((m) => hypot(m.x - x, m.z - z) < 1.2)) return { x, z, dir: a + PI }; }
    return null;
  }
  function announce() {
    q.done = 1;
    const who = loose() && g.people().find((p) => p.inside && !p.gone && !p.guard);
    // Whoever has hidden calls from inside, and if nobody lives here he sees it himself.
    if (who && fronts.some((o) => o.posts.some((p) => p.f))) g.bubble.say(who.o, SAID.doors, 3);
    // At the lower edge, where it does not lie on the fight.
    else g.say(!loose() ? SAID.fence : fronts.some((o) => o.d) ? SAID.doors : SAID.yard, 3000);
  }
  function calm() {
    still();
    latches(true);
    for (const o of fronts) for (const p of o.posts) p.f = null;
    on = false;
    guards.step(0, true);
    Object.assign(q, { list: [], spots: [], doors: {}, heat: 0, more: 0 });
  }
  function end() {
    calm();
    q.clear = s.time;
    over = 1.1;
  }
  function release() { for (const f of mine()) { leave(f); f.siege = null; f.alert = true; } calm(); }
  // One more has heard him: he comes along the fence, out of sight.
  function come() {
    const far = g.world.edge - 1.1;
    for (let i = 0; i < 60; i++) {
      const u = (random() * 2 - 1) * far, [x, z] = [[u, -far], [u, far], [far, u], [-far, u]][Math.floor(random() * 4)], d = min(...places.map((p) => gap(p, { x, z })));
      if (hypot(x - s.x, z - s.z) < 13 || d < 9 || d > (i < 40 ? 22 : 99) || g.world.blocked(x, z, 0.35, "dead")) continue;
      const v = one(q, random() < 0.3 ? "runner" : "walker"), f = raise(v, { x, z });
      q.list.push(v);
      f.siege.fresh = false;
      think = 0;
      return f;
    }
    // No place for him just now: another time.
    q.more++;
    return null;
  }

  return {
    get on() { return on; }, get places() { return places; }, get fronts() { return fronts; }, get guards() { return guards.list; }, get state() { return q; },
    // He sets out, and he is home again, see arrive() in game.js.
    trip(to) { if (!to && s.zone) return comes(s); if (to && !s.zone) leaves(s); return false; },
    enter, step, mind, lead, stand, pressed,
    // He belongs to the crowd at the fence, and one sees him between the bars and over the logs. Only stone has to sink before him, like
    // every wall before somebody.
    outside: (f) => !!f.siege?.slot && level(s) < 3,
    // Nobody hurries who only hangs at the bars, but those who have broken in do.
    pace: (f) => (f.siege?.rush > 0 && f.alert ? 1.35 : 1),
    // How near to each other they may stand: at the bars shoulder to shoulder.
    room: (f) => (f.siege?.slot ? 0.42 : f.siege?.post ? 0.5 : 0.75),
    // He neither sees nor hears the hero.
    blind: (f) => !!f.siege && f.siege.blind,
    prey: (f) => f.siege?.prey || null,
    hurt: (m, hit) => guards.hurt(m, hit),
    passes: guards.passes,
    // Does a blow with this get through to him, between the bars?
    through: (f, k) => pressed(f) && SLIM.includes(k),
    // Somebody near to him whom nothing holds back, whether he has seen the hero already or not.
    near: (far) => on && g.foes.some((f) => f.siege && !f.siege.blind && gap(f, s) < far && !(f.l || 0) === !(s.l || 0)),
    // They are in the yard: whoever does not fight hides.
    get alarm() { return loose(); },
    heard(r, at) { if (!on || !places.length || clock - called < 8 || !indoors(at, 3)) return; if (hears(q, r)) { called = clock; come(); } },
    // He has struck at them through the bars.
    hit(f) { const v = f.siege; if (v?.place) guards.help(v.place.i, v.place.n); },
    // One of them has fallen. What he has on him jumps over the fence, to the side on which the hero stands.
    fell(f, c) {
      const v = f.siege;
      if (!v) return;
      if (v.slot && indoors(s)) { const [nx, nz] = outward(v.place.i), { q: o } = v.place; c.toss = { x: o.along ? f.x : o.x - nx * 1.15, z: o.along ? o.z - nz * 1.15 : f.z, l: 0 }; }
      leave(f);
      // Struck off at once: whoever closes the page now does not find him there again.
      q.list = q.list.filter((o) => o.n !== v.n);
      think = 0;
    },
    // He has fainted in his own yard, or died on his way: until he comes to they have gone.
    faint() { if (on) calm(); const v = stateOf(s); if (v) { Object.assign(v, { clear: s.time, list: [], spots: [], doors: {} }); delete v.left; } },
    // A gate with a crowd before it does not open by itself. Nothing for every other one.
    gate(o) { return places.some((p) => p.q.gate && o.built?.i === p.i && p.n) ? opens(o) : undefined; },
    // From which share of its strength on a piece asks to be mended: with a crowd at it not for every scratch.
    worn: (o) => (places.some((p) => o.built?.i === p.i && p.n > 0) ? BENT : 1),
    // For the small map: where they are, and how many.
    signs() {
      if (!on) return [];
      const list = places.filter((p) => p.n).map((p) => ({ x: p.x, z: p.z, n: p.n })), yard = mine().filter((f) => !f.siege.slot);
      if (yard.length) list.push({ x: yard.reduce((a, f) => a + f.x, 0) / yard.length, z: yard.reduce((a, f) => a + f.z, 0) / yard.length, n: yard.length });
      return list;
    },
  };
}
