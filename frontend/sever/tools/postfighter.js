// A player in a shoot-out with the sentries, made of rules: he plays the real game and has only what a thumb has, the stick and the buttons, and he is late. The same manners as in postduel.js, which plays
// by the rules alone: so both can be laid beside each other. g: the game as a test gets it. See severPostPlay.test.ts.
const { PI, atan2, cos, hypot, max, min, round, sin } = Math, C = cos(0.62), N = sin(0.62), U = (a, b) => a + Math.random() * (b - a);
// An empty field around the middle of the place he is in, and on it nothing but these: [x, z, half its width, half its depth, turn, height, more].
export function field(g, blocks = []) {
  const w = g.world, p = w.place;
  for (const o of [...w.objects]) { w.objects.splice(w.objects.indexOf(o), 1); o.g?.removeFromParent(); }
  for (const q of [...p.W.solids, ...(g.blocks7 || [])]) p.shift(q, 999, 999, 0);
  g.blocks7 = blocks.map(([x, z, hw, hd, turn = 0, h = 0.86, more = {}]) => { const q = { hw, hd, h, tall: h > 1.3, ...more }; p.shift(q, x, z, turn); return q; });
  for (let x = -20; x <= 20; x += 4) for (let z = -20; z <= 20; z += 4) w.parked({ x, z, l: 0 });
}
// A new level would heal him, so he is far from the next one. far, spread: where they stand, in an arc before him, each behind his bags. cover: he has a block before him, towards each of them. away, shoots: see "flees" in
// postduel.js. Returns what it has cost him.
export function shootout(g, { n = 1, manner = "pre", react = [0.35, 0.6], cover = false, far = 7.5, spread = 0.55, long = 60, dt = 1 / 30, hp = null, first = false, roll = false, each = null, turn = 0, blade = false, away = 3, shoots = false } = {}) {
  const { s } = g, alive = s.hp, posts = g.kinds.posts, blocks = [], at = (a, r) => [sin(a + turn) * r, cos(a + turn) * r], arc = (i) => (i - (n - 1) / 2) * spread;
  for (const f of g.foes.splice(0)) f.g.removeFromParent();
  for (let i = 0; i < n; i++) { const a = arc(i); blocks.push([...at(a, far - 0.8), 1.1, 0.24, a + turn, 0.8, { stuff: "sand" }]); if (cover) blocks.push([...at(a, 0.75), 0.8, 0.28, a + turn, 0.86]); }
  field(g, blocks);
  g.kinds.clear();
  Object.assign(s, { x: manner === "flees" ? cos(turn) * away : 0, z: manner === "flees" ? -sin(turn) * away : 0, l: 0, hp: 1e4, food: 90, water: 90, xp: 30000, dead: [] });
  Object.assign(s.count, { "met:sentry": 1, "once:noroll": 1 });
  if (first) for (const k of ["kill:sentry", "once:fire"]) delete s.count[k]; else Object.assign(s.count, { "kill:sentry": 1, "once:fire": 1, "told:loads": 9 });
  g.firing = false; g.stick(0, 0); g.setSneak(false); g.setAuto(false); g.face(turn);
  const list = Array.from({ length: n }, (_, i) => { const a = arc(i), [x, z] = at(a, far), f = g.spawn("sentry", x, z, { guard: true, id: "post" + i, alert: true, keeps: { dir: a + turn + PI, first: false } }); return f; });
  // His life is without end, and what it costs him is counted: who falls in the real game wakes up at home.
  const life = hp ?? alive, walk = (x, z) => { const l = hypot(x, z) || 1; g.stick((x * C - z * N) / l, (x * N + z * C) / l); };
  let t = 0, sees = null, delay = 0, thumb = !["pre", "rhythm", "charge", "hides", "flees"].includes(manner) || shoots, side = Math.random() < 0.5 ? 1 : -1, turnAt = U(1.6, 3.2), goal = null, rolled = -9, hits = 0, lost = 0, mostTwo = 0, soon = 9, since = -9;
  for (; t < long && lost < life && !g.paused; t += dt) {
    const live = list.filter((f) => f.hp > 0);
    if (!live.length) break;
    const fire = live.some((f) => f.do === "burst"), what = fire ? "fire" : "calm";
    if (what !== sees) { sees = what; delay = U(...react); if (what === "fire") since = t; } else delay -= dt;
    if (delay <= 0 && (manner === "pre" || manner === "rhythm")) thumb = sees !== "fire";
    const near = live.reduce((a, f) => (hypot(f.x - s.x, f.z - s.z) < hypot(a.x - s.x, a.z - s.z) ? f : a)), d = max(0.01, hypot(near.x - s.x, near.z - s.z)), ux = (near.x - s.x) / d, uz = (near.z - s.z) / d;
    let go = null;
    if ((turnAt -= dt) < 0) { turnAt = U(1.6, 3.2); side = -side; }
    if (manner === "charge") {
      if (!goal && delay <= 0 && sees === "calm") goal = live.find((f) => f.do === "load" && f.n < 1.1) || null;
      if (goal && goal.hp <= 0) goal = null;
      thumb = false;
      if (goal) {
        const a = atan2(s.x - goal.home.x, s.z - goal.home.z), b = atan2(-goal.home.x, -goal.home.z), sx = goal.x + sin(b + side * 1.55) * 1.6, sz = goal.z + cos(b + side * 1.55) * 1.6, q = hypot(goal.x - s.x, goal.z - s.z), shut = posts.half(goal) < 1, near2 = blade ? 1.5 : 2.6;
        // Around his own block first, then past the end of the bags to the side on which there are none.
        if (shut || q > near2) { const own = cover && hypot(s.x, s.z) < 1.3 && Math.abs(atan2(sin(atan2(s.x, s.z) - b), cos(atan2(s.x, s.z) - b))) < 1.1; go = own || (cover && hypot(s.x, s.z) < 0.9) ? [cos(b) * side, -sin(b) * side] : hypot(sx - s.x, sz - s.z) > 0.35 ? [sx - s.x, sz - s.z] : [goal.x - s.x, goal.z - s.z]; }
        thumb = !shut; void a;
        if (blade && q < 1.9) g.attack();
      }
    } else if (manner === "flees") {
      // The first bullet falls beside him: he runs for the block, and that is all he does.
      if (sees === "fire" && delay <= 0) { thumb = false; goal = near; }
      if (goal && hypot(s.x, s.z) > 0.25) go = [-s.x, -s.z];
      if (since > 0 && t - since > 2) break;
    } else if (!cover && (manner === "strafe" || (manner === "rhythm" && !thumb))) { go = [-uz * side, ux * side]; if (hypot(s.x, s.z) > 6 && go[0] * s.x + go[1] * s.z > 0) { side = -side; turnAt = U(1.6, 3.2); go = [-go[0], -go[1]]; } }
    if (roll && fire && delay <= 0 && t - rolled > 0.7 && (!cover || goal)) { rolled = t; if (!go) go = [-uz * side, ux * side]; walk(...go); g.duck(1e6 + t * 1000); }
    if (go) walk(...go); else g.stick(0, 0);
    g.firing = thumb && !blade;
    g.update(dt); g.animate(dt);
    s.food = s.water = 90;
    if (s.hp < 1e4) { hits++; lost += 1e4 - s.hp; if (fire) soon = min(soon, t - since); } s.hp = 1e4;
    mostTwo = max(mostTwo, live.filter((f) => f.do === "lift" || f.do === "burst").length);
    each?.(t, list);
  }
  g.firing = false; g.stick(0, 0);
  const won = list.every((f) => f.hp <= 0) && lost < life;
  s.hp = life;
  return { won, lost: round(min(life, lost)), sec: +t.toFixed(1), hits, soon, beams: mostTwo, paused: !!g.paused };
}
export function many(g, times, o, before = () => {}) {
  const all = []; for (let i = 0; i < times; i++) { before(i); all.push(shootout(g, o)); }
  const mean = (k) => all.reduce((a, v) => a + +v[k], 0) / times;
  return { won: round(mean("won") * 100), lost: round(mean("lost")), sec: +mean("sec").toFixed(1), hits: +mean("hits").toFixed(1), worst: max(...all.map((v) => v.lost)), clean: round((100 * all.filter((v) => !v.hits).length) / times) };
}
