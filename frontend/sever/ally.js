// Whoever has been freed: he goes to the path by which they came in and fights beside the hero, with what is his own. Three
// times somebody stands in their way, and they have to break through together. First the rules, then his life in the game.
import { SPOT, STEPS } from "./data.js";
import { isWild } from "./atlas.js";
import { maxHp } from "./inventory.js";
import { heavy, reach } from "./blows.js";
import { inView, lurk } from "./lurk.js";
import { BLOOD, SPARK, arm, bear, motor, shoot } from "./arms.js";
import { bleeds } from "./reel.js";
import { createCry } from "./cries.js";
import { form, nameOf } from "./people.js";

const WHEELS = STEPS.findIndex((v) => v.tasks[0].key === "build:bike");
// Past the chapter of the bicycle the hero is well armed: then more of them come, and big ones among them.
export const seasoned = (s) => s.step > WHEELS;
const turned = (a) => Math.atan2(Math.sin(a), Math.cos(a)), gap = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), within = (v, a, b) => Math.max(a, Math.min(b, v));

// ---------- who stands in their way ----------
// Every pack in two halves: those who come from ahead, and those who break out of the side when the first ones are there.
const W = "walker", R = "runner", H = "heavy", C = "citizen", Q = "sprinter", O = "cop", B = "brute", F = "farmer", P1 = "patient", M = "medic";
export const PACKS = {
  first: [[[H, W, W], [R]], [[H, W, W], [R, R, W]], [[W, H, W, H], [R, R]]],
  far: [[[H, W, W], [R, R]], [[W, H, W, W], [H, R, R]], [[W, H, W, H], [R, R, W, R]]],
  // Machete, vest and a pistol full of shots: whoever has all that has to use it as well.
  late: [[[H, W, W, H], [R, R, R]], [[W, H, W, H, W], [H, R, R, R]], [[H, W, H, W, H, W], [R, R, H, R, R, H]]],
  // Out of the shop in the town they slip away while the siren howls: fewer of them, but the strong ones of the town. When the
  // second ones come it has fallen silent.
  town: [[[C, C, C], [Q]], [[C, O, C], [Q, Q]], [[O, B, C, C], [Q, C, Q]]],
  // From behind a door of the farm, of a flat or of a ward. The hero has a motorcycle or a car by then, and what belongs to it.
  // In the town and in the hospital so many others hear them that no brute has to come as well.
  farm: [[[F, H, F], [Q]], [[F, H, F], [Q, Q]], [[H, B, F, F], [Q, Q, F]]],
  street: [[[C, C, C], [Q]], [[C, O, C], [Q, C]], [[O, C, C], [Q, C, Q]]],
  clinic: [[[P1, P1, C], [Q]], [[P1, M, P1], [Q, P1]], [[M, P1, P1], [Q, P1, Q]]],
  // Out of the combine, see spent().
  tired: [[[W, W, W], [R]], [[W, H, W], [R, R]], [[W, H, W, W], [R, R]]],
  // Who has been out before finds only a few of them.
  again: [[[W, W], [R]], [[W, W, W], [R]]],
};
// The second half comes so many seconds after the first one, or as soon as only one of those is left. RUSH, FURY: nobody
// shuffles here. They are so much faster than those who stroll about in the wood, with their feet and with their arms, and
// hit so much harder.
export const THEN = 3.5, RUSH = 1.6, FURY = 1.75;
// How often he steps out of the red circle of a heavy one: he has fought for his life before.
export const DODGE = 0.7;
// Where the one who walks with him has been found.
const from = (s) => Object.keys(s.cast || {}).find((p) => s.cast[p] === s.follow?.k);
// He has just held the combine for a minute and a half, and has little left in his hands: fewer come, and they hit less hard.
const spent = (s) => from(s) === "cab";
// The first human being of all sits in the depot, when the bicycle has just been built: there the hero is not well armed yet.
const PLACES = { 3: "far", 4: "farm", 5: "street", 6: "clinic" };
export const packsOf = (s, again) => PACKS[again ? "again" : from(s) === "shop" ? "town" : spent(s) ? "tired" : PLACES[s.zone] || (seasoned(s) ? "late" : s.zone > 1 ? "far" : "first")];
// After which part of the way they come. The last ones stand before the path itself: they come LAST metres from it.
export const MARKS = { 3: [0.2, 0.47, 2], 2: [0.34, 2] }, LAST = 11.5;
// How many have come already when somebody has got so far, for a game that was saved before there were any.
export const passed = (marks, part) => marks.filter((v) => v < part).length;
// From where n of them come: out of the fog ahead of them, every third one from the side, never out of nothing before
// his eyes. lead: the one of both who is further on. mate: the one who walks with the hero, so that nobody begins at his back
// either when he is behind. to: the path. gate: they stand around the path itself. side: all of them come from the sides.
export function front(world, s, lead, to, n, { gate = false, side = false, taken = [], mate = lead, aspect = innerWidth / innerHeight } = {}) {
  const way = Math.atan2(to.x - lead.x, to.z - lead.z), list = [];
  const put = (x, z, off, worth) => { if (Math.max(Math.abs(x), Math.abs(z)) < world.edge - 0.8 && gap({ x, z }, s) > 8 && gap({ x, z }, lead) > 6.5 && gap({ x, z }, mate) > 6.5 && !inView(x - s.x, z - s.z, aspect) && !world.blocked(x, z, 0.4)) list.push({ x, z, off, worth: worth + Math.random() * 1.6 }); };
  if (gate) for (let r = 1; r < 9; r += 0.8) for (let a = 0; a < 6.2; a += 0.6) put(to.x + Math.sin(a + r) * r, to.z + Math.cos(a + r) * r, false, r * 0.4);
  else for (let r = 7; r < 16; r += 0.8) for (let i = -9; i <= 9; i++) { const a = way + i * 0.2; put(lead.x + Math.sin(a) * r, lead.z + Math.cos(a) * r, Math.abs(i) > 4, r * 0.35 + (Math.abs(i) > 4 ? 0 : Math.abs(i) * 0.12)); }
  list.sort((a, b) => a.worth - b.worth);
  const got = [], fits = (p) => [...got, ...taken].every((q) => gap(p, q) > 1.1) && world.joined(p, s);
  for (let i = 0; i < n; i++) { const off = !gate && (side || i % 3 === 2), p = list.find((q) => q.off === off && fits(q)) || list.find(fits); if (p) got.push(p); }
  return got.length < n ? [...got, ...lurk(world, s, n - got.length, { by: mate, taken: [...taken, ...got], aspect })] : got;
}

// ---------- how he behaves ----------
// WALK: his pace on the way, RUN: when he has fallen behind or is needed. SEES: from how far he notices who comes for one of
// both. BREATH: so long he stands still when a stand is broken. BEHIND: so far the hero may fall behind before he stops,
// LOST: so far, or so many seconds, before he comes back.
export const WALK = 2.7, RUN = 3.7, SEES = 6, BREATH = 2.6, BEHIND = 9, LOST = 15, PATIENCE = 6;
// So much of the work he shall do: is he ahead of that, he strikes more softly, or the hero would only have to watch.
export const SHARE = 0.43;
export const mightOf = (his, all) => within(1 + (SHARE - (his + 1.3) / (all + 3)) * 3.4, 0.35, 1.5);
// Whom a zombie goes for: the nearer one of both. Once it has chosen, it stays with him, unless the other is clearly nearer.
// a, b: how far the hero and his companion are. fond: of those who stand in their way every one has somebody he is after,
// 1 the hero, -1 his companion: three of five want the hero, so that nobody hides behind anybody.
export function choose(f, a, b) { const fond = (f.fond || 0) * 2.4; return (f.mark = f.mark ? !(a - fond + 1.7 < b) : b + 0.8 < a - fond); }

// g: what it needs of the game, see game.js. m: the companion himself, as escort() has made him.
export function createAlly(g) {
  const { s } = g, cry = (g.cry = createCry(g));
  // raised: the stand whose people are here. rest, soon: who is still to come, and in how many seconds. idle: for how long
  // none of them has been near. far: how long the whole way is.
  let raised = 0, rest = [], soon = 0, idle = 0, far = 0, now = 0, spoken = 0, turn = 0, late = 0;
  // The path that leads out, and the point of the border behind it. On another storey than that he takes the stairs.
  const gateway = () => ({ x: g.world.start[0], z: g.world.start[1], l: 0 }), storey = (a, b) => (a.l || 0) === (b.l || 0), town = () => s.zone > 3 && !isWild(s.zone);
  const brink = () => { const { x, z } = gateway(), out = g.world.edge + 0.9; return Math.abs(x) > Math.abs(z) ? { x: Math.sign(x) * out, z } : { x, z: Math.sign(z || 1) * out }; };
  const awake = (v) => !v.sleep && v.alert && !v.spec.timid && !g.hidden(v), alive = (v) => !!v && v.hp > 0 && g.foes.includes(v);
  // How far on the hero is: 0 in the wood, 1 further away, 2 well armed. might: how much harder his companion strikes then,
  // weak: how much more of a blow he feels (on the first way out he is still weak: he has been in there for days), fury: how
  // much harder the others hit.
  const GRADE = { might: [1, 1.35, 1.9], weak: [1.25, 1, 0.75], fury: [1, 1, 1.75] }, of = (what) => (what === "fury" && spent(s) ? 1.15 : GRADE[what][seasoned(s) && s.zone !== 3 ? 2 : s.zone > 1 ? 1 : 0]), free = () => { const f = s.follow; return !!f?.go && f.wave >= packsOf(s, f.again).length && !(f.left > 0); };

  // ---------- the stands ----------
  // Returns those for whom there was no place out of his sight: on a wide screen, or right beside a house.
  function enter(m, kinds, last, side) {
    const to = gateway(), lead = gap(m, to) <= gap(s, to) ? m : s;
    const at = front(g.world, s, lead, to, kinds.length, { gate: last, side, taken: g.foes, mate: m });
    at.forEach((p, i) => { const f = g.spawn(kinds[i], p.x, p.z, { id: "stand" + s.follow.wave + "." + g.foes.length + "." + Math.floor(s.time), alert: true }); Object.assign(f, { pack: true, lost: 0, wait: 0.3 + i * 0.12, rush: RUSH, fury: FURY * of("fury"), fond: (turn = (turn + 1) % 5) % 3 === 1 ? -1 : 1 }); });
    g.play("groan", 1);
    g.play("rustle");
    return kinds.slice(at.length);
  }
  // They stand in the way. halves: who comes at once, and who comes after them.
  function raise(m, [now1, later], last) {
    late = 0;
    soon = THEN;
    rest = [...enter(m, now1, last), ...later];
    s.follow.left = g.foes.filter((f) => f.pack).length + rest.length;
    raised = s.follow.wave;
    if (last) { g.play("roar"); g.shake(0.16); g.banner(town() ? "Они стоят у самого выхода" : "Они стоят у самой тропы", "Прорыв"); cry.say(m, "near", { now: true }); }
    else cry.say(m, "pack", { n: s.follow.left, now: true });
    g.save();
  }
  function broken(m) {
    const f = s.follow, last = f.wave >= packsOf(s, f.again).length;
    m.breath = BREATH;
    // Who lies on the ground calls for help, whatever else there is to say.
    if (!last) { cry.say(m, m.down ? "down" : "clear"); return g.save(); }
    const all = Math.max(f.his || 0, s.kills - (f.from ?? s.kills));
    g.play("task");
    g.gainXp(20);
    g.banner(all ? m.name + ": " + (f.his || 0) + ", вы: " + (all - (f.his || 0)) : "Выходите вместе", "Путь свободен!");
    cry.say(m, m.down ? "down" : "free", { now: true });
    g.save();
  }
  function waves(m, dt) {
    const f = s.follow;
    if (!s.zone || !f?.go || m.down === undefined) return;
    const to = gateway(), list = packsOf(s, f.again), marks = MARKS[list.length], first = Math.min(gap(m, to), gap(s, to));
    if (!far) { const o = g.world.objects.find((v) => v.who === m.k); far = Math.max(LAST + 4, o ? gap(o, to) : first); }
    const part = first < LAST ? 3 : 1 - first / far;
    // He was on his way in a game from before there were stands: what lies behind them has been fought already.
    if (f.wave === undefined) Object.assign(f, { wave: Math.min(list.length - 1, passed(marks, part)), left: 0, from: s.kills, his: 0 });
    // Who of them is still there. One who has lost them for a while does not count any more.
    const here = g.foes.filter((v) => v.pack && (v.lost = v.alert || gap(v, s) < 7 || gap(v, m) < 7 ? 0 : v.lost + dt) < 5);
    // Or if they have not found the way to them: nobody shall have to look for the last one of them behind every stone.
    idle = !here.length || here.some((v) => Math.min(gap(v, s), gap(v, m)) < 6) ? 0 : idle + dt;
    if (idle > 14) { idle = 0; for (const v of here) v.pack = false; return; }
    if (raised === f.wave) {
      // Whoever finds no place comes a second later, when they have gone on a little.
      if (rest.length && ((soon -= dt) < 0 || (here.length < 2 && !late))) { const more = enter(m, rest, false, true); rest = ++late < 6 ? more : []; soon = 1; return; }
      if (here.length + rest.length !== f.left) { f.left = here.length + rest.length; if (!f.left && f.wave) broken(m); }
    // The page has been loaded again in the middle of it: as many as were left come once more.
    } else if (f.left > 0) { const all = list[f.wave - 1].flat().slice(-f.left); return raise(m, [all.slice(0, -2), all.slice(-2)], f.wave === list.length); }
    else raised = f.wave;
    if (f.wave >= list.length || part < marks[f.wave]) return;
    // Whoever only runs has them all behind him, but never more than he could ever fight.
    if (g.foes.filter((v) => awake(v) && Math.min(gap(v, s), gap(v, m)) < 13).length > 3) return;
    f.wave++;
    raise(m, list[f.wave - 1], f.wave === list.length);
  }

  // ---------- his eyes ----------
  // Is the hero in a bad way? Then everything else has to wait.
  function trouble() {
    const near = g.foes.filter((v) => awake(v) && gap(v, s) < 3);
    return near.length > 2 || (s.hp < maxHp(s) / 3 && near.length > 0);
  }
  function seek(m, dt) {
    if (m.act > 0 && alive(m.prey)) return m.prey;
    if ((m.look = (m.look || 0) - dt) > 0 && alive(m.prey) && awake(m.prey)) return m.prey;
    m.look = 0.2;
    m.bad = trouble();
    let best = null, bd = 1e9;
    for (const v of g.foes) {
      if (!awake(v) || !storey(v, m)) continue;
      const d = gap(v, m), h = gap(v, s);
      if (!(d < SEES || (h < SEES && d < SEES + 4) || (m.bad && h < 3.5) || (v.pack && m.tool.way === "gun" && d < m.tool.reach))) continue;
      // Who is on him comes first, then who is on the hero. In need it is the other way round.
      const worth = d - (v.mark && d < 2.4 ? 1.6 : 0) - (v === m.prey ? 0.9 : 0) - (m.bad ? (h < 3 ? 5 : 0) : h < 2.6 ? 0.5 : 0) + (g.world.between(m, v) ? 4 : 0);
      if (worth < bd) { bd = worth; best = v; }
    }
    return (m.prey = best);
  }
  // Nothing in the way of his shot, least of all the hero.
  function clean(m, v) {
    const dx = v.x - m.x, dz = v.z - m.z, l = Math.max(0.01, Math.hypot(dx, dz)), t = within(((s.x - m.x) * dx + (s.z - m.z) * dz) / (l * l), 0, 1);
    return (t < 0.02 || Math.hypot(m.x + dx * t - s.x, m.z + dz * t - s.z) > 0.6) && !g.world.between(m, v, true);
  }

  // ---------- his feet ----------
  function open(m, to) { const d = gap(m, to); if (d > 9 || (to.l ?? m.l ?? 0) !== (m.l || 0)) return false; for (let i = 0.4; i < d - 0.4; i += 0.35) if (g.world.blocked(m.x + ((to.x - m.x) / d) * i, m.z + ((to.z - m.z) / d) * i, 0.26, "hero", m.l || 0)) return false; return true; }
  // One step towards a point, around everything, and around the hero as well. Returns his direction. aside: only out of the
  // way of something, straight on and without looking for a path.
  function walk(m, to, speed, dt, aside) {
    if (aside) { m.way = []; m.think = 0; m.to = null; }
    else if ((m.think = (m.think || 0) - dt) < 0 || m.to !== to) { m.think = m.to === to ? 0.6 : 0.35; m.to = to; m.way = open(m, to) ? [] : g.world.path(m, to); }
    while (m.way?.length && gap(m.way[0], m) < 0.35) m.way.shift();
    const n = m.way?.[0] || to, l = Math.max(0.01, gap(n, m)), x = m.x, z = m.z, v = Math.min(l, speed * dt);
    let dx = (n.x - m.x) / l, dz = (n.z - m.z) / l;
    const h = gap(m, s);
    // Between the hero and a door frame that would push him back again and again: if he gets no further he slips past him.
    const last = (m.probe ||= { x: m.x, z: m.z, t: 1, thin: 0 });
    last.thin -= dt;
    if ((last.t -= dt) < 0) { if (gap(last, m) < 0.5 && !aside) last.thin = 1.5; Object.assign(last, { x: m.x, z: m.z, t: 1 }); }
    if (last.thin <= 0 && h < 0.85 && h > 0.01 && to !== s) { const k = (0.85 - h) * 1.8; dx += ((m.x - s.x) / h) * k; dz += ((m.z - s.z) / h) * k; const q = Math.max(1, Math.hypot(dx, dz)); dx /= q; dz /= q; }
    g.slide(m, dx * v, dz * v, 0.24, "hero");
    g.world.place?.step(m);
    m.phase += dt * speed * 2.6;
    // Hopelessly stuck: a step further on, out of whatever holds him.
    m.still = Math.hypot(m.x - x, m.z - z) < v * 0.15 ? (m.still || 0) + dt : 0;
    if (m.still > 1.2) { m.still = 0; m.way = null; m.think = 0; if (n !== to) { m.x = n.x; m.z = n.z; } g.unstick(m); }
    return [dx, dz];
  }
  // On the way to the path. He does not wait for anybody to take the first step, but he does not leave anybody behind either.
  function march(m, dt) {
    const to = gateway(), away = gap(m, to), his = gap(s, to), d = gap(m, s), late = his > away;
    // The last one of them has just fallen: a moment to look round and to bind up what has to be.
    if (m.breath > 0) { m.breath -= dt; return [null, 0]; }
    if (m.back) { if (d < 2.6) { m.back = false; m.stay = 0; } else return [walk(m, s, RUN, dt), RUN]; }
    if (m.bad && d > 3.5) { m.back = true; return [null, 0]; }
    if (m.stay > 0) {
      m.stay += dt;
      if (d < BEHIND * 0.6 || !late) m.stay = 0;
      else if (d > LOST || m.stay > PATIENCE) { m.stay = 0; m.back = true; cry.say(m, "come"); }
      return [null, 0];
    }
    if (late && d > BEHIND) { m.stay = dt; cry.say(m, "wait", { now: true }); return [null, 0]; }
    m.there = away < 1.3;
    if (m.there) { if (!m.told) { m.told = true; cry.say(m, "there"); } return [null, 0]; }
    // They come: he holds his ground and lets them, side by side with the hero. Nobody runs into them one after the other.
    m.firm = s.follow.left > 0 && g.foes.some((v) => v.pack && gap(v, m) < 15) ? (m.firm || 0) + dt : 0;
    if (m.firm > 0 && m.firm < 12) return d > 5 ? [walk(m, s, WALK, dt), WALK] : [null, 0];
    const speed = !late && away - his > 3 ? RUN : WALK;
    return [walk(m, m.goal || (m.goal = to), speed, dt), speed];
  }

  // ---------- his hands ----------
  function wound(m, o, blow, dx, dz) {
    // A shield stops him as well, and whoever lies on the ground feels it twice, see kinds.js.
    const n = g.takes(o, blow, m.tool.k, false, m);
    if (!n) return;
    const w = m.tool, big = g.isBig(o), boss = g.isBoss(o), hurt = Math.max(1, Math.round(n * (1 - (o.spec.armor || 0) * 0.5) * (0.9 + Math.random() * 0.2))), k = w.push * (boss ? 0.12 : big ? 0.4 : 1);
    o.hp -= hurt;
    Object.assign(o, { alert: true, calm: 0, flash: 0.14, push: { x: dx * k, z: dz * k } });
    if (o.act && !boss && !big && Math.random() < w.stop) { o.act = 0; o.wait = 0.55; }
    g.burst(o.x - dx * 0.2, bleeds(o), o.z - dz * 0.2, BLOOD, w.way === "gun" ? 4 : 7, 0.85, 0.075, w.way === "saw" ? { x: dz * 1.6, z: -dx * 1.6 } : { x: dx * 1.2, z: dz * 1.2 });
    g.float(o, String(hurt), "ally");
    if (o.hp > 0) return;
    s.follow.his = (s.follow.his || 0) + 1;
    g.kill(o);
    if (Math.random() < 0.45) cry.say(m, "kill");
  }
  // One bite of his blow, or one bullet.
  function bite(m, v) {
    const w = m.tool, f = s.follow, n = w.harm * mightOf(f.his || 0, Math.max(0, s.kills - (f.from ?? s.kills))) * of("might");
    if (w.way === "gun") {
      if (!alive(v) || !clean(m, v)) return;
      const d = Math.max(0.3, gap(v, m)), hit = Math.random() < 0.88 - d * 0.03, off = hit ? 0.12 : 0.9, x = v.x + (Math.random() - 0.5) * off, z = v.z + (Math.random() - 0.5) * off;
      m.dir = Math.atan2(v.x - m.x, v.z - m.z);
      shoot(m, g, x, z);
      if (hit) wound(m, v, n, (v.x - m.x) / d, (v.z - m.z) / d); else g.burst(x, 0.1, z, [0x9a8a70, 0x7a6c56], 4, 0.6, 0.07);
      return;
    }
    // Whoever he stands before, those who are awake first. His blows are heard by nobody further away than that.
    const list = g.foes.filter((o) => { const d = gap(o, m); return !o.sleep && !g.hidden(o) && !o.spec.timid && d <= w.reach + o.spec.size * 0.45 && Math.abs(turned(Math.atan2(o.x - m.x, o.z - m.z) - m.dir)) <= w.arc + (d < 0.9 ? 0.6 : 0) && !g.world.between(m, o); }).sort((a, b) => gap(a, m) - gap(b, m)).slice(0, w.most);
    if (w.way === "saw") w.bit = list.length ? 0.3 : 0;
    if (!list.length) return;
    if (gap(m, s) < 9) g.shake(w.way === "saw" ? 0.04 : 0.09);
    g.play(w.way === "saw" ? "hit" : w.way === "thrust" ? "stab" : "hew", 0.8);
    if (w.way === "cleave") g.burst(list[0].x, 1.2, list[0].z, SPARK, 4, 1.2, 0.035);
    for (const o of list) { const d = Math.max(0.2, gap(o, m)); wound(m, o, n, (o.x - m.x) / d, (o.z - m.z) / d); }
  }
  // Against this one. Returns his direction and his speed, if he moves.
  function fight(m, v, dt) {
    const w = m.tool, d = gap(m, v) - (v.spec.size - 1) * 0.4, gun = w.way === "gun", back = () => { const l = Math.max(0.01, gap(m, v)); return { x: m.x + ((m.x - v.x) / l) * 2, z: m.z + ((m.z - v.z) / l) * 2 }; };
    m.rest = (m.rest || 0) - dt;
    let go = null, speed = 0;
    // The red circle of a big one: he has seen what comes of it, and mostly he is out of it in time.
    if (!m.act && !(m.slip > 0)) { const big = g.foes.find((o) => o.mark && heavy(o) && o.aim > 0.18 && !(now - o.warned < 1.4) && gap(o, m) < reach(o.spec) + 0.3); if (big) { big.warned = now; if (Math.random() < DODGE) { m.slip = 0.55; m.from = big; } } }
    if (m.slip > 0) { m.slip -= dt; const o = m.from, l = Math.max(0.01, gap(m, o)), to = { x: m.x + ((m.x - o.x) / l) * 2 + ((m.z - o.z) / l) * 0.8, z: m.z + ((m.z - o.z) / l) * 2 - ((m.x - o.x) / l) * 0.8 }; return [walk(m, to, RUN, dt, true), RUN]; }
    // With a gun he keeps them off his skin, and he fires while he goes back.
    if (gun && d < w.near) { const to = back(); if (!g.world.blocked(to.x, to.z, 0.3, "hero", m.l || 0) && gap(m, s) < 9) go = walk(m, to, (speed = 2.2), dt, true); }
    if (m.act > 0) {
      const was = m.act;
      m.act += dt / w.beat;
      for (const h of w.hits) if (was < h && m.act >= h) bite(m, v);
      // The saw goes with them.
      if (w.way === "saw" && d > 1 && alive(v)) { go = walk(m, v, (speed = 1), dt); }
      if (m.act >= 1) { m.act = 0; m.rest = w.rest * (0.8 + Math.random() * 0.4); }
      return [go, speed];
    }
    const fits = gun ? d < w.reach && clean(m, v) : d < w.reach * 0.88 && !g.world.between(m, v);
    if (fits) {
      if (m.rest <= 0 && (!gun || w.up > 0.8)) { m.act = 1e-4; if (w.way === "cleave" || w.way === "thrust") g.play("heave", 0.8); }
      return [go, speed];
    }
    if (go) return [go, speed];
    // He gets his breath first, and lets them come. Only to the hero he runs at once.
    if (m.rest > 0.25 && d < 3 && !m.bad && !gun) return [null, 0];
    speed = m.bad ? RUN : w.pace;
    return [walk(m, v, speed, dt), speed];
  }

  // ---------- his mouth ----------
  function talk(m, dt) {
    if ((spoken -= dt) > 0) return;
    spoken = 0.3;
    const near = g.foes.filter((v) => awake(v) && gap(v, s) < 3.4), behind = near.some((v) => !v.mark && gap(v, s) > 1 && Math.cos(Math.atan2(v.x - s.x, v.z - s.z) - g.facing) < -0.35);
    // One that was on him is gone, and he has not done it.
    const helped = m.held?.some((v) => !g.foes.includes(v)) && m.did === s.follow.his;
    m.held = g.foes.filter((v) => awake(v) && v.mark && gap(v, m) < 2.6);
    m.did = s.follow.his;
    if (helped && Math.random() < 0.5) return cry.say(m, "thanks");
    if (s.hp < maxHp(s) * 0.35 && near.length) return cry.say(m, "hurt");
    if (behind) return cry.say(m, "back");
    if (m.held.length > 1) return cry.say(m, "two");
  }

  return {
    gateway,
    brink,
    bear,
    get free() { return free(); },
    // For the list on the left: how many still stand in the way, or how often they will still have to break through.
    get tip() {
      const f = s.follow, n = packsOf(s, f.again).length, more = n - (f.wave || 0);
      return f.left > 0 ? "Отбейтесь вдвоём: осталось " + f.left : free() ? "Путь свободен, выходите вместе" : more === 1 ? (town() ? "Впереди последние, у самого выхода" : "Впереди последние, у самой тропы") : "Держитесь рядом";
    },
    // They have agreed: from now on he goes, and those who have heard them come.
    go(m, again) {
      Object.assign(s.follow, { go: 1, again: again ? 1 : 0, wave: 0, left: 0, his: 0, from: s.kills });
      raised = far = soon = idle = 0;
      rest = [];
      // They have talked: from now on he has a name.
      Object.assign(m, { name: nameOf(s, m.k), breath: 0, way: null, think: 0, stay: 0, back: false, there: false, told: false });
    },
    hurt(m, hit) {
      const f = s.follow, n = Math.max(1, Math.round(hit * arm(m).hide * of("weak")));
      f.hp -= n;
      m.sore = 0.3;
      g.play("hurt");
      g.float(m, "−" + n, "hurt");
      g.burst(m.x, 1.2, m.z, [0x7a1512], 4, 0.6, 0.06);
      if (f.hp > 0) return;
      f.hp = 0;
      Object.assign(m, { down: true, act: 0, prey: null, back: false, stay: 0 });
      g.banner(form(m.k, "Помогите ему подняться", "Помогите ей подняться"), m.name + form(m.k, " ранен", " ранена"));
      cry.say(m, "down", { now: true });
    },
    // Whom this one goes for.
    prey(v, m) {
      // In the middle of a blow it stays with whom it has aimed at: he has seen the sign, and nobody else.
      if (v.act > 0 && v.prey && (v.prey === s || (v.prey === m && !m.down))) return v.prey;
      return v.alert && !m.down && !m.out && !v.spec.timid && storey(v, m) && choose(v, gap(v, s) + (storey(v, s) ? 0 : 7), gap(v, m)) ? m : ((v.mark = false), s);
    },
    move(m, dt) {
      const f = s.follow, w = arm(m);
      now += dt;
      m.idle = (m.idle || 0) + dt;
      const lay = !!m.down;
      m.down = f.hp <= 0;
      if (lay && !m.down) cry.say(m, "up", { now: true });
      m.lie = within((m.lie || 0) + (m.down ? dt : -dt) * 2, 0, 1);
      m.sore = Math.max(0, (m.sore || 0) - dt);
      const v = m.down || m.lie > 0.3 ? null : seek(m, dt);
      // When it is quiet he binds up his wounds.
      if (!m.down && !v && g.combat <= 0) f.hp = Math.min(100, f.hp + dt * 1.6);
      let go = null, speed = 0;
      // Nobody is near: whatever he had begun is over.
      if (!v) { m.act = 0; m.rest = Math.min(m.rest || 0, 0.2); }
      if (v && !(m.back && m.bad && gap(m, s) > 4 && gap(m, v) > w.reach)) [go, speed] = fight(m, v, dt);
      else if (!m.down && m.lie < 0.3 && f.go) [go, speed] = march(m, dt);
      m.there = !m.down && !!f.go && gap(m, gateway()) < 1.3;
      // Where he looks: at whom he fights, where he goes, or at the hero.
      if (!m.down) { const at = v || (go ? null : s), to = at ? Math.atan2(at.x - m.x, at.z - m.z) : Math.atan2(go[0], go[1]); m.dir += turned(to - m.dir) * Math.min(1, dt * (v ? 11 : go ? 7 : 4)); }
      m.move += ((go ? Math.min(1, speed / 3.4) : 0) - m.move) * Math.min(1, dt * 10);
      Object.assign(f, { x: +m.x.toFixed(2), z: +m.z.toFixed(2), l: m.l || 0 });
      motor(m, g, dt, m.down ? 0 : m.act > 0 || (v && gap(m, v) < 3.4) ? 2 : v ? 1 : 0, within(1.25 - gap(m, s) / 14, 0.3, 1), g.motor !== "off");
      bear(m, dt, { ready: !!v, act: m.act || 0, crouch: m.lie * 0.4, at: v });
      if (m.sore) m.rig.torso.rotation.x -= m.sore * 0.9;
      // Over the green border he does not go without the hero, and he is not thrown over it either.
      const rim = g.world.edge - 0.2;
      m.x = within(m.x, -rim, rim);
      m.z = within(m.z, -rim, rim);
      m.g.position.set(m.x, m.lie * 0.17 + g.foot(m), m.z);
      m.g.rotation.set(-m.lie * 1.5, m.dir, 0, "YXZ");
      m.g.visible = g.seen(m);
      if (f.go && !m.down) talk(m, dt);
      cry.tick(dt);
    },
    waves,
    // Another place, or he is not there any more.
    leave() { raised = far = idle = 0; rest = []; cry.hush(); },
  };
}
