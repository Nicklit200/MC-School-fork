// Roads that have to be run on foot, seen through the eyes of the hero: numbers, progress and rules.
// The picture lives in fog.js, everything here works without a screen.

// How a run on foot feels. Metres and seconds.
export const RUN = {
  speed: 5, side: 3.6, strafe: 4, ease: 0.1,
  appear: 15, clear: 12, grab: 6, touch: 0.8, walk: 1.3, room: 1.6,
  mercy: 1, range: 12, rate: 0.35, step: 1 / 60,
  // How long a zombie holds the hero before it bites. Enough time to draw the knife, if there is one.
  hold: 1.4,
  // Between two bandages.
  salve: 1.2,
};
// What a bite takes, before the armour. The hero has the same health here as everywhere else.
export const BITE = { sprinter: 38, patient: 40, walker: 44, citizen: 44, farmer: 44, medic: 50, cop: 50, soldier: 56, heavy: 58 };
// `at` counts from the near end. from: middle walks to the middle of the road, right and left cut the
// hero off from that side, hunt comes for him from either side. A road back is the same road.
// after: the road that has to be free before this one opens. In the beginning only the forest can be reached.
export const ROADS = {
  // The first one of the game: over the field to the edge of the pines.
  bor: {
    id: "bor", from: 0, to: 1, by: "foot", length: 150, link: "Сосновый бор связан с домом.",
    groups: [
      { id: "fence", name: "Изгородь", at: 35, n: 3, from: "middle", look: ["citizen", "walker", "farmer"] },
      { id: "hay", name: "Сено", at: 65, n: 3, from: "right", look: ["farmer", "citizen", "walker"] },
      { id: "logs", name: "Бурелом", at: 95, n: 3, from: "left", look: ["walker", "citizen", "walker"] },
      { id: "tower", name: "Вышка", at: 125, n: 3, from: "hunt", look: ["walker", "farmer", "citizen"] },
    ],
  },
  farm: {
    id: "farm", from: 0, to: 4, by: "cycle", after: "quarry", length: 150, link: "Ферма связана с домом.",
    groups: [
      { id: "fence", name: "Изгородь", at: 35, n: 3, from: "middle", look: ["citizen", "farmer", "walker"] },
      { id: "hay", name: "Сено", at: 65, n: 3, from: "right", look: ["farmer", "farmer", "citizen"] },
      { id: "tree", name: "Дерево", at: 95, n: 3, from: "left", look: ["farmer", "walker", "citizen"] },
      { id: "cart", name: "Телега", at: 125, n: 3, from: "hunt", look: ["farmer", "citizen", "farmer"] },
    ],
  },
  quarry: {
    id: "quarry", from: 0, to: 2, by: "foot", after: "bor", length: 170, link: "Карьер связан с домом.",
    groups: [
      { id: "rocks", name: "Валуны", at: 38, n: 3, from: "left", look: ["walker", "citizen", "walker"] },
      { id: "poles", name: "Столбы", at: 72, n: 3, from: "right", look: ["citizen", "walker", "farmer"] },
      { id: "digger", name: "Экскаватор", at: 107, n: 3, from: "hunt", look: ["heavy", "walker", "citizen"] },
      { id: "belt", name: "Конвейер", at: 142, n: 3, from: "hunt", look: ["walker", "heavy", "walker"] },
    ],
  },
  depot: {
    id: "depot", from: 1, to: 3, by: "cycle", after: "bor", length: 180, link: "Депо связано с бором.",
    groups: [
      { id: "timber", name: "Лесовоз", at: 40, n: 3, from: "right", look: ["walker", "farmer", "citizen"] },
      { id: "bar", name: "Шлагбаум", at: 77, n: 3, from: "left", look: ["cop", "walker", "citizen"] },
      { id: "boxes", name: "Контейнеры", at: 115, n: 4, from: "hunt", look: ["walker", "heavy", "citizen", "walker"] },
      { id: "crane", name: "Кран", at: 152, n: 3, from: "hunt", look: ["heavy", "walker", "cop"] },
    ],
  },
  hospital: {
    id: "hospital", from: 0, to: 6, by: "cycle", after: "farm", length: 190, link: "Больница связана с домом.",
    groups: [
      { id: "ambulance", name: "Скорая", at: 42, n: 3, from: "right", look: ["medic", "patient", "citizen"] },
      { id: "stop", name: "Остановка", at: 82, n: 4, from: "hunt", look: ["citizen", "patient", "citizen", "sprinter"] },
      { id: "post", name: "Блокпост", at: 122, n: 4, from: "left", look: ["soldier", "medic", "soldier", "patient"] },
      { id: "tents", name: "Палатки", at: 162, n: 4, from: "hunt", look: ["patient", "medic", "patient", "soldier"] },
    ],
  },
  town: {
    id: "town", from: 6, to: 5, by: "cycle", after: "hospital", length: 200, link: "Городок связан с больницей.",
    groups: [
      { id: "crash", name: "Авария", at: 45, n: 4, from: "left", look: ["citizen", "sprinter", "citizen", "cop"] },
      { id: "board", name: "Щит", at: 87, n: 4, from: "hunt", look: ["citizen", "walker", "sprinter", "citizen"] },
      { id: "bus", name: "Автобус", at: 130, n: 4, from: "right", look: ["citizen", "sprinter", "citizen", "walker"] },
      { id: "wall", name: "Баррикада", at: 172, n: 4, from: "hunt", look: ["cop", "citizen", "cop", "sprinter"] },
    ],
  },
  // The next one. Nobody walks that far.
  air: { id: "air", from: 4, to: null, by: "bike", length: 900, groups: [], name: "Старый аэродром", needs: ["Мотоцикл", "Его соберёт механик, когда вы его найдёте"] },
};
// The roads that have to be run, whatever he runs them on.
export const isRun = (road) => road.by === "foot" || road.by === "cycle";
export const foesOf = (g) => Array.from({ length: g.n }, (_, i) => g.id + (i + 1));
// The way from one place to another. All places hang together in one net, and roads that are free cost nothing.
// If a dangerous one is on the way it has to be run: `back` tells from which end, `stop` where he comes out,
// that is as far as nothing else is in the way. `free` counts the roads he has cleared and can simply walk.
export function trip(s, a, b) {
  const roads = Object.values(ROADS).filter(isRun), links = roads.map((road) => ({ p: road.from, q: road.to, w: isClear(s, road) ? 0 : 1, road }));
  const best = new Map([[a, { n: 0, way: [] }]]), open = [a];
  while (open.length) {
    open.sort((x, y) => best.get(x).n - best.get(y).n);
    const at = open.shift(), { n, way } = best.get(at);
    for (const l of links) {
      const to = l.p === at ? l.q : l.q === at ? l.p : null;
      if (to === null || (best.get(to)?.n ?? 1e9) <= n + l.w) continue;
      best.set(to, { n: n + l.w, way: [...way, { ...l, to }] });
      open.push(to);
    }
  }
  const way = best.get(b)?.way || [], i = way.findIndex((l) => l.w), free = way.filter((l) => l.road && !l.w).length;
  if (i < 0) return { road: null, back: false, stop: b, free };
  let stop = way[i].to;
  for (const l of way.slice(i + 1)) { if (l.w) break; stop = l.to; }
  return { road: way[i].road, back: way[i].to === way[i].road.from, stop, free };
}

// What the player has done on a road. Unknown or damaged entries are dropped, new groups join by themselves.
export function progressOf(s, road) {
  const fine = (v) => (v && typeof v === "object" && !Array.isArray(v) ? v : {}), all = (s.roads = fine(s.roads)), p = (all[road.id] = fine(all[road.id])), known = new Set(road.groups.flatMap(foesOf));
  p.v = 1;
  const list = (v) => (Array.isArray(v) ? v : []);
  p.dead = [...new Set(list(p.dead).filter((id) => known.has(id)))];
  if (!p.queue || typeof p.queue !== "object") p.queue = {};
  for (const g of road.groups) {
    const ids = foesOf(g), old = list(p.queue[g.id]).filter((id) => ids.includes(id));
    p.queue[g.id] = [...new Set([...old, ...ids])].filter((id) => !p.dead.includes(id));
  }
  return p;
}
export const left = (s, road) => { const p = progressOf(s, road); return road.groups.map((g) => p.queue[g.id].length); };
export const total = (road) => road.groups.reduce((a, g) => a + g.n, 0);
export const isClear = (s, road) => left(s, road).every((n) => !n);
// The road that still keeps a place closed, or null. Home is always open.
export function lockOf(s, place) {
  const road = Object.values(ROADS).find((r) => isRun(r) && r.to === place), key = road?.after && ROADS[road.after];
  // Who has cleared a road before this rule came keeps it.
  return key && !isClear(s, key) && !isClear(s, road) ? key : null;
}
// The same for a place far out: the first road on the way there that he can do something about now.
export function firstLock(s, place) {
  let lock = lockOf(s, place);
  while (lock && lockOf(s, lock.to)) lock = lockOf(s, lock.to);
  return lock;
}
// What opens as soon as this road is free.
export const opensWith = (road) => Object.values(ROADS).filter((r) => isRun(r) && r.after === road.id).map((r) => r.to);

// How far from the middle a hunter comes out of the fog.
const HUNT = 2.7;
// Numbers that look random and are the same for the same run.
const dice = (seed) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

// A new attempt. One living zombie of every group comes out on the road, the first of its queue.
// Bare hands do nothing. A knife is good for one grip, then it is gone.
// hp, max, armor: the hero as he is. rise: he gets up once after a deadly bite. quick: how fast he steps aside.
// aim: tells how sure a shot is, out of a hundred, for a distance as a part of what he can see. Without it every shot hits. rate: seconds
// between two shots. calm: after so many seconds without a shot the next one always hits.
export function startRun(s, road, back = false, seed = 1, { knife = false, hp = 100, max = 100, armor = 0, rise = false, quick = 1, aim = null, rate = 0, calm = 0 } = {}) {
  const p = progressOf(s, road), rand = dice(seed), foes = [];
  for (const g of back ? [...road.groups].reverse() : road.groups) {
    const id = p.queue[g.id][0];
    if (!id) continue;
    // The one who only walks to the middle is there to learn on. Once the farm is known he hunts like the last one.
    const from = g.from === "middle" && p.been ? "hunt" : g.from;
    // Right and left are seen by somebody who runs to the far end.
    const flip = back ? -1 : 1, side = from === "right" ? flip : from === "left" ? -flip : rand() < 0.5 ? -1 : 1;
    foes.push({ id, group: g.id, from, side, z: back ? road.length - g.at : g.at, x: side * (from === "middle" ? 1.7 : from === "hunt" ? HUNT : 4.5), aim: from === "middle" ? 0 : null, state: "hidden", hit: false, look: g.look?.[(+id.slice(g.id.length) || 1) - 1] || "walker" });
  }
  return { id: "run" + seed, road: road.id, back, m: 0, x: 0, vx: 0, hp: Math.max(1, Math.min(max, hp)), max, armor, rise, quick, mercy: 0, balm: 0, t: 0, wait: 0, shots: 0, aim, rate: rate || RUN.rate, calm, last: -1e3, luck: dice(seed ^ 0x5bd1e995), knife: knife ? 1 : 0, held: null, foes, killed: [], state: "run" };
}

// Is there always a gap wide enough that he can still reach? Tells whether a meeting is fair.
export function fair(x, foes, time) {
  const free = [[-RUN.side, RUN.side]];
  for (const f of foes) for (let i = free.length; i--;) { const [a, b] = free[i], l = f.x - RUN.touch, r = f.x + RUN.touch; if (r <= a || l >= b) continue; free.splice(i, 1, ...[[a, Math.min(b, l)], [Math.max(a, r), b]].filter(([p, q]) => q > p)); }
  const reach = Math.max(0, time - RUN.ease) * RUN.strafe;
  // The hero is a point here, his width is part of `touch`: a corridor of `room` leaves this much for the point.
  return free.some(([a, b]) => b - a >= Math.min(RUN.room, 2 * RUN.side) - RUN.touch && (x >= a && x <= b ? 0 : Math.min(Math.abs(a - x), Math.abs(b - x))) <= reach);
}

const say = (run, list, t, f) => list.push({ t, id: f?.id, side: f ? Math.sign(f.x - run.x) || 1 : 0 });
// One step of the clock. input: dir -1, 0 or 1, shoot with the id of a zombie, stab while one of them
// holds the hero, heal with what a bandage gives. Returns what happened.
export function stepRun(run, { dir = 0, shoot = null, armed = 0, stab = false, heal = 0 } = {}, dt = RUN.step) {
  const out = [];
  if (run.state !== "run") return out;
  run.t += dt;
  // In his grip nothing else moves: the knife, or a bite.
  if (run.held) {
    const f = run.foes.find((o) => o.id === run.held.id);
    if (stab && run.knife) { run.knife = 0; f.state = "down"; run.killed.push(f.id); say(run, out, "stab", f); }
    else if ((run.held.t += dt) >= RUN.hold) bite(run, out, f);
    else return out;
    run.held = null;
    run.mercy = RUN.mercy;
    if (run.hp <= 0) { run.state = "lost"; say(run, out, "lost"); }
    return out;
  }
  run.wait -= dt;
  run.mercy -= dt;
  run.balm -= dt;
  if (heal && run.hp < run.max && run.balm <= 0) { run.hp = Math.min(run.max, run.hp + heal); run.balm = RUN.salve; say(run, out, "heal"); }
  // One accepted shot is one shot less in the gun. A hit is one zombie, and whoever was missed just keeps coming.
  if (shoot && armed > 0 && run.wait <= 1e-9) {
    const f = run.foes.find((o) => o.id === shoot);
    if (f && canShoot(run, f)) {
      const luck = run.luck() * 100, hit = !run.aim || (run.calm > 0 && run.t - run.last >= run.calm) || luck < run.aim((f.z - run.m) / RUN.appear);
      run.wait = run.rate;
      run.last = run.t;
      run.shots++;
      if (hit) { f.state = "down"; run.killed.push(f.id); }
      say(run, out, hit ? "shot" : "miss", f);
    }
  }
  // Sideways: a short push, then steady. The edge of the road stops him.
  const want = dir * RUN.strafe * run.quick, most = ((RUN.strafe * run.quick) / RUN.ease) * dt, x0 = run.x, m0 = run.m;
  run.vx += Math.max(-most, Math.min(most, want - run.vx));
  run.x += run.vx * dt;
  if (Math.abs(run.x) > RUN.side) { run.x = Math.sign(run.x) * RUN.side; run.vx = 0; }
  run.m += RUN.speed * dt;
  for (const f of run.foes) {
    if (f.state === "down" || f.state === "past") continue;
    const away = f.z - run.m, fx = f.x;
    if (away < -RUN.touch) { f.state = "past"; say(run, out, "past", f); continue; }
    if (f.state === "hidden" && away <= RUN.appear) {
      f.state = "seen";
      // Whoever hugs the edge finds the hunter on his side: one finger held down all the way is no way through.
      if (f.from === "hunt" && Math.abs(run.x) > 3) { f.side = Math.sign(run.x); f.x = f.side * HUNT; }
      say(run, out, "seen", f);
    }
    if (f.state === "hidden") continue;
    if (f.state === "seen") {
      if (f.from !== "middle") f.aim = run.x;
      if (away <= RUN.grab) { f.state = "grab"; f.aim ??= run.x; say(run, out, "grab", f); }
    }
    f.x += Math.max(-RUN.walk * dt, Math.min(RUN.walk * dt, f.aim - f.x));
    // The whole stretch of this step counts, so nobody runs through a zombie between two pictures.
    if (!f.hit && gap(x0 - fx, f.z - m0, run.x - f.x, f.z - run.m) <= RUN.touch) {
      f.hit = true;
      if (run.mercy > 0) continue;
      if (run.knife) { run.held = { id: f.id, t: 0 }; run.vx = 0; say(run, out, "held", f); return out; }
      bite(run, out, f);
      run.mercy = RUN.mercy;
    }
  }
  if (run.hp <= 0) { run.state = "lost"; say(run, out, "lost"); }
  else if (run.m >= ROADS[run.road].length) { run.m = ROADS[run.road].length; run.state = "done"; say(run, out, "done"); }
  return out;
}
function bite(run, out, f) {
  const n = Math.max(1, Math.round((BITE[f.look] || BITE.walker) * (1 - run.armor / 100)));
  run.hp = Math.max(0, run.hp - n);
  say(run, out, "hurt", f);
  out.at(-1).n = n;
  if (!run.hp && run.rise) { run.rise = false; run.hp = Math.round(run.max / 2); say(run, out, "rise"); }
}
// The shortest way of the origin to the straight line between two points.
function gap(ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az, l = dx * dx + dz * dz, t = l ? Math.max(0, Math.min(1, -(ax * dx + az * dz) / l)) : 0;
  return Math.hypot(ax + dx * t, az + dz * t);
}
export const canShoot = (run, f) => (f.state === "seen" || f.state === "grab") && f.z - run.m > 0 && f.z - run.m <= RUN.range;

// The end of an attempt. Only a run to the far end counts, and it counts once.
export function finishRun(s, run) {
  const road = ROADS[run.road], p = progressOf(s, road);
  if (p.last?.id === run.id) return p.last;
  if (run.state !== "done") return null;
  const before = isClear(s, road);
  p.dead = [...new Set([...p.dead, ...run.killed])];
  // Whoever was left standing goes to the end of the queue, somebody else comes next time.
  for (const f of run.foes) { const q = p.queue[f.group]; if (q[0] === f.id) q.push(q.shift()); }
  progressOf(s, road);
  p.been = true;
  p.last = { id: run.id, killed: run.killed.length, left: left(s, road), freed: !before && isClear(s, road) };
  return p.last;
}
