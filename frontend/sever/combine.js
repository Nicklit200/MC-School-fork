// The combine on the farm. Somebody sits in it and works at the starter, and as long as that takes the hero has to keep them
// away from it. First the numbers and the rules, without a picture, so that the list of tasks and the tests can ask as well.
// Then what goes on there in the game. How it looks: cab.js.
import { inView } from "./lurk.js";

const P = Math.PI, { min, max, hypot, sin, cos, sqrt, abs, random } = Math, clamp = (v, a, b) => max(a, min(b, v)), ease = (u) => { const v = clamp(u, 0, 1); return v * v * (3 - 2 * v); };

// Where it stands in the wheat, how far it drives, up to where the wheat grows before it, and where a bale lies in its way.
// It looks along +x. In the measures of the farm.
export const LANE = { from: -25.2, z: -23.1, far: 12.3, wheat: -14.9, bale: -13.8 };
// What of it stands in the way, seen from its middle: how far ahead, how far to its right, half as long, half as wide. true:
// nobody looks or shoots over it. Between the ladder and the header there is no corner in which somebody could be caught.
export const HULL = [[-0.65, 0, 2.4, 0.98, true], [0.42, 0, 0.72, 1.34], [1.8, 0, 0.7, 1], [1.82, 1.25, 0.6, 0.3], [3.2, 0, 0.78, 1.98]];
// Where they beat against it, and what they turn to: three on each side, two at its rear, two before the reel.
export const POSTS = [[-1.5, 1.4, P], [1.5, 1.98, P], [-3.48, 0.38, P / 2], [4.42, 0.9, -P / 2], [-0.65, 1.4, P], [1.75, -1.36, 0], [-3.48, -0.4, P / 2], [4.42, -0.95, -P / 2], [-1.5, -1.4, 0], [-0.65, -1.4, 0]];
// How far around it nothing stands any more, for whoever has to be out of its way.
const SIDE = 2.42, NOSE = 4.1;

// ---------- the rules ----------
// So many seconds of quiet work it takes, in three parts. While somebody beats against it nothing goes on. From so many of
// them on it runs back, so much slower, and never behind the last cough.
export const WORK = 40, PARTS = 3, CROWDED = 3, BACK = 0.4;
export const part = (s) => clamp(+s.open?.cab || 0, 0, 1);
export const third = (p) => min(PARTS - 1, Math.floor(p * PARTS + 1e-6));
export const work = (p, beat, dt) => (beat >= CROWDED ? max(third(p) / PARTS, p - (dt / WORK) * BACK) : beat ? p : min(1, p + dt / WORK));

// Who comes. The first ones are there already, then they come in three pushes, from other sides each time. go: they are after
// the noise in the combine and see the hero only when he is upon them. hunt: they are after him.
const F = "farmer", S = "sprinter", H = "heavy";
export const CROWD = [
  { go: [F, F, F, F], hunt: [] },
  { go: [F, F, S], hunt: [F, F, S], from: ["south", "south", "west"] },
  { go: [F, F, F, S], hunt: [F, F, S, S], from: ["orchard", "north"] },
  { go: [F, H, H, F], hunt: [F, F, F, S, S], from: ["west", "orchard", "south", "north"] },
];
// So many stand in its way when it drives at last. They are worth less: it is not he who gets them.
export const MOWN = 9, CHEAP = { xp: 6, loot: { cloth: 0.3, nails: 0.2, apple: [1, 1, 0.2] } };
const id = (n, i) => "cab:" + n + ":" + i;
// Everybody has a name of his own: whoever has fallen on this trip stays away, also after a new start of the page.
export const gang = (s, n) => { const { go, hunt } = CROWD[n]; return [...go.map((kind) => ({ kind, go: true })), ...hunt.map((kind) => ({ kind, go: false }))].map((q, i) => ({ ...q, id: id(n, i) })).filter((q) => !s.dead.includes(q.id)); };
// Those who are there when he comes, seen from its middle. again: it has done its work, only a few of them are left.
export const crowd = (s, again) => (again ? [[1.2, 4.6], [-5.4, 1.6], [-4.8, -2.4]].map(([x, z], i) => ({ id: "again:" + i, kind: F, x, z })) : gang(s, 0).map((q, i) => ({ id: q.id, kind: q.kind, x: POSTS[i][0], z: POSTS[i][1] })));

// How near he has to be for the man to see him, and from where he is heard calling. AWAY: farther than that nobody works.
export const NEAR = 7.6, HAIL = 20, AWAY = 24;
// How far one sees who is after the combine, how fast they all come, how fast somebody creeps through the wheat, and how
// much harder they strike than somebody who strolls about on a farm: the noise has made them wild.
const BLIND = 1.6, DAZED = 0, HURRY = 3.1, RUSH = 1.25, CREEP = 2.9, FURY = 1.18;
// Its last way: seconds from the first stroke of the engine until it moves, how fast it gets, and how fast that comes.
const ROAR = 2.5, TOP = 3.7, PULL = 2.5;

// ---------- in the game ----------
// g: what it needs of the game, see helpers in game.js.
export function createCombine(g) {
  const { s } = g, bar = document.createElement("div");
  // den: who asks, o: the combine, site: its picture, w: the words. v: how it stands with it, or nothing when it is over.
  let den = null, o = null, site = null, w = null, v = null, fog = null, chaff = null, flown = [], stirred = 0, hay = null;
  bar.id = "crank";
  bar.hidden = true;
  bar.innerHTML = "<em></em><i></i><b></b><b></b>";
  g.host.append(bar);
  const here = ([x, z, look]) => ({ x: o.x + x, z: o.z + z, look, l: 0 }), gap = (a, b) => hypot(a.x - b.x, a.z - b.z), crew = () => g.foes.filter((f) => f.cab), turned = (a) => Math.atan2(sin(a), cos(a));
  // How far the hero is from it: from its middle axis, so that it does not matter at which end he stands.
  const far = () => hypot(max(0, abs(s.x - o.x - 0.4) - 2.6), s.z - o.z), loud = () => clamp(1.12 - far() / 30, 0.22, 1), aside = () => clamp(((s.x - o.x) * -0.81 + (s.z - o.z) * 0.58) / 14, -0.7, 0.7);
  const play = (name, k = 1) => g.play(name, k * loud(), 0, aside()), say = (text) => den.say(text);
  // Smoke out of its pipe, straw out of its rear, both in the measures of the farm.
  const smoke = (hex, more) => fog?.add(o.x + site.pipe[0], site.pipe[1], o.z + site.pipe[2], hex, more);

  // ---------- who comes, and from where ----------
  const side = {
    south: [-28.3, -19.4, -19.2, -14.6], north: [-27.4, -16, -28.5, -26.7], west: [-28.6, -26.8, -28.3, -17], orchard: [-12.4, -7.6, -28.4, -18.2],
    // For its last way: before its nose, and beyond the wheat.
    ahead: [-19.8, -15.2, -24.7, -21.5], beyond: [-14.4, -9.8, -25.4, -20.8],
  };
  // A free place on that side: in the wheat, where nobody sees him, or among the trees, out of the picture if that is possible.
  function spot(from) {
    const [x0, x1, z0, z1] = side[from], wood = from === "orchard" || from === "beyond", last = from === "ahead" || from === "beyond", list = [];
    for (let i = 0; i < 60; i++) {
      const p = { x: x0 + random() * (x1 - x0), z: z0 + random() * (z1 - z0) }, d = gap(p, s);
      if ((!wood && !site.wheat(p.x, p.z)) || d < (last ? 3 : 6) || g.world.blocked(p.x, p.z, 0.35, null, 0) || g.foes.some((f) => gap(f, p) < 1.1)) continue;
      list.push({ ...p, worth: random() * 2 + (wood && inView(p.x - s.x, p.z - s.z, innerWidth / innerHeight) ? 6 : 0) + (last ? 0 : abs(d - 9) * 0.4) });
    }
    return list.sort((a, b) => a.worth - b.worth)[0] || null;
  }
  // He goes for the combine, or for the hero.
  function enlist(f, go, sight = BLIND) {
    Object.assign(f, { cab: true, go, plain: f.spec, fist: 0.2 + random() * 0.6, blows: 3 + Math.floor(random() * 3), deaf: go, fury: FURY });
    if (go) f.spec = { ...f.spec, sight };
    seat(f);
  }
  // The nearest place at its hull that nobody has taken.
  function seat(f) {
    const taken = crew().filter((q) => q !== f && q.post).map((q) => q.post), list = POSTS.map(here).sort((a, b) => gap(a, f) - gap(b, f));
    f.post = list.find((p) => !taken.some((q) => gap(p, q) < 0.5)) || list[0];
  }
  function send(dt) {
    if (!v.queue.length || (v.next -= dt) > 0) return;
    v.next = v.phase === "work" ? 0.45 + random() * 0.6 : 0.12;
    const q = v.queue.shift(), p = spot(q.from) || spot("south") || spot("orchard");
    if (!p) return void v.queue.push(q);
    const f = g.spawn(q.kind, p.x, p.z, { id: q.id, alert: false });
    if (q.cheap) f.spec = { ...f.spec, ...CHEAP };
    // On its last way nobody looks at the hero any more.
    enlist(f, q.go, q.cheap ? DAZED : BLIND);
    f.cheap = !!q.cheap;
    // Out of the wheat they come on their bellies: only the ears move where they are. The others run out from under the trees.
    if (site.wheat(p.x, p.z)) Object.assign(f, { low: 1e-3, sleep: true, crept: 0, dir: Math.atan2(o.x - f.x, o.z - f.z) });
    else if (!q.go) f.alert = true;
  }
  // The next push.
  function call(n) {
    v.sent = n;
    v.next = 0.3;
    const { from } = CROWD[n];
    v.queue.push(...gang(s, n).map((q, i) => ({ ...q, from: from[i % from.length] })));
    // First those who go for the hero, so that he looks there.
    v.queue.sort((a, b) => a.go - b.go || random() - 0.5);
    g.play("groan", 1);
    if (n !== 2) g.play("rustle");
  }
  // Somebody creeps through the wheat, and gets up where it ends or where the hero is near.
  function creep(f, dt) {
    const to = f.go ? f.post : s, d = max(0.01, gap(to, f)), a = Math.atan2(to.x - f.x, to.z - f.z) + sin(f.crept * 2.6 + f.idle) * 0.5;
    f.idle += dt;
    if (f.low < 0.01) {
      const x = f.x + sin(f.dir) * CREEP * dt, z = f.z + cos(f.dir) * CREEP * dt;
      f.dir += turned(a - f.dir) * min(1, dt * 5);
      f.crept += dt;
      f.phase += dt * 9;
      const nose = v?.phase === "drive" ? f.x - o.x - NOSE : 9;
      if (site.wheat(x, z) && f.crept < 6 && gap(f, s) > 3 && nose > 2.4 && d > 1 && !g.world.blocked(x, z, 0.25, "foe", 0)) { f.x = x; f.z = z; } else if (f.crept > 0.7) { f.low = 0.02; g.play("attack", clamp(1.1 - gap(f, s) / 16, 0.15, 1)); chaff?.throw(f.x, 0.6, f.z, 9, [0, 1.6, 0], 1.5); }
    } else if ((f.low += dt / 0.62) >= 1) return void Object.assign(f, { low: 0, sleep: false, alert: !f.go, wait: 0.25, dir: Math.atan2(to.x - f.x, to.z - f.z) });
    site.creep(f, g.foot(f), f.low < 0.01 ? 0 : ease(f.low));
  }

  // ---------- the man at the starter ----------
  function start() {
    Object.assign(v, { phase: "work", t: 0, crank: 1.6, told: 0, held: 0, chat: 9 });
    Object.assign(s.count, { "once:hold": 1 });
    if (s.track !== "cab") s.track = "cab";
    say(w.door[0]);
    g.save();
  }
  // At one third and at two thirds: it catches, spits, and dies again. Whoever beats against it staggers back.
  function cough(n) {
    Object.assign(v, { cough: 0.0001, shiver: 1, spin: 1.3, light: 1, bang: false });
    play("cough");
    g.shake(0.2);
    for (const f of crew()) if (f.busy && !f.alert) { const p = f.post, k = 4.5; f.push = { x: -sin(p.look) * k, z: -cos(p.look) * k }; f.stun = 1.1; f.fist = 1.6; }
    say(w.door[n]);
    v.due = { n: n + 1, t: 1.7 };
    g.save();
  }
  function working(dt, d) {
    const list = crew(), beat = (v.beat = list.filter((f) => f.busy && !f.alert && !(f.stun > 0)).length), was = v.p;
    if (v.sent < 1 && (v.t > 7.5 || list.length < 2)) { call(1); say(w.wheat); }
    if (v.due && (v.due.t -= dt) < 0) { call(v.due.n); v.due = null; }
    // While it shakes itself nothing goes on, and nobody works for somebody who has run away.
    if (!v.cough) v.p = d > AWAY ? was : work(was, beat, dt);
    v.way = v.p > was ? 1 : v.p < was ? -1 : 0;
    s.open.cab = +v.p.toFixed(4);
    for (const n of [1, 2]) if (was < n / PARTS - 1e-6 && v.p >= n / PARTS - 1e-6) return cough(n);
    if (v.p >= 1) return roar();
    // The starter turns as long as nobody disturbs him.
    if (!beat && !v.cough && (v.crank -= dt) < 0) { v.crank = 1.5 + random(); v.shiver = max(v.shiver, 0.4); play("starter"); smoke(0x8a8a8a, { wide: 0.7, thick: 0.35 }); g.burst(o.x - 1.8, 2.4, o.z + 0.1, [0xffd060, 0xfff0b0], 5, 0.5, 0.035); }
    v.held = beat ? v.held + dt : 0;
    // He has other things to do than to talk: a word now and then, sooner when they keep him from it.
    if ((v.chat -= dt) < 0 && d < 16) { v.chat = 14 + random() * 6; say(w.amid[v.told++ % w.amid.length]); } else if (v.held > 2.6 && v.chat < 9 && d < 16) { v.chat = 16; v.held = -6; say(w.stuck[v.told++ % w.stuck.length]); }
  }

  // ---------- its last way ----------
  // Everybody who is after it runs before its nose, and more of them get up in the wheat ahead.
  function roar() {
    Object.assign(v, { phase: "roar", t: 0, p: 1, beat: 0, queue: [], due: null, at: 0, speed: 0, ran: 0, cough: 0, bang: false });
    s.open.cab = 1;
    play("starter");
    say(w.go);
    for (const f of crew()) lure(f);
    for (let i = 0; i < MOWN; i++) v.queue.push({ id: id(9, i), kind: i % 4 === 3 ? S : F, go: true, cheap: true, from: i % 5 < 3 ? "ahead" : "beyond" });
    v.next = 0.1;
    g.save();
  }
  // From now on he has eyes only for what makes this noise.
  function lure(f) { if (f.sleep) return; Object.assign(f, { go: true, alert: false, act: 0, aim: 0, deaf: true, calm: 0, spec: { ...(f.plain || f.spec), sight: DAZED } }); }
  function roaring() {
    const t = v.t, u = clamp((t - 0.55) / 1.4, 0, 1);
    if (t > 0.55 && !v.bang) { v.bang = true; play("ignite"); g.shake(0.3); }
    v.shiver = t < 0.55 ? 0.5 : 1.25 - 0.45 * u;
    v.light = u > 0.1 ? min(1, u * 2) * (sin(t * 31) > -0.6 || u > 0.7 ? 1 : 0.3) : 0;
    v.spin = ease(u) * 1.5;
    v.turns = t > 0.55 ? 0.35 + 0.65 * u : 0;
    if (t > ROAR) Object.assign(v, { phase: "drive", t: 0 });
  }
  function rolling(dt) {
    const rest = LANE.far - v.at;
    // On the last metres it has no breath any more.
    v.speed = rest < 2.1 ? max(1.5, v.speed - dt * 3) : min(TOP, v.speed + dt * PULL);
    const step = min(rest, v.speed * dt);
    v.at += step;
    v.ran += step;
    v.turns = rest < 2.1 ? 0.55 + 0.35 * sin(v.t * 23) : 1;
    v.spin = 0.6 + v.speed * 0.42;
    v.shiver = 0.7;
    v.light = rest < 2.1 && sin(v.t * 37) > 0.2 ? 0.4 : 1;
    shove(step);
    for (const f of [...g.foes]) if (inside(f, 2.5, NOSE + 0.15, SIDE - 0.25)) mow(f); else if (inside(f, -3.1, 2.5, 1.5)) push(f, dt, 1.75);
    if (inside(s, -3.1, NOSE + 0.9, SIDE)) push(s, dt, SIDE + 0.1);
    if (!v.burst && o.x + NOSE > LANE.bale - 0.6) { v.burst = true; bale(); }
    g.shake(0.12);
    site.lane(g.world)?.show(v.at);
    chaff?.throw(o.x + 3.4, 0.7, o.z + (random() - 0.5) * 3.8, 2, [-0.4, 1.7, 0], 1.6);
    chaff?.throw(o.x + site.tail[0], 1.1, o.z + (random() - 0.5) * 1, 2, [-2.2, 1.2, 0], 0.9);
    if (rest <= 1e-6) stop();
  }
  const inside = (q, x0, x1, wide) => (q.l || 0) === 0 && q.x > o.x + x0 && q.x < o.x + x1 && abs(q.z - o.z) < wide;
  // The whole of it goes on, with everything of it that stands in the way.
  function shove(step) { o.x += step; o.sill.x += step; for (const p of o.parts) p.x += step; o.g.position.x = o.x; }
  // Out of its way: to the side he is on already, or to the other one if something stands there.
  function push(q, dt, wide) {
    let k = q.z >= o.z ? 1 : -1;
    if (g.world.blocked(q.x, o.z + k * (wide + 0.1), 0.25, "any", 0) && !inside({ x: q.x, z: o.z + k * (wide + 0.1) }, -3.1, NOSE, wide)) k = -k;
    const to = o.z + k * wide, d = to - q.z, l = min(abs(d), dt * 7.5);
    q.z += Math.sign(d) * l;
    if (q === s && !v.hop) { v.hop = true; g.play("roll"); }
  }
  // Under the bats: he flies to the side, or he is swallowed and comes out behind with the straw.
  function mow(f) {
    const k = f.z >= o.z ? 1 : -1, x = f.x, z = f.z, eaten = ++v.mown % 4 === 0;
    f.sleep = false;
    if (f.low) f.g.rotation.set(0, f.dir, 0, "YXZ");
    f.low = 0;
    g.kill(f);
    const c = g.corpses.find((q) => q.g === f.g);
    if (c) flown.push({ c, k, eaten, t: 0, long: eaten ? 1.15 : 0.62 + random() * 0.25, from: { x, z }, to: eaten ? null : { x: x + 1.6 + random() * 2.4, z: o.z + k * (SIDE + 0.4 + random() * 1.7) }, high: 1.3 + random() * 0.9, spin: (random() - 0.5) * 9 });
    g.burst(x, 0.9, z, [0x6b1010, 0x861a14, 0x450a0a], 16, 1.5, 0.08, { x: 2.4, z: k * 1.8 });
    chaff?.throw(x, 0.8, z, 12, [1.4, 2.4, k * 1.4], 2.2);
    play("mow");
    g.shake(0.26);
    v.speed = max(1.8, v.speed - 0.35);
  }
  function fly(dt) {
    flown = flown.filter((q) => {
      const { c } = q, u = min(1, (q.t += dt) / q.long);
      if (!g.corpses.includes(c)) return false;
      if (q.eaten) {
        // Another floor hides him as long as he is in there.
        c.l = u < 0.55 ? 1 : 0;
        const a = clamp((u - 0.55) / 0.45, 0, 1);
        if (a > 0 && !q.out) { q.out = { x: o.x + site.tail[0] - 0.2, z: o.z + (random() - 0.5) * 0.8 }; q.far = q.out.x - 1.2 - random() * 1.2; g.play("flop"); chaff?.throw(q.out.x, 1.2, q.out.z, 22, [-2.6, 1.5, 0], 1.2); }
        const at = q.out || { x: o.x, z: o.z };
        Object.assign(c, { x: at.x + (q.far - at.x || 0) * a, z: at.z, y: 1.1 * (1 - a * a), fall: 1 });
      } else Object.assign(c, { x: q.from.x + (q.to.x - q.from.x) * u, z: q.from.z + (q.to.z - q.from.z) * u, y: q.high * 4 * u * (1 - u), fall: max(c.fall, ease(u * 1.6)) });
      c.g.position.x = c.stain.position.x = c.x;
      c.g.position.z = c.stain.position.z = c.z;
      c.g.rotation.y += (q.spin || 2) * dt * (1 - u);
      if (u < 1) return true;
      c.y = 0;
      g.play("flop");
      fog?.add(c.x, 0.2, c.z, 0xc8a878, { wide: 1.3, long: 0.8, thick: 0.4, way: [0, 0.2, 0] });
      return false;
    });
  }
  function bale() { if (hay) g.world.remove(hay); hay = null; g.play("rustle"); play("thresh"); g.shake(0.3); chaff?.throw(LANE.bale, 0.9, o.z, 90, [2.2, 2.6, 0], 3.4); for (let i = 0; i < 7; i++) fog?.add(LANE.bale + random() * 1.4, 0.6 + random(), o.z + (random() - 0.5) * 2.4, 0xe0c080, { wide: 2.2, long: 1.3, thick: 0.55, way: [1.2, 0.7, (random() - 0.5) * 2] }); site.lane(g.world)?.burst(); }
  // An apple tree stops it, and that was all it had.
  function stop() {
    Object.assign(v, { phase: "end", t: 0, speed: 0, spat: 0, queue: [] });
    play("bump");
    g.shake(0.4);
    const tree = g.world.objects.find((q) => q.t === "fruit" && abs(q.x - o.x - NOSE) < 1.2 && abs(q.z - o.z) < 1.5);
    if (tree) { tree.shake = 1.1; g.burst(tree.x, 2.2, tree.z, [0xb8342a, 0xc8842c, 0x6f8a3a], tree.empty ? 6 : 16, 0.8, 0.12); }
    g.world.changed();
    for (const q of [s, ...g.foes]) if (inside(q, -3.1, NOSE, SIDE)) g.unstick(q);
    // Whoever is left has eyes for the hero again, as soon as he has got over it. Those who only ran after the noise have
    // forgotten what they wanted.
    for (const f of crew()) Object.assign(f, { spec: f.plain || f.spec, deaf: false, go: false, post: null, home: { x: f.x, z: f.z }, ...(f.cheap ? { cab: false, alert: false, rush: 1, fury: 1, spec: { ...f.plain, sight: 3 } } : { alert: !f.sleep, stun: 1.8 }) });
    g.save();
  }
  // He has neither moved nor struck for a while, although he is awake.
  function caught(f) {
    if (!f.alert) return false;
    const m = f.stay;
    if (!m || f.act > 0 || f.stun > 0 || gap(f, m) > 0.4) f.stay = { x: f.x, z: f.z, t: v.t };
    return v.t - f.stay.t > 6;
  }
  function dying(dt, d, calm) {
    const t = v.t, u = clamp(t / 1.5, 0, 1);
    v.turns = t < 1.5 ? (sin(t * 26) > -0.2 ? 0.5 * (1 - u) + 0.12 : 0) : 0;
    v.spin = max(0, v.spin - dt * 1.1);
    v.light = t < 1.5 ? (sin(t * 29) > u * 1.6 - 1 ? 0.8 * (1 - u) : 0) : 0;
    v.shiver = t < 1.5 ? 0.9 * (1 - u) + (sin(t * 26) > 0.6 ? 0.5 : 0) : 0;
    if (v.spat < 3 && t > 0.15 + v.spat * 0.5) { v.spat++; play("cough2"); for (let i = 0; i < 3; i++) smoke(0x17140f, { wide: 1.5, long: 1.8, thick: 0.75 }); }
    // Steam, and silence.
    if (t > 1.5 && t < 5.5 && (v.steam = (v.steam || 0) - dt) < 0) { v.steam = 0.16; fog?.add(o.x - 1.8 + random() * 0.6, 2.4, o.z + (random() - 0.5) * 0.6, 0xdde4e6, { wide: 1.3, long: 1.7, thick: 0.4, way: [0.2, 1.1, 0] }); if (!v.hiss) { v.hiss = true; play("steam"); } }
    if (t > 2.1 && !v.bye) { v.bye = true; say(w.end); }
    if (t < 4.4) return false;
    // Nobody of them is left, and whoever else has noticed the hero somewhere on the farm does not come any nearer: then he
    // does not wait for ever. Nor for one who is caught between two crates.
    const list = crew(), upon = !calm && (t < 9 || g.foes.some((f) => (f.cab || (f.alert && !f.sleep && !f.spec.timid && gap(f, s) < 6)) && !caught(f)));
    if (upon) { if (!v.last && list.length && d < 14) { v.last = true; say(w.last); } return false; }
    return d < 8;
  }
  const PHASES = {
    wait(dt, d) { if (!v.hail && d < HAIL && d > NEAR + 2) { v.hail = true; den.say(w.hail, null, true); } if (d < NEAR) start(); },
    work: working, roar: roaring, drive: rolling, end: dying,
  };

  // ---------- what the picture shows ----------
  // The wheat moves where somebody creeps through it, and before the nose of the combine.
  function stir(dt) {
    const list = crew().filter((f) => f.low || site.wheat(f.x, f.z)).sort((a, b) => !!b.low - !!a.low).slice(0, site.stir.length - 1).map((f) => [f.x, f.z, f.low ? 1.15 : 0.8, f.low ? 1.5 : 0.8]);
    if (v?.phase === "drive" || v?.phase === "roar") list.unshift([o.x + NOSE + 0.5, o.z, 2.7, 0.55 + 0.35 * sin(v.t * 19)]);
    site.stir.forEach((q, i) => { const n = list[i]; if (n) q.set(...n); else q.w = max(0, q.w - dt * 3); });
    stirred = list.length;
  }
  function show(dt, idle) {
    if (!v) return;
    // One cough: first it catches, then a bang out of the pipe, then nothing.
    if (v.cough) {
      const t = (v.cough += dt);
      v.turns = t < 1 ? 0.45 + 0.35 * sin(t * 34) : 0;
      if (t < 1.1 && (v.puff = (v.puff || 0) - dt) < 0) { v.puff = 0.05; smoke(0x14110d, { wide: 1.7, long: 2.1, thick: 0.8, from: 0.16, way: [(random() - 0.3) * 1.1, 2.3 + random() * 0.8, (random() - 0.5) * 1] }); }
      if (t > 1.05 && !v.bang) { v.bang = true; play("backfire"); g.shake(0.16); const [x, y, z] = site.pipe; g.burst(o.x + x, y - 0.1, o.z + z, [0xffd060, 0xff7a20, 0xfff0b0], 14, 1.1, 0.07); v.shiver = 1; }
      if (t > 1.35) { v.cough = 0; v.light = 0; v.turns = 0; }
    }
    if (v.phase === "work") { v.shiver = max(0, v.shiver - dt * 1.5); v.spin = max(0, v.spin - dt * 1.1); if (!v.cough) v.light = 0; }
    if (v.turns > 0 && v.phase !== "work" && (v.puff = (v.puff || 0) - dt) < 0) { const hard = v.phase === "roar" || v.t < 1.2; v.puff = hard ? 0.05 : 0.08; smoke(hard ? 0x120f0c : 0x2a2622, { wide: hard ? 2.1 : 1.6, long: 2.3, thick: hard ? 0.82 : 0.55, from: 0.14, way: [-0.4 + (random() - 0.5) * 1.3, 2.6 + random(), (random() - 0.5) * 1.2] }); }
    if (v.phase === "drive" && (v.dust = (v.dust || 0) - dt) < 0) { v.dust = 0.07; fog?.add(o.x + 2 + random() * 2.4, 0.3, o.z + (random() < 0.5 ? -1 : 1) * (1.5 + random()), 0xd0ac70, { wide: 2, long: 1.3, thick: 0.36, way: [-0.4, 0.5, 0] }); }
    site.drive(o.g, idle, dt, { far: v.ran || 0, spin: v.spin, shiver: v.shiver, light: v.light, pitch: v.phase === "drive" && v.t < 0.5 ? -0.012 : v.phase === "end" ? 0.03 * Math.exp(-v.t * 5) * cos(v.t * 24) : 0 });
    v.ran = 0;
    site.engine(v.turns || 0, v.phase === "drive" ? v.spin : 0, loud(), aside());
    chaff?.move(dt);
    fog?.move(dt);
    if (stirred || crew().length || v.phase === "drive") stir(dt);
    // The bar over it: how far he is, and what keeps him from it.
    const on = v.phase === "work";
    if (bar.hidden === on) bar.hidden = !on;
    if (!on) return;
    const how = v.cough ? "" : v.way < 0 ? "back" : v.beat ? "held" : "", [x, y] = g.spot(o.x + 0.7, 4.1, o.z);
    if (bar.className !== how) bar.className = how;
    if (v.note !== how) bar.firstChild.textContent = (v.note = how) ? w.held : w.busy;
    bar.style.setProperty("--p", (v.p * 100).toFixed(1) + "%");
    bar.style.transform = "translate(" + clamp(x, innerWidth * 0.27, innerWidth * 0.73).toFixed(1) + "px," + max(den.talk ? den.talk + 50 : 0, clamp(y, 62, innerHeight * 0.72)).toFixed(1) + "px) translate(-50%,-100%)";
  }
  // Where the picture looks and how much wider it is: at both of them while he works, at the combine while it drives.
  const VIEW = { wait: [0.3, 1.08], work: [0.52, 1.16], roar: [0.7, 1.26], drive: [0.9, 1.34], end: [0.66, 1.1] };
  let lean = 0, wide = 1;
  function look(dt) {
    // Once he has climbed down it is about him and no longer about the combine.
    if (v && !o.node) v.over = (v.over || 0) + dt;
    const [k, z] = v && !(v.over > 2.6) && far() < 17 ? VIEW[v.phase] : [0, 1];
    lean += (k - lean) * min(1, dt * 2.2);
    wide += (z - wide) * min(1, dt * 1.6);
  }

  return {
    get on() { return !!v; },
    get phase() { return v?.phase || ""; },
    get share() { return v ? v.p : 0; },
    get beat() { return v?.beat || 0; },
    get mood() { return !v ? "rest" : v.phase === "wait" ? "horn" : v.phase === "work" || (v.phase === "roar" && v.t < 0.5) ? "work" : v.phase === "end" && v.t > 1.5 ? "rest" : "drive"; },
    get left() { return v ? crew().length + v.queue.length : 0; },
    // What the hand says before the ladder.
    get note() { return !v ? "" : v.phase === "end" ? (this.left ? w.need : w.wait) : w.need; },
    // He comes to the farm. d: the den, over: nobody has to be got out of it any more.
    enter(d, place, over) {
      this.leave();
      ({ o, site } = d);
      den = d;
      w = place;
      o.g.position.x = o.x;
      if (over) return;
      fog = site.fumes(g.world.root);
      chaff = site.chaff(g.world.root);
      v = { phase: "wait", t: 0, p: part(s), beat: 0, way: 0, queue: [], next: 0, sent: 0, due: null, at: 0, speed: 0, ran: 0, mown: 0, cough: 0, shiver: 0, spin: 0, light: 0, turns: 0, chat: 9, told: 0, held: 0 };
      crew0();
      // Nobody walks through the bale in its way.
      g.world.objects.push((hay = { t: "block", g: o.g, x: LANE.bale, z: o.z + 0.15, l: 0, rot: 0, r: 0.72, size: 1 }));
      g.world.changed();
      // The page has been loaded again in the middle of it: he goes on where he was, and whoever had come and has not fallen
      // comes once more.
      if (v.p >= 1) return roar();
      if (v.p > 0) { Object.assign(v, { phase: "work", crank: 1, sent: third(v.p) + 1 }); for (let n = 1; n <= v.sent; n++) v.queue.push(...gang(s, n).map((q, i) => ({ ...q, from: CROWD[n].from[i % CROWD[n].from.length] }))); v.next = 1.5; }
    },
    leave() {
      fog?.clear();
      chaff?.clear();
      fog = chaff = v = null;
      flown = [];
      lean = 0;
      wide = 1;
      bar.hidden = true;
      if (site) for (const q of site.stir) q.w = 0;
      site?.engine(0, 0, 0, 0);
    },
    // How it goes on, in every step of the clock. calm: nobody is after him. True when the man climbs down.
    step(dt, calm) {
      if (!v) return false;
      v.t += dt;
      for (const f of crew()) if (f.alert) { f.rush = RUSH; f.busy = false; if (f.go && !f.post) seat(f); }
      send(dt);
      fly(dt);
      return PHASES[v.phase](dt, far(), calm) === true;
    },
    // One of them on his way to his place at the hull, or at work there. Returns where he has to go, or nothing.
    pound(f, dt) {
      if (v && ["roar", "drive"].includes(v.phase)) {
        // Before its nose, from whatever side he comes.
        const to = { x: o.x + NOSE + 0.6 + (f.phase % 1) * 1.5, z: o.z + clamp(f.z - o.z, -1.5, 1.5) }, d = gap(to, f), past = f.x < o.x + NOSE, by = abs(f.z - o.z) < SIDE + 0.3 && past ? { x: f.x, z: o.z + (f.z >= o.z ? 1 : -1) * (SIDE + 0.7) } : to, l = max(0.01, gap(by, f));
        // All of them are equally quick now: as fast as it is going to be itself.
        Object.assign(f, { rush: TOP / (f.spec.speed * 0.42), busy: false, beat: 0 });
        return d < 0.3 ? null : [(by.x - f.x) / l, (by.z - f.z) / l];
      }
      f.rush = gap(f, f.post) > 1.2 ? HURRY : 1;
      return den.storm(f, dt);
    },
    creep,
    // Where the golden mark stands: over whoever keeps him from his work, over the last ones, or before the ladder.
    mark() {
      if (!v || v.phase === "wait") return null;
      if (v.phase === "roar" || v.phase === "drive") return false;
      const list = v.phase === "work" ? crew().filter((f) => f.busy && !f.alert) : crew();
      return list.length ? list.reduce((a, f) => (gap(f, s) < gap(a, s) ? f : a)) : v.phase === "end" && null;
    },
    look,
    gaze(at) {
      if (lean < 0.004) return at;
      // It is high: he looks at a point behind it, or its roof would be cut off.
      const x = o.x + (v?.phase === "drive" ? 1.6 : -0.4), z = o.z - 1.5, k = lean * min(1, 9 / max(1, hypot(x - at.x, z - at.z)));
      return { x: at.x + (x - at.x) * k, z: at.z + (z - at.z) * k };
    },
    get wide() { return wide; },
    show,
    // For the tests and the robots.
    get state() { return v; },
  };
  // Those who are there when he comes have their places already.
  function crew0() { for (const f of g.foes) { const n = /^cab:0:(\d)/.exec(String(f.id)); if (n) { enlist(f, true); f.post = here(POSTS[+n[1]]); f.dir = f.post.look; } } }
}
