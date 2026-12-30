// What goes on at a door behind which somebody waits, the same in every place: he makes himself heard from afar, those who
// have smelled him beat against it, every blow breaks something off, it opens, and he comes out. How the place looks, where
// one stands and how much it takes is told by lodge.js, adit.js and cage.js.
import * as T from "three";
import { WORDS } from "./people.js";
import { pose } from "./models.js";
import { villager } from "./homes.js";
import { LODGE } from "./lodge.js";
import { ADIT } from "./adit.js";
import { CAGE } from "./cage.js";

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
export const SITES = { lodge: LODGE, adit: ADIT, cell: CAGE };

// Whoever waits has a lamp beside him.
const lamplit = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, emissive: 0xffc890, emissiveIntensity: 0.035 });
const turned = (a) => Math.atan2(Math.sin(a), Math.cos(a)), COS = Math.cos(0.62), SIN = Math.sin(0.62);
// Three knocks take so long, then comes a short breath, and after the next three a long one.
export const KNOCK = 0.42, BREATH = [2.5, 6.2];
// Heard from the other end of the place already, and clearly when he is near.
export const loudness = (d) => Math.max(0.16, Math.max(0, 1 - d / 46) ** 1.6);

// play, burst: sounds and splinters. spot: where a point of the world is on the screen. host: where words can be shown.
export function createDen({ play, burst, spot, host }) {
  let o = null, site = null, s = null, air = null, guest = null, jolt = 0, still = true, wing = null, told = 0, words = 0, quiet = 0, speaker = null, knock = 0, turn = 0, beat = 9, idle = 0;
  const bubble = document.createElement("p"), here = ([x, z]) => ({ x: o.x + x, z: o.z + z, l: 0 }), far = () => Math.hypot(s.x - o.sill.x, s.z - o.sill.z);
  bubble.className = "voice";
  bubble.hidden = true;
  host.append(bubble);
  // What a picture may use, in its own measures.
  const fx = { play, burst: (x, y, z, ...more) => burst(o.x + x, y, o.z + z, ...more), solid: null };
  const leave = () => { guest?.g.removeFromParent(); guest?.g.traverse((m) => m.isSkinnedMesh && m.skeleton.dispose()); guest = null; };
  return {
    get o() { return o; },
    get site() { return site; },
    // He comes into the place, or the page has been loaded again.
    enter(world, state, foes, clock) {
      air?.gone();
      leave();
      air = wing = speaker = null;
      jolt = words = told = turn = quiet = 0;
      knock = 1.4;
      beat = 9;
      still = bubble.hidden = true;
      s = state;
      o = world.objects.find((v) => SITES[v.t]) || null;
      if (!o) return;
      site = SITES[o.t];
      // One works at the door and not at a wall, and never by himself.
      o.sill = { ...here(site.sill), high: site.high };
      o.skip = Infinity;
      fx.solid = (x, z, r) => { world.objects.push({ t: "block", g: o.g, ...here([x, z]), rot: 0, r, size: 1 }); world.changed(); };
      const n = Math.min(site.blows - 1, Math.max(0, +s.open[o.t] || 0));
      if (s.open[o.t]) s.open[o.t] = n;
      // Once open it stays open, whatever happened on the way home.
      site.set(o.g, o.empty || o.open ? site.blows : n, o.empty || o.open, fx);
      if (o.empty) return;
      air = site.air?.(world, o, clock) || null;
      told = n >= site.blows / 2 ? 2 : n && 1;
      if (site.guest) {
        guest = villager(o.who);
        guest.g.traverse((m) => { if (m.isMesh) Object.assign(m, { castShadow: false, material: lamplit }); });
        guest.g.position.set(site.guest.at[0], site.guest.at[2] || 0, site.guest.at[1]);
        o.g.add(guest.g);
      }
      if (o.open) return;
      o.node = { tool: site.tool, name: WORDS[o.t].open, hits: site.blows };
      // Two of those who have smelled him beat against it.
      const near = foes.filter((f) => f.guard && !f.spec.animal && Math.hypot(f.x - o.sill.x, f.z - o.sill.z) < 6).slice(0, 2);
      near.forEach((f, i) => { const p = here(site.posts[i]); Object.assign(f, { x: p.x, z: p.z, post: p, home: p, dir: Math.PI, fist: i * 1.1 + 0.4 }); });
    },
    // Three knocks, a breath, three knocks. Returns where he has to go, or nothing.
    pound(f, dt) {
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
    say(text, who = null) { bubble.textContent = text; bubble.hidden = false; words = 2.4 + text.length * 0.045; speaker = who; },
    // What he says at the first blow, half way, and when it is quiet again. part: 1, 2, 3.
    once(part, text) { if (told >= part) return; told = part; this.say(text); },
    // Those who came are gone and he has not taken up his tool again: a word through the door. busy: he works, or somebody is near.
    listen(dt, busy) { if (told !== 2 || !o?.node) return; quiet = busy ? 0 : quiet + dt; if (quiet > 1.1) this.once(3, WORDS[o.t].door[2]); },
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
      air?.move(dt);
      if (o.node && site.call) {
        beat += dt;
        if (!busy && (knock -= dt) < 0) {
          const d = far(), dx = o.sill.x - s.x, dz = o.sill.z - s.z;
          knock = BREATH[turn++ % 2];
          // Close by, once they have spoken, he saves his strength.
          if (d > 4.5 || !told) { beat = 0; play(site.call, loudness(d), 1 - loudness(d), (0.9 * (dx * COS - dz * SIN)) / Math.max(7, d)); }
        }
      }
      if (!still || (wing !== null && wing < 1)) {
        still = jolt <= 0;
        jolt = Math.max(0, jolt - dt * 0.6);
        if (wing !== null) wing = Math.min(1, wing + dt / site.swing);
        if (site.move(o.g, dt, jolt * Math.abs(Math.sin(jolt * 90)), wing, fx)) still = false;
      }
      if (guest) {
        idle += dt;
        pose(guest, { idle });
        const look = turned(Math.atan2(s.x - o.x - site.guest.at[0], s.z - o.z - site.guest.at[1]));
        // Which of the three knocks, and how far his arm is.
        site.guest.act(guest, { idle, knock: beat < KNOCK * 3 ? (beat % KNOCK) / KNOCK : 1, look: Math.max(-0.9, Math.min(0.9, look)), near: far() < 9 });
      }
      if (words > 0) {
        words -= dt;
        const [x, y] = speaker ? spot(speaker.x, 2.5, speaker.z) : spot(o.x + site.mouth[0], site.mouth[1], o.z + site.mouth[2]), w = innerWidth, h = innerHeight;
        bubble.style.transform = "translate(" + Math.max(w * 0.34, Math.min(w * 0.68, x)) + "px," + Math.max(h * 0.12, Math.min(h * 0.6, y)) + "px) translate(-50%,-50%)";
        if (words <= 0) bubble.hidden = true;
      }
    },
  };
}
