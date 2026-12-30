// Whoever has been freed: he walks to the path by which they came in and fights beside the hero until both are out.
import { pose } from "./models.js";
import { STEPS } from "./data.js";

const WHEELS = STEPS.findIndex((v) => v.tasks[0].key === "build:bike");
// Past the chapter of the bicycle the hero is well armed: then more of them come, and big ones among them.
export const seasoned = (s) => s.step > WHEELS;
const turned = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const PLOD = 1.25;

// g: what it needs of the game, see game.js. m: the companion himself, as escort() has made him.
export function createAlly(g) {
  const { s } = g;
  let chaseAt = 3;
  // The path that leads out, and the point of the border behind it.
  const gateway = () => ({ x: g.world.start[0], z: g.world.start[1] });
  const brink = () => { const { x, z } = gateway(), far = g.world.edge + 0.9; return Math.abs(x) > Math.abs(z) ? { x: Math.sign(x) * far, z } : { x, z: Math.sign(z || 1) * far }; };
  return {
    gateway,
    brink,
    // They have agreed: from now on he goes, and those who have heard them come.
    go(m, again) {
      s.follow.go = 1;
      chaseAt = again ? 3 : 2;
      m.way = null;
    },
    hurt(m, n) {
      s.follow.hp -= n;
      g.play("hurt");
      g.float(m, "−" + n, "hurt");
      g.burst(m.x, 1.2, m.z, [0x7a1512], 4, 0.6, 0.06);
      if (s.follow.hp > 0) return;
      s.follow.hp = 0;
      m.down = true;
      g.banner("Помогите ему подняться", m.name + " ранен");
    },
    move(m, dt) {
      const to = gateway(), away = Math.hypot(to.x - m.x, to.z - m.z), foes = g.foes, world = g.world;
      m.idle = (m.idle || 0) + dt;
      m.down = s.follow.hp <= 0;
      m.lie = Math.max(0, Math.min(1, (m.lie || 0) + (m.down ? dt : -dt) * 2));
      if (!m.down && g.combat <= 0) s.follow.hp = Math.min(100, s.follow.hp + dt);
      let go = null;
      // Somebody has him by the sleeve: he only gets on step by step.
      const held = foes.some((f) => f.alert && !f.sleep && !f.spec.timid && Math.hypot(f.x - m.x, f.z - m.z) < 1.5), speed = held ? PLOD * 0.5 : PLOD;
      if (s.follow.go && !m.down && away > 1.3) {
        m.there = false;
        if ((m.think -= dt) < 0) { m.think = 0.7; m.way = world.path(m, to); }
        while (m.way?.length && Math.hypot(m.way[0].x - m.x, m.way[0].z - m.z) < 0.35) m.way.shift();
        const n = m.way?.[0] || to, l = Math.max(0.01, Math.hypot(n.x - m.x, n.z - m.z)), x = m.x, z = m.z;
        go = [(n.x - m.x) / l, (n.z - m.z) / l];
        m.dir += turned(Math.atan2(go[0], go[1]) - m.dir) * Math.min(1, dt * 7);
        g.slide(m, go[0] * speed * dt, go[1] * speed * dt, 0.24, "hero");
        world.place?.step(m);
        m.phase += dt * speed * 2.6;
        // Hopelessly stuck: a step further on, out of whatever holds him.
        m.still = Math.hypot(m.x - x, m.z - z) < speed * dt * 0.15 ? m.still + dt : 0;
        if (m.still > 1.5) { m.still = 0; m.x = n.x; m.z = n.z; g.unstick(m); }
      } else if (s.follow.go && !m.down && !m.there) { m.there = true; g.float(m, "Я у тропы, сюда!", "good"); }
      if (!go && !m.down) m.dir += turned(Math.atan2(s.x - m.x, s.z - m.z) - m.dir) * Math.min(1, dt * 4);
      m.move += ((go ? Math.min(1, speed / 3) : 0) - m.move) * Math.min(1, dt * 10);
      Object.assign(s.follow, { x: +m.x.toFixed(2), z: +m.z.toFixed(2) });
      pose(m.rig, { phase: m.phase, move: m.move, idle: m.idle, crouch: 0 });
      m.g.position.set(m.x, m.lie * 0.17 + g.foot(m), m.z);
      m.g.rotation.set(-m.lie * 1.5, m.dir, 0, "YXZ");
    },
    // They have heard everything: packs come for the two of them until they are out. How many are still on their way is
    // remembered in s.follow.left.
    waves(m, dt) {
      if (!s.zone || !s.follow.go || !(s.follow.left > 0) || (chaseAt -= dt) > 0) return;
      chaseAt = 3.6 + Math.random() * 1.6;
      if (g.foes.filter((f) => f.alert && !f.spec.timid && Math.hypot(f.x - m.x, f.z - m.z) < 14).length > 6) return;
      const n = Math.min(s.follow.left, 3 + Math.floor(Math.random() * 2));
      s.follow.left -= n;
      g.ambush(m, n, s.zone > 1 || seasoned(s));
    },
  };
}
