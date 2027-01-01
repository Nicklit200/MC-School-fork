// A player who fights, made of rules, for the tests and for measuring how hard a fight is: how long he needs from the first sign of a blow
// to his step back, how often he does not see it at all, and what he holds. He plays the real game and has only what a thumb has: the
// stick, the buttons, and what is in the picture. g: the game as a test gets it. See severFight.test.ts.
import { flank, heavy, reach } from "../blows.js";

const { hypot, atan2, sin, cos, min, max, round } = Math, COS = cos(0.62), SIN = sin(0.62);
// react: seconds between seeing and doing, miss: how often he does not see it. sly: he comes crouched and from behind. roll: he rolls.
export const MANNERS = {
  stands: {},
  back: { react: 0.25, miss: 0.04 },
  clumsy: { react: 0.42, miss: 0.35 },
  sly: { react: 0.25, miss: 0.04, sly: true },
  rolls: { react: 0.3, miss: 0.04, roll: true },
};
const sign = (f) => f.aim > 0 || (f.act > 0 && f.act < 0.5), gap = (a, b) => hypot(a.x - b.x, a.z - b.z);

// One fight. kinds: who comes. gear: what he has, hand: what he strikes with, gun: what he shoots with. from: how far away they are when it
// begins. Returns { won, lost: what it has cost him, out of a hundred that he has, blows: how often he struck or fired, sec, kills }.
export function fight(g, { kinds, hand = null, gun = null, manner = "back", far = 5.5, aware = manner !== "sly", long = 60, dt = 1 / 30, roll = null, each = null, life = 100 }) {
  const { s } = g, how = MANNERS[manner], key = (type, code) => window.dispatchEvent(new KeyboardEvent(type, { code }));
  // Where the stick has to go so that he walks this way. Out there the room has an end: the further he is from where it began, the more
  // he goes around instead of back.
  const ROOM = 9, walk = (x, z) => {
    const o = hypot(s.x, s.z), q = hypot(x, z) || 1, out = (x * s.x + z * s.z) / (q * (o || 1));
    if (o > ROOM * 0.6 && out > 0) { const k = min(1, (o - ROOM * 0.6) / (ROOM * 0.4)), side = x * s.z - z * s.x > 0 ? 1 : -1; x = (x / q) * (1 - k) + (side * s.z * k) / o - (s.x / o) * k * 0.4; z = (z / q) * (1 - k) - (side * s.x * k) / o - (s.z / o) * k * 0.4; }
    const l = hypot(x, z) || 1;
    g.stick((x * COS - z * SIN) / l, (x * SIN + z * COS) / l);
  }, stop = () => g.stick(0, 0);
  for (const f of g.foes.splice(0)) f.g.removeFromParent();
  Object.assign(s, { x: 0, z: 0, l: 0, hp: 1e4, food: 90, water: 90, buff: null, xp: 0, dead: [] });
  s.gear.weapon = hand && { k: hand, n: 1, w: 1e5 };
  s.gear.gun = gun && { k: gun, n: 1, w: 1e5 };
  g.setSneak(!!how.sly);
  g.setAuto(false);
  stop();
  g.changed();
  kinds.forEach((k, i) => {
    const a = (i - (kinds.length - 1) / 2) * 0.5, d = far + i * 0.5, f = g.spawn(k, sin(a) * d, cos(a) * d, { alert: aware, guard: true });
    f.dir = aware ? a + Math.PI : a * 0.6;
  });
  const all = [...g.foes], seen = new Map();
  let t = 0, lost = 0, blows = 0, had = s.hp, swung = 0, w = s.gear.weapon?.w ?? 0, shots = s.gear.gun?.w ?? 0;
  const reachOf = { ...(hand ? g.items[hand] : { reach: 1.45, rate: 0.5 }) };
  if (manner === "stands" && !gun) key("keydown", "Space");
  for (; t < long && lost < life; t += dt) {
    const live = g.foes.filter((f) => all.includes(f) && f.hp > 0);
    if (!live.length) break;
    const near = live.reduce((a, f) => (gap(f, s) < gap(a, s) ? f : a)), d = gap(near, s), calm = live.every((f) => !f.alert);
    // What he has seen: everybody who is taking aim at him, and since when. A heavy one lifts his arms for long: whoever runs away at once
    // only makes him come after, so he waits until the blow has begun.
    for (const f of live) { if (!sign(f)) seen.delete(f); else if (!seen.has(f)) seen.set(f, { t, blind: Math.random() < (how.miss ?? 1), after: (how.react || 0) * (0.8 + Math.random() * 0.4) + (heavy(f) ? 0.3 : 0) }); }
    const now = live.filter((f) => { const v = seen.get(f); return v && !v.blind && t - v.t >= v.after && gap(f, s) < reach(f.spec) + 2.2; });
    if (gun) g.firing = true;
    if (manner === "stands") { /* He stands there. */ }
    else if (how.sly && calm) {
      // Behind the nearest one, in an arc that keeps out of his eyes, and then right up to him.
      g.setSneak(true);
      const r = reachOf.reach + near.spec.size * 0.45 - 0.12;
      if (flank(near, s) && d < r) { stop(); g.attack(); }
      else {
        const back = { x: near.x - sin(near.dir) * 1.2, z: near.z - cos(near.dir) * 1.2 }, side = atan2(sin(atan2(s.x - near.x, s.z - near.z) - near.dir), cos(atan2(s.x - near.x, s.z - near.z) - near.dir));
        if (Math.abs(side) > 2 || d > 6) walk(back.x - s.x, back.z - s.z);
        else { const a = atan2(s.x - near.x, s.z - near.z) + (side > 0 ? 0.5 : -0.5), q = max(3.4, d); walk(near.x + sin(a) * q - s.x, near.z + cos(a) * q - s.z); }
      }
    } else {
      if (how.sly) g.setSneak(false);
      // Away from whoever takes aim, and not into the arms of the others.
      let x = 0, z = 0;
      for (const f of live) { const q = gap(f, s) || 0.1, k = now.includes(f) ? 3 : q < 3.4 ? 0.8 : 0; x += ((s.x - f.x) / q) * (k / q); z += ((s.z - f.z) / q) * (k / q); }
      const r = reachOf.reach + near.spec.size * 0.45 - 0.15, rest = live.filter((f) => f !== near && f.alert && gap(f, s) < 6);
      if (now.length) { walk(x, z); if (how.roll) roll?.(); }
      else if (gun) { if (d < 3.6) walk(x, z); else stop(); }
      // His moment: nobody near him takes aim.
      else if (d < r && !live.some((f) => seen.has(f) && !seen.get(f).blind && gap(f, s) < reach(f.spec) + 1)) { stop(); g.attack(); }
      // With several of them he goes for the nearest one from that side on which the others are not.
      else if (d > r * 0.94 && rest.length) { const u = near.x - rest.reduce((v, f) => v + f.x, 0) / rest.length, v = near.z - rest.reduce((v, f) => v + f.z, 0) / rest.length, q = hypot(u, v) || 1; walk(near.x + (u / q) * r * 0.8 - s.x, near.z + (v / q) * r * 0.8 - s.z); }
      else if (d > r * 0.94) walk(near.x - s.x, near.z - s.z);
      else stop();
    }
    g.update(dt);
    each?.(t, live);
    // His life is without end, and what it has cost him is counted. He learns nothing either: a new level would heal him.
    if (s.hp < had) lost += had - s.hp;
    s.hp = had = 1e4;
    s.food = s.water = 90;
    s.xp = 0;
    if (g.paused) throw new Error("The game stands still: " + (g.panel.mode || "nobody knows why"));
    const w2 = s.gear.weapon?.w ?? 0, g2 = s.gear.gun?.w ?? 0;
    if (w2 < w || g2 < shots) blows++;
    w = w2; shots = g2;
    swung++;
  }
  key("keyup", "Space");
  g.firing = false;
  stop();
  const left = g.foes.filter((f) => all.includes(f)).length, kills = all.length - left;
  for (const f of g.foes.splice(0)) f.g.removeFromParent();
  return { won: !left && lost < life, lost: min(life, lost), blows, sec: +t.toFixed(1), kills };
}
// Many of them, and the mean. n: how many.
export function measure(g, n, o) {
  const all = Array.from({ length: n }, () => fight(g, o)), mean = (k) => all.reduce((a, v) => a + v[k], 0) / n;
  return { won: round((100 * all.filter((v) => v.won).length) / n), lost: round(mean("lost")), blows: +mean("blows").toFixed(1), sec: +mean("sec").toFixed(1), kills: +mean("kills").toFixed(1) };
}
