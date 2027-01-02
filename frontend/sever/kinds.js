// Six kinds of zombies that ask for another answer: one leaps along a line, one bursts and takes the others with him, one
// spits, one calls the others, one hides behind a shield and one only hears. First the numbers, then what they do. How they
// look and move is in brood.js, what stands on the ground before it happens in omens.js, how it sounds in howls.js. Everything
// they have in common with the others stays in game.js.
import { HUES, stance } from "./brood.js";
import { LINE, PUDDLE, RING, WAVE, createOmens } from "./omens.js";
import { leadOf } from "./blows.js";
import { whole } from "./lurk.js";
import { TOLD_CHIEF, createCommandant } from "./commandant.js";
import { TOLD_PORTER, createStorekeeper } from "./storekeeper.js";
import { TOLD_TUG, createTug } from "./tug.js";
import { TOLD_BURNER, createBurner } from "./burner.js";
import { TOLD_SENTRY, createSentries } from "./sentry.js";
import { ITEMS } from "./data.js";
import "./airsounds.js";
import "./howls.js";
import "./sentrysounds.js";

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
  // near, far: he keeps between these and goes backwards at the pace of back. bend: so long he leans back, lock and lead as
  // above. air, slow: how long it flies, and so much longer for every metre. stop: not nearer to himself than this. wide: the
  // ring and the puddle, hurt: what it takes when it hits, burn, beat, lasts: what the puddle takes every so many seconds, and
  // how long it is there. wall: what it takes from one.
  spitter: { near: 5.5, far: 8, back: 2.2, bend: 0.75, lock: 0.45, lead: 1, air: 0.3, slow: 0.03, wide: 1.1, hurt: 12, burn: 3, beat: 0.6, lasts: 4, wall: 6, stop: 1.7, rest: [1.5, 2.3] },
  // near, far: from here on he backs away, and from here he does it. breath: so long he takes it, reach: how far the scream is
  // heard, haste, long: how much faster everybody is afterwards, and for how long. again: until the next one, choke: the same
  // when somebody has knocked the breath out of him.
  screamer: { near: 3.6, far: 10, breath: 1.5, cry: 1.3, reach: 16, haste: 1.34, long: 7, again: 12, choke: 4 },
  // shield: how much it bears, blunt: what a blow with this counts, light: with everything else, blast: so near the shotgun
  // breaks it at once. turn: how fast he turns around in a second, front, back: from which side the shield covers him, and
  // from which he takes double. push: how far he throws the hero back, room: nobody walks through him from the front. bare:
  // what becomes of him without it.
  riot: { shield: 3, light: 0.25, blunt: { bat: 1, nailbat: 1, crowbar: 1, axe: 1, pick: 1, titanpick: 1, wrench: 1.5, shotgun: 1.5, rifle: 0.5, chainsaw: 0.34, smg: 0.1, minigun: 0.08 }, blast: 4, turn: 1.7, front: 0.4, back: -0.2, push: 1.5, room: 0.85, bare: { speed: 1.85, hit: 16 } },
  // run, walk: how far he hears whom, wall: how much of that is left behind one. keen: so long he still knows where he is.
  listener: { run: 11, walk: 5, wall: 0.6, keen: 0.4, search: 0.85 },
};
// What he is told once about each of them, when he has one before him for the first time.
export const TOLD = {
  leaper: ["Прыгун", "Прыгает по прямой. Шаг вбок, потом бейте"],
  bloater: ["Бурдюк", "Лопнет, когда упадёт. Ударьте и сразу прочь"],
  spitter: ["Плевун", "Выйдите из круга и бегите к нему"],
  screamer: ["Крикун", "Зовёт толпу. Ударьте, пока набирает воздух"],
  riot: ["Щитоносец", "Щит спереди. Обойдите его со спины"],
  listener: ["Слухач", "Слепой, но слышит шаги. Пригнитесь"],
  commandant: TOLD_CHIEF,
  storekeeper: TOLD_PORTER,
  tug: TOLD_TUG,
  burner: TOLD_BURNER,
  sentry: TOLD_SENTRY,
};
const STAY = { go: null, speed: 0 };
// How the hero sees it: to the right on the screen is this way in the world.
const RIGHT = [cos(0.62), -sin(0.62)], EDGE = 14;

// g: what it needs of the game, see game.js.
// What he feels in whole points: over a head nobody wants to read 13.600000000000001. Nothing stays nothing.
const points = (v) => (v > 0 ? Math.max(1, Math.round(v)) : v);
export function createKinds(g) {
  const { s } = g, omens = createOmens(g.scene), waves = [], balls = [], pools = [];
  // vx, vz: where the hero is going, reel: he staggers, shove: something pushes him.
  let px = s.x, pz = s.z, vx = 0, vz = 0, reel = 0, drag = 1, shove = null, leapt = -9, clock = 0, tip = 0, named = null, burnt = 0, scorched = 0, drops = 0, many = 0;
  const flat = (o) => o.l || 0, far = (a, b) => (flat(a) === flat(b) ? hypot(a.x - b.x, a.z - b.z) : 99), loud = (o, r = 19) => max(0, 1 - far(o, s) / r);
  const side = (o) => { const [x] = g.project2(o.x, 1, o.z); return clamp((x / innerWidth) * 2 - 1, -0.9, 0.9); };
  const cry = (name, o, k = 1, more) => g.play(name, k * loud(o), more, side(o));
  const begin = (f, what, long) => Object.assign(f, { do: what, n: 0, u: 0, long, act: 0, aim: 0 }), end = (f) => { f.do = ""; f.n = f.u = f.high = 0; };
  // Turns to somebody, not faster than so much in a second.
  const face = (f, o, dt, pace = 7) => { f.face = (f.face ?? f.dir) + clamp(turned(atan2(o.x - f.x, o.z - f.z) - (f.face ?? f.dir)), -pace * dt, pace * dt); f.dir = f.face; };
  // 1: he looks right at him, -1: he has him behind his back.
  const before = (f, o = s) => cos(atan2(o.x - f.x, o.z - f.z) - f.dir);
  // Is there nothing between them that he would run into? Asked now and then only.
  const open = (f, o, dt) => { if ((f.askAt = (f.askAt || 0) - dt) <= 0) { f.askAt = 0.22; f.free = flat(f) === flat(o) && g.straight(f, o, 0.22); } return f.free; };

  // Is he in the picture? Nobody spits, leaps or takes his breath where the hero cannot see it. Above and below him the picture
  // ends soon, so whoever is out of it goes around him to one of its sides.
  const shown = (f) => whole((f.x - s.x) * 1.08, (f.z - s.z) * 1.08, innerWidth / innerHeight);
  // The same in the picture as it is, wherever it leans just now: from his feet to his head, and neither right at its edge nor behind the name of whom he fights with, in the middle above.
  // Asked by whoever fires from afar.
  const glass = (f) => { const y = g.foot(f); return !!f.g?.visible && [0.1, 1.75].every((h) => { const [u, v] = g.project2(f.x, y + h, f.z); return u > EDGE && u < innerWidth - EDGE && v > (abs(u - innerWidth / 2) < 80 ? 40 : EDGE) && v < innerHeight - EDGE; }); };
  const aside = (f) => { const x = f.x - s.x, z = f.z - s.z, u = x * RIGHT[0] + z * RIGHT[1]; return (-z * RIGHT[0] + x * RIGHT[1]) * (sign(u) || 1) > 0 ? 1 : -1; };

  // ---------- what reaches whom ----------
  // Somebody or something reaches the hero. In the middle of a roll it does not. Returns whether it has.
  function reach(n, from) {
    if (g.safe) { g.dodged(); return false; }
    // Whoever sits in a car is hit only when it has been beaten open: it takes this for him.
    if (g.hides) { g.dent(); return false; }
    g.damage(n, from);
    return true;
  }
  // What goes off here reaches everybody around: the hero with n, whoever is with him with half of it. foes: what it takes from
  // zombies, walls: from what he has built. l: the storey, by: whose doing it is.
  function hurtAround(x, z, r, n, { l = 0, foes = 0, walls = 0, from = "", by = null } = {}) {
    // Walls hold it off, those of his old house as well.
    const at = { x, z, l }, apart = (o) => g.world.between(at, o);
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
  // Whoever stands in a puddle is burnt, over and over, but never by two of them at once.
  const within = (o) => !g.world.place && g.world.inHouse(o.x, o.z), stands = (p, o) => p.l === flat(o) && hypot(p.x - o.x, p.z - o.z) < p.r * 0.95 && within(p) === within(o);
  function burn(dt) {
    const K = OWN.spitter, m = g.mate;
    burnt -= dt;
    scorched -= dt;
    for (let i = pools.length; i--; ) if ((pools[i].t += dt) > K.lasts) pools.splice(i, 1);
    if (m && !m.down && !m.out && scorched <= 0 && pools.some((p) => stands(p, m))) { scorched = K.beat * 2; g.hurtMate(m, K.burn); }
    if (burnt > 0 || g.safe || !pools.some((p) => stands(p, s))) return;
    burnt = K.beat;
    // The car he sits in stands in it, and not he.
    if (g.hides) return;
    g.play("sizzle", 0.8);
    g.damage(K.burn, "кислота плевуна", 0);
  }
  // Where it is now, in a high arc.
  const fly = (b) => { const u = min(1, b.t / b.long); return [b.from.x + (b.x - b.from.x) * u, b.from.y + (b.to - b.from.y) * u + 5.2 * u * (1 - u), b.from.z + (b.z - b.from.z) * u]; };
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
    if (f.rest <= 0 && d < K.way + 0.3 && d > 1.6 && clock - leapt > 0.5 && before(f, prey) > 0.8 && shown(f)) { leapt = clock; begin(f, "coil", K.coil); cry("coil", f); return STAY; }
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

  // ---------- Плевун ----------
  // Inside of a house he needs to see the hero, and so he does when the hero is in his own. Everywhere else it flies over
  // walls and all.
  const sees = (f, o, dt) => { if ((f.lookAt = (f.lookAt || 0) - dt) <= 0) { f.lookAt = 0.2; f.seen = flat(f) === flat(o) && !((g.world.place || within(o) !== within(f)) && g.world.between(f, o, true)); } return f.seen; };
  function spitter(f, dt, d, prey) {
    const K = OWN.spitter;
    if (f.do === "spit") {
      f.u = min(1, (f.n += dt) / K.bend);
      if (f.n < K.lock) {
        // Where he will be when it comes down, but not further than he can spit, and not behind a wall.
        // Whoever runs straight at him comes to a stop before him, and there it hits him.
        const t = K.bend - f.n + K.air + K.slow * d, k = prey === s ? K.lead * t : 0;
        let x = prey.x + vx * k - f.x, z = prey.z + vz * k - f.z;
        const X = (prey.x - f.x) / max(0.1, d), Z = (prey.z - f.z) / max(0.1, d), on = x * X + z * Z, stop = min(d, K.stop);
        if (on < stop) { x += X * (stop - on); z += Z * (stop - on); }
        const q = min(1, 9.5 / max(1, hypot(x, z))), at = (u) => ({ x: f.x + x * u, z: f.z + z * u, l: flat(f) });
        f.aimed = at(q);
        if (g.world.place) for (let u = q; u > 0.2 && g.world.between(f, f.aimed, true); ) f.aimed = at((u -= 0.12));
      }
      face(f, f.aimed, dt);
      if (f.n < K.bend) return STAY;
      const { x, z } = f.aimed, from = { x: f.x + sin(f.dir) * 0.6, y: g.foot(f) + 1.55, z: f.z + cos(f.dir) * 0.6 };
      balls.push({ from, x, z, l: flat(f), to: g.foot(f.aimed), t: 0, long: K.air + K.slow * hypot(x - from.x, z - from.z), wait: K.bend });
      cry("spew", f);
      begin(f, "spew", 0.4);
      f.rest = K.rest[0] + random() * (K.rest[1] - K.rest[0]);
      return STAY;
    }
    if (f.do === "spew") {
      f.u = min(1, (f.n += dt) / f.long);
      if (f.n >= f.long) end(f);
      return STAY;
    }
    f.rest = (f.rest ?? 0.35) - dt;
    // From afar he comes nearer like everybody, and close up he can only scratch.
    if (!f.alert || f.stun > 0 || d > K.far || d < 1.7 || !sees(f, prey, dt)) { f.face = undefined; return; }
    g.fight(1.5);
    face(f, prey, dt);
    const seen = shown(f), x = (f.x - prey.x) / d, z = (f.z - prey.z) / d, back = d < K.near ? 1 : 0;
    if (f.rest <= 0 && d > 2.6 && seen) { begin(f, "spit", K.bend); cry("gargle", f); return STAY; }
    if (!seen) f.side = aside(f);
    else if (f.still > 0.25) { f.side = -(f.side || 1); f.still = 0; }
    f.side ||= random() < 0.5 ? 1 : -1;
    const out = seen ? back : -0.45, by = f.side * (seen ? 0.4 : 1);
    return { go: [x * out - z * by, z * out + x * by], speed: seen ? (back ? K.back : 0.9) : 2.3 };
  }
  // It comes down: whoever stands there gets it, and it goes on burning.
  function land(b) {
    const K = OWN.spitter;
    pools.push({ x: b.x, z: b.z, l: b.l, y: b.to, r: K.wide, t: 0, n: ++many });
    cry("splash", b);
    g.burst(b.x, b.to - g.floor() + 0.1, b.z, [HUES.spitter, 0x4f9a22, 0xc8ff7a], 12, 1.3, 0.09);
    for (const k of [0, 2.1, 4.2]) g.puff(b.x + cos(k) * 0.4, b.to + 0.25, b.z + sin(k) * 0.4, 0xc4ff8a, 1.3, 0.6);
    // The puddle bites only when the first pain is over.
    if (hurtAround(b.x, b.z, K.wide, K.hurt, { l: b.l, walls: K.wall, from: "плевун" })) burnt = K.beat;
  }

  // ---------- Крикун ----------
  function screamer(f, dt, d, prey) {
    const K = OWN.screamer, y = g.foot(f);
    if (f.do === "breath") {
      f.u = min(1, (f.n += dt) / K.breath);
      face(f, prey, dt, 4);
      if (f.n < K.breath) return STAY;
      begin(f, "scream", K.cry);
      f.rest = K.again;
      cry("scream", f, 1.3);
      g.shake(0.22);
      for (const long of [0.7, 0.95, 1.2]) waves.push({ hue: HUES.screamer, x: f.x, z: f.z, y, r: K.reach, t: 0, long, own: 0.1 });
      g.noise(K.reach, f);
      for (const o of g.foes) if (o !== f && !o.sleep && !g.hidden(o) && !o.spec.timid && far(o, f) <= K.reach) Object.assign(o, { alert: true, calm: 0, haste: K.long });
      return STAY;
    }
    if (f.do === "scream") {
      f.u = min(1, (f.n += dt) / f.long);
      if (f.n >= f.long) end(f);
      return STAY;
    }
    f.rest = (f.rest ?? 0.3) - dt;
    // He hits nobody.
    f.wait = 1;
    if (!f.alert || f.stun > 0 || d > K.far || !shown(f) || !sees(f, prey, dt)) { f.face = undefined; return; }
    g.fight(1.5);
    face(f, prey, dt, 4);
    if (f.rest <= 0) { begin(f, "breath", K.breath); cry("breath", f); return STAY; }
    return d < K.near ? { go: [(f.x - prey.x) / max(0.1, d), (f.z - prey.z) / max(0.1, d)], speed: 1.3 } : STAY;
  }

  // ---------- Щитоносец ----------
  function riot(f, dt, d, prey) {
    const K = OWN.riot;
    f.jar = max(0, (f.jar || 0) - dt * 3.5);
    if (f.bare || !f.alert || f.stun > 0) { f.face = undefined; return; }
    // Heavy as he is he comes round only slowly, and he pushes only whom he has before him.
    face(f, prey, dt, K.turn);
    const on = before(f, prey);
    if (f.act > 0) return;
    if (on < 0.75) f.wait = max(f.wait, leadOf(f) + 0.1);
    if (d < 2.1 && on < 0.6) return STAY;
  }
  // Something hits the shield.
  function ward(f, k, mighty, by) {
    const K = OWN.riot, x = f.x + sin(f.dir) * 0.5, z = f.z + cos(f.dir) * 0.5, w = k === "shotgun" && far(f, by) < K.blast ? 9 : (K.blunt[k] ?? K.light) + (mighty ? 1 : 0);
    f.jar = 1;
    g.fight(3);
    f.alert = true;
    f.calm = 0;
    f.shield = (f.shield ?? K.shield) - w;
    if (k === "chainsaw" ? clock - (f.rang || -9) > 0.16 : true) { f.rang = clock; g.burst(x, 1.15, z, [0xffe9b0, 0xffc24a, 0xffffff], 7, 1.3, 0.045); cry("ward", f); }
    if (f.shield > 0) { if (!(clock - (f.told2 || -9) < 0.5)) { f.told2 = clock; g.float(f, w >= 1 ? "Щит трещит" : "Щит", w >= 1 ? "warn" : "miss"); } return; }
    f.bare = true;
    f.face = undefined;
    f.spec = { ...f.spec, ...K.bare };
    f.stun = 1.3;
    f.act = f.aim = 0;
    cry("shatter", f, 1.2);
    g.burst(x, 1.1, z, [0x9cc4e6, 0xd8ecfa, 0x3f8fe0, 0x1b2c48], 22, 2, 0.15);
    g.float(f, "Щит сломан", "good");
  }

  // ---------- Слухач ----------
  function listener(f, dt, d, prey) {
    const K = OWN.listener;
    if (!f.alert || f.stun > 0) { f.ear = f.trail = null; f.face = undefined; return; }
    // Whom he has just heard he goes for like everybody, and a blow that has begun he finishes.
    if (f.since < K.keen || prey !== s) return;
    if (d < 11) g.fight(1);
    const e = (f.ear ||= { x: s.x, z: s.z, l: flat(s) }), q = far(f, e);
    if (q > 0.8 && q < 99 && !(f.vain > 1.5)) {
      // On to where the last sound came from.
      if ((f.think -= dt) < 0) { f.think = 0.4; f.trail = g.straight(f, e, 0.22) ? null : g.world.path(f, e, 6000, "foe"); }
      while (f.trail?.length && hypot(f.trail[0].x - f.x, f.trail[0].z - f.z) < 0.35) f.trail.shift();
      f.vain = f.still > 0.1 ? (f.vain || 0) + dt : 0;
      const n = f.trail?.[0] || e, l = max(0.01, hypot(n.x - f.x, n.z - f.z));
      return { go: [(n.x - f.x) / l, (n.z - f.z) / l], speed: f.spec.speed * K.search };
    }
    // There he stands, turns his ears about and holds his breath.
    return STAY;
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
    // The one who has a bar of his own above needs no plate as well.
    named = BOSS[f.kind] ? null : { f, t: 3.4 };
    plate.textContent = name;
    line.innerHTML = "<b>" + name + "</b>" + text;
    for (const el of [plate, line]) { el.style.setProperty("--hue", hue); el.hidden = el === plate && !named; }
    // Between the tasks and the small map, under the bar of whoever he fights: nothing on the ground is hidden there.
    const side = (id, k) => document.getElementById(id)?.getBoundingClientRect()[k] || 0, from = max(side("quest", "right"), side("me", "right")) + 8, to = (side("kit", "left") || side("map", "left")) - 8;
    if (to - from > 160) Object.assign(line.style, { left: (from + to) / 2 + "px", maxWidth: to - from + "px" });
    tip = 5;
    g.play("open", 0.7);
  }
  // The one from the bunker brings what he does with him, see commandant.js.
  const lent = Object.setPrototypeOf({ cry, reach, open, pace: () => [vx, vz], stagger(long, k, way) { stagger(long, k); if (way) shove = { ...way }; } }, g), chief = createCommandant(lent);
  // And so does the one from the trading city, see storekeeper.js.
  const porter = createStorekeeper(lent);
  // Those of the old airfield, see tug.js and burner.js.
  Object.defineProperty(lent, "hurtAround", { value: hurtAround });
  // And those who keep their post and fire, see sentry.js.
  Object.defineProperties(lent, { glass: { value: glass }, takes: { value: (...a) => kinds.takes(...a) } });
  const posts = createSentries(lent), gunlike = (k) => ITEMS[k]?.slot === "gun";
  const tug = createTug(lent), burner = createBurner(lent), BOSS = { commandant: chief, storekeeper: porter, tug };
  const DO = { leaper, bloater, spitter, screamer, riot, listener, commandant: chief.act, storekeeper: porter.act, tug: tug.act, burner: burner.act, sentry: posts.act };
  const marks = {
    leaper(f, y) {
      const K = OWN.leaper;
      if (f.do === "coil") omens.put(LINE, HUES.leaper, f.x + (sin(f.dir) * K.way) / 2, y, f.z + (cos(f.dir) * K.way) / 2, K.wide * 0.9, { fill: f.u, light: 0.45 + 0.55 * min(1, f.n / K.lock), long: K.way / 2, turn: f.dir, own: K.way });
      else if (f.do === "leap") omens.put(LINE, HUES.leaper, f.sx + (sin(f.dir) * K.way) / 2, y, f.sz + (cos(f.dir) * K.way) / 2, K.wide * 0.9, { fill: 1, light: 1 - f.u * 0.8, long: K.way / 2, turn: f.dir, own: K.way });
    },
    bloater(f, y) { if (f.do === "swell") omens.put(RING, HUES.bloater, f.x, y, f.z, OWN.bloater.wide, { fill: f.u, light: min(1, f.n / 0.1) }); },
    spitter(f) { if (f.do === "spit" && f.aimed) aimed(f.aimed.x, g.foot(f.aimed), f.aimed.z, f.n / (OWN.spitter.bend + 0.5), f.n); },
    screamer(f, y) { if (f.do === "breath") omens.put(RING, HUES.screamer, f.x, y, f.z, 0.7 + 2.3 * f.u, { fill: f.u, light: min(1, f.n / 0.12) }); },
  };
  const aimed = (x, y, z, fill, n) => omens.put(RING, HUES.spitter, x, y, z, OWN.spitter.wide, { fill: min(1, fill), light: min(1, n / 0.1) });

  const kinds = {
    hurtAround,
    // Whoever keeps his post, and what the hero has to know of them.
    posts,
    // Rings that run out over the ground from a noise, or from what stands in the way. hue: their colour, longs: how long each.
    ring(o, y, r, hue, longs = [0.6, 0.85, 1.1]) { for (const long of longs) waves.push({ hue, x: o.x, z: o.z, y, r, t: 0, long, own: 0.1 }); },
    // What he does now, or nothing: then he does what all of them do. A blow that has begun he finishes.
    act(f, dt, d, prey) {
      if (!DO[f.kind] || (f.act > 0 && !f.do && f.kind !== "riot")) return;
      return DO[f.kind](f, dt, d, prey);
    },
    // The last touch to how he stands, after the pose of everybody.
    stand(f, dt) {
      if (!DO[f.kind]) return;
      // Where he looks is not always where he goes.
      if (f.face !== undefined) f.g.rotation.y = f.dir = f.face;
      stance(f.kind, f.rig, f, dt, lent);
      if (f.high) f.g.position.y += f.high;
    },
    // From so far he hurts somebody without coming near. Whoever sits and cannot step aside has to know it before that.
    afar: (f) => (f.kind === "sentry" ? 10 : (OWN[f.kind]?.hurt && OWN[f.kind].far) || 0),
    // How much faster he is than usual: whoever has heard the scream runs.
    pace(f, dt) { if (!(f.haste > 0)) return 1; f.haste -= dt; return OWN.screamer.haste; },
    // Has he heard the hero now? Nothing for everybody who has eyes.
    hears(f, d, dt) {
      if (f.kind === "commandant") return chief.hears(f, d, dt, hypot(vx, vz), g.sneaking);
      if (f.kind !== "listener") return;
      const K = OWN.listener, v = hypot(vx, vz), r = g.sneaking ? 0 : v > 3.2 ? K.run : v > 0.7 ? K.walk : 0, on = d < 0.75 || (d < r && (d < r * K.wall || !g.world.between(f, s)));
      f.since = on ? 0 : (f.since ?? 9) + dt;
      if (on) f.ear = { x: s.x, z: s.z, l: flat(s) };
      if (on && !f.alert) cry("clicks", f);
      return on;
    },
    // Something loud: he hears it from everywhere and knows where it was.
    heard(r, at) { if (far(at, s) < 1) posts.heard(s); for (const f of g.foes) if ((f.kind === "listener" || f.kind === "commandant") && far(f, at) < r * 3 && !g.hidden(f) && !(f.kind === "commandant" && chief.waits(f))) { if (!f.alert) cry("clicks", f); f.ear = { x: at.x, z: at.z, l: flat(at) }; f.alert = true; f.calm = 0; f.vain = 0; if (far(at, s) < 1) f.since = 0; } },
    // How much of a blow or a shot he feels, or nothing at all. k: with what, mighty: with the whole weight, by: who strikes, if
    // that is not the hero.
    takes(f, n, k, mighty = false, by = s) {
      // Whoever hits him from a door has woken him.
      if (BOSS[f.kind]) Object.assign(f, { woken: true, sleep: false, alert: true, calm: 0 });
      if (f.kind === "storekeeper") return points(porter.takes(f, n, by));
      if (f.kind === "tug") return points(tug.takes(f, n, k, by));
      if (f.kind === "burner") return points(burner.takes(f, n, k, by));
      if (f.kind === "sentry") return points(posts.takes(f, n, gunlike(k) ? k : "", by));
      if (f.do === "lie") { const q = f.kind === "commandant" ? chief.open : 2; g.float(f, "×" + q, "crit"); return points(n * q); }
      // Whoever is hit has to begin again.
      if (f.do === "coil" || f.do === "spit") { end(f); f.rest = f.kind === "leaper" ? 0.8 : 1.3; }
      if (f.do === "breath") { end(f); f.rest = OWN.screamer.choke; f.stun = 0.9; g.float(f, "Не крикнет", "good"); cry("choke", f); }
      if (f.kind === "listener" || f.kind === "commandant") { f.since = by === s ? 0 : 9; f.ear = { x: by.x, z: by.z, l: flat(by) }; }
      if (f.kind !== "riot" || f.bare) return n;
      const on = before(f, by);
      if (on > OWN.riot.front) return void ward(f, k, mighty, by);
      // In the back twice as much, if it does not count for more already.
      if (on > OWN.riot.back || !f.alert) return n;
      g.float(f, "×2", "crit");
      return n * 2;
    },
    // His blow has reached the hero.
    lands(f) { if (BOSS[f.kind]) { shove = { x: sin(f.dir), z: cos(f.dir), d: BOSS[f.kind].push }; f.rest = min(f.rest, 0.35); cry("shove", f); } if (f.kind === "riot" && !f.bare) { shove = { x: sin(f.dir), z: cos(f.dir), d: OWN.riot.push }; cry("shove", f); } },
    // The last blow has fallen. True: he is not quite dead yet.
    last(f) {
      if (f.kind === "burner") return burner.last(f);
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
      // The shield is in his way. Only a roll takes him past it.
      if (!g.rolls && !shove) for (const f of g.foes) if (f.kind === "riot" && !f.bare && !g.hidden(f)) { const d = far(f, s), r = OWN.riot.room; if (d < r && d > 0.01 && before(f) > OWN.riot.front) g.slide(s, ((s.x - f.x) / d) * (r - d), ((s.z - f.z) / d) * (r - d), 0.25, "hero"); }
      if (shove) { const step = min(shove.d, dt * 9); g.slide(s, shove.x * step, shove.z * step, 0.25, "hero"); if ((shove.d -= step) <= 0) shove = null; }
      for (let i = waves.length; i--; ) if ((waves[i].t += dt) > waves[i].long) waves.splice(i, 1);
      for (const b of [...balls]) if ((b.t += dt) >= b.long) { balls.splice(balls.indexOf(b), 1); land(b); if (g.gone) return; }
      if (balls.length && (drops -= dt) < 0) { drops = 0.035; for (const b of balls) { const [x, y, z] = fly(b); g.burst(x, y - g.floor(), z, [HUES.spitter, 0x5fae2a], 1, 0.25, 0.07); } }
      burn(dt);
      if (g.gone) return;
      chief.tick(dt);
      if (g.gone) return;
      porter.tick(dt);
      if (g.gone) return;
      tug.tick(dt);
      if (g.gone) return;
      burner.tick(dt);
      if (g.gone) return;
      posts.tick(dt);
      if (tip > 0 && (tip -= dt) <= 0) line.hidden = true;
      if (named && (named.t -= dt) <= 0) { named = null; plate.hidden = true; }
      // Of the one who only hears he should know before he is heard.
      if (!named && !g.busy) for (const f of g.foes) if (TOLD[f.kind] && !s.count["met:" + f.kind] && (f.alert || f.kind === "listener") && f.g.visible && far(f, s) < (f.kind === "listener" ? 14 : 10) && (f.alert || !g.world.between(f, s, true))) { greet(f); break; }
    },
    // Once for every picture.
    show(dt) {
      omens.begin(dt);
      for (const p of pools) omens.put(PUDDLE, HUES.spitter, p.x, p.y, p.z, p.r * 1.12, { light: min(1, p.t * 6, (OWN.spitter.lasts - p.t) * 2), own: p.n * 3.7 });
      for (const f of g.foes) {
        if (!f.g.visible) continue;
        if (f.do) marks[f.kind]?.(f, g.foot(f));
        if (f.do && BOSS[f.kind]) BOSS[f.kind].marks(f, g.foot(f), omens);
        if (f.do && f.kind === "burner") burner.marks(f, g.foot(f), omens);
        if (f.kind === "sentry") posts.marks(f, g.foot(f), omens);
        if (f.haste > 0) omens.put(WAVE, HUES.screamer, f.x, g.foot(f), f.z, 0.8, { fill: (f.haste * 1.6) % 1 ? 1 - ((f.haste * 1.6) % 1) : 0, light: 0.9 * min(1, f.haste) });
      }
      chief.show(omens);
      porter.show(omens, dt);
      tug.show(omens, dt);
      burner.show(omens);
      posts.show(omens, dt);
      for (const b of balls) { const [x, y, z] = fly(b); omens.ball(HUES.spitter, x, y, z, 0.34); omens.ball(0xdcff9a, x, y + 0.05, z, 0.19); aimed(b.x, b.to, b.z, (b.wait + b.t) / (b.wait + b.long), 1); }
      for (const w of waves) omens.put(w.full ? RING : WAVE, w.hue, w.x, w.y, w.z, w.r, { fill: w.full ? 1 : w.t / w.long, light: (w.full ? 1.6 : 1.2) * (1 - w.t / w.long), own: w.own });
      omens.end();
      if (named) {
        // Over his head, or beside him when there is no room above.
        const { f, t } = named, y = g.foot(f), high = (f.spec.low ? 1.5 : 2.3 * f.spec.size) + (f.high || 0), low = g.project2(f.x, y + high, f.z)[1] < 54;
        g.project(plate, f.x, y + (low ? high * 0.4 : high), f.z);
        plate.style.marginLeft = low ? "5.4em" : "";
        plate.style.opacity = min(1, t * 3);
        if (!g.foes.includes(f)) named.t = min(t, 0.3);
      }
      if (!line.hidden) line.style.opacity = min(1, tip * 2.5);
    },
    // Another place, or the same one again.
    // He is dead: his gas goes with him.
    gone(f) { if (f.kind === "commandant") chief.clear(); if (f.kind === "storekeeper") porter.gone(f); if (f.kind === "tug") tug.gone(f); if (f.kind === "sentry") posts.gone(f); },
    clear() { chief.clear(); porter.clear(); tug.clear(); burner.clear(); posts.clear(); waves.length = balls.length = pools.length = 0; shove = named = null; burnt = scorched = 0; reel = tip = 0; plate.hidden = line.hidden = true; px = s.x; pz = s.z; vx = vz = 0; },
    get puddles() { return pools; },
    get clouds() { return chief.clouds; }, get porter() { return porter; }, get tug() { return tug; }, get burner() { return burner; },
    // Noise does not call him out of his room, see commandant.js.
    stays: (f) => f.kind === "commandant" && chief.waits(f),
    get balls() { return balls; },
    get omens() { return omens.drawn; },
  };
  return kinds;
}
