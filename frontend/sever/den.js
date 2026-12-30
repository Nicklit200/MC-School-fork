// What goes on at a door behind which somebody waits: he makes himself heard from afar, those who have smelled him beat
// against it, it opens, and he comes out. There are two kinds. Into the adit and the cage the hero works his way, and every
// blow breaks something off. The lodge is besieged: he has to win it, see siege.js, and then the man opens the door himself.
// How the place looks, where one stands and how much it takes is told by lodge.js, adit.js and cage.js.
import * as T from "three";
import { WORDS, heard } from "./people.js";
import { pose } from "./models.js";
import { villager } from "./homes.js";
import { LODGE } from "./lodge.js";
import { ADIT } from "./adit.js";
import { CAGE } from "./cage.js";
import { COMBINE } from "./cab.js";
import { SHOP } from "./shop.js";
import { fit, tie } from "./bubble.js";
import { RING, RUSH, duty, fallen, reserve, turning, vacant, wild } from "./siege.js";

// Every place says, in measures of its own picture:
//   blows, force: how many it takes, and for how many a blow with this tool counts. tool: what it gives way to, see KIN.
//   loud, chips, crack, split, rush, last, chase: how far a blow is heard, what flies about, how the tool sounds and what gives
//     way to it, who comes half way and who when it is open, and how many come after them on the way home.
//   sill, high, mouth: where he stands who works at it, how high the mark over it is, where the words come from.
//   posts, fist, dust: where those stand who beat against it, and how that sounds and looks.
//   inside, way, late, pace, tread, bend: where he is when it opens, his way out, how long he waits for the door, how fast he
//     is, how high he steps and how low he has to bend.
//   sign: under what name it is written down that the hero has noticed him. air: what hangs over the place.
//   call: how he can be heard from afar. guest: where he stands as long as he is in there, and what he does.
//   set, hit, open, move: the picture after so many blows, one blow, the door flies open, and everything that moves.
// And a place that is besieged, instead of blows, tools and those who come running:
//   lure: true: a place with a life of its own, see patrol.js: nobody comes running for the work at it.
//   siege: true. eaves: how high the dust falls from, live: what moves in it all the time, however quiet it is.
//   Or a place with rules of its own: somebody who knows them joins the den, see combine.js. seat: what he sits in.
export const SITES = { lodge: LODGE, adit: ADIT, cell: CAGE, cab: COMBINE, shop: SHOP };

// Whoever waits has a lamp beside him.
const lamplit = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, emissive: 0xffc890, emissiveIntensity: 0.035 });
// So long is one blow of those who besiege it.
const PUNCH = 0.34;
const turned = (a) => Math.atan2(Math.sin(a), Math.cos(a)), COS = Math.cos(0.62), SIN = Math.sin(0.62);
// Three knocks take so long, then comes a short breath, and after the next three a long one.
export const KNOCK = 0.42, BREATH = [2.5, 6.2];
// Heard from the other end of the place already, and clearly when he is near.
export const loudness = (d) => Math.max(0.16, Math.max(0, 1 - d / 46) ** 1.6);
// The siege, in metres and seconds: from where he hears a call for help, sees them and is seen from the window, and how near
// he has to be for the man to come out. When all of them are gone: a breath, a word, the bar slides back, the door opens.
const CALL = 19, SEEN = 11.5, NEAR = 10, WORD = 0.95, BAR = 2.6, OPEN = 3.4;
// The camera leans over to it for a moment: so many seconds, and so much wider when he sees them, closer when the door opens.
const SIGHT = [3.4, 0.24], EXIT = [4.6, -0.1], LEAN = 3.6;

// play, burst: sounds and splinters. spot: where a point of the world is on the screen. host: where words can be shown.
// send: lets some of them come out of the wood, and returns those for whom there was a place.
export function createDen({ play, burst, spot, host, send, puff }) {
  let o = null, site = null, s = null, air = null, guest = null, jolt = 0, still = true, wing = null, told = 0, words = 0, quiet = 0, speaker = null, knock = 0, turn = 0, beat = 9, idle = 0, hailed = false;
  // siege: what has become of it. crew: everybody on the field. sway: how far the house is pushed, dim: how much the light
  // in it flickers, thumped: when the last blow was heard.
  // edge: how far to the right his words may stand, or they would lie over the small map. look: seconds for which the camera
  // leans over to the lodge, zoom: how much wider it shows it then, lean: how far it has got, from 0 to 1.
  // own: whoever knows the rules of this place, if they are not the usual ones. join() has brought him.
  let own = null, siege = null, crew = [], world = null, sway = [0, 0], dim = 0, thumped = 0, edge = 1e9, look = 0, zoom = 0, lean = 0, high = 0;
  const guild = {}, bubble = document.createElement("p"), here = ([x, z]) => ({ x: o.x + x, z: o.z + z, l: 0 }), far = () => Math.hypot(s.x - o.sill.x, s.z - o.sill.z), side = (x, z) => (0.9 * ((x - s.x) * COS - (z - s.z) * SIN)) / Math.max(7, Math.hypot(x - s.x, z - s.z));
  const besiegers = () => crew.filter((f) => f.siege), corner = (i) => ({ ...here(RING[i % RING.length]), ring: i % RING.length });
  bubble.className = "voice";
  bubble.hidden = true;
  host.append(bubble);
  // What a picture may use, in its own measures.
  const fx = { play, burst: (x, y, z, ...more) => burst(o.x + x, y, o.z + z, ...more), solid: null };
  // Everybody has his place at the wall, or staggers around it.
  function besiege() {
    o.node = { siege: true };
    siege = { called: false, later: reserve(s), next: 0, hail: false, seen: false, chat: 7, turn: 0, last: false };
    // After a new start of the page nobody says again what he has said before.
    const left = crew.filter((f) => duty(s, f.id));
    told = left.length <= turning(s) ? 2 : fallen(s) ? 1 : 0;
    left.forEach((f, i) => {
      const { post, ring } = duty(s, f.id);
      Object.assign(f, { siege: true, fist: 0.2 + i * 0.37, blows: 3, rage: wild(f.spec) });
      if (post) f.dir = (f.post = { ...here(post), look: post[2] }).look; else f.post = corner(ring + 1);
    });
  }
  // What one of them does as long as he has not noticed the hero: he goes to his place and beats against it with both fists,
  // in a rhythm of his own, or he goes on to the next corner. Returns where he has to go, or nothing.
  function storm(f, dt) {
    const p = f.post, x = p.x - f.x, z = p.z - f.z, d = Math.hypot(x, z);
    f.beat = 0;
    f.busy = false;
    if (d > (p.ring === undefined ? 0.28 : 0.7)) {
      // The hero has led him away: around the house and the trees back to it.
      if ((f.seek = (f.seek || 0) - dt) < 0) { f.seek = 1.1 + Math.random() * 0.6; f.road = d > 1.3 ? world.path(f, p, 8000, "foe") : null; }
      while (f.road?.length && Math.hypot(f.road[0].x - f.x, f.road[0].z - f.z) < 0.35) f.road.shift();
      const n = f.road?.[0] || p, l = Math.max(0.01, Math.hypot(n.x - f.x, n.z - f.z));
      return [(n.x - f.x) / l, (n.z - f.z) / l];
    }
    if (p.ring !== undefined) { f.post = corner(p.ring + 1); f.seek = 0; return null; }
    // His back is turned to the wood, and he hears nothing but himself.
    f.busy = true;
    f.dir += turned(p.look - f.dir) * Math.min(1, dt * 6);
    if ((f.fist -= dt) < -PUNCH * f.blows) { f.blows = 2 + Math.floor(Math.random() * 4); f.fist = 0.35 + Math.random() * 1.5; }
    if (f.fist > 0) return null;
    const u = (-f.fist / PUNCH) % 1, was = ((-f.fist - dt) / PUNCH) % 1;
    f.beat = u < 0.55 ? 0.28 + u * 0.24 : 0.42 + (u - 0.55) * 0.31;
    if (was < 0.78 && u >= 0.78) thump(f);
    return null;
  }
  // One blow: it is heard from where he stands, the wall gives a little, dust falls out of the roof, and the light flickers.
  function thump(f) {
    const { look } = f.post, dx = Math.sin(look), dz = Math.cos(look), d = Math.hypot(s.x - f.x, s.z - f.z), door = dz < -0.5 && Math.abs(f.x - o.sill.x) < 0.95, k = f.spec.size > 1.2 ? 1.7 : 1, v = Math.min(1, k * Math.max(0, 1 - d / 23) ** 1.4);
    if (v > 0.03 && idle - thumped > 0.055) { thumped = idle; play(site.blow || (door ? "slam" : "thump"), v, 0, side(f.x, f.z)); }
    if (door) { jolt = Math.max(jolt, 0.045 * k); still = false; }
    sway = [Math.max(-0.05, Math.min(0.05, sway[0] + dx * 0.021 * k)), Math.max(-0.05, Math.min(0.05, sway[1] + dz * 0.021 * k))];
    dim = Math.min(1, dim + 0.4 * k);
    if (d > 16) return;
    burst(f.x + dx * 0.42, 1.25, f.z + dz * 0.42, site.dust, 2, 0.45, 0.045);
    if (Math.random() < 0.4) burst(f.x + dx * 0.3, site.eaves, f.z + dz * 0.3, site.dust, 3, 0.22, 0.04);
    if (Math.random() < 0.16) puff(f.x + dx * 0.35, site.eaves - 0.3, f.z + dz * 0.35, 0xb9a98c, 1.1, 1.1);
  }
  const leave = () => { guest?.g.removeFromParent(); guest?.g.traverse((m) => m.isSkinnedMesh && m.skeleton.dispose()); guest = null; };
  return {
    get o() { return o; },
    get site() { return site; },
    join(t, one) { guild[t] = one; },
    of: (t) => guild[t],
    storm,
    // He comes into the place, or the page has been loaded again.
    enter(place, state, foes, clock) {
      air?.gone();
      own?.leave();
      leave();
      air = wing = speaker = siege = own = null;
      jolt = words = told = turn = quiet = dim = thumped = look = lean = 0;
      sway = [0, 0];
      world = place;
      crew = foes;
      knock = 1.4;
      hailed = false;
      beat = 9;
      still = bubble.hidden = true;
      s = state;
      o = world.objects.find((v) => SITES[v.t]) || null;
      if (!o) return;
      site = SITES[o.t];
      // One works at the door and not at a wall, and never by himself.
      o.sill = { ...here(site.sill), high: site.high };
      o.skip = Infinity;
      own = guild[o.t] || null;
      fx.solid = (x, z, r) => { world.objects.push({ t: "block", g: o.g, ...here([x, z]), rot: 0, r, size: 1 }); world.changed(); };
      const n = site.siege || own ? 0 : Math.min(site.blows - 1, Math.max(0, +s.open[o.t] || 0));
      if (s.open[o.t] && !own) s.open[o.t] = n;
      // Nobody has come here yet: it is shut, no light, no smoke, and nothing for his hands.
      if (o.still) return void site.set(o.g, 0, false, fx, true);
      // Once open it stays open, whatever happened on the way home.
      site.set(o.g, o.empty || o.open ? site.blows : n, o.empty || o.open, fx);
      if (o.empty) return void own?.enter(this, WORDS[o.t], true);
      air = site.air?.(world, o, clock) || null;
      told = n >= site.blows / 2 ? 2 : n && 1;
      if (site.guest) {
        guest = villager(o.who);
        guest.g.traverse((m) => { if (m.isMesh) Object.assign(m, { castShadow: false, material: lamplit }); });
        guest.g.position.set(site.guest.at[0], site.guest.at[2] || 0, site.guest.at[1]);
        (o.g.userData.seat || o.g).add(guest.g);
      }
      if (own) { if (!o.open) o.node = { siege: true }; return own.enter(this, WORDS[o.t], !!o.open); }
      if (o.open) return;
      if (site.siege) return besiege();
      if (site.lure) return void (o.node = { name: "" });
      o.node = { tool: site.tool, name: WORDS[o.t].open, hits: site.blows };
      // Two of those who have smelled him beat against it.
      const near = foes.filter((f) => f.guard && !f.spec.animal && Math.hypot(f.x - o.sill.x, f.z - o.sill.z) < 6).slice(0, 2);
      near.forEach((f, i) => { const p = here(site.posts[i]); Object.assign(f, { x: p.x, z: p.z, post: p, home: p, dir: Math.PI, fist: i * 1.1 + 0.4 }); });
    },
    // Three knocks, a breath, three knocks. Returns where he has to go, or nothing.
    pound(f, dt) {
      if (own) return own.pound(f, dt);
      if (f.siege) return storm(f, dt);
      const x = f.post.x - f.x, z = f.post.z - f.z, d = Math.hypot(x, z);
      f.beat = 0;
      if (d > 0.3) return [x / d, z / d];
      f.dir += turned(Math.PI - f.dir) * Math.min(1, dt * 6);
      if ((f.fist -= dt) < -0.81) f.fist = 1.3 + Math.random() * 1.8;
      if (f.fist > 0) return null;
      const u = (-f.fist / 0.27) % 1, was = ((-f.fist - dt) / 0.27) % 1;
      f.beat = u < 0.55 ? 0.3 + u * 0.22 : 0.42 + (u - 0.55) * 0.31;
      if (-f.fist - dt <= 0) play(site.fist, Math.max(0, 1 - Math.hypot(s.x - f.x, s.z - f.z) / 20));
      if (was < 0.78 && u >= 0.78) { jolt = 0.05; still = false; if (Math.random() < 0.4) burst(f.x, 1.3, o.z + site.sill[1] - 0.92, site.dust, 2, 0.5, 0.045); }
      return null;
    },
    // One blow. was, n: how far it was before, and how far it is now. Returns where he has hit it, as a place in the world.
    hit(was, n) {
      jolt = 0.09;
      still = false;
      const [x, y, z] = site.hit(o.g, was, n, fx);
      return { x: o.x + x, y, z: o.z + z };
    },
    // How much of it is done, out of a hundred. half: the next blow is on its way.
    share: (half) => (100 * ((s.open[o.t] || 0) + (half ? 0.5 : 0))) / site.blows,
    // Words out of the door, or over the one who says them.
    // afar: he hears it from the other side of the wood.
    say(text, who = null, afar = false) { if (!text) return; bubble.textContent = tie(text); bubble.className = afar ? "voice distant" : "voice"; bubble.hidden = false; fit(bubble); words = 2.4 + text.length * 0.045; speaker = who; const map = document.getElementById("radar")?.getBoundingClientRect(), half = bubble.offsetWidth / 2; edge = map?.width ? map.left - 8 - half : innerWidth * 0.68; },
    // Words stand over the door now: the mark would lie on them.
    get speaks() { return words > 0 && !speaker; },
    // Where they stand in the picture, for signs that may not lie on them.
    get box() { return words > 0 && !bubble.hidden ? bubble.getBoundingClientRect() : null; },
    // How far down on the screen they stand.
    get talk() { return this.speaks ? high : 0; },
    // What he says at the first blow, half way, and when it is quiet again. part: 1, 2, 3.
    once(part, text) { if (told >= part) return; told = part; if (part > 1 || !hailed) this.say(text); },
    // Those who came are gone and he has not taken up his tool again: a word through the door. busy: he works, or somebody is near.
    // Who sits behind bars sees the hero himself and calls him before he has struck once.
    listen(dt, busy) {
      if (!told && !hailed && o?.node && site.sees && !busy && far() < 5.5) { this.say(WORDS[o.t].door[0]); hailed = true; return; }
      if (told !== 2 || !o?.node || siege || own) return;
      quiet = busy ? 0 : quiet + dt; if (quiet > 1.1) this.once(3, WORDS[o.t].door[2]);
    },
    // ---------- the siege ----------
    get siege() { return !!(siege || own) && !!o.node; },
    // Somebody lies in the wheat there and has not been seen yet.
    creep(f, dt) { own.creep(f, dt); },
    get note() { return own?.note || ""; },
    // How many are left of them, those who are still on their way included.
    get left() { return own ? own.left : siege ? besiegers().length + siege.later.length : 0; },
    // Where the golden mark stands: over the door, and over the last ones as soon as he is there and may not see them.
    mark(of) { if (own) return of === o ? own.mark() : null; const l = of === o && siege && !siege.later.length && far() < NEAR + 2 ? besiegers() : []; return l.length && l.length < 4 ? l.reduce((a, f) => (Math.hypot(f.x - s.x, f.z - s.z) < Math.hypot(a.x - s.x, a.z - s.z) ? f : a)) : null; },
    // How the siege goes on, in every step of the clock. calm: nobody is after him. True when the door opens.
    hold(dt, calm) {
      if (own) return own.step(dt, calm);
      if (!siege || !o.node) return false;
      const d = far(), v = siege, list = besiegers();
      if (!told && d < CALL && d > SEEN && !v.hail) { v.hail = true; this.say(WORDS[o.t].hail, null, true); }
      if (d < SEEN && !v.seen) {
        v.seen = true;
        [look, zoom] = SIGHT;
        this.once(1, WORDS[o.t].door[0]);
        // Who comes here before anybody has told him of the smoke has found the man himself. From now on this is what he is after,
        // and the list of tasks counts them.
        for (const k of ["once:siege", site.sign, heard(o.t)]) s.count[k] ||= 1;
        if (list.length || v.later.length) s.track = o.t;
      }
      // Half of them are gone: now the wood sends the others.
      if (!v.called && list.length <= turning(s)) {
        v.called = true;
        play("groan", 1);
        this.once(2, WORDS[o.t].door[1]);
      }
      if (v.called && v.later.length && (v.next -= dt) < 0) {
        v.next = 0.8;
        const free = vacant(s).map(([x, z, look]) => ({ ...here([x, z]), look })), taken = (p) => crew.some((f) => f.post && Math.hypot(f.post.x - p.x, f.post.z - p.z) < 0.5);
        for (const f of send(v.later)) { v.later = v.later.filter((q) => q.id !== f.id); Object.assign(f, { siege: true, fist: 1, blows: 3, rage: wild(f.spec, RUSH), post: free.find((p) => !taken(p)) || corner(Math.floor(Math.random() * RING.length)) }); }
      }
      if (list.length || v.later.length || !v.called) {
        quiet = 0;
        // Three of them at his throat: nothing helps now but to get out of there, and he is told so.
        if (v.seen && !v.mob && words <= 0 && list.filter((f) => f.alert && !f.sleep && Math.hypot(f.x - s.x, f.z - s.z) < 3).length > 2) { v.mob = true; v.turn ||= 1; v.chat = 8; this.say(WORDS[o.t].amid[0]); }
        // A word now and then, and one that helps when only one of them is left.
        if (d < SEEN && words <= 0 && told && (v.chat -= dt) < 0) { const w = WORDS[o.t], last = list.length === 1 && !v.later.length && v.called; v.chat = 9 + Math.random() * 6; if (last) { if (!v.last) this.say(w.last); v.last = true; } else this.say(w.amid[v.turn++ % w.amid.length]); }
        return false;
      }
      // All of them are gone. He listens, and if somebody else comes after the hero now, he waits for that.
      if (!calm || d > NEAR) { if (quiet < WORD) quiet = 0; return false; }
      const was = quiet;
      quiet += dt;
      if (was < WORD && quiet >= WORD) { [look, zoom] = EXIT; this.say(WORDS[o.t].door[2]); }
      if (was < BAR && quiet >= BAR) { play("bar"); jolt = 0.03; still = false; }
      return quiet >= OPEN;
    },
    // What the camera looks at, and how much wider: he shall see what goes on there before he is in the middle of it.
    gaze(at) {
      if (own) return own.gaze(at);
      if (lean < 0.004) return at;
      const x = o.sill.x - at.x, z = o.sill.z - at.z, k = lean * Math.min(0.5, LEAN / Math.max(0.1, Math.hypot(x, z)));
      return { x: at.x + x * k, z: at.z + z * k };
    },
    get wide() { return own ? own.wide : 1 + lean * zoom; },
    // How far the last knock has spread, from 0 to 1, or nothing: the small map shows it.
    get wave() { return o?.node && beat < 1.5 && far() > 5 ? Math.max(0.01, beat / 1.5) : 0; },
    // The door flies open.
    open() { wing = 0; air?.fade(); site.open?.(o.g, fx); bubble.hidden = true; },
    // The way out for somebody who has been inside: over the threshold and one step aside.
    fetch(m, then) { leave(); Object.assign(m, here(site.inside), { dir: 0, move: 0, high: site.tread(site.inside[1], 0, 0), then, out: site.way.map(here) }); },
    // True when he stands outside.
    step(m, dt) {
      // First the door has to be out of his way.
      if ((m.late = (m.late || 0) + dt) < site.late) return false;
      const p = m.out[0], d = Math.hypot(p.x - m.x, p.z - m.z), v = Math.min(d, dt * site.pace), a = turned(Math.atan2(p.x - m.x, p.z - m.z) - m.dir);
      if (d > 0.01) { m.x += ((p.x - m.x) / d) * v; m.z += ((p.z - m.z) / d) * v; m.dir += a * Math.min(1, dt * 9); m.phase += v * 2.6; }
      m.move += (0.6 - m.move) * Math.min(1, dt * 9);
      m.high = site.tread(m.z - o.z, m.high, dt);
      if (d <= v + 0.01 && m.out.length > 1) m.out.shift();
      if (m.out.length > 1 || d > 0.02) return false;
      // Outside he turns to the hero, and takes a breath.
      m.move = Math.max(0, m.move - dt * 8);
      m.high = 0;
      m.dir += turned(Math.atan2(s.x - m.x, s.z - m.z) - m.dir) * Math.min(1, dt * 9);
      if ((m.wait = (m.wait || 0) + dt) < 0.45) return false;
      m.out = null;
      return true;
    },
    // In every frame: whatever moves here. busy: the hero is at work or in a fight, then nobody knocks.
    show(dt, busy) {
      if (!o) return;
      idle += dt;
      look -= dt;
      lean += ((look > 0 ? 1 : 0) - lean) * Math.min(1, dt * (look > 0 ? 2.6 : 1.8));
      air?.move(dt);
      own?.look(dt);
      // Once he works at the engine he leaves the horn alone.
      if (o.node && site.call && (!own || own.phase === "wait")) {
        beat += dt;
        if (!busy && (knock -= dt) < 0) {
          const d = far();
          knock = own ? 5.6 : siege ? 1.7 + Math.random() * 1.3 : BREATH[turn++ % 2];
          // Close by, once they have spoken, he saves his strength. Of a siege he hears every single blow then.
          if (siege ? d > 14 && besiegers().length : d > 4.5 || !told) { beat = 0; play(site.call, loudness(d), 1 - loudness(d), side(o.sill.x, o.sill.z)); }
        }
      }
      if (sway[0] || sway[1]) {
        // The whole house trembles for a moment.
        const k = Math.exp(-dt * 9), [x, z] = (sway = sway.map((v) => (Math.abs(v) < 0.001 ? 0 : v * k)));
        o.g.position.set(o.x + x * Math.sin(idle * 52), 0, o.z + z * Math.sin(idle * 52 + 0.6));
      }
      if (site.live) site.live(o.g, idle, (dim = Math.max(0, dim - dt * 4)));
      if (!still || (wing !== null && wing < 1)) {
        still = jolt <= 0;
        jolt = Math.max(0, jolt - dt * 0.6);
        if (wing !== null) wing = Math.min(1, wing + dt / site.swing);
        if (site.move(o.g, dt, jolt * Math.abs(Math.sin(jolt * 90)), wing, fx)) still = false;
      }
      if (guest) {
        pose(guest, { idle });
        const look = turned(Math.atan2(s.x - o.x - site.guest.at[0], s.z - o.z - site.guest.at[1]));
        // Which of the three knocks, and how far his arm is.
        site.guest.act(guest, { idle, knock: beat < KNOCK * 3 ? (beat % KNOCK) / KNOCK : 1, look: Math.max(-0.9, Math.min(0.9, look)), near: far() < 9, ...(own ? { mood: own.mood, look } : {}) });
      }
      own?.show(dt, idle);
      if (words > 0) {
        words -= dt;
        const [x, y] = speaker ? spot(speaker.x, 2.5, speaker.z) : spot(o.x + site.mouth[0], site.mouth[1], o.z + site.mouth[2]), w = innerWidth, h = innerHeight;
        bubble.style.transform = "translate(" + Math.max(w * 0.34, Math.min(w * 0.68, edge, x)) + "px," + (high = Math.max(h * 0.12, 68, Math.min(h * 0.6, y))) + "px) translate(-50%,-50%)";
        if (words <= 0) bubble.hidden = true;
      }
    },
  };
}
