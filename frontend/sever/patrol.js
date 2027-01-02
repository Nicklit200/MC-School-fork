// What goes on at the shop in the town: the crowd beats against the windows, somebody behind them makes signs with a lamp,
// and a street further on stands a police car whose siren has some life left. As long as it howls all of them go there and
// have eyes for nothing else, and in that time the hero has to get to the back door. The numbers and the places: lure.js,
// the picture: shop.js, the voice of the siren: wail.js.
import { WORDS, heard } from "./people.js";
import { pose } from "./models.js";
import { villager } from "./homes.js";
import { rest } from "./folk3d.js";
import { sparely } from "./spare.js";
import { BACK, CAR, CHASE, DOOR, FAINT, FEW, HATCH, HOWL, LISTEN, LOOK, LOW, NEAR, PACE, REST, SHUT, SILL, START, TIMES, TOUCH, YARD, duty, howling, lamp, left, ready, spent } from "./lure.js";
import { beacon, flash, glow, moved, shine } from "./shop.js";
import { wail } from "./wail.js";

const P = Math.PI, W = WORDS.shop, turned = (a) => Math.atan2(Math.sin(a), Math.cos(a)), gap = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), rnd = (a, b) => a + Math.random() * (b - a);
// The middle of the crowd before the shop. From here on the hero has seen them, and from here somebody inside tells him to
// be quiet.
const FRONT = { x: -15.2, z: -1.2 }, SEEN = 16.5, HAIL = 25;
// What the camera shows him then: all of them, left of the middle, so that there is room for her words beside them.
const VIEW = { x: -12.8, z: -2.9 };
// And then the car with the siren, right of the tasks, with some of them beside it.
const POINT = { x: -18.6, z: 3.4 };
// One blow of a fist takes so long.
const PUNCH = 0.34;
// The way of the one inside: from the window past the shelves and through the office to the back door.
const INSIDE = [[-18, -4.35], [-18, -5.6], [-9.8, -5.6], [-9.85, -10.9], [-9.75, -11.75]].map(([x, z]) => ({ x, z })), STEP = 3.1;
// The camera: how much wider and for how long, when he sees them, when the siren begins, and when the door opens.
const SIGHT = [5.6, 0.8], THERE = [3.2, 0.55], FIRST = [6.4, 0.5], AGAIN = [3.6, 0.36], EXIT = [4, -0.08];
const COS = Math.cos(0.62), SIN = Math.sin(0.62);

// g: what it needs of the game, see game.js.
export function createPatrol(g) {
  const { s } = g, light = beacon(), bar = document.createElement("div"), side = (o) => (0.9 * ((o.x - s.x) * COS - (o.z - s.z) * SIN)) / Math.max(7, gap(o, s));
  bar.id = "howl";
  bar.innerHTML = "<i></i><b></b>";
  bar.hidden = true;
  g.host.append(bar);
  g.scene.add(light);
  light.visible = false;
  // o: the back door, car: the thing his hand means, door: the leaf in the wall. crowd: all who are still on their feet. todo:
  // who waits for his way, they are looked for one after the other. her: the one inside.
  let o = null, car = null, door = null, on = false, crowd = [], todo = [], chase = [], her = null, at = 0, clock = 0, since = 0, seen = false, hail = false, lines = [], chat = 6, turn = 0, freed = false;
  // The camera leans over to a point: for so many seconds, so much wider, and how far it has got.
  let look = 0, zoom = 0, lean = 0, aim = LOOK, shown = 0, horned = -99, feet = 0, tired = false, pushed = false, called = false, lit = false, save = 0, woken = 0;
  const deaf = () => howling(s) || freed;
  // show: what the picture turns to when it is said.
  const speak = (text, wait = 0, show = null) => lines.push({ text, wait, show });
  const camera = ([long, wide], to) => { look = long; zoom = wide; aim = to; shown = 0; };

  // ---------- the crowd ----------
  // Everybody to his place at the car, or back to the one before the shop. slow: they listen for a while first.
  function send(what, slow) {
    for (const f of crowd) {
      const c = f.lured;
      Object.assign(c, { to: c[what], way: null, here: false, what, tries: 0, ear: null, wait: slow ? rnd(...LISTEN) : 0.12 + Math.random() * 0.55 + gap(f, what === "car" ? FRONT : CAR) * 0.03 });
      if (what === "car") f.dir += turned(Math.atan2(CAR.x - f.x, CAR.z - f.z) - f.dir) * 0.25;
    }
    todo = [];
  }
  const pace = (f, i) => (f.kind === "brute" ? 0.82 : f.kind === "sprinter" ? 1.25 : 1) * (f.lured.what === "car" ? PACE[0] + (((i * 7) % 5) / 4) * (PACE[1] - PACE[0]) : BACK * (0.9 + ((i * 3) % 4) * 0.08));
  // What one of them does as long as he has not noticed the hero: where he goes, and how fast.
  function lead(f, dt) {
    const c = f.lured, p = c.to, d = gap(f, p), far = c.what === "car" ? CAR : FRONT;
    f.beat = 0;
    // The siren is all they hear.
    f.busy = deaf();
    if (c.wait > 0) { const to = c.ear || far; if ((c.wait -= dt) <= 0) c.ear = null; f.dir += turned(Math.atan2(to.x - f.x, to.z - f.z) - f.dir) * Math.min(1, dt * (c.ear ? 5 : 2.4)); return [null, 0]; }
    if (!c.here) {
      if (d < 0.32 || (d < 1.25 && f.still > 0.35)) { c.here = true; f.still = 0; }
      else {
        if (!c.way) { if (!todo.includes(f)) todo.push(f); return [null, 0]; }
        // Somebody holds him up: he looks for his way again.
        c.stuck = f.still > 0.4 ? (c.stuck || 0) + dt : 0;
        if (c.stuck > 1.2) { c.stuck = 0; c.way = null; return [null, 0]; }
        while (c.way.length && gap(c.way[0], f) < 0.45) c.way.shift();
        const n = c.way[0] || p, l = Math.max(0.01, gap(n, f));
        return [[(n.x - f.x) / l, (n.z - f.z) / l], pace(f, c.i) * Math.min(1, 0.45 + d * 0.5)];
      }
    }
    // The others have pushed him away.
    if (d > 1.6) { c.here = false; c.way = null; return [null, 0]; }
    f.busy = true;
    f.dir += turned(p.look - f.dir) * Math.min(1, dt * 6);
    if (!p.wall) { f.beat = 0.1 + 0.1 * Math.max(0, Math.sin(clock * 1.7 + c.i * 1.9)); return [null, 0]; }
    if ((f.fist -= dt) < -PUNCH * f.blows) { f.blows = 2 + Math.floor(Math.random() * 4); f.fist = 0.3 + Math.random() * 1.3; }
    if (f.fist > 0) return [null, 0];
    const u = (-f.fist / PUNCH) % 1, was = ((-f.fist - dt) / PUNCH) % 1;
    f.beat = u < 0.55 ? 0.28 + u * 0.24 : 0.42 + (u - 0.55) * 0.31;
    if (was < 0.78 && u >= 0.78) thump(f, c.what === "car");
    return [null, 0];
  }
  let thumped = 0;
  function thump(f, tin) {
    const d = gap(f, s), v = Math.min(1, (f.spec.size > 1.2 ? 1.5 : 1) * Math.max(0, 1 - d / 22) ** 1.4), x = f.x + Math.sin(f.dir) * 0.5, z = f.z + Math.cos(f.dir) * 0.5;
    if (v > 0.03 && clock - thumped > 0.06) { thumped = clock; g.play(tin ? "clank" : "pane", v * (tin && howling(s) ? 0.7 : 0.9), 0, side(f)); }
    if (d < 15 && Math.random() < 0.35) g.burst(x, 1.2, z, tin ? [0xe4e8ea, 0x9aa4a8] : [0xeee0c4, 0xb8b0a0], 2, 0.5, 0.035);
  }

  // He knows of them now, and this is what he is after.
  function met() {
    seen = true;
    for (const k of ["once:shop", "once:lamp", heard("shop")]) s.count[k] ||= 1;
    s.track = "shop";
  }

  // ---------- the siren ----------
  function start() {
    Object.assign(s.open, { howl: HOWL, rest: 0, times: (s.open.times || 0) + 1 });
    since = 0;
    tired = false;
    // He has found out by himself what to do: nobody has to tell him any more.
    if (!seen) met();
    send("car");
    g.play("relay");
    camera(s.count["once:howl"] ? AGAIN : FIRST, LOOK);
    lines = [];
    s.count["once:howl"] = 1;
    speak(W.gone, 1.5);
    pushed = called = false;
    g.save();
  }
  function silence() {
    const n = s.open.times || 0;
    s.open.howl = 0;
    g.play("dies", Math.max(0.25, 1 - gap(CAR, s) / 45));
    lines = [];
    // Half way home, and none of them follows the siren any more.
    if (freed) {
      if (g.mate && s.follow?.go) {
        g.bubble.say(g.mate, W.silent, 2.6);
        chase = crowd.filter((f) => !f.alert && f.kind !== "brute").sort((a, b) => gap(a, s) - gap(b, s)).slice(0, CHASE).map((f) => ({ f, wait: rnd(...LISTEN) }));
      }
      return void send("home", true);
    }
    s.open.rest = n < TIMES ? REST : 0;
    send("home", true);
    speak(n < TIMES ? W.back : W.dead, 1.1);
    g.save();
  }
  // May he work at the back door? Not as long as they stand before the shop: they would hear it.
  const early = () => on && !howling(s) && left(s) > 3 && crowd.some((f) => gap(f, SILL) < 14.6);

  // ---------- the one inside ----------
  // At the window as long as nobody has led them away, then at the back door. at: how far on that way, in metres.
  const LONG = INSIDE.reduce((a, p, i) => a + (i ? gap(p, INSIDE[i - 1]) : 0), 0);
  function where(d) {
    for (let i = 1; i < INSIDE.length; i++) { const a = INSIDE[i - 1], b = INSIDE[i], l = gap(a, b); if (d <= l || i === INSIDE.length - 1) { const k = Math.min(1, d / l); return { x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k, dir: Math.atan2(b.x - a.x, b.z - a.z) }; } d -= l; }
    return { ...INSIDE[0], dir: 0 };
  }
  function live(dt) {
    const back = howling(s) || at > LONG / 2 && gap(s, SILL) < 9, was = at;
    at = Math.max(0, Math.min(LONG, at + (back ? dt : -dt) * STEP));
    const walks = at !== was, p = where(at), pulls = g.job === o;
    if (!her) return;
    her.move += ((walks ? 1 : 0) - her.move) * Math.min(1, dt * 9);
    her.phase += walks ? dt * STEP * 2.5 : 0;
    const to = walks ? p.dir + (back ? 0 : P) : at > 0 ? P : 0;
    her.dir += turned(to - her.dir) * Math.min(1, dt * 9);
    pose(her, { phase: her.phase, move: her.move, idle: clock, crouch: pulls ? 0.3 : 0 });
    rest(her, clock, pulls ? 0 : 1 - her.move * 8, { taken: true });
    const [a, b] = her.arms, heave = pulls ? Math.max(0, Math.sin((clock * 2 * P) / 0.55)) : 0;
    // She pulls with both hands, or she holds the lamp up and waves.
    if (pulls) { for (const q of [a, b]) { q.up.rotation.x = -1.25 + heave * 0.5; q.low.rotation.x = -0.5 - heave * 0.6; } her.torso.rotation.x = 0.35 - heave * 0.55; }
    else if (!walks && at > 0) { b.up.rotation.set(-2.6, 0, 0.35 + Math.sin(clock * 6) * 0.35); b.low.rotation.x = -0.3; }
    else if (!walks) { b.up.rotation.set(-1.9, 0, 0); b.low.rotation.x = -0.5; }
    her.g.position.set(p.x, 0.1, p.z + (pulls ? heave * 0.12 : 0));
    her.g.rotation.y = her.dir;
  }

  function leave() {
    if (her) { her.g.removeFromParent(); her.g.traverse((m) => m.isSkinnedMesh && m.skeleton.dispose()); }
    her = o = car = door = null;
    on = lit = freed = seen = hail = false;
    crowd = [];
    todo = [];
    chase = [];
    lines = [];
    look = lean = at = clock = 0;
    bar.hidden = true;
    light.visible = false;
  }

  return {
    // He comes into a place, or the page has been loaded again: see load() in game.js.
    enter() {
      leave();
      const w = g.world;
      o = (w.place && w.objects.find((v) => v.t === "shop")) || null;
      if (!o) return;
      door = w.place.doors.find((d) => d.id === YARD);
      on = !o.empty && !o.open;
      if (!on) { o.g.visible = !!door?.free; return; }
      w.objects.push((car = { t: "patrol", g: light, x: CAR.x, z: CAR.z, l: 0, rot: 0, r: 0, hw: CAR.hw, hd: CAR.hd, size: 1, high: 2.2, name: "Милицейская машина" }));
      seen = !!s.count["once:shop"];
      crowd = g.foes.filter((f) => duty(f.id));
      for (const f of crowd) { const d = duty(f.id); Object.assign(f, { lured: { ...d, to: d.home, what: "home", way: null, wait: 0, here: false }, fist: 0.2 + d.i * 0.31, blows: 3, dir: P }); }
      // The page went away in the middle of it: they stand around the car, and it howls on.
      if (howling(s)) { at = LONG; since = HOWL - s.open.howl; for (const f of crowd) { const { car: q } = f.lured; Object.assign(f, { x: q.x, z: q.z, dir: q.look }); Object.assign(f.lured, { to: q, what: "car", here: true }); g.unstick(f); } }
      her = sparely(() => villager(o.who));
      Object.assign(her, { move: 0, phase: 0, dir: at ? P : 0 });
      w.place.root.add(her.g);
      live(0);
    },
    get on() { return on; },
    get crowd() { return crowd; },
    get car() { return car; },
    get early() { return early(); },
    // From how near one of them notices the hero now, or nothing: then it is as with everybody else.
    eyes: (f) => (f.lured && deaf() ? (woken >= FEW ? TOUCH : g.sneaking ? LOW : NEAR) : undefined),
    deaf: (f) => !!f.lured && deaf(),
    lead,
    // The horn of another car near by. Those who beat against the glass hear nothing, some of those behind them turn round for
    // a moment, and she tells him what it takes.
    horn(c) {
      if (!on || howling(s) || gap(c, FRONT) > 34) return;
      for (const f of crowd) if (!f.alert && f.lured.here && !f.lured.to.wall) Object.assign(f.lured, { wait: 1.2 + Math.random() * 1.3, ear: { x: c.x, z: c.z } });
      if (seen && !lines.length && clock - horned > 7) { horned = clock; speak(W.horn, 0.6); }
    },
    // What the hand button says beside the car, and whether it can do anything there.
    get label() { return howling(s) ? W.howls : spent(s) ? W.spent : s.open.rest > 0 ? W.rest + Math.ceil(s.open.rest) + " с" : W.start; },
    get able() { return ready(s) && !g.hunted(9); },
    // He holds the wires together. Returns what his hands are doing, or why they do not.
    use() {
      if (!ready(s)) return g.fail(this.label);
      if (g.hunted(9)) return g.fail(W.hunted);
      return { o: car, t: 0, long: START, sound: "spark", loud: 0, word: W.starting, done: start };
    },
    // Where the golden mark stands: before the shop, over the car, over the back door.
    mark() { return !on ? null : !seen ? { ...FRONT, high: 2.6 } : howling(s) ? { ...SILL, high: 2.5 } : spent(s) ? null : car; },
    // While it rests: his work at the door is kept, and there is something better to do than to wait.
    get tip() { if (!on || !seen || howling(s) || !(s.open.rest > 0)) return ""; const n = Math.round(g.den.share(false)); return n > 4 ? "Дверь сдвинута на " + n + "%, это сохранится" : "Спрячьтесь или обыщите дома рядом"; },
    // The door is open. From now on the siren howls until they are half way home. Or it was another door of the town.
    opened() {
      if (!on) return;
      freed = true;
      on = false;
      s.count["once:yard"] = 1;
      g.world.place.openDoor(door, -1);
      for (const d of g.world.place.doors) if (SHUT.includes(d.id) && d.lock === "held") d.lock = d.was;
      if (her) { her.g.removeFromParent(); her = null; }
      bar.hidden = true;
      camera(EXIT, DOOR);
      if (!howling(s)) send("home", true);
    },
    // Once in every step of the clock.
    step(dt) {
      clock += dt;
      if (!o) return;
      crowd = crowd.filter((f) => g.foes.includes(f));
      woken = crowd.reduce((n, f) => n + !!f.alert, 0);
      // They have listened long enough, and come after the two.
      if (chase.length) chase = chase.filter((q) => {
        if ((q.wait -= dt) > 0) return true;
        crowd = crowd.filter((f) => f !== q.f);
        if (g.foes.includes(q.f)) { Object.assign(q.f, { alert: true, calm: 0, lured: null, busy: false, beat: 0, think: 0 }); g.play("attack", 0.5, 0, side(q.f)); }
        return false;
      });
      // Two of them find their way in every step, so that nobody feels it.
      for (let i = 0; i < 2 && todo.length; i++) { const f = todo.shift(); if (f.lured && !f.alert && g.foes.includes(f)) f.lured.way = g.world.path(f, f.lured.to, 9000, "foe"); }
      if (howling(s)) {
        since += dt;
        // She is out: it howls until the second time that somebody stands in their way.
        if (freed) { s.open.howl = Math.max(s.open.howl - dt, 4); if (!s.follow || (s.follow.go && (s.follow.wave || 0) > 1)) silence(); }
        else if ((s.open.howl -= dt) <= 0) silence();
        else if (s.open.howl < FAINT && !tired) { tired = true; g.float(s, W.last, "warn"); }
        if ((save -= dt) < 0) { save = 3; g.save(); }
        // Their feet.
        const walk = crowd.filter((f) => !f.alert && f.move > 0.3 && gap(f, s) < 12);
        if (walk.length > 2 && (feet -= dt) < 0) { feet = 0.26; const m = walk.reduce((a, f) => (gap(f, s) < gap(a, s) ? f : a)); g.play("tramp", Math.min(1, walk.length / 9) * Math.max(0.15, 1 - gap(m, s) / 13), 0, side(m)); }
      } else if (s.open.rest > 0 && on && (s.open.rest -= dt) <= 0) { s.open.rest = 0; g.float(s, "Сирена готова", "good"); g.play("relay"); }
      if (!on) return;
      live(dt);
      // ---------- what is said, and by whom ----------
      const d = gap(s, FRONT), near = crowd.reduce((a, f) => Math.min(a, gap(f, s)), 99);
      if (!seen && !hail && d < HAIL && d > SEEN) { hail = true; g.den.say(W.hail, null, true); }
      if (!seen && (near < 11.5 || d < SEEN) && !g.world.between(s, FRONT, true)) {
        met();
        camera(SIGHT, VIEW);
        lines = [];
        // First he sees them, then somebody tells him.
        speak(W.see[0], 0.9);
        speak(W.see[1], 0.2, [THERE, POINT]);
        g.save();
      }
      // The voice comes out of where she is.
      // At the back door it stands beside the hero. As long as the camera shows the crowd it comes from the other end of the
      // shop, or it would lie over all of them.
      const p = at > LONG / 2 ? [-3.9, 0.2, 2.8] : look > 0 && aim === VIEW ? [-5 - o.x, 5, -6.5 - o.z] : [HATCH.x - o.x, look > 0 ? 5.4 : 3.4, HATCH.z - o.z + 0.3];
      g.den.site.mouth = p;
      if (howling(s) && !called && at >= LONG && gap(s, SILL) < 26 && since > 8) { called = true; if (gap(s, SILL) > 3) speak(W.yard); }
      if (howling(s) && !pushed && gap(s, SILL) < 3.4) { pushed = called = true; lines = []; speak(W.push); }
      if (lines.length && (lines[0].wait -= dt) <= 0 && !g.den.speaks) { const { text, show } = lines.shift(); if (show) camera(...show); g.den.say(text); }
      if (seen && !howling(s) && !lines.length && d < 15 && (chat -= dt) < 0) { chat = 11 + Math.random() * 6; g.den.say(W.amid[turn++ % W.amid.length]); }
    },
    // What the camera looks at, and how much wider: he shall see all of it, and himself.
    gaze(p) {
      if (lean < 0.004) return p;
      // Never so far that he himself is out of it: across and down the picture there is so much room.
      const x = aim.x - p.x, z = aim.z - p.z, hold = (v, most) => Math.max(-most, Math.min(most, v)) * lean, u = hold(x * COS - z * SIN, aim === LOOK ? 5.5 : aim === POINT ? 13 : 8.6), v = hold(x * SIN + z * COS, aim === VIEW || aim === POINT ? 7.4 : 5.6);
      return { x: p.x + u * COS + v * SIN, z: p.z - u * SIN + v * COS };
    },
    get wide() { return 1 + lean * zoom; },
    // The blue and red light falls on whoever stands near it. lamp: the one light the game has to spare.
    beam(lamp1) {
      const now = howling(s) && gap(CAR, s) < 40;
      if (now === lit && !now) return;
      if (!now) { lit = false; lamp1.color.setHex(0xff8a3a); lamp1.distance = 9; lamp1.intensity = 0; return; }
      lit = true;
      const [r, b] = flash(since), blue = b > r;
      lamp1.color.setHex(blue ? 0x3a6cff : 0xff3020);
      lamp1.distance = 17;
      lamp1.intensity = 150 * Math.max(r, b) * power();
      lamp1.position.set(CAR.x - 0.3, 2.9, CAR.z + (blue ? -1.6 : 1.6));
    },
    // In every picture.
    show(dt) {
      if (!o) return;
      look -= dt;
      shown += dt;
      // Somebody is after him, or he wants to go: then the picture comes back to him.
      if (look > 0.3 && (g.hunted(8) || (shown > 1.6 && (aim === LOOK || aim === POINT) && g.pull > 0.3))) look = 0.3;
      lean += ((look > 0 ? 1 : 0) - lean) * Math.min(1, dt * (look > 0 ? 2.4 : 1.7));
      const k = howling(s) ? power() : 0;
      glow(light, flash(since), k);
      if (k) wail(since, Math.max(0.1, 1 - gap(CAR, s) / 40) ** 1.5, side(CAR), tiredness());
      shine(o.g, on && at < 1.2 && seenFrom() ? lamp(clock) : 0);
      // The leaf of the back door gives way with the heap behind it.
      if (on && door && !door.free) door.leaves[0].g.rotation.y = door.leaves[0].home - moved(o.g) * 0.62 + (g.job === o ? Math.sin(clock * 40) * 0.012 : 0);
      // How long it will last: over the car, or above in the middle when the car is out of the picture.
      bar.hidden = !on || !k || g.busy;
      if (bar.hidden) return void g.host.style.removeProperty("--voice");
      const [x, y, off] = g.over(CAR.x - 0.3, 2.55, CAR.z), q = s.open.howl / HOWL;
      bar.className = (off ? "off " : "") + (s.open.howl < FAINT ? "low" : "");
      // What she says keeps clear of it.
      g.host.style.setProperty("--voice", off && g.den.talk < 112 ? "2.4em" : "0px");
      bar.style.transform = "translate(" + x.toFixed(1) + "px," + y.toFixed(1) + "px) translate(-50%,-50%)";
      bar.firstElementChild.style.setProperty("--q", (q * 100).toFixed(1) + "%");
      const text = String(Math.ceil(s.open.howl));
      if (bar.lastElementChild.textContent !== text) bar.lastElementChild.textContent = text;
    },
    leave,
  };
  function tiredness() { return freed ? 0 : Math.max(0, Math.min(1, 1 - s.open.howl / FAINT)); }
  function power() { const t = tiredness(); return t ? (1 - t * 0.6) * (Math.sin(since * 31) > t * 1.6 - 1 ? 1 : 0.3) : 1; }
  function seenFrom() { return gap(s, HATCH) < 40; }
}
