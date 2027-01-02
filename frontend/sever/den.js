// What goes on at a door behind which somebody waits: he makes himself heard from afar, those who have smelled him beat against it,
// it opens, and he comes out. Into the cage the hero works his way, and every blow breaks something off. Locked rooms, goods
// wagons and trailers are opened like every other door, see knock.js: from here only comes how he gets out of them.
// How the place looks, where one stands and how much it takes is told by cage.js, cab.js, shop.js and rooms.js.
import * as T from "three";
import { WORDS } from "./people.js";
import { pose } from "./models.js";
import { villager } from "./homes.js";
import { rest } from "./folk3d.js";
import { sparely } from "./spare.js";
import { CAGE } from "./cage.js";
import { COMBINE } from "./cab.js";
import { SHOP } from "./shop.js";
import { DOORWAYS } from "./rooms.js";
import { fit, tie } from "./bubble.js";

// Every place says, in measures of its own picture:
//   blows, force: how many it takes, and for how many a blow with this tool counts. tool: what it gives way to, see KIN.
//   loud, chips, crack, split, rush, last, chase: how far a blow is heard, what flies about, how the tool sounds and what gives
//     way to it, who comes half way and who when it is open, and how many come after them on the way home.
//   sill, high, mouth: where he stands who works at it, how high the mark over it is, where the words come from.
//   posts, fist, dust: where those stand who beat against it, and how that sounds and looks.
//   inside, way, late, pace, tread, bend: where he is when it opens, his way out, how long he waits for the door, how fast he
//     is, how high he steps and how low he has to bend.
//   sign: under what name it is written down that the hero has noticed him.
//   call: how he can be heard from afar. guest: where he stands as long as he is in there, and what he does.
//   set, hit, open, move: the picture after so many blows, one blow, the door flies open, and everything that moves.
//   lure: true: a place with a life of its own, see patrol.js: nobody comes running for the work at it.
//   door: true: a locked door like any other, only that somebody is behind it. It looks along +z, however it is turned.
//   Or a place with rules of its own: somebody who knows them joins the den, see combine.js. seat: what he sits in.
export const SITES = { cell: CAGE, cab: COMBINE, shop: SHOP, ...DOORWAYS };

// How much of what goes on around them those see and hear who beat against a wall or a door, and how much faster days before a shut
// door have made them than those who stroll about.
export const HEED = 0.8, EAR = 0.9;
// Whoever waits has a lamp beside him.
const lamplit = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, emissive: 0xffc890, emissiveIntensity: 0.035 });
// So long is one blow of those who beat against it.
const PUNCH = 0.34;
const turned = (a) => Math.atan2(Math.sin(a), Math.cos(a)), COS = Math.cos(0.62), SIN = Math.sin(0.62);
// Three knocks take so long, then comes a short breath, and after the next three a long one.
export const KNOCK = 0.42, BREATH = [2.5, 6.2];
// Heard from the other end of the place already, and clearly when he is near.
export const loudness = (d) => Math.max(0.16, Math.max(0, 1 - d / 46) ** 1.6);
// play, burst: sounds and splinters. spot: where a point of the world is on the screen. host: where words can be shown.
export function createDen({ play, burst, spot, host, puff }) {
  let o = null, site = null, s = null, guest = null, jolt = 0, still = true, wing = null, told = 0, words = 0, quiet = 0, speaker = null, knock = 0, turn = 0, beat = 9, idle = 0, hailed = false;
  // sway: how far it is pushed, thumped: when the last blow was heard. edge: how far to the right his words may stand, or they
  // would lie over the small map.
  // own: whoever knows the rules of this place, if they are not the usual ones. join() has brought him.
  let own = null, world = null, sway = [0, 0], thumped = 0, edge = 1e9, high = 0;
  const guild = {}, bubble = document.createElement("p"), here = ([x, z]) => { const c = Math.cos(o.turn || 0), n = Math.sin(o.turn || 0); return { x: o.x + x * c + z * n, z: o.z + z * c - x * n, l: o.l || 0 }; }, far = () => Math.hypot(s.x - o.sill.x, s.z - o.sill.z), side = (x, z) => (0.9 * ((x - s.x) * COS - (z - s.z) * SIN)) / Math.max(7, Math.hypot(x - s.x, z - s.z));
  bubble.className = "voice";
  bubble.hidden = true;
  host.append(bubble);
  // What a picture may use, in its own measures.
  const fx = { play, burst: (x, y, z, ...more) => burst(o.x + x, y, o.z + z, ...more), solid: null };
  // What one of them does as long as he has not noticed the hero: he goes to his place and beats against it with both fists,
  // in a rhythm of his own. Returns where he has to go, or nothing.
  function storm(f, dt) {
    const p = f.post, x = p.x - f.x, z = p.z - f.z, d = Math.hypot(x, z);
    f.beat = 0;
    f.busy = false;
    if (d > 0.28) {
      // The hero has led him away: around the house and the trees back to it.
      if ((f.seek = (f.seek || 0) - dt) < 0) { f.seek = 1.1 + Math.random() * 0.6; f.road = d > 1.3 ? world.path(f, p, 8000, "foe") : null; }
      while (f.road?.length && Math.hypot(f.road[0].x - f.x, f.road[0].z - f.z) < 0.35) f.road.shift();
      const n = f.road?.[0] || p, l = Math.max(0.01, Math.hypot(n.x - f.x, n.z - f.z));
      return [(n.x - f.x) / l, (n.z - f.z) / l];
    }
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
  // One blow: it is heard from where he stands, the wall gives a little, and dust falls.
  function thump(f) {
    const { look } = f.post, dx = Math.sin(look), dz = Math.cos(look), d = Math.hypot(s.x - f.x, s.z - f.z), door = dz < -0.5 && Math.abs(f.x - o.sill.x) < 0.95, k = f.spec.size > 1.2 ? 1.7 : 1, v = Math.min(1, k * Math.max(0, 1 - d / 23) ** 1.4);
    if (v > 0.03 && idle - thumped > 0.055) { thumped = idle; play(site.blow || (door ? "slam" : "thump"), v, 0, side(f.x, f.z)); }
    if (door) { jolt = Math.max(jolt, 0.045 * k); still = false; }
    sway = [Math.max(-0.05, Math.min(0.05, sway[0] + dx * 0.021 * k)), Math.max(-0.05, Math.min(0.05, sway[1] + dz * 0.021 * k))];
    if (d > 16) return;
    burst(f.x + dx * 0.42, 1.25, f.z + dz * 0.42, site.dust, 2, 0.45, 0.045);
    if (Math.random() < 0.4) burst(f.x + dx * 0.3, site.eaves, f.z + dz * 0.3, site.dust, 3, 0.22, 0.04);
    if (Math.random() < 0.16) puff(f.x + dx * 0.35, site.eaves - 0.3, f.z + dz * 0.35, 0xb9a98c, 1.1, 1.1);
  }
  // How high he steps there, on whatever floor that is. o.step: so much higher he has stood inside. aside: his way out, on the side where there is room for him.
  const tread = (z, high, dt) => (site.tread(z, high - (o.base || 0), dt, o.step) || 0) + (o.base || 0);
  const aside = () => (site.sides ? site.sides.find((way) => { const p = here(way.at(-1)); return !world.blocked(p.x, p.z, 0.26, "hero", p.l); }) || site.sides[0] : site.way);
  const leave = () => { guest?.g.removeFromParent(); guest?.g.traverse((m) => m.isSkinnedMesh && m.skeleton.dispose()); guest = null; };
  return {
    get o() { return o; },
    get site() { return site; },
    join(t, one) { guild[t] = one; },
    of: (t) => guild[t],
    storm,
    // He comes into the place, or the page has been loaded again.
    enter(place, state, foes) {
      for (const one of Object.values(guild)) one.leave();
      leave();
      wing = speaker = own = null;
      jolt = words = told = turn = quiet = thumped = 0;
      sway = [0, 0];
      world = place;
      knock = 1.4;
      hailed = false;
      beat = 9;
      still = bubble.hidden = true;
      s = state;
      // Where nobody is any more, or nobody has ever been, everything stands as it was left.
      const all = world.objects.filter((v) => SITES[v.t]);
      o = all.find((v) => !v.empty) || all[0] || null;
      for (const v of all) if (v !== o) { SITES[v.t].set(v.g, SITES[v.t].blows, true, fx); guild[v.t]?.enter({ o: v, site: SITES[v.t] }, WORDS[v.t], true); }
      if (!o) return;
      site = SITES[o.t];
      // One works at the door and not at a wall, and never by himself.
      o.sill = { ...here(site.sill), high: site.high };
      o.skip = Infinity;
      own = guild[o.t] || null;
      fx.solid = (x, z, r) => { world.objects.push({ t: "block", g: o.g, ...here([x, z]), rot: 0, r, size: 1 }); world.changed(); };
      // Behind a locked door: everything about the door is told by knock.js.
      if (site.door) { if (!o.empty && !o.open) o.node = { name: "" }; return; }
      const n = own ? 0 : Math.min(site.blows - 1, Math.max(0, +s.open[o.t] || 0));
      if (s.open[o.t] && !own) s.open[o.t] = n;
      // Once open it stays open, whatever happened on the way home.
      site.set(o.g, o.empty || o.open ? site.blows : n, o.empty || o.open, fx);
      if (o.empty) return void own?.enter(this, WORDS[o.t], true);
      told = n >= site.blows / 2 ? 2 : n && 1;
      if (site.guest) {
        guest = sparely(() => villager(o.who, 0.14));
        guest.g.traverse((m) => { if (m.isMesh) Object.assign(m, { castShadow: false }, guest.crowd ? null : { material: lamplit }); });
        guest.g.position.set(site.guest.at[0], site.guest.at[2] || 0, site.guest.at[1]);
        (o.g.userData.seat || o.g).add(guest.g);
      }
      if (own) { if (!o.open) o.node = { siege: true }; return own.enter(this, WORDS[o.t], !!o.open); }
      if (o.open) return;
      if (site.lure) return void (o.node = { name: "" });
      o.node = { tool: site.tool, name: WORDS[o.t].open, hits: site.blows };
      // Two of those who have smelled him beat against it.
      const near = foes.filter((f) => f.guard && !f.spec.animal && Math.hypot(f.x - o.sill.x, f.z - o.sill.z) < 6).slice(0, 2);
      near.forEach((f, i) => { const p = here(site.posts[i]); Object.assign(f, { x: p.x, z: p.z, post: p, home: p, dir: Math.PI, fist: i * 1.1 + 0.4 }); });
    },
    // Three knocks, a breath, three knocks. Returns where he has to go, or nothing.
    pound(f, dt) {
      if (own) return own.pound(f, dt);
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
      if (told !== 2 || !o?.node || own) return;
      quiet = busy ? 0 : quiet + dt; if (quiet > 1.1) this.once(3, WORDS[o.t].door[2]);
    },
    // ---------- a place with rules of its own ----------
    get siege() { return !!own && !!o.node; },
    // Somebody lies in the wheat there and has not been seen yet.
    creep(f, dt) { own.creep(f, dt); },
    get note() { return own?.note || ""; },
    // How many are left of them, those who are still on their way included.
    get left() { return own ? own.left : 0; },
    // Where the golden mark stands, if that is not the door.
    mark: (of) => (own && of === o ? own.mark() : null),
    // How it goes on, in every step of the clock. calm: nobody is after him. True when it opens.
    hold: (dt, calm) => !!own && own.step(dt, calm),
    // What the camera looks at, and how much wider.
    gaze: (at) => (own ? own.gaze(at) : at),
    get wide() { return own ? own.wide : 1; },
    // How far the last knock has spread, from 0 to 1, or nothing: the small map shows it.
    get wave() { return o?.node && beat < 1.5 && far() > 5 ? Math.max(0.01, beat / 1.5) : 0; },
    // The door flies open.
    open() { wing = 0; site.open?.(o.g, fx); bubble.hidden = true; },
    // Where he stands when he is out, and where he comes back to when the hero says no.
    get step1() { return here(aside().at(-1)); },
    // The way out for somebody who has been inside: over the threshold and one step aside.
    fetch(m, then) { leave(); Object.assign(m, here(site.inside), { dir: o.turn || 0, move: 0, high: tread(site.inside[1], 0, 0), then, out: aside().map(here) }); },
    // True when he stands outside.
    step(m, dt) {
      // First the door has to be out of his way.
      if ((m.late = (m.late || 0) + dt) < site.late) return false;
      const p = m.out[0], d = Math.hypot(p.x - m.x, p.z - m.z), v = Math.min(d, dt * site.pace), a = turned(Math.atan2(p.x - m.x, p.z - m.z) - m.dir);
      if (d > 0.01) { m.x += ((p.x - m.x) / d) * v; m.z += ((p.z - m.z) / d) * v; m.dir += a * Math.min(1, dt * 9); m.phase += v * 2.6; }
      m.move += (0.6 - m.move) * Math.min(1, dt * 9);
      m.high = tread((m.x - o.x) * Math.sin(o.turn || 0) + (m.z - o.z) * Math.cos(o.turn || 0), m.high, dt);
      if (d <= v + 0.01 && m.out.length > 1) m.out.shift();
      if (m.out.length > 1 || d > 0.02) return false;
      // Outside he turns to the hero, and takes a breath.
      m.move = Math.max(0, m.move - dt * 8);
      m.high = o.base || 0;
      m.dir += turned(Math.atan2(s.x - m.x, s.z - m.z) - m.dir) * Math.min(1, dt * 9);
      if ((m.wait = (m.wait || 0) + dt) < 0.45) return false;
      m.out = null;
      return true;
    },
    // In every frame: whatever moves here. busy: the hero is at work or in a fight, then nobody knocks.
    show(dt, busy) {
      if (!o) return;
      idle += dt;
      own?.look(dt);
      // Once he works at the engine he leaves the horn alone.
      if (o.node && site.call && (!own || own.phase === "wait")) {
        beat += dt;
        if (!busy && (knock -= dt) < 0) {
          const d = far();
          knock = own ? 5.6 : BREATH[turn++ % 2];
          // Close by, once they have spoken, he saves his strength.
          if (d > 4.5 || !told) { beat = 0; play(site.call, loudness(d), 1 - loudness(d), side(o.sill.x, o.sill.z)); }
        }
      }
      if (sway[0] || sway[1]) {
        // The whole house trembles for a moment.
        const k = Math.exp(-dt * 9), [x, z] = (sway = sway.map((v) => (Math.abs(v) < 0.001 ? 0 : v * k)));
        o.g.position.set(o.x + x * Math.sin(idle * 52), 0, o.z + z * Math.sin(idle * 52 + 0.6));
      }
      if (!still || (wing !== null && wing < 1)) {
        still = jolt <= 0;
        jolt = Math.max(0, jolt - dt * 0.6);
        if (wing !== null) wing = Math.min(1, wing + dt / site.swing);
        if (site.move(o.g, dt, jolt * Math.abs(Math.sin(jolt * 90)), wing, fx)) still = false;
      }
      if (guest) {
        pose(guest, { idle });
        // Whoever stands there waiting does so at ease, in a place with rules of its own he sits. His hands are on the bars or on the wheel.
        if (!own) rest(guest, idle, 1, { taken: true });
        guest.fists?.(true, true);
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
