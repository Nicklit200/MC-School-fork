// Those of his people who fight when the dead are at the house, each with what is his own, see arms.js. They go out to them, and whoever has
// had enough falls back into the house, gets his breath and comes again: nobody of them ever dies. Behind a whole fence they go on with their
// work, and only when he strikes through the bars one or two come and strike beside him. Who fights and how hard: siege.js, what the others do
// meanwhile: life.js.
import { BLOOD, SPARK, arm, bear, motor, shoot } from "./arms.js";
import { bleeds } from "./reel.js";
import { leave } from "./melee.js";
import { FIT, MIGHT, WEARY, fighters, indoors, outward } from "./siege.js";
import { LINE, SHELTER } from "./plot.js";
import { hush } from "./sound.js";

const { min, max, abs, atan2, sin, cos, hypot, random, round } = Math, gap = (a, b) => hypot(a.x - b.x, a.z - b.z), turned = (a) => atan2(sin(a), cos(a));
// How fast they run to somebody, and back into the house. HEAL: what he gets back in a second while he sits there.
const RUN = 3.4, BACK = 4, HEAL = 7;
// At the bars a long fork is best, a gun does as well. The saw and the sledge need room.
const AT_BARS = ["farmer", "gunsmith", "mechanic"];

// g: what it needs of the game, see game.js. people(): all who live here, see life.js, foes(): those at the house they can get at.
export function createGuards(g) {
  const { s } = g;
  let list = [], calm = 0;
  const live = (v) => !!v && v.hp > 0 && g.foes.includes(v), out = (m) => m.state === "out" || m.state === "bars";

  // ---------- from his round into the fight, and back ----------
  function enlist(p, state, at = p.o) {
    const { o, rig } = p, m = { guard: true, p, o, k: p.k, rig, g: o.g, hold: rig.hold, x: at.x, z: at.z, l: 0, dir: at.dir ?? p.dir, phase: p.phase, move: 0, idle: p.idle, hp: 100, act: 0, rest: 0.2 + random() * 0.5, sore: 0, state, tool: p.arms || null };
    // Whatever he was doing he puts down.
    if (p.pal) p.pal = p.pal.pal = null;
    for (const t in p.tools) p.tools[t].visible = false;
    // out: nobody in life.js wants anything of him now. And whoever was on the grass outside, off or come, sets out anew afterwards.
    Object.assign(p, { guard: m, out: m, off: null, come: null, inside: false, seat: null, at: null, way: null, aside: null, carry: null, load: false, lit: 0, v: 0, w: 0, sit: 0, ...(p.low !== undefined ? { low: 0 } : {}) });
    Object.assign(o, { x: m.x, z: m.z, empty: true });
    o.g.visible = true;
    rig.head.rotation.y = 0;
    p.arms = arm(m);
    p.arms.mesh.visible = true;
    list.push(m);
    return m;
  }
  function release(m) {
    const { p, tool } = m;
    tool.mesh.visible = false;
    if (tool.way === "saw" && tool.on !== "off") { tool.on = "off"; if (g.motor === "off") hush(true); }
    m.rig.hips.position.z = 0;
    leave(m.rig);
    g.gauge(m.o, 1, false, 1);
    Object.assign(p, { guard: null, out: null, dir: m.dir, phase: m.phase, at: null, way: null, was: null });
    m.o.empty = false;
    list.splice(list.indexOf(m), 1);
  }
  // Where he gets his breath: in his chamber, or in the hall for whoever has none with walls.
  const den = (m) => (m.den ||= (({ home }) => (home.home?.bag || home.home?.shed || !home.home ? { x: SHELTER[0], z: SHELTER[1] } : { x: home.x, z: home.z }))(m.p));

  // ---------- his feet ----------
  function walk(m, to, speed, dt, aside) {
    if (aside) { m.way = null; m.to = null; }
    else if ((m.think = (m.think || 0) - dt) < 0 || m.to !== to) { m.think = 0.6; m.to = to; m.way = gap(m, to) < 1.2 ? null : g.world.path(m, to); }
    while (m.way?.length && gap(m.way[0], m) < 0.35) m.way.shift();
    const n = m.way?.[0] || to, l = max(0.01, gap(n, m)), x = m.x, z = m.z, v = min(l, speed * dt);
    let dx = (n.x - m.x) / l, dz = (n.z - m.z) / l;
    // Around the hero and around each other.
    for (const o of [s, ...list]) { const h = gap(m, o); if (o !== m && h < 0.8 && h > 0.01) { dx += ((m.x - o.x) / h) * (0.8 - h) * 1.8; dz += ((m.z - o.z) / h) * (0.8 - h) * 1.8; } }
    const k = max(1, hypot(dx, dz));
    g.slide(m, (dx / k) * v, (dz / k) * v, 0.22, "hero");
    m.phase += dt * speed * 2.6;
    m.still = hypot(m.x - x, m.z - z) < v * 0.15 ? (m.still || 0) + dt : 0;
    if (m.still > 1.1) { m.still = 0; m.think = 0; if (n !== to) { m.x = n.x; m.z = n.z; } g.unstick(m); }
    return [dx / k, dz / k];
  }

  // ---------- his hands ----------
  // Does what he holds get through to him? Through the bars only to those who stand at them.
  const parted = (m, v, gun) => !!g.world.between(m, v, gun || g.pressed(v));
  function wound(m, v, n, dx, dz) {
    const w = m.tool, big = g.isBig(v), hurt = g.takes(v, n, w.k, false, m) && max(1, round(n * (1 - (v.spec.armor || 0) * 0.5) * (0.85 + random() * 0.3)));
    if (!hurt) return;
    v.hp -= hurt;
    Object.assign(v, { calm: 0, flash: 0.14, push: { x: dx * w.push * (big ? 0.25 : 0.5), z: dz * w.push * (big ? 0.25 : 0.5) } });
    g.roused(v, m);
    if (v.act && !big && random() < w.stop * 0.5) { v.act = 0; v.wait = 0.5; }
    g.burst(v.x - dx * 0.2, bleeds(v), v.z - dz * 0.2, BLOOD, w.way === "gun" ? 3 : 5, 0.8, 0.07, { x: dx, z: dz });
    if (gap(m, s) < 12) g.float(v, String(hurt), "ally");
    if (v.hp <= 0) g.kill(v);
  }
  function bite(m, v) {
    const w = m.tool, n = w.harm * MIGHT[+(g.combat > 0 && gap(s, v) < 8)], loud = max(0, 1 - gap(m, s) / 17);
    if (w.way === "gun") {
      if (!live(v) || parted(m, v, true)) return;
      const d = max(0.3, gap(v, m)), hit = random() < 0.85 - d * 0.03, off = hit ? 0.12 : 0.9, x = v.x + (random() - 0.5) * off, z = v.z + (random() - 0.5) * off;
      m.dir = atan2(v.x - m.x, v.z - m.z);
      if (loud > 0) shoot(m, g, x, z);
      if (hit) wound(m, v, n, (v.x - m.x) / d, (v.z - m.z) / d);
      return;
    }
    const near = g.foes.filter((o) => { const d = gap(o, m); return o.siege && d <= w.reach + o.spec.size * 0.45 && abs(turned(atan2(o.x - m.x, o.z - m.z) - m.dir)) <= w.arc + (d < 0.9 ? 0.6 : 0) && !parted(m, o); }).sort((a, b) => gap(a, m) - gap(b, m)).slice(0, w.most);
    if (w.way === "saw") w.bit = near.length ? 0.3 : 0;
    if (!near.length) return;
    g.play(w.way === "saw" ? "hit" : w.way === "thrust" ? "stab" : "hew", 0.7 * loud);
    if (w.way === "cleave") g.burst(near[0].x, 1.2, near[0].z, SPARK, 3, 1.1, 0.035);
    for (const o of near) { const d = max(0.2, gap(o, m)); wound(m, o, n, (o.x - m.x) / d, (o.z - m.z) / d); }
  }
  // Against this one. spot: he does not leave it. Returns his direction and his speed, if he moves.
  function fight(m, v, dt, spot) {
    const w = m.tool, d = gap(m, v) - (v.spec.size - 1) * 0.4, gun = w.way === "gun";
    m.rest -= dt;
    let go = null, speed = 0;
    // With a gun he keeps them off his skin.
    if (gun && d < w.near && !spot) { const l = max(0.01, gap(m, v)), to = { x: m.x + ((m.x - v.x) / l) * 2, z: m.z + ((m.z - v.z) / l) * 2 }; if (!g.world.blocked(to.x, to.z, 0.3, "hero") && indoors(to, -1)) go = walk(m, to, (speed = 2.2), dt, true); }
    if (m.act > 0) {
      const was = m.act;
      m.act += dt / w.beat;
      for (const h of w.hits) if (was < h && m.act >= h) bite(m, v);
      if (m.act >= 1) { m.act = 0; m.rest = w.rest * (0.9 + random() * 0.5); }
      return [go, speed];
    }
    if (gun ? d < w.reach && !parted(m, v, true) : d < w.reach * 0.88 && !parted(m, v)) {
      if (m.rest <= 0 && (!gun || w.up > 0.8)) { m.act = 1e-4; if (w.way === "cleave" || w.way === "thrust") g.play("heave", 0.6 * max(0, 1 - gap(m, s) / 15)); }
      return [go, speed];
    }
    if (go || spot || (m.rest > 0.3 && d < 3 && !gun)) return [go, speed];
    return [walk(m, v, w.pace, dt), w.pace];
  }

  // ---------- what he does now ----------
  // The nearest one he can get at, rather the one he has begun with, and rather one who beats against a door.
  function seek(m, dt) {
    if (m.act > 0 && live(m.prey)) return m.prey;
    if ((m.look = (m.look || 0) - dt) > 0 && live(m.prey)) return m.prey;
    m.look = 0.25;
    let best = null, bd = 1e9;
    for (const v of g.foes) {
      if (!v.siege || !(m.state === "bars" ? g.pressed(v) : indoors(v, 0.4) && !g.pressed(v))) continue;
      const d = gap(v, m) - (v === m.prey ? 1.2 : 0) - (v.siege.prey === m ? 1 : 0) + list.filter((o) => o !== m && o.prey === v).length * 2.5;
      if (d < bd && (m.state !== "bars" || d < 5)) { bd = d; best = v; }
    }
    return (m.prey = best);
  }
  function live1(m, dt) {
    const w = m.tool;
    m.idle += dt;
    m.sore = max(0, m.sore - dt);
    let v = null, go = null, speed = 0, low = 0;
    if (m.state === "out") {
      v = seek(m, dt);
      if (v) [go, speed] = fight(m, v, dt); else m.act = 0;
    } else if (m.state === "bars") {
      const d = gap(m, m.spot);
      if (d > 0.25 && !m.there) { speed = d > 1 ? 3 : 1.4; go = walk(m, m.spot, speed, dt); } else { m.there = true; v = seek(m, dt); if (v) fight(m, v, dt, true); else m.act = 0; }
    } else if (m.state === "back") {
      const to = den(m);
      m.late = (m.late || 0) + dt;
      if (gap(m, to) < 0.7 || m.late > 9) { m.state = "rest"; m.late = 0; if (gap(m, to) > 1.5) { m.x = to.x; m.z = to.z; g.unstick(m); } } else { speed = BACK; go = walk(m, to, speed, dt); }
    } else { low = 0.75; m.hp = min(100, m.hp + HEAL * dt); if (m.hp >= FIT) m.state = "out"; }
    const at = v || (go ? null : m.state === "bars" ? m.spot.look : null), to = at ? atan2(at.x - m.x, at.z - m.z) : go ? atan2(go[0], go[1]) : m.dir;
    m.dir += turned(to - m.dir) * min(1, dt * (v ? 11 : 8));
    m.move += ((go ? min(1, speed / 3.4) : 0) - m.move) * min(1, dt * 10);
    motor(m, g, dt, w.way !== "saw" || !out(m) ? 0 : m.act > 0 || (v && gap(m, v) < 3.4) ? 2 : v ? 1 : 0, max(0.15, 1.1 - gap(m, s) / 15), g.motor !== "off");
    bear(m, dt, { ready: !!v, at: v, act: m.act, crouch: (m.crouch = (m.crouch || 0) + (low - (m.crouch || 0)) * min(1, dt * 5)) });
    if (m.sore) m.rig.torso.rotation.x -= m.sore * 0.8;
    Object.assign(m.o, { x: m.x, z: m.z });
    Object.assign(m.p, { dir: m.dir, phase: m.phase });
    m.g.position.set(m.x, g.world.floor(m.x, m.z), m.z);
    m.g.rotation.y = m.dir;
    g.gauge(m.o, m.hp / 100, m.hp < 99 && m.state !== "rest", 1);
  }
  // Beside the hero, where somebody fits who does not stand in his way. at: the piece of the fence they stand at.
  function spotAt(i, k) {
    const q = LINE[i], [nx, nz] = outward(i), deep = k === "gunsmith" ? 2.6 : 1, all = [];
    for (const u of [0, 0.9, -0.9, 1.8, -1.8, 2.7, -2.7]) { const x = q.x - nx * deep + (q.along ? u : 0), z = q.z - nz * deep + (q.along ? 0 : u); if (!g.world.blocked(x, z, 0.26, "hero") && gap({ x, z }, s) > 1.1 && !list.some((m) => m.spot && gap(m.spot, { x, z }) < 1)) all.push({ x, z, look: { x: x + nx * 3, z: z + nz * 3 } }); }
    return all.sort((a, b) => gap(a, s) - gap(b, s))[0] || null;
  }

  return {
    get list() { return list; },
    // For whom a door opens by itself: for whoever goes through it, and not for who fights before it.
    passes: (p) => !p.guard || p.guard.state === "back" || g.world.inHouse(p.guard.x, p.guard.z),
    // Those somebody of them could go for.
    get out() { return list.filter(out); },
    // The yard has been laid out anew, and those who live in it as well, see life.js.
    enter() { list = []; calm = 0; },
    // n: so many of the dead are in the yard. near: where the fight is, when he comes home in the middle of it.
    fight(n, near = null) {
      // Whoever has just come home with the hero goes on fighting beside him.
      const people = g.people().filter((p) => !p.gone), new1 = people.filter((p) => s.folk[p.k]?.raw).map((p) => p.k), want = [...new1, ...fighters(people.map((p) => p.k).filter((k) => !new1.includes(k)), n - new1.length * 3)], busy = list.filter((m) => m.state !== "bars").length;
      for (const m of [...list]) if (m.state === "bars") release(m);
      if (busy >= want.length) return;
      for (const k of want) { const p = people.find((v) => v.k === k); if (!p.guard) enlist(p, "out", near?.() || p.o); }
    },
    // He strikes at those at the bars: who has his hands free comes and helps. i: the piece of the fence.
    help(i, n) {
      calm = 0;
      if (list.length >= (n > 5 ? 2 : 1)) return;
      const p = g.people().filter((v) => !v.guard && !v.inside && !v.out && !v.seat && !s.folk[v.k]?.raw && AT_BARS.includes(v.k)).sort((a, b) => !!a.duty - !!b.duty || gap(a.o, s) - gap(b.o, s))[0], spot = p && spotAt(i, p.k);
      if (spot) Object.assign(enlist(p, "bars"), { spot, there: false });
    },
    // They strike at him.
    hurt(m, hit) {
      const n = max(1, round(hit * m.tool.hide));
      m.hp -= n;
      m.sore = 0.3;
      const loud = max(0, 1 - gap(m, s) / 15);
      if (loud > 0) { g.play("hurt", 0.6 * loud); g.float(m, "−" + n, "hurt"); g.burst(m.x, 1.2, m.z, [0x7a1512], 3, 0.6, 0.06); }
      if (m.hp < WEARY && m.state === "out") Object.assign(m, { state: "back", act: 0, prey: null, late: 0, think: 0 });
      m.hp = max(1, m.hp);
    },
    step(dt, over) {
      if (over) { for (const m of [...list]) release(m); return; }
      // Nobody strikes at the bars any more: back to work.
      if (list.some((m) => m.state === "bars") && (calm += dt) > 7) for (const m of [...list]) if (m.state === "bars") release(m);
      for (const m of [...list]) live1(m, dt);
    },
  };
}
