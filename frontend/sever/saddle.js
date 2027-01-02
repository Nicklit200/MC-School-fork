// He gets on his bicycle or his motorcycle and rides it himself: at home it stands where he has left it, he swings his leg over it,
// the stick rides, and over the green border he is on his way. Out there it waits for him where he got off. How it is driven:
// drive.js, how it looks: mounts.js, whom it runs into: bumper.js, what it needs and how far it gets: cycle.js. For the car the
// same is done in cars.js.
import { BUILDS } from "./data.js";
import { FEEL, around, coming, loose, outline, ride, seen, spot } from "./drive.js";
import { WHY, came, oiled, still } from "./cycle.js";
import { berthOf, covers, garageOf } from "./bay.js";
import { garaged } from "./carbay.js";
import { isBig } from "./halls.js";
import { UP, beam, mount, moves, sit } from "./mounts.js";
import { rest } from "./lean.js";
import { ahead, bumps, BLOW } from "./bumper.js";
import { dispose } from "./models.js";
import { createHanging } from "./hanging.js";
import { KITS, many } from "./outfit.js";
import { glyph } from "./icons.js";
import { more } from "./sound.js";
import { rev } from "./fogsound.js";
import { sparely } from "./spare.js";

const { sin, cos, abs, min, max, hypot, atan2, random, PI: P } = Math;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), ease = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }, trim = (v) => Math.round(v * 1000) / 1000;

more(({ tone, hiss, rnd, sfx }) => ({
  // Tyres on gravel, a wheel that runs free, the stand that snaps up or down, his weight on the springs.
  gravel(t, v) { hiss(t, 0.16, rnd(900, 1500), 0.16 * v, { q: 0.7, attack: 0.03 }); for (let i = 0; i < 3; i++) hiss(t + rnd(0, 0.14), 0.02, rnd(2200, 4200), 0.13 * v, { q: 2 }); },
  ratchet2(t, v) { for (let i = 0; i < 3; i++) tone(rnd(1900, 2300), t + i * 0.035, 0.012, 0.02 * v, "square", sfx(), 0.001); },
  prop(t, v) { tone(rnd(620, 700), t, 0.07, 0.12 * v, "triangle", sfx(), 0.001, 0.7); hiss(t, 0.04, 2500, 0.22 * v, { q: 2 }); tone(180, t + 0.02, 0.06, 0.12 * v, "sine", sfx(), 0.002, 0.6); },
  mount(t, v) { hiss(t, 0.2, 700, 0.16 * v, { attack: 0.06, type: "lowpass" }); for (const d of [0.16, 0.24]) tone(rnd(300, 360), t + d, 0.09, 0.03 * v, "sawtooth", sfx(), 0.02, 1.3); },
  // It turns over and does not catch.
  cough(t, v) { for (let i = 0; i < 3; i++) { const a = t + i * 0.34; hiss(a, 0.1, 480, 0.36 * v, { type: "lowpass" }); tone(52 - i * 4, a + 0.05, 0.13, 0.26 * v, "sawtooth", sfx(), 0.01, 0.7); } hiss(t + 1.05, 0.4, 300, 0.16 * v, { type: "lowpass", attack: 0.05 }); },
  skid(t, v) { hiss(t, 0.3, rnd(700, 900), 0.26 * v, { q: 0.8, attack: 0.03, bend: 0.6 }); },
}));

// The bicycle has a box behind the seat, the motorcycle its bags.
const KINDS = ["bike", "moto"], BOX = { bike: "Багажник", moto: "Сумки" }, NAME = { bike: "Велосипед", moto: "Мотоцикл" }, ON = { bike: "Сесть на велосипед", moto: "Сесть на мотоцикл" };
// Seconds until he sits, until he stands beside it, and until he is on his feet again after a fall.
export const IN = 0.62, OUT = 0.42, FALL = 1.05;
// From so far he reaches it, and from so far before its place in the garage it is rolled in by itself.
const REACH = 1.5, TIDY = 2.6;
// With studs in its tyres the motorcycle turns tighter and stands sooner, see outfit.js. It gets no faster.
const STUDS = { push: 7, brake: 15, circle: 1.2, grip: 21, pivot: 3 };

export function createSaddle(g) {
  const { s } = g;
  let on = null, bar = null, light = null, zoom = 1, tidy = null, eye = { x: 0, z: 0 };
  const hanging = createHanging(g);
  // Should a place have none of its own for it, it is put down where one comes in.
  const lay = (k) => { const b = s.built.find((v) => v.t === k), [x, z] = world().start; return b ? world().add(k, x, z, 0, { built: b, store: b, name: BUILDS[k].name }) : null; };
  const world = () => g.world, find = (k) => world()?.objects.find((o) => o.t === k && o.built) || null, all = () => world()?.objects.filter((o) => KINDS.includes(o.t) && o.built) || [];
  // Where nobody rides: into the house, into the big buildings of the settlement, into any room, up the stairs.
  let halls = [];
  const indoors = (x, z) => { const w = world(); return (w.inHouse(x, z, 0) && !garaged(s, x, z)) || (w.place ? !!w.place.stairAt(x, z, 0) : halls.some((o) => abs(o.x - x) < o.hw && abs(o.z - z) < o.hd)); };
  const hit = (x, z, r) => world().blocked(x, z, r, "hero", 0) || indoors(x, z), bad = (k) => outline(FEEL[k], hit), apart = (a, b) => !!world().between({ x: a.x, z: a.z, l: 0 }, { x: b.x, z: b.z, l: 0 });

  // Has it a place at home from which he can take it away? The bicycle has one from the first day.
  const homed = (k) => k === "bike" || !!garageOf(s);

  // ---------- where they stand ----------
  // A new place, or the same one after a new start of the page: who sat on something then sits on it again.
  function enter() {
    forget();
    halls = world().place ? [] : world().objects.filter((o) => isBig(o.t));
    const k = came(s), o = s.zone && KINDS.includes(k) && (find(k) || lay(k));
    if (o && s.cycle.at) put(o, ...s.cycle.at);
    if (!KINDS.includes(s.riding)) return;
    const q = find(s.riding);
    if (!q) return void (s.riding = "");
    take(q);
    Object.assign(on, { way: "ride", t: 9 });
    s.x = on.body.x; s.z = on.body.z; s.l = 0;
    g.facing = on.body.rot;
    show(true);
  }
  function put(o, x, z, rot, lift = 0) {
    world().set(o, x, z, rot);
    o.g.position.y = lift + world().floor(x, z, 0);
    o.g.rotation.z = 0;
    o.g.visible = true;
    o.down = 0;
    world().parked({ x, z, l: 0 });
  }
  // Written down where it stands, at every moment: the page may go away at any time.
  function keep(o, { x, z, rot }) {
    if (s.zone) s.cycle.at = [trim(x), trim(z), trim(rot)];
    else Object.assign(o.built, { x: trim(x), z: trim(z), rot: trim(rot) });
  }
  // The picture that only stands there makes room for the one that moves.
  function take(o) {
    // Against its wall it stands a little turned, and tilted: from there he takes it.
    const k = o.t, m = sparely(() => mount(k, o.built.grade || 0, o.built.kit)), wall = o.leans, q = wall && rest({ wheel: 2, bar: 1, seat: 1, carrier: 1, trunk: o.built.grade > 0 }), body = { x: q ? wall.face + q.gap : o.x, z: o.z, rot: (o.rot || 0) - (q?.yaw || 0), v: 0, w: 0, lean: 0 };
    on = { k, o, m, body, way: "in", t: 0, far: 0, pedal: 0.6, lift: max(0, o.g.position.y - world().floor(o.x, o.z, 0) - (o.down ? 0.12 : 0)), tip: o.down || (k === "moto" ? 0.055 : q ? -q.tilt : 0), turn: q?.turn || 0, leaned: !!q, stuck: 0, deep: 0, sound: 0, dust: 0, bell: 0, y: world().floor(o.x, o.z, 0), from: { x: s.x, z: s.z }, dir: g.facing, parked: { x: o.x, z: o.z } };
    world().remove(o);
    if (wall) world().lean(o, null);
    o.g.visible = false;
    world().root.add(m.g);
    draw(0);
    return on;
  }
  function leave() { hanging.end(); if (on) { down(true); } forget(); }
  // The place it stood in is gone, and the picture with it.
  function forget() { if (on) { on.m.g.removeFromParent(); dispose(on.m.g); on = null; show(false); } light?.removeFromParent(); tidy = null; }

  // ---------- his hand ----------
  function hand() {
    if (on || tidy) return null;
    let best = null, bd = REACH;
    for (const o of all()) {
      if (abs(o.x - s.x) > 3 || abs(o.z - s.z) > 3 || s.l) continue;
      const f = FEEL[o.t], [u, v] = seen(o, s), q = spot(o, 0, clamp(v, -f.long, f.long)), d = hypot(q.x - s.x, q.z - s.z);
      if (d >= bd || (world().place ? world().place.parted(s, q, 0) : apart(s, q))) continue;
      // Behind it stands its box, at home as well. Before its front wheel his hand means what can be hung on the motorcycle, see outfit.js.
      const box = o.built.store, n = box ? box.filter(Boolean).length : 0, back = !!box && v < -f.long * 0.62, no = still(s, o.t), tune = o.t === "moto" && v > f.long && abs(u) < 0.6 && !o.down && !s.zone && !!garageOf(s) && many(s) < KITS.length;
      bd = d;
      best = Object.assign((o.hand ??= { t: "saddle", r: 0.35, size: 1, l: 0, of: o }), back || tune ? spot(o, 0, back ? -0.75 : 0.75) : { x: o.x, z: o.z }, { what: back ? "box" : tune ? "tune" : "sit", gap: d, no });
      best.label = back ? BOX[o.t] + ": " + n + " из " + box.length : tune ? "Улучшить мотоцикл" : no ? NAME[o.t] + ": бак пуст" : o.down ? "Поднять и сесть" : ON[o.t];
      best.sub = tune ? "стоит улучшений: " + many(s) + " из " + KITS.length : back || !box ? "" : "сзади " + BOX[o.t].toLowerCase() + ": " + n + " из " + box.length;
      best.sign = back ? "pack" : tune ? "gears" : o.t;
    }
    return best;
  }
  function use(h) {
    const o = h.of;
    if (h.what === "box") return g.store(o);
    if (h.what === "tune") return g.tune();
    const no = still(s, o.t);
    if (no) { g.play("cough"); return void g.say(WHY[no], 3800); }
    climb(o);
  }
  function climb(o) {
    if (on) return;
    g.hush();
    const b = o.built;
    if (!s.zone) b.from ||= [b.x, b.z, b.rot || 0];
    take(o);
    s.riding = on.k;
    const [u] = seen(on.body, s);
    on.side = u < 0 ? -1 : 1;
    show(true);
    g.play("mount");
  }
  // He gets off, on the side where there is room for him.
  function off() {
    if (!on || on.way !== "ride") return;
    if (abs(on.body.v) > 1.2) return void (on.halt = true);
    // How one rides he does not have to read any more.
    const told = document.getElementById("toast");
    if (told?.textContent.startsWith("Ведите")) told.className = "";
    const { body, m } = on, free = (q) => !world().blocked(q.x, q.z, 0.27, "hero", 0) && !apart(body, q);
    const side = [[0.78, -0.1], [-0.78, -0.1], [0.8, 0.5], [-0.8, 0.5], [0, -1.35], [0, 1.3]].map(([u, v]) => spot(body, u, v));
    Object.assign(on, { way: "out", t: 0, halt: false, to: side.find(free) || { x: body.x, z: body.z } });
    body.v = body.w = 0;
    m.bar.rotation.y = 0.3;
    g.play("prop");
  }
  // On his feet: it stands there on its stand from now on.
  function down(quick = false) {
    const { o, body, k, m, lift } = on, at = { x: body.x, z: body.z, rot: body.rot };
    if (quick) { const q = spot(body, 0.78, -0.1); if (!world().blocked(q.x, q.z, 0.25, "hero", 0)) { s.x = q.x; s.z = q.z; } }
    keep(o, at);
    put(o, at.x, at.z, at.rot, o.built.loose || s.zone ? 0 : lift);
    // From now on this is its place.
    delete o.built.from;
    m.g.removeFromParent();
    dispose(m.g);
    light?.removeFromParent();
    on = null;
    s.riding = "";
    show(false);
    g.unstick(s);
    // Near its place: from there it is rolled home, the motorcycle under its roof, the bicycle to its wall.
    const bay = !s.zone && garageOf(s), slot = !s.zone && (bay || k === "bike") && berthOf(s, k), far = slot && hypot(slot.x - at.x, slot.z - at.z);
    if (slot && far < TIDY + 2 && ((bay && covers(bay, at, 1.2)) || far < TIDY)) { tidy = { o, from: { ...at, y: o.g.position.y }, to: slot, t: 0 }; if (slot.leans) { world().lean(o, slot.leans); o.g.rotation.z = rest({ wheel: 2, bar: 1, seat: 1, carrier: 1, trunk: o.built.grade > 0 }).tilt; tidy.tilt = o.g.rotation.z; } }
    g.save();
  }
  function rolls(dt) {
    const { o, from, to } = tidy, k = ease((tidy.t += dt / 0.8)), turn = around(to.rot - from.rot);
    o.g.position.set(from.x + (to.x - from.x) * k, from.y + (to.y - from.y) * k + world().floor(to.x, to.z, 0) * k, from.z + (to.z - from.z) * k);
    o.g.rotation.y = from.rot + turn * k;
    // The last bit it falls against the wall.
    if (tidy.tilt) o.g.rotation.z = tidy.tilt * (1 - ease((tidy.t - 0.7) / 0.3) ** 2);
    if (tidy.t < 1) return;
    delete o.built.loose;
    delete o.built.from;
    Object.assign(o.built, { x: to.x, z: to.z, rot: to.rot });
    tidy = null;
    put(o, to.x, to.z, to.rot, to.y);
    o.housed = true;
    g.play("prop", 0.7);
    g.save();
  }

  // ---------- on it ----------
  // Asked before he walks: true when his feet belong to it now. dir: where the stick pulls in the world, or nothing.
  function hold(dt, dir) {
    if (tidy) rolls(dt);
    if (!on) return false;
    on.t += dt;
    ({ in: swing, ride: rides, out: steps, fall: lies })[on.way](dt, dir);
    return true;
  }
  function swing(dt) {
    const { body, m, from } = on, t = on.t / IN, k = ease((t - 0.1) / 0.75), [, , sz] = m.seat, q = spot(body, 0, sz);
    s.x = from.x + (q.x - from.x) * k;
    s.z = from.z + (q.z - from.z) * k;
    g.facing = on.dir + around(body.rot - on.dir) * ease(t / 0.6);
    on.tip *= Math.exp(-dt * 7);
    if (t < 1) return;
    Object.assign(on, { way: "ride", t: 0, tip: 0, leaned: false });
    settle();
  }
  function settle() {
    const { k } = on;
    if (k === "moto") { g.play("kick"); g.noise(9); } else g.play("ratchet2");
    g.play("prop", 0.6);
    show(true);
    // Whoever gets on at home wants to go somewhere: the map lies before him. When he closes it he sits there and may ride about.
    if (!s.zone && !g.hunted(7)) g.whither();
  }
  function rides(dt, dir) {
    // The first time that he sits on something and has it in his hands.
    if (!s.count["once:saddle"] && !on.halt) { g.note("once:saddle"); g.say("Ведите джойстиком. Слезть: круглая кнопка", 4600); }
    const { k, body, o } = on, base = FEEL[k], kit = o.built.kit || {}, f = k === "bike" ? { ...base, fast: base.fast * oiled(s) } : kit.spikes ? { ...base, ...STUDS } : base, no = bad(k), w = world();
    if (on.halt) dir = null;
    const pull = dir ? { ...dir, k: min(1, g.pull()) } : null, v0 = body.v, got = ride(body, pull, dt, f, no), limit = w.edge + 1.1;
    // Off the lift and out of the garage: it belongs to the yard from now on.
    if (got.far > 0) { on.lift = max(0, on.lift - got.far * 0.45); if (!s.zone && homed(o.t) && !o.built.loose && hypot(body.x - on.parked.x, body.z - on.parked.z) > 0.4) o.built.loose = 1; }
    body.x = clamp(body.x, -limit, limit);
    body.z = clamp(body.z, -limit, limit);
    // It hangs in something, or nothing moves although he pulls: then it is lifted out of there, on this side of every wall.
    on.stuck = got.stuck && pull ? on.stuck + dt : 0;
    on.deep = pull && !on.lift && no(body) ? on.deep + dt : 0;
    if (on.stuck > 0.9 || on.deep > 0.7) { const q = loose(body, no, apart); if (q) Object.assign(body, q, { v: 0, w: 0 }); on.stuck = on.deep = 0; }
    if (got.hit > 0.55 && v0 > 3.5) { g.play("dent", min(0.6, v0 / 14)); g.shake(0.1); }
    if (on.halt && abs(body.v) < 0.6) { on.halt = false; return off(); }
    s.x = body.x; s.z = body.z;
    g.facing = body.rot;
    g.going(abs(body.v) > 0.5 || pull ? [sin(body.rot), cos(body.rot)] : [0, 0]);
    keep(o, body);
    on.far += got.far;
    // He treads as long as he wants to get on, then it runs free.
    if (pull) on.pedal += (got.far / 0.36) * 0.42;
    on.y += (w.floor(body.x, body.z, 0) - on.y) * min(1, dt * 12);
    noises(dt, pull, v0);
    const { thrown } = bumps(g, body, k, [base.wide + 0.08, base.long + (kit.ram ? 0.5 : 0.34)], dt, kit);
    if (thrown) { g.hurt(BLOW[k].hurt, thrown.spec.name.toLowerCase()); fall(thrown); }
  }
  function noises(dt, pull, v0) {
    const { k, body } = on, v = abs(body.v), soft = world().hard(body.x, body.z, 0) === 0;
    if (k === "moto") rev(0.1 + (v / FEEL.moto.fast) * 0.75 + (pull ? 0.08 : 0), min(1, v / FEEL.moto.fast), min(1, abs(body.w) / 2));
    if ((on.sound -= dt * max(0.4, v)) < 0) {
      on.sound = 1.5;
      if (v > 0.8) { g.play("gravel", min(1, v / 8) * (soft ? 1 : 0.4)); if (k === "bike") g.play(pull ? "chain" : "ratchet2", 0.8); g.noise(FEEL[k].loud * min(1, 0.4 + v / 6)); }
    }
    // Dust behind the rear wheel, more of it when he throws it around.
    const slides = v > 3.8 && abs(body.w) > 1.7, brakes = v0 - body.v > dt * FEEL[k].brake * 0.8 && v > 2.2;
    if ((on.dust -= dt) < 0 && soft && (v > FEEL[k].fast * 0.75 || slides || brakes)) { on.dust = k === "moto" ? 0.07 : 0.11; const q = spot(body, (random() - 0.5) * 0.2, -FEEL[k].long - 0.1); g.puff(q.x, 0.14 + on.y, q.z, 0xc8b48a, slides || brakes ? 1.5 : k === "moto" ? 1.35 : 0.9, 0.6); }
    if ((slides || brakes) && !(on.skid > 0)) { on.skid = 0.45; g.play("skid", soft ? 0.7 : 1); }
    on.skid = (on.skid || 0) - dt;
    if ((on.bell -= dt) < 0 && ahead(g, body, FEEL[k].long)) { on.bell = 6; ring(0.6); }
  }
  // The bell, or the horn of the motorcycle: his own people look up, and so does everybody else near by.
  function ring(v = 1) { g.play(on.k === "bike" ? "ring" : "honk", on.k === "bike" ? v : v * 0.6, on.k === "bike" ? undefined : 1.35); g.noise(on.k === "bike" ? 7 : 14); }
  function steps() {
    const { body, m, to } = on, k = ease(on.t / OUT), q = spot(body, 0, m.seat[2]);
    s.x = q.x + (to.x - q.x) * k;
    s.z = q.z + (to.z - q.z) * k;
    on.tip = (on.k === "moto" ? 0.055 : 0) * k;
    if (on.t >= OUT) down();
  }

  // ---------- off it, against his will ----------
  // by: who has hit him, or nothing. He flies to the other side, and it lies there.
  function fall(by = null) {
    if (!on || on.way === "fall") return;
    const { body } = on, a = by ? atan2(body.x - by.x, body.z - by.z) : body.rot + P / 2, [u] = by ? seen(body, by) : [-1];
    Object.assign(on, { way: "fall", t: 0, halt: false, dx: sin(a), dz: cos(a), over: u > 0 ? 1 : -1, slide: min(4, abs(body.v) * 0.6) });
    s.riding = "";
    s.x = body.x; s.z = body.z;
    show(false);
    g.play("crash");
    g.shake(0.35);
    for (let i = 0; i < 4; i++) g.puff(body.x + (random() - 0.5), 0.2, body.z + (random() - 0.5), 0xc8b48a, 1.7, 0.7);
  }
  function lies(dt) {
    const { body } = on, t = on.t / FALL, v = max(0, 1 - on.t / 0.42);
    // He himself is thrown aside, never through a wall.
    if (v > 0) g.slide(s, on.dx * v * 8.8 * dt, on.dz * v * 8.8 * dt, 0.25, "hero");
    if (on.slide > 0.05) { const q = { x: body.x + sin(body.rot) * on.slide * dt, z: body.z + cos(body.rot) * on.slide * dt, rot: body.rot }; if (!bad(on.k)(q)) { body.x = q.x; body.z = q.z; } on.slide *= Math.exp(-dt * 6); }
    if (t < 1) return;
    const { o, over, m, k } = on, at = { x: body.x, z: body.z, rot: body.rot };
    if (!s.zone && homed(k)) o.built.loose = 1;
    keep(o, at);
    put(o, at.x, at.z, at.rot);
    // It lies there until he picks it up.
    o.g.rotation.z = over * (k === "moto" ? 1.12 : 1.36);
    o.g.position.y += 0.1;
    o.down = over * (k === "moto" ? 1.12 : 1.36);
    delete o.built.from;
    m.g.removeFromParent();
    dispose(m.g);
    light?.removeFromParent();
    on = null;
    g.unstick(s);
    g.save();
  }

  // ---------- he comes in on it ----------
  // Where he has come from the border it rolls out the last two metres, then the stick is his. home: in his yard he gets off where it has
  // come to a stop: there is nothing to be done from up there.
  function come(k, start, home) {
    const o = find(k) || lay(k);
    if (!o) return void (s.riding = "");
    const f = FEEL[k], no = bad(k), [x, z] = start, in0 = home ? atan2(-0.58, -0.81) : atan2(-x, -z);
    // It must not be in its own way.
    world().remove(o);
    let at = null, run = 0;
    // First a way that is free for all of it, then for a shorter one, then only a place.
    for (const far of [2, 1.2, 0]) for (let r = 0; r < 5 && !at; r += 0.6) for (let i = 0; i < (r ? 10 : 1) && !at; i++) {
      const cx = x + sin((i * P) / 5) * r, cz = z + cos((i * P) / 5) * r;
      for (const t of [0, 0.35, -0.35, 0.8, -0.8, 1.3, -1.3, P]) {
        const rot = in0 + t, clear = [0, 0.33, 0.66, 1, 1.25].every((u) => !no({ x: cx - sin(rot) * far * (1 - u), z: cz - cos(rot) * far * (1 - u), rot }));
        if (clear && (r === 0 || !apart({ x, z }, { x: cx, z: cz }))) { at = { x: cx - sin(rot) * far, z: cz - cos(rot) * far, rot: around(rot) }; run = far; break; }
      }
    }
    if (!world().objects.includes(o)) world().set(o, at?.x ?? x, at?.z ?? z, at?.rot ?? in0);
    if (!s.zone && homed(k)) o.built.loose = 1;
    take(o);
    s.riding = k;
    Object.assign(on, { way: "ride", t: 0, lift: 0, tip: 0, halt: !!home, y: world().floor(on.body.x, on.body.z, 0) });
    on.body.v = coming(run, f);
    keep(o, on.body);
    s.x = on.body.x; s.z = on.body.z; s.l = 0;
    g.facing = on.body.rot;
    show(true);
    eye.x = eye.z = 0;
  }

  // ---------- in every picture ----------
  function draw(dt) {
    const { m, body, way, t } = on, turn = clamp(body.w * 0.32, -0.55, 0.55) * (abs(body.v) > 0.3 || way === "ride" ? 1 : 0.4);
    on.turn += (turn - on.turn) * min(1, dt * (on.leaned && way === "in" ? 6 : 12));
    m.g.position.set(body.x, (on.y || 0) + on.lift, body.z);
    m.g.rotation.set(0, body.rot, 0);
    m.body.rotation.z = way === "fall" ? on.over * ease(t / 0.34) * (on.k === "moto" ? 1.12 : 1.36) : on.tip - (body.lean || 0);
    m.body.position.y = way === "fall" ? 0.1 * ease(t / 0.3) : 0;
    moves(m, on.far, way === "ride" || way === "fall" || on.leaned ? on.turn : on.turn * (1 - ease(t / 0.4)), on.pedal);
    if (m.stand) m.stand.rotation.x = way === "ride" || way === "fall" || on.leaned ? UP : way === "in" ? UP * ease(t / IN) : UP * (1 - ease(t / OUT));
  }
  function animate(dt) {
    hanging.animate(dt);
    if (on) draw(dt);
    // The light of the motorcycle lies on the ground before it.
    const lit = on?.k === "moto" && on.way === "ride";
    if (!lit) light?.removeFromParent();
    else {
      const far = !!on.o.built.kit?.lamp;
      if (light && light.userData.far !== far) { light.removeFromParent(); light = null; }
      if (!light) { light = far ? beam([0.6, 4.6], 13, 1) : beam([0.3, 2.5], 8, 1); light.userData.far = far; }
      if (light.parent !== on.m.g) on.m.g.add(light);
      const [, y, z] = on.m.lamp;
      light.visible = true;
      light.position.set(0, 0.07, z + 0.1);
      light.rotation.y = on.turn * 0.7;
      light.material.opacity = (far ? 0.6 : 0.4) + random() * 0.03;
      light.userData.stars[0].position.set(0, y - 0.07, 0.02);
    }
    // From higher up while it runs, and the picture looks where it goes.
    const v = on && on.way === "ride" ? abs(on.body.v) : 0, to = hanging.on ? 0.6 : on ? 1.04 + min(0.16, v * 0.018) : 1, ax = on ? sin(on.body.rot) * v * 0.3 : 0, az = on ? cos(on.body.rot) * v * 0.3 : 0;
    zoom += (to - zoom) * min(1, dt * 2.6);
    eye.x += (ax - eye.x) * min(1, dt * 3);
    eye.z += (az - eye.z) * min(1, dt * 3);
  }
  // Called after the usual pose.
  function posture(r) {
    if (r.tilted && (!on || on.way === "fall" || on.way === "out")) { r.g.rotation.z = 0; r.torso.rotation.z = 0; r.head.rotation.y = 0; r.tilted = false; }
    if (!on) return;
    const { m, body, way, t } = on;
    if (way === "fall") {
      // Over the handlebar onto his back, and up again.
      const k = ease(t / 0.3) * (1 - ease((t - 0.52) / 0.5)), up = sin(clamp(t / 0.34, 0, 1) * P);
      r.g.rotation.set(-1.42 * k, atan2(-on.dx, -on.dz), 0, "YXZ");
      r.g.position.y += 0.14 * k + up * 0.5;
      r.arms.forEach((arm, i) => { arm.up.rotation.z += (i ? 1 : -1) * 0.9 * k; });
      r.fell = true;
      return;
    }
    const k = way === "ride" ? 1 : way === "in" ? ease((t / IN - 0.3) / 0.6) : 1 - ease(t / OUT / 0.8), over = way === "in" ? sin(clamp((t / IN - 0.15) / 0.75, 0, 1) * P) : way === "out" ? sin(clamp(t / OUT, 0, 1) * P) * 0.7 : 0;
    sit(r, m, k, on.pedal, { hurry: min(1, abs(body.v) / 10), over: over * 0.9, look: clamp(body.w * 0.16, -0.5, 0.5), sway: m.crank && abs(body.v) > 1 ? sin(on.pedal) * 0.5 : 0 });
    r.tilted = true;
    if (way === "ride") {
      const q = spot(body, 0, m.seat[2]);
      r.g.position.set(q.x, (on.y || 0) + on.lift, q.z);
      r.g.rotation.set(0, body.rot, -(body.lean || 0));
    } else r.g.position.y += (on.lift + 0.03) * k + over * 0.12;
  }
  // His figure stands straight again.
  // He is dead: it tips over beside him. u: how far.
  const tip = (u) => { if (!on) return; on.m.body.rotation.z = u * (on.k === "moto" ? 1.12 : 1.36); on.m.body.position.y = 0.1 * u; };
  const upright = (r) => { if (r.fell && !on) { r.g.rotation.order = "XYZ"; r.g.rotation.x = r.g.rotation.z = 0; r.fell = false; } };

  // ---------- the buttons while he sits on it ----------
  function show(yes) {
    if (!bar) {
      if (!yes) return;
      bar = document.createElement("div");
      bar.id = "ridebar";
      bar.className = "carbar";
      document.getElementById("hud").append(bar);
      bar.addEventListener("pointerdown", (e) => { const b = e.target.closest("[data-c]"); if (!b || !on) return; e.preventDefault(); e.stopPropagation(); ({ out: off, horn: () => on.way === "ride" && ring(), pocket: box })[b.dataset.c]?.(); b.classList.add("down"); setTimeout(() => b.classList.remove("down"), 160); });
    }
    if (bar.hidden !== !yes || yes) document.body.classList.toggle("seated", yes);
    bar.hidden = !yes;
    if (!yes) return;
    const b = (k, pic, name) => '<button class="round ' + k + '" data-c="' + k + '" aria-label="' + name + '">' + glyph(pic) + "</button>", store = on.o.built.store;
    bar.innerHTML = b("out", "exit", "Слезть") + b("horn", on.k === "bike" ? "bell" : "horn", on.k === "bike" ? "Звонок" : "Сигнал") + (store && s.zone ? b("pocket", "pack", BOX[on.k]) : "");
  }
  function box() { if (on?.way !== "ride" || !s.zone) return; on.body.v = 0; g.store(on.o); }
  function key(k) {
    if (!on) return false;
    if (on.way !== "ride") return true;
    const f = { KeyE: off, Space: () => ring(), KeyQ: () => ring(), KeyG: box }[k];
    f?.();
    return !!f || ["KeyF", "KeyX", "ControlLeft", "KeyB", "KeyR", "KeyH"].includes(k);
  }

  return {
    enter, leave, forget, tip, hand, use, hold, animate, posture, upright, come, fall, off, key, climb,
    // A place on it: for the mark over it, wherever it stands.
    where(k) { const o = find(k); return o ? { x: o.x, z: o.z, high: 1.75, l: 0 } : null; },
    // Its box for whoever puts something in without a window, see ferry.js: where it sits, what lies in it, and where one stands at it, behind it first.
    trunk(k) { const o = find(k), v = -FEEL[k].long; return o?.built.store ? { ...spot(o, 0, -0.75), list: o.built.store, stand: [[0, v - 0.7], [0.65, v - 0.5], [-0.65, v - 0.5], [0.8, v], [-0.8, v]].map(([u, w]) => spot(o, u, w)) } : null; },
    // Something is hung on the motorcycle, see hanging.js: he sees it from near by.
    hang(k, then) { const o = find("moto"); if (o && !on) hanging.begin(o, k, then); else then?.(); },
    gaze: (at) => (hanging.on ? hanging.gaze(at) : on || abs(eye.x) + abs(eye.z) > 0.05 ? { x: at.x + eye.x, z: at.z + eye.z } : at),
    get on() { return on?.k || ""; }, get busy() { return !!on || hanging.on; }, get way() { return on?.way || ""; }, get body() { return on?.body || null; }, get zoom() { return zoom; },
    // While he flies nobody hits him again.
    get safe() { return on?.way === "fall"; },
    // Where his lamp shines, for a light the game has to spare.
    get lamp() { return on?.k === "moto" && on.way === "ride" ? { ...spot(on.body, 0, on.o.built.kit?.lamp ? 6 : 4), y: on.o.built.kit?.lamp ? 1.7 : 1.3, power: on.o.built.kit?.lamp ? 20 : 11 } : null; },
    get tidy() { return !!tidy; },
  };
}
