// The first thing he does when he is out: somebody runs at the hero from behind, and he is quicker. As long as it lasts
// nothing else moves: the picture comes closer, dark strips lie above and below it, and everybody who is needed is moved from
// here. Nobody can be hurt, and nothing can be pressed.
import { threaten } from "./blows.js";
import { inView, lurk } from "./lurk.js";
import { pose } from "./models.js";
import { BLOOD, SPARK, arm, bear, motor, shoot } from "./arms.js";

const P = Math.PI, turned = (a) => Math.atan2(Math.sin(a), Math.cos(a)), ease = (u) => { const v = Math.max(0, Math.min(1, u)); return v * v * (3 - 2 * v); };
// Seconds of the scene, which are longer than real ones while it is slow. LEAST: the blow falls never before that, LEAP: the
// jump at the end of the run, AFTER: from the blow to the end. SPEED: how fast that one runs, metres in a second.
// SLOW: from so long before the blow to so long after it everything goes at this rate.
export const LEAST = 1.35, LEAP = 0.36, AFTER = 1.5, SPEED = 5.5, SLOW = { from: 0.11, to: 0.05, rate: 0.26 };
// Closer than that nobody may be who is awake: first they fight, then comes the scene. NEAR: so close he steps up to the hero.
export const QUIET = 4.5, NEAR = 3.2;
// Before the hero: where the jump begins and where the blade meets him, and where he lies in the end.
const JUMP = 3.1, MEET = 1.65, LIES = 1.25, HIGH = 0.42;

const gap = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
// The way of somebody as one line, without the corners of the cells: from each point to the farthest one that can be reached
// straight on.
function taut(world, list, r, l) {
  const free = (a, b) => { const d = gap(a, b), n = Math.ceil(d / 0.2); for (let i = 1; i < n; i++) if (world.blocked(a.x + ((b.x - a.x) * i) / n, a.z + ((b.z - a.z) * i) / n, r, null, l)) return false; return true; };
  const out = [list[0]];
  for (let i = 0; i < list.length - 1;) { let j = list.length - 1; while (j > i + 1 && !free(list[i], list[j])) j--; out.push(list[(i = j)]); }
  return out;
}
export const long = (list) => list.reduce((a, p, i) => a + (i ? gap(p, list[i - 1]) : 0), 0);
// Where somebody is on a line after so many metres, and which way he looks.
export function along(list, far) {
  let d = Math.max(0, far);
  for (let i = 1; i < list.length; i++) {
    const a = list[i - 1], b = list[i], l = gap(a, b);
    if (d <= l || i === list.length - 1) { const k = l ? Math.min(1, d / l) : 1; return { x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k, dir: Math.atan2(b.x - a.x, b.z - a.z) }; }
    d -= l;
  }
  return { ...list[0], dir: 0 };
}
// From where he can come running at the hero: out of the fog or from behind a tree, over free ground, out of the hero's back
// and never past the man. The last metres are straight, he jumps there. Returns the way, or the best there is.
export function lane(world, s, m, taken = [], aspect = innerWidth / innerHeight) {
  // Out of a house only when they stand in it themselves.
  const l = s.l || 0, man = Math.atan2(m.x - s.x, m.z - s.z), indoors = world.inHouse?.(s.x, s.z, l), open = (x, z) => Math.max(Math.abs(x), Math.abs(z)) < world.edge - 0.4 && !world.blocked(x, z, 0.3, null, l) && (indoors || !world.inHouse?.(x, z, l)), at = (a, d) => ({ x: s.x + Math.sin(a) * d, z: s.z + Math.cos(a) * d });
  const list = [], worth = (a, hid, far) => 2.2 * Math.min(1, Math.abs(turned(a - man)) / 2.4) + (hid ? 2 : 0) - far * 0.05;
  for (let i = 0; i < 64; i++) {
    const a = (i / 64) * 2 * P;
    if (Math.abs(turned(a - man)) < 0.95) continue;
    let d = 0.6, p = at(a, d);
    while (d < 12.5 && open(p.x, p.z) && (d < 6 || inView(p.x - s.x, p.z - s.z, aspect))) p = at(a, (d += 0.25));
    const hid = d >= 6 && !inView(p.x - s.x, p.z - s.z, aspect) && open(p.x, p.z);
    if (!hid) p = at(a, (d -= 0.25));
    if (d >= JUMP + 0.4) list.push({ way: [p, { x: s.x, z: s.z }], a, hid, worth: worth(a, hid, d) + (hid ? 0 : Math.min(d, 7) * 0.2) });
  }
  // None of them comes from out of the picture: then he takes a way with a bend.
  if (!list.some((v) => v.hid)) for (const p of lurk(world, s, 6, { taken, aspect })) {
    const way = taut(world, [p, ...world.path(p, s, 9000, "foe"), { x: s.x, z: s.z }], 0.3, l), q = way.at(-2), a = Math.atan2(q.x - s.x, q.z - s.z);
    if (way.length > 1 && gap(q, s) >= JUMP + 0.2 && Math.abs(turned(a - man)) > 0.8 && long(way) < 17) list.push({ way, a, hid: true, worth: worth(a, true, long(way)) });
  }
  // In a house: up or down the stairs, or out of another room, around a corner.
  if (world.place && indoors && !list.some((v) => v.hid)) {
    const near = world.place.stairs.filter((f) => f.a === l || f.b === l).map((f) => world.ends(f, l)).map(([top, low]) => [{ x: low.x + (top.x - low.x) * 0.25, z: low.z + (top.z - low.z) * 0.25 }, { ...top, l }]).concat(world.place.W.rooms.filter((R) => R.open && R.l === l).flatMap((R) => [0.2, 0.5, 0.8].flatMap((u) => [0.2, 0.5, 0.8].map((v) => [{ x: R.r[0] + (R.r[2] - R.r[0]) * u, z: R.r[1] + (R.r[3] - R.r[1]) * v, l, room: R }]))), l ? [] : lurk(world, s, 5, { taken, aspect }).map((p) => [{ ...p, l }]));
    // Only those he cannot see from here, the ones behind his back first. A way costs time, so only a few of them are tried.
    const hero = { x: s.x, z: s.z, l }, hid = near.map((from) => [from, from.at(-1)]).filter(([, p]) => gap(p, s) > 3 && gap(p, s) < 13 && !world.blocked(p.x, p.z, 0.3, null, l)).map(([from, p]) => [from, p, Math.abs(turned(Math.atan2(p.x - s.x, p.z - s.z) - man)) - gap(p, s) * 0.08 + (from.length > 1 ? 1 : 0)]).sort((v, w) => w[2] - v[2]);
    const here = world.place.roomAt(s.x, s.z, l), shut = new Set();
    let tries = 0;
    for (const [from, p] of hid) {
      if (tries > 3 || list.filter((v) => v.hid).length > 1) break;
      if (shut.has(p.room) || !world.between({ ...p, l }, hero)) continue;
      tries++;
      // Out of another room all of them come through the same door: if it does not do for one, it does for none of them.
      if (p.room && p.room !== here) shut.add(p.room);
      const steps = world.path({ ...p, l }, hero, 5000, "foe"), end = steps.at(-1);
      if (!end || gap(end, s) > 2 || long(steps) > 17) continue;
      const way = [...from.slice(0, -1), ...taut(world, [p, ...steps, { x: s.x, z: s.z }], 0.28, l)], q = way.at(-2), a = Math.atan2(q.x - s.x, q.z - s.z);
      // The corner may be nearer than in a wood, he takes it in his leap.
      if (gap(q, s) >= MEET + 0.55 && long(way) > JUMP + 1 && Math.abs(turned(a - man)) > 0.7) list.push({ way, a, hid: true, worth: worth(a, true, long(way)) });
    }
  }
  // Under the open sky he is right behind him then, over a fence if need be. In a house he would come out of the wall: on a narrow
  // landing nothing happens.
  return list.sort((v, w) => w.worth - v.worth)[0] || (indoors ? null : { way: [at(man + P, JUMP + 0.4), { x: s.x, z: s.z }], a: turned(man + P), hid: false });
}

// g: what it needs of the game, see game.js.
export function createMoment(g) {
  const { s } = g, camera = { x: 0, z: 0, k: 0 };
  // seen: it has taken place since the hero came here, so he can speak of it.
  let on = null, rate = 1, seen = false;
  const hero = () => ({ x: s.x, z: s.z }), body = () => document.body.classList;
  // While he lies on the ground himself, the hero has to help him up first.
  const calm = () => !on.m.down && !g.foes.some((f) => !f.sleep && f.alert && !f.spec.timid && !g.hidden(f) && g.dist(f) < QUIET);
  // Something happens once, as soon as the clock has come so far.
  const once = (name, at) => on.t >= at && !on.done[name] && (on.done[name] = true);
  const turn = (o, key, to, k) => { o[key] += turned(to - o[key]) * Math.min(1, k); };

  // Everything is laid out before he runs: his way, where the man meets him, and when.
  function plan() {
    const { m } = on, world = g.world, l = s.l || 0, one = lane(world, s, m, g.foes);
    if (!one) return false;
    const { way, a } = one, e = { x: Math.sin(a), z: Math.cos(a) }, w = arm(m), h = hero();
    // To which side of the lane the man keeps: to his own.
    const p = (m.x - h.x) * e.z - (m.z - h.z) * e.x >= 0 ? { x: e.z, z: -e.x } : { x: -e.z, z: e.x }, at = (u, v) => ({ x: h.x + e.x * u + p.x * v, z: h.z + e.z * u + p.z * v });
    // Past the hero and into the way of that one, or, with a gun, far enough beside him that one sees who fires.
    const spots = w.way === "gun" ? [[-0.2, 1.5], [0.2, 1.6], [-0.7, 1.35], [-0.2, -1.5], [0.2, -1.6], [0.6, 1.5], [-0.25, 0.8], [0.1, -0.8]] : [[0.9, 0.62], [0.85, 0.42], [0.6, 0.62], [0.9, -0.62], [0.6, -0.6], [1.05, 0.2]];
    const spot = spots.map(([u, v]) => at(u, v)).find((q) => !world.blocked(q.x, q.z, 0.22, "hero", l)) || at(0.9, 0.5);
    // Not through the hero.
    const list = [{ x: m.x, z: m.z }], d = Math.max(0.01, gap(m, spot)), n = { x: (spot.z - m.z) / d, z: -(spot.x - m.x) / d }, t = Math.max(0, Math.min(1, ((h.x - m.x) * (spot.x - m.x) + (h.z - m.z) * (spot.z - m.z)) / (d * d))), off = (h.x - m.x) * n.x + (h.z - m.z) * n.z;
    if (t > 0.05 && t < 0.95 && Math.abs(off) < 0.5) { const v = off > 0 ? -0.56 : 0.56; list.push({ x: h.x + n.x * v, z: h.z + n.z * v }); }
    list.push(spot);
    const far = long(way) - JUMP, wait = Math.max(0.12, LEAST - LEAP - far / SPEED), hit = wait + far / SPEED + LEAP, dash = Math.max(0.3, Math.min(0.62, long(list) / 6.4));
    const f = g.spawn("runner", way[0].x, way[0].z, { id: "moment", alert: true, l });
    Object.assign(f, { x: way[0].x, z: way[0].z, dir: along(way, 0.1).dir, move: 0 });
    Object.assign(on, { f, way, far, wait, hit, list, dash, e, at, seen: Math.max(0.3, hit - 1.05), home: { x: m.x, z: m.z } });
    camera.x = h.x + e.x * 0.8;
    camera.z = h.z + e.z * 0.8;
    g.play("groan", 0.8);
    return true;
  }
  // He was further away: he walks up to the hero first, and that is all that happens.
  function meet(dt) {
    const { m } = on, d = gap(m, s);
    if ((on.walk = (on.walk || 0) + dt) > 3 || d < NEAR) return true;
    if (!on.path || (on.look -= dt) < 0) { on.look = 0.6; on.path = g.world.path(m, s); }
    while (on.path.length && gap(on.path[0], m) < 0.3) on.path.shift();
    const n = on.path[0] || s, l = Math.max(0.01, gap(n, m)), v = Math.min(l, dt * 3);
    g.slide(m, ((n.x - m.x) / l) * v, ((n.z - m.z) / l) * v, 0.24, "hero");
    turn(m, "dir", Math.atan2(n.x - m.x, n.z - m.z), dt * 8);
    m.phase += v * 2.6;
    m.move += (0.8 - m.move) * Math.min(1, dt * 9);
    return false;
  }
  // The one who runs: on his way, in the air, and when he falls.
  function victim(dt) {
    const { t, f, way, far, wait, hit, at } = on, up = hit - LEAP;
    f.idle += dt;
    if (t < up) {
      const p = along(way, Math.max(0, t - wait) * SPEED);
      Object.assign(f, { x: p.x, z: p.z });
      turn(f, "dir", p.dir, dt * 12);
      f.phase += (t > wait ? dt : 0) * SPEED * 2.5;
      f.move += ((t > wait ? 1 : 0.1) - (f.move || 0)) * Math.min(1, dt * 12);
      pose(f.rig, { phase: f.phase, move: f.move, idle: f.idle, undead: true });
      f.g.position.set(f.x, g.foot(f), f.z);
      f.g.rotation.set(0, f.dir, 0, "YXZ");
      return;
    }
    if (t < hit) {
      // He jumps with both arms ahead.
      const u = (t - up) / LEAP, p = along(way, far + (JUMP - MEET) * u), [a, b] = f.rig.legs;
      Object.assign(f, { x: p.x, z: p.z, dir: p.dir });
      pose(f.rig, { phase: f.phase, move: 1, idle: f.idle, undead: true });
      threaten(f.rig, 0.3);
      f.rig.torso.rotation.x += 0.75 * ease(u * 2);
      for (const arm of f.rig.arms) arm.up.rotation.x += 0.9 * ease(u * 1.4);
      a.up.rotation.x = 0.7 * u; a.low.rotation.x = 0.9; b.up.rotation.x = -0.5 * u; b.low.rotation.x = 1.1;
      f.g.position.set(f.x, g.foot(f) + HIGH * Math.sin((u * P) / 2), f.z);
      f.g.rotation.set(0.12 * u, f.dir, 0, "YXZ");
      return;
    }
    // He has got him: from now on he is one of the bodies, only that this one still flies.
    if (once("hit", hit)) { if (g.foes.includes(f)) g.kill(f); on.body = g.corpses.find((c) => c.g === f.g) || null; strike(); }
    const c = on.body, u = Math.min(1, (t - hit) / 0.4), to = at(LIES, -0.3), from = at(MEET, 0);
    if (!c || on.lies) return;
    Object.assign(c, { x: from.x + (to.x - from.x) * u, z: from.z + (to.z - from.z) * u, y: g.foot(s) + HIGH * (1 - u * u), fall: Math.max(c.fall, ease(u * 1.1)) });
    c.g.position.x = c.stain.position.x = c.x;
    c.g.position.z = c.stain.position.z = c.z;
    if (u >= 1) { on.lies = true; g.play("flop"); g.shake(0.12); g.burst(c.x, 0.1, c.z, [0x9a8a70, 0x7a6c56, 0x6b1010], 9, 0.8, 0.08); }
  }
  // The blow itself: blood, sparks, and a jolt through the picture.
  function strike() {
    const { at, m, e } = on, x = at(MEET, 0), w = arm(m), to = { x: x.x - m.x, z: x.z - m.z };
    g.shake(0.34);
    g.burst(x.x, 1.35, x.z, BLOOD, 40, 1.3, 0.062, w.way === "gun" ? { x: e.x * 2.6, z: e.z * 2.6 } : { x: to.z * 2.2, z: -to.x * 2.2 });
    if (w.way !== "gun") g.burst(x.x, 1.3, x.z, SPARK, 12, 1.7, 0.045);
    g.play(w.way === "saw" ? "rip" : w.way === "gun" ? "hit" : w.way === "thrust" ? "stab" : "hew");
  }
  // The one who has been freed: he sees him first, and is past the hero before anybody can turn round.
  function saviour(dt) {
    const { t, m, hit, list, dash, seen, f, at } = on, w = arm(m), go = hit - 0.07 - dash, u = Math.max(0, Math.min(1, (t - go) / dash)), x = at(MEET, 0), all = long(list);
    m.idle = (m.idle || 0) + dt;
    if (once("seen", seen)) { g.cry.shout(m, w.save, Math.max(1.3, hit + 0.5 - seen)); g.play("attack", 0.9); }
    const runs = u > 0 && u < 1, p = along(list, all * (w.way === "gun" ? ease(u) : u ** 1.35));
    if (u > 0 && t < hit + 0.5) Object.assign(m, { x: p.x, z: p.z });
    m.phase += runs ? (dt / dash) * all * 2.5 : 0;
    m.move += ((runs ? 1 : 0) - m.move) * Math.min(1, dt * 16);
    // Then he makes room for the two of them, with the blade away from the hero.
    const d = Math.max(0.01, gap(m, s));
    if (t > hit + 0.55 && d < 1.5) { const v = Math.min(1.5 - d, dt * 1.5); g.slide(m, ((m.x - s.x) / d) * v, ((m.z - s.z) / d) * v, 0.2, "hero"); m.phase += v * 2.6; m.move = Math.max(m.move, 0.35); }
    // His eyes are on that one, and afterwards on the hero.
    const to = t < seen ? s : t < hit + 0.62 ? (t < hit ? f : on.body || x) : s;
    turn(m, "dir", Math.atan2(to.x - m.x, to.z - m.z), dt * (t < hit ? 15 : 7));
    // His weapon: the motor catches at once and dies away afterwards, the gun fires while that one is in the air.
    const long2 = w.way === "saw" ? 0.62 : 0.95, act = w.way === "gun" ? 0 : Math.max(0, Math.min(1, 0.5 + (t - hit) / long2));
    if (w.way === "saw") { motor(m, g, dt, t < seen + 0.05 || t > hit + 0.95 ? 0 : t > hit + 0.3 ? 1 : 2); if (t > hit - 0.1 && t < hit + 0.2) w.bit = 0.12; }
    if ((w.way === "cleave" || w.way === "thrust") && once("heave", hit - 0.4)) g.play("heave");
    if (w.way === "gun") {
      while (on.shots < 6 && t >= hit - 0.1 + on.shots * 0.045) {
        const q = on.shots++, c = f.g.position;
        shoot(m, g, c.x + (Math.random() - 0.5) * 0.3, c.z + (Math.random() - 0.5) * 0.3);
        g.shake(0.1);
        if (q) g.burst(c.x, 1.2 + Math.random() * 0.4, c.z, BLOOD, 5, 0.9, 0.075, { x: on.e.x * 2, z: on.e.z * 2 });
      }
    }
    bear(m, dt, { ready: t > seen && t < hit + 0.8, act: act > 0 && act < 1 && t < hit + long2 ? act : 0 });
    m.g.position.set(m.x, g.foot(m), m.z);
    m.g.rotation.set(0, m.dir, 0, "YXZ");
  }
  // The hero looks at him, then over the shoulder, shrinks back, and then at what lies before his feet.
  function witness(dt) {
    const { t, m, hit, seen, f } = on, h = g.hero, busy = t > seen + 0.12 && t < hit + 0.7, o = busy ? (t < hit ? f : on.body || f) : m, to = Math.atan2(o.x - s.x, o.z - s.z);
    // First the head, then the rest of him.
    if (!busy || t > hit - 0.5) g.facing += turned(to - g.facing) * Math.min(1, dt * (busy ? 9 : 6));
    const fear = ease((t - hit + 0.42) / 0.25) * (1 - ease((t - hit - 0.35) / 0.3)), side = Math.max(-1.25, Math.min(1.25, turned(to - g.facing)));
    on.head += (side - on.head) * Math.min(1, dt * 14);
    g.stance({ crouch: 0.34 * fear, idle: s.time });
    h.torso.rotation.y += on.head * 0.25;
    h.torso.rotation.x -= 0.34 * fear;
    h.head.rotation.y = on.head * 0.75;
    h.head.rotation.x = t > hit + 0.4 && busy ? 0.42 : h.head.rotation.x;
    // An arm before his face.
    const [a, b] = h.arms;
    a.up.rotation.x -= 1.25 * fear; a.low.rotation.x -= 1.1 * fear; b.up.rotation.x -= 0.7 * fear; b.low.rotation.x -= 0.9 * fear;
  }
  // Whoever else is awake waits as long as it takes.
  function others(dt) { for (const f of g.foes) if (f !== on.f && !f.sleep && !g.hidden(f) && g.dist(f) < 14) { f.idle += dt; pose(f.rig, { phase: f.phase, move: 0, idle: f.idle, undead: !f.spec.animal }); f.g.position.set(f.x, g.foot(f), f.z); } }

  function tick(dt) {
    if (!on.begun) {
      on.begun = true;
      g.still();
      body().add("scene");
    }
    if (!on.f) {
      if (!meet(dt)) {
        g.facing += turned(Math.atan2(on.m.x - s.x, on.m.z - s.z) - g.facing) * Math.min(1, dt * 6);
        g.stance({});
        on.m.idle = (on.m.idle || 0) + dt;
        bear(on.m, dt);
        on.m.g.position.set(on.m.x, g.foot(on.m), on.m.z);
        on.m.g.rotation.set(0, on.m.dir, 0, "YXZ");
        return others(dt);
      }
      if (!plan()) { const { then } = on; end(); return void then(); }
    }
    const { hit } = on, near = Math.max(0, Math.min(1, (on.t - hit + SLOW.from + 0.05) / 0.05)) * (1 - Math.max(0, Math.min(1, (on.t - hit - SLOW.to) / 0.09)));
    rate = 1 + (SLOW.rate - 1) * near;
    if (once("sink", hit - SLOW.from - 0.02)) g.play("sink");
    const h = dt * rate;
    on.t += h;
    victim(h);
    saviour(h);
    witness(h);
    others(h);
    g.cry.tick(h);
    if (on.t < hit + AFTER) return;
    const { then } = on;
    end();
    seen = true;
    then();
  }
  function end() {
    if (!on) return;
    const { f, begun, m } = on;
    if (f && g.foes.includes(f)) { g.foes.splice(g.foes.indexOf(f), 1); g.scene.remove(f.g); g.dispose(f.g); }
    // His motor does not stay on.
    if (begun && m.tool?.way === "saw" && m.tool.on !== "off") motor(m, g, 9, 0);
    on = null;
    rate = 1;
    if (begun) { body().remove("scene"); if (g.hero) g.hero.head.rotation.set(0, 0, 0); }
  }
  return {
    // It has begun, or nothing stands in its way. due: somebody is still at the hero's throat, they fight first.
    get on() { return !!on && (!!on.begun || calm()); },
    get due() { return !!on && !this.on; },
    // How fast everything else that moves by itself shall go.
    get pace() { return rate; },
    get seen() { return seen; },
    // m: the companion, who stands outside now. then: called once when it is over.
    start(m, then) { end(); seen = false; on = { m, then, t: 0, head: 0, shots: 0, done: {} }; },
    // In every step of the clock as long as it lasts: nothing else moves then. In small steps, however long this one is.
    step(dt) { for (let left = dt; left > 1e-9 && on; left -= 1 / 60) tick(Math.min(left, 1 / 60)); },
    // Where the picture looks and how near it is, eased in and out. at: the hero.
    eye(dt, at) {
      // First one sees him come from afar, then it closes in.
      camera.k = Math.max(0, Math.min(1, camera.k + (!on?.f ? -dt / 0.7 : on.t > on.hit - 0.95 ? dt / Math.max(0.2, rate) / 0.95 : 0)));
      const k = ease(camera.k);
      return { x: at.x + (camera.x - at.x) * k, z: at.z + (camera.z - at.z) * k, near: 1 - 0.36 * k };
    },
    stop() { end(); seen = false; camera.k = 0; },
  };
}
