// Kinds of zombies that ask for another answer: one leaps along a line, one bursts and takes the others with him. First the
// numbers, then what they do. How they look and move is in brood.js, what stands on the ground before it happens in omens.js,
// how it sounds in cries.js. Everything a blow, a shot and a step has in common with the others stays in game.js.
import { HUES, stance } from "./brood.js";
import { LINE, PUDDLE, RING, WAVE, createOmens } from "./omens.js";
import "./cries.js";

const { hypot, sin, cos, atan2, min, max, abs, sign, random } = Math, clamp = (v, a, b) => max(a, min(b, v)), turned = (a) => atan2(sin(a), cos(a)), P = Math.PI;
// Metres and seconds. The health, the pace and what each of them carries is in data.js.
export const OWN = {
  // near, far: he circles between these. coil: he presses himself to the ground, lock: from then on the line stays where it
  // is, lead: how much of the way of the hero he counts in. way, air: how far he leaps and how long that takes. wide: half of
  // the line. lie: so long he lies there when he has missed. rest: the least and the most between two leaps. reel: so long
  // the hero staggers, drag: how fast he is then.
  leaper: { near: 4, far: 6, coil: 0.6, lock: 0.3, lead: 0.8, way: 5, air: 0.42, wide: 0.72, hurt: 22, lie: 1.4, rest: [1.1, 2], reel: 0.6, drag: 0.35 },
  // reach: so near he stands still and swells for so long. fuse: the same after the last blow, chain: when another one has
  // set him off. wide: how far it goes, hurt, crowd, wall: what it takes from the hero, from every zombie and from a wall.
  bloater: { reach: 1.45, swell: 0.9, fuse: 0.7, chain: 0.3, wide: 2.4, hurt: 32, crowd: 60, wall: 40 },
};
// What he is told once about each of them, when he has one before him for the first time.
export const TOLD = {
  leaper: ["Прыгун", "Прыгает по прямой линии. Перекат вбок, и пока он лежит, бейте"],
  bloater: ["Бурдюк", "Лопнет, когда упадёт. Стреляйте в него среди других или бейте и сразу откатывайтесь"],
};
const STAY = { go: null, speed: 0 };

// g: what it needs of the game, see game.js.
export function createKinds(g) {
  const { s } = g, omens = createOmens(g.scene), waves = [];
  // vx, vz: where the hero is going, reel: he staggers, shove: something pushes him.
  let px = s.x, pz = s.z, vx = 0, vz = 0, reel = 0, drag = 1, shove = null, leapt = -9, clock = 0, tip = 0, named = null;
  const flat = (o) => o.l || 0, far = (a, b) => (flat(a) === flat(b) ? hypot(a.x - b.x, a.z - b.z) : 99), loud = (o, r = 19) => max(0, 1 - far(o, s) / r);
  const side = (o) => { const [x] = g.project2(o.x, 1, o.z); return clamp((x / innerWidth) * 2 - 1, -0.9, 0.9); };
  const cry = (name, o, k = 1, more) => g.play(name, k * loud(o), more, side(o));
  const begin = (f, what, long) => Object.assign(f, { do: what, n: 0, u: 0, long, act: 0, aim: 0 }), end = (f) => { f.do = ""; f.n = f.u = 0; };
  // Turns to somebody, not faster than so much in a second.
  const face = (f, o, dt, pace = 7) => { f.face = (f.face ?? f.dir) + clamp(turned(atan2(o.x - f.x, o.z - f.z) - (f.face ?? f.dir)), -pace * dt, pace * dt); f.dir = f.face; };
  // Is there nothing between them that he would run into? Asked now and then only.
  const open = (f, o, dt) => { if ((f.askAt = (f.askAt || 0) - dt) <= 0) { f.askAt = 0.22; f.free = flat(f) === flat(o) && g.straight(f, o, 0.22); } return f.free; };

  // ---------- what reaches whom ----------
  // Somebody or something reaches the hero. In the middle of a roll it does not. Returns whether it has.
  function reach(n, from) {
    if (g.safe) { g.dodged(); return false; }
    g.damage(n, from);
    return true;
  }
  // What goes off here reaches everybody around: the hero with n, whoever is with him with half of it. foes: what it takes from
  // zombies, walls: from what he has built. l: the storey, by: whose doing it is.
  function hurtAround(x, z, r, n, { l = 0, foes = 0, walls = 0, from = "", by = null } = {}) {
    const at = { x, z, l }, apart = (o) => g.world.place && g.world.between(at, o);
    for (const o of foes ? [...g.foes] : []) {
      const d = far(at, o);
      if (o === by || d > r + 0.2 || g.hidden(o) || o.spec.timid || !(o.hp > 0) || apart(o)) continue;
      const hit = Math.round(foes * (1 - (o.spec.armor || 0)) * (0.92 + random() * 0.16)), k = g.isBig(o) || g.isBoss(o) ? 2 : 6.5;
      o.hp -= hit;
      Object.assign(o, { sleep: false, alert: true, calm: 0, flash: 0.16, push: { x: ((o.x - x) / max(0.2, d)) * k, z: ((o.z - z) / max(0.2, d)) * k } });
      if (!g.isBoss(o)) { o.act = o.aim = 0; if (k > 2) o.stun = max(o.stun || 0, 0.7); }
      g.float(o, String(hit), "crit");
      // Another one of his kind goes off as well, whatever is left of him.
      if (o.kind === "bloater") { o.hp = 0; o.lit = true; }
      if (o.hp <= 0) g.kill(o);
    }
    if (walls) for (const o of [...g.world.objects]) if (o.built && g.isFort(o.built) && hypot(max(0, abs(o.x - x) - o.hw), max(0, abs(o.z - z) - o.hd)) < r * 0.75) g.hitWall(o.built, walls / 0.9);
    const m = g.mate;
    if (m && !m.down && !m.out && far(at, m) < r && !apart(m)) g.hurtMate(m, Math.round(n / 2));
    // Last of all: he may faint of it, and then nothing here is as it was.
    if (far(at, s) < r && !apart(s)) return reach(n, from);
    return false;
  }
  function stagger(long, k) { reel = max(reel, long); drag = k; g.shake(0.26); }

  // ---------- Прыгун ----------
  function leaper(f, dt, d, prey) {
    const K = OWN.leaper;
    if (f.do === "coil") {
      f.u = min(1, (f.n += dt) / K.coil);
      // He follows with his eyes to where the hero will be, then he has chosen his line.
      if (f.n < K.lock) { const t = K.coil - f.n + (min(d, K.way) / K.way) * K.air, k = prey === s ? K.lead * t : 0; face(f, { x: prey.x + vx * k, z: prey.z + vz * k }, dt, 9); }
      if (f.n < K.coil) return STAY;
      begin(f, "leap", K.air);
      Object.assign(f, { done: false, sx: f.x, sz: f.z, prey });
      cry("leap", f);
      return STAY;
    }
    if (f.do === "leap") {
      const was = f.n;
      f.u = min(1, (f.n += dt) / K.air);
      const dx = sin(f.dir), dz = cos(f.dir), step = ((min(f.n, K.air) - was) / K.air) * K.way, n = Math.ceil(step / 0.14);
      let stuck = false;
      for (let i = 0; i < n && !stuck; i++) {
        const x = f.x, z = f.z;
        g.slide(f, (dx * step) / n, (dz * step) / n, 0.22, "foe");
        g.world.place?.step(f);
        stuck = hypot(f.x - x, f.z - z) < (step / n) * 0.4;
        if (!f.done) for (const o of [s, g.mate]) if (o && !o.down && !o.out && far(f, o) < K.wide) {
          f.done = true;
          if (o !== s) { g.hurtMate(o, K.hurt); break; }
          if (!reach(K.hurt, "прыгун")) break;
          if (g.gone) return STAY;
          // He has got him: both of them reel, the leaper back to where he came from.
          stagger(K.reel, K.drag);
          f.push = { x: -dx * 5, z: -dz * 5 };
          end(f);
          f.rest = K.rest[1];
          return STAY;
        }
      }
      f.high = 0.85 * sin(P * f.u);
      if (!stuck && f.n < K.air) return STAY;
      f.high = 0;
      begin(f, "lie", stuck ? K.lie * 1.4 : K.lie);
      f.face = f.dir;
      cry("slam", f);
      for (const k of [-0.3, 0.1, 0.5]) g.puff(f.x + dx * k, 0.16, f.z + dz * k, 0xc8b48a, 1.2, 0.7);
      return STAY;
    }
    if (f.do === "lie") {
      f.u = min(1, (f.n += dt) / f.long);
      if (f.n >= f.long) { end(f); f.rest = K.rest[0]; }
      return STAY;
    }
    f.rest = (f.rest ?? 0.5) - dt;
    if (!f.alert || f.stun > 0 || d > K.far + 2 || !open(f, prey, dt)) { f.face = undefined; return; }
    // Round and round him, never in his reach.
    g.fight(1.5);
    face(f, prey, dt);
    if (f.rest <= 0 && d < K.way + 0.3 && d > 1.6 && clock - leapt > 0.5 && f.hold !== prey) { leapt = clock; begin(f, "coil", K.coil); cry("coil", f); return STAY; }
    f.side ||= random() < 0.5 ? 1 : -1;
    if (f.still > 0.25 || (f.turnAt = (f.turnAt ?? 2) - dt) < 0) { f.side = -f.side; f.turnAt = 1.4 + random() * 2.2; f.still = 0; }
    const x = (f.x - prey.x) / max(0.1, d), z = (f.z - prey.z) / max(0.1, d), out = clamp((4.9 - d) / 1.1, -1, 1);
    return { go: [x * out - z * f.side * 0.85, z * out + x * f.side * 0.85], speed: d < K.near - 0.6 ? f.spec.speed * 1.15 : f.spec.speed * 0.85 };
  }

  // ---------- Бурдюк ----------
  function swell(f, long) { begin(f, "swell", long); f.dir = f.face ?? f.dir; cry("swell", f, 1, long); }
  function bloater(f, dt, d, prey) {
    const K = OWN.bloater;
    if (f.do === "swell") {
      f.u = min(1, (f.n += dt) / f.long);
      if (f.n >= f.long) goOff(f);
      return STAY;
    }
    // He has no blow: whoever he reaches gets all of him. The same for a wall that is in his way.
    f.wait = 1;
    if (!f.alert || f.stun > 0) return;
    const w = f.wall, at = w && hypot(max(0, abs(w.x - f.x) - w.hw), max(0, abs(w.z - f.z) - w.hd)) < 0.85;
    if (at || (d < K.reach && !g.world.between(f, prey))) { swell(f, K.swell); return STAY; }
  }
  const GOO = [0xd9a62e, 0xb88a2a, 0x8a3a1c, 0x6b1010, 0xf0c860];
  function goOff(f) {
    const K = OWN.bloater, y = g.foot(f);
    f.spent = true;
    // What is left of him is skin.
    f.do = "empty";
    stance("bloater", f.rig, f);
    cry("splat", f, 1.25);
    g.burst(f.x, 1, f.z, GOO, 22, 3.1, 0.13);
    g.burst(f.x, 0.8, f.z, GOO, 14, 1.6, 0.22);
    for (let i = 0; i < 7; i++) g.puff(f.x + cos(i * 0.9) * (i ? 0.75 : 0), y + 0.35 + (i % 3) * 0.3, f.z + sin(i * 0.9) * (i ? 0.75 : 0), i % 2 ? 0xffec9a : 0xe6e07a, 2.4, 0.75);
    waves.push({ hue: HUES.bloater, x: f.x, z: f.z, y, r: K.wide * 1.1, t: 0, long: 0.45 }, { hue: 0xffe9a8, x: f.x, z: f.z, y, r: K.wide, t: 0, long: 0.16, full: true });
    if (far(f, s) < 12) g.shake(0.3 * loud(f, 14));
    f.hp = 0;
    g.kill(f);
    hurtAround(f.x, f.z, K.wide, K.hurt, { l: flat(f), foes: K.crowd, walls: K.wall, from: "бурдюк", by: f });
  }

  // ---------- the first time ----------
  const plate = document.createElement("p"), line = document.createElement("div");
  plate.className = "kin";
  line.id = "kin";
  plate.hidden = line.hidden = true;
  g.host.append(plate);
  g.host.parentElement.append(line);
  function greet(f) {
    const [name, text] = TOLD[f.kind], hue = "#" + HUES[f.kind].toString(16).padStart(6, "0");
    s.count["met:" + f.kind] = 1;
    named = { f, t: 3.4 };
    plate.textContent = name;
    line.innerHTML = "<b>" + name + "</b>" + text;
    for (const el of [plate, line]) { el.style.setProperty("--hue", hue); el.hidden = false; }
    tip = 6;
    g.play("open", 0.7);
  }
  const DO = { leaper, bloater };
  const marks = {
    leaper(f, y) {
      const K = OWN.leaper;
      if (f.do === "coil") omens.put(LINE, HUES.leaper, f.x + (sin(f.dir) * K.way) / 2, y, f.z + (cos(f.dir) * K.way) / 2, K.wide * 0.9, { fill: f.u, light: 0.45 + 0.55 * min(1, f.n / K.lock), long: K.way / 2, turn: f.dir, own: K.way });
      else if (f.do === "leap") omens.put(LINE, HUES.leaper, f.sx + (sin(f.dir) * K.way) / 2, y, f.sz + (cos(f.dir) * K.way) / 2, K.wide * 0.9, { fill: 1, light: 1 - f.u * 0.8, long: K.way / 2, turn: f.dir, own: K.way });
    },
    bloater(f, y) { if (f.do === "swell") omens.put(RING, HUES.bloater, f.x, y, f.z, OWN.bloater.wide, { fill: f.u, light: min(1, f.n / 0.1) }); },
  };

  return {
    hurtAround,
    // What he does now, or nothing: then he does what all of them do.
    act(f, dt, d, prey) { return DO[f.kind]?.(f, dt, d, prey); },
    // The last touch to how he stands, after the pose of everybody.
    stand(f) {
      if (!DO[f.kind]) return;
      stance(f.kind, f.rig, f);
      if (f.high) f.g.position.y += f.high;
    },
    // How much of a blow or a shot he feels. k: with what, mighty: with the whole weight.
    takes(f, n) {
      if (f.do === "lie") { g.float(f, "×2", "crit"); return n * 2; }
      // Whoever is hit has to begin again.
      if (f.do === "coil") { end(f); f.rest = 0.8; }
      return n;
    },
    // The last blow has fallen. True: he is not quite dead yet.
    last(f) {
      if (f.kind !== "bloater" || f.spent) return false;
      const long = f.lit ? OWN.bloater.chain : OWN.bloater.fuse;
      if (f.do !== "swell" || f.long - f.n > long) swell(f, long);
      f.stun = 0;
      return true;
    },
    // How fast the hero is on his feet.
    drag: () => (reel > 0 ? drag : 1),
    // Once in every step of the clock.
    tick(dt) {
      clock += dt;
      reel -= dt;
      const x = (s.x - px) / dt, z = (s.z - pz) / dt, k = min(1, dt * 12), jump = hypot(x, z) > 14;
      px = s.x; pz = s.z;
      vx += ((jump ? 0 : x) - vx) * k; vz += ((jump ? 0 : z) - vz) * k;
      if (shove) { const step = min(shove.d, dt * 9); g.slide(s, shove.x * step, shove.z * step, 0.25, "hero"); if ((shove.d -= step) <= 0) shove = null; }
      for (let i = waves.length; i--; ) if ((waves[i].t += dt) > waves[i].long) waves.splice(i, 1);
      if (tip > 0 && (tip -= dt) <= 0) line.hidden = true;
      if (named && (named.t -= dt) <= 0) { named = null; plate.hidden = true; }
      if (!named && !g.busy) for (const f of g.foes) if (TOLD[f.kind] && !s.count["met:" + f.kind] && f.alert && f.g.visible && far(f, s) < 10) { greet(f); break; }
    },
    // Once for every picture.
    show(dt) {
      omens.begin(dt);
      for (const f of g.foes) if (f.do && f.g.visible) marks[f.kind]?.(f, g.foot(f));
      for (const w of waves) omens.put(w.full ? RING : WAVE, w.hue, w.x, w.y, w.z, w.r, { fill: w.full ? 1 : w.t / w.long, light: (w.full ? 1.6 : 1.2) * (1 - w.t / w.long) });
      omens.end();
      if (named) { const { f, t } = named; g.project(plate, f.x, g.foot(f) + 2.3 * f.spec.size, f.z); plate.style.opacity = min(1, t * 3); if (!g.foes.includes(f)) named.t = min(t, 0.3); }
      if (!line.hidden) line.style.opacity = min(1, tip * 2.5);
    },
    // Another place, or the same one again.
    clear() { waves.length = 0; shove = named = null; reel = tip = 0; plate.hidden = line.hidden = true; px = s.x; pz = s.z; vx = vz = 0; },
    get omens() { return omens.drawn; },
  };
}
