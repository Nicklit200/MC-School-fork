// The sentry: a dead soldier whose relief never came. His hands still know what to do: he stands behind his bags, looks along the road and fires at whoever comes. Only one of
// them has the hero at a time, however many they are: he comes up and brings his automatic to his shoulder, then one long burst runs after him until the magazine is empty, then that one
// goes down and loads. Nothing on the ground says so beforehand: the first bullets fall beside him and come nearer, a row of dust, and whoever sees it looks for something to get behind.
// First the numbers, then what he does. There is no picture in here, so that thousands of fights can be played without one (severPost.test.ts): how he stands and holds his gun is
// in sentrybody.js, how it sounds in sentrysounds.js, what stops a bullet in cover.js. kinds.js takes it from here.
import { TALL, blank, stop, stuffOf } from "./cover.js";

const { PI, abs, atan2, cos, exp, hypot, max, min, random, round, sign, sin, sqrt } = Math;
// Metres and seconds. near, far: between these he fires, close: nearer than that he strikes with the butt of his gun. show: so long he has to be whole in the picture before he may begin.
// lift: so long he brings it up to his shoulder. every, n: a bullet every so many seconds, and how many there are in it. beside: so long they fall beside him and come nearer, open: from so
// far away: that is all the warning there is.
// lag: they land where he was so long ago, bold: the same as long as he has fired in the last `shown` seconds. wide: so far they go astray, body: so near they hit. hurt: what it takes
// from the hero, once in a burst, half: so often behind something and up, daze: so long it throws him off his aim. crowd: what one bullet takes from the dead who walk into it.
// load: so long he kneels and loads, gap: from the end of one burst until the next of them may begin. seek: whoever has not seen him for so long comes to look for him, stare: and looks around
// there for so long. tell: how often in his life he reads that one of them loads.
export const POST = { near: 2.2, far: 10, close: 1.7, show: 0.3, lift: 0.45, every: 0.12, n: 14, beside: 0.8, open: 2.2, lag: 0.4, bold: 0.1, shown: 0.4, wide: 0.45, body: 0.5, hurt: 36, half: 0.5, daze: 0.7, crowd: 14, load: 2.2, gap: 0.5, seek: 5, stare: 3, hp: 120, tell: 3 };
// The first one of his life takes more time for everything, and nobody says so.
export const FIRST = { ...POST, far: 12, hp: 90, lift: 0.7, n: 15, beside: 1.1, load: 3 };
export const TOLD_SENTRY = ["Часовой", "Стреляет: прячьтесь. Заряжает: бегите"];
// The picture leans over to them by so much, but never more than half of the way, and gets so much wider: so whoever stands nine metres away is whole in it from every side, clear of the bars above, and the hero as
// well. AWAY: whoever is farther than that has nothing to do with him any more.
export const LEAN = 4.5, WIDE = 1.2, AWAY = 15;
// So far he may look out from behind something before they see him.
const EDGE = 0.18;
// So far his lamp reaches in the dark, and that of the first one of his life, who finds him before he is near.
const LIGHT = 9.5, EARLY = 14;
const STAY = { go: null, speed: 0 }, KIND = "sentry", PALE = 0xfff0c8;
// What flies when something is hit.
const CHIPS = { stone: [0xd6d0c4, 0xa8a298, 0x8c867c], sand: [0xdcc89e, 0xbda87e, 0xe6d8b0], wood: [0xc89a68, 0x8f6843, 0xdcb88c], iron: [0xffe2a4, 0xffb454, 0xfff4d8] }, SOIL = [0x9a8a70, 0x7a6c56, 0xb5a78c];

// Where somebody was a moment ago: a ring of places, nothing is made anew for it.
export function createTrail() {
  const N = 64, t = new Float64Array(N).fill(-9), x = new Float32Array(N), z = new Float32Array(N), got = { x: 0, z: 0 };
  let i = 0;
  return {
    put(at, X, Z) { i = (i + 1) % N; t[i] = at; x[i] = X; z[i] = Z; },
    was(at) { let k = i; for (let n = 1; n < N && t[k] > at && t[(k + N - 1) % N] > -9; n++) k = (k + N - 1) % N; got.x = x[k]; got.z = z[k]; return got; },
    clear() { t.fill(-9); },
  };
}

// g: what kinds.js lends. Besides what everybody there uses: up: he shows himself (his thumb is on the fire button and his gun can go off), eyes(f): from how near this one sees him,
// glass(f): is this one whole in the picture, slow(sec): everything gets slow for a moment, halt(text): he does nothing by himself any more, streak(f, x, y, z, long): the trace of a bullet from his
// barrel, cleared(big, more): the last one of them has fallen.
export function createSentries(g) {
  const { s } = g, trail = createTrail(), other = createTrail(), turn = { who: null, at: 0 }, mine = blank(), cut = blank(), post = { on: false, begun: false, hits: 0, xp: 0, n: 0, quiet: 0 }, lean = { x: 0, z: 0, k: 0 };
  let clock = 0, dazed = -9, shotAt = -9, eye = null, kneels = false, covered = 0, some = false, waits = 0;
  const flat = (o) => o.l || 0, far = (a, b) => (flat(a) === flat(b) ? hypot(a.x - b.x, a.z - b.z) : 99), kit = (f) => (f.mild ? FIRST : POST), turned = (a) => atan2(sin(a), cos(a));
  const begin = (f, what) => Object.assign(f, { do: what, n: 0, u: 0, act: 0, aim: 0 }), is = (f) => f.kind === KIND && f.hp > 0, live = (f) => is(f) && !f.sleep && !g.hidden(f);
  const face = (f, o, dt, pace = 7) => { f.face = (f.face ?? f.dir) + max(-pace * dt, min(pace * dt, turned(atan2(o.x - f.x, o.z - f.z) - (f.face ?? f.dir)))); f.dir = f.face; };
  // He shows himself: over what he is behind, or beside it. In the moment his thumb is gone he does not any more, whatever his figure still does.
  const up = (o) => (o === s ? g.up && clock > dazed : true);
  // Whoever has the turn gives it back, and half a second later it is somebody else's.
  function drop(f, rest = 0) { if (turn.who === f) { turn.who = null; turn.at = clock + kit(f).gap; } f.do = ""; f.n = f.u = 0; f.rest = rest; }

  // What he is behind, seen from this one, or nothing. For the one who has the turn it is looked at in every step, see tick(): how he kneels and where the bullets end is one and the
  // same.
  const hid = (f, prey) => (prey === s && f === eye ? (mine.of && (mine.hard || !up(s)) ? mine : null) : stop(g.world, f, prey, up(prey), cut));

  // ---------- what he sees ----------
  // Over bags he sees whoever stands there, and not whoever kneels behind them. Whom he has lost he finds again only with the eyes that everybody has, so one can creep away and come from the
  // side, while the empty place is still being shot to pieces: he fires at where he has seen him last.
  function look(f, dt, prey) {
    if ((f.peek = (f.peek || 0) - dt) <= 0) {
      f.peek = 0.1;
      const K = kit(f), d = far(f, prey), bold = prey === s && clock - shotAt < K.shown;
      // Right before them he looks down over the bags. Whom he sees he keeps in his eyes much farther than from where he finds him.
      const wall = hid(f, prey);
      // A bullet goes through the cloth of a tent, and his eyes do not.
      f.sees = !g.world.between(f, prey, true) && d < (f.sees || bold ? K.far + 3 : prey === s ? g.eyes(f) : f.spec.sight) && (!wall || (d < K.close && wall.high <= TALL));
    }
    if (f.sees) { f.spot = Object.assign(f.spot || {}, { x: prey.x, z: prey.z, l: flat(prey) }); f.blind = 0; } else f.blind = (f.blind || 0) + dt;
  }
  const spot = (f, at) => { f.spot = Object.assign(f.spot || {}, { x: at.x, z: at.z, l: flat(at) }); f.blind = 0; };
  // Where the barrel looks: at him where he was so long ago, or at the place where he has last been seen.
  const goal = (f, prey, lag) => (f.sees ? (prey === s ? trail : other).was(clock - lag) : f.spot);

  // ---------- what one sees and hears of a bullet ----------
  // Chips fly back to where it came from, a row of dust runs over the ground, and everything rings as what it is.
  const ground = (x, z, l) => g.world.floor?.(x, z, l) ?? 0, here = { x: 0, z: 0, l: 0 }, back = { x: 0, z: 0 }, at3 = (x, z, l) => { here.x = x; here.z = z; here.l = l; return here; };
  function chips(x, y, z, stuff, f) {
    const d = far(f, at3(x, z, flat(f))) || 1;
    back.x = ((f.x - x) / d) * 1.3; back.z = ((f.z - z) / d) * 1.3;
    g.burst(x, y - g.floor(), z, CHIPS[stuff], stuff === "iron" ? 5 : 4, 0.75, stuff === "iron" ? 0.035 : 0.07, back);
    if (stuff !== "iron") g.puff(x, y - g.floor(), z, CHIPS[stuff][0], 0.62, 0.42);
    g.cry("sentry-" + stuff, here, 1.1);
  }
  // Where a bullet has gone into the ground it stays dark for a while: so a row of them is a row, and one sees from where it comes and how near it is.
  const holes = Array.from({ length: 16 }, () => ({ x: 0, y: 0, z: 0, t: 9 }));
  let hole = 0;
  function dust(x, z, f, prey) {
    const l = flat(f), hard = !!g.world.hard?.(x, z, l), y = ground(x, z, l) - g.floor(), q = holes[(hole = (hole + 1) % holes.length)];
    Object.assign(q, { x, y: ground(x, z, l), z, t: 0 });
    g.burst(x, y + 0.08, z, hard ? CHIPS.stone : SOIL, 5, 0.8, 0.09);
    g.puff(x, y + 0.16, z, hard ? 0xc4beb4 : 0xb9a684, 0.95, 0.55);
    g.cry(hard ? "sentry-stone" : "sentry-soil", at3(x, z, l), hard ? 0.7 : 1);
    if (prey === s && far(here, s) < 1.1) g.cry("sentry-crack", here, 0.8);
  }

  // ---------- a bullet ----------
  // The first body in its way stops it, whoever that is: they do not know their own.
  function body(f, x, z) {
    let best = null, bd = hypot(x - f.x, z - f.z) + 0.2;
    const ux = (x - f.x) / bd, uz = (z - f.z) / bd;
    for (const o of g.foes) {
      if (o === f || o.sleep || !(o.hp > 0) || o.spec.timid || flat(o) !== flat(f) || g.hidden(o)) continue;
      const on = (o.x - f.x) * ux + (o.z - f.z) * uz;
      if (on > 0.5 && on < bd && abs((o.x - f.x) * uz - (o.z - f.z) * ux) < 0.3 * (o.spec.size || 1)) { best = o; bd = on; }
    }
    return best;
  }
  function wound(o, f) {
    const n = g.takes(o, max(1, round(POST.crowd * (1 - (o.spec.armor || 0)) * (0.92 + random() * 0.16))), "smg", false, f);
    if (!n) return;
    const d = far(o, f) || 1;
    o.hp -= n;
    o.flash = 0.16;
    o.push = { x: ((o.x - f.x) / d) * 1.2, z: ((o.z - f.z) / d) * 1.2 };
    g.burst(o.x, 1.15 * o.spec.size, o.z, [0x6b1010, 0x861a14, 0x450a0a], 4, 0.7, 0.07);
    if (o.hp <= 0) g.kill(o);
  }
  // q: so many seconds after the first one of this burst it leaves the barrel.
  function bang(f, K, q, prey) {
    const bold = prey === s && clock - shotAt < K.shown, at = goal(f, prey, bold ? K.bold : K.lag), beside = q < K.beside, a = random() * 6.3, r = sqrt(random()) * (beside ? 0.2 : K.wide), out = beside ? K.body + 0.25 + (K.open - K.body - 0.25) * (1 - q / K.beside) : 0;
    let x = at.x + sin(f.row) * out + cos(a) * r, z = at.z + cos(f.row) * out + sin(a) * r;
    // Nobody is hit by the row that only comes nearer. Behind something and up every second burst goes past him, and one sees it go past.
    const open = !beside && !f.hit && flat(f) === flat(prey) && hypot(x - prey.x, z - prey.z) < K.body && !hid(f, prey), lucky = open && f.luck && prey === s && f === eye && !!mine.of && mine.own;
    if (lucky || f.past) { f.past = true; x += sin(f.row) * 0.75; z += cos(f.row) * 0.75; }
    const end = stop(g.world, f, { x, z, l: flat(f) }, up(prey), cut), who = body(f, x, z);
    if (who && !(end && end.far < far(f, who))) { g.streak(f, who.x, ground(who.x, who.z, flat(who)) + 1.1, who.z); wound(who, f); return; }
    if (end) {
      // It strikes what he is behind: chips fly, and he feels it.
      const y = ground(end.x, end.z, flat(f)) + min(end.high * 0.85, 0.75 + random() * 0.5) - random() * 0.15;
      g.streak(f, end.x, y, end.z);
      chips(end.x, y, end.z, stuffOf(end.of), f);
      if (end.own && prey === s && !s.steady) g.shake(0.07);
      return;
    }
    const hit = open && !lucky && !f.past;
    g.streak(f, x, ground(x, z, flat(f)) + (hit ? 1 : 0.05), z, hit);
    if (!hit) return void dust(x, z, f, prey);
    if (prey !== s) { f.hit = true; return void g.hurtMate(prey, round(K.hurt / 2)); }
    // In the middle of a roll it goes over him, and he reads that once.
    if (g.safe) { if (!f.over) { f.over = true; g.reach(K.hurt, "часовой"); } return void dust(x, z, f, prey); }
    f.hit = true;
    if (!g.reach(K.hurt, "часовой")) return;
    dazed = clock + K.daze;
    post.hits++;
  }

  // ---------- at his post ----------
  // He has noticed nobody: he looks along the road, slowly to one side and slowly to the other, and stands still at both ends, so that one can wait for it. In the dark he has a light: whoever
  // stands in it is seen, whatever he wears, and whoever is hidden behind something is not. The first one of his life finds him with it for certain, where there is something to hide behind.
  function calm(f, dt) {
    f.woke = f.sees = f.sits = false;
    f.spot = null;
    f.blind = 0;
    if (f.do) drop(f);
    f.watch7 ??= f.keeps?.dir ?? f.dir;
    const back = far(f, f.home);
    // He has been away to look for somebody: back to where he belongs.
    if (back > 0.5 && !(f.lost7 > 3)) return stride(f, f.home, dt, 0.6);
    const d = far(f, s), first = !!f.keeps?.first, a = atan2(s.x - f.x, s.z - f.z);
    if ((f.peek = (f.peek || 0) - dt) <= 0) { f.peek = 0.12; f.seen7 = d < (first && !g.sneaking ? EARLY : LIGHT) && !g.hides && !stop(g.world, f, s, !g.sneaking, cut) && !g.world.between(f, s, true); }
    const to = first && f.seen7 ? a : f.watch7 + 0.85 * max(-1, min(1, 1.5 * sin(f.idle * 0.42))), pace = first && f.seen7 ? 2.4 : 1.1;
    f.face = (f.face ?? f.dir) + max(-pace * dt, min(pace * dt, turned(to - (f.face ?? f.dir))));
    f.dir = f.face;
    f.lit7 = f.seen7 && (first || g.night > 0.2) && abs(turned(a - f.dir)) < 0.1 + 0.45 / max(1, d) ? (f.lit7 || 0) + dt : 0;
    if (f.lit7 > 0.3) { f.alert = f.sees = true; f.lit7 = 0; g.cry("attack", f, 1.4); g.float(f, "!", "spot"); }
    return STAY;
  }
  // On his own feet to a place, around whatever stands in the way.
  function stride(f, to, dt, k = 1) {
    if ((f.think -= dt) < 0) { f.think = 0.5; f.trail = g.straight(f, to, 0.22) ? null : g.world.path(f, to, 6000, "foe"); }
    while (f.trail?.length && hypot(f.trail[0].x - f.x, f.trail[0].z - f.z) < 0.35) f.trail.shift();
    f.lost7 = f.still > 0.1 ? (f.lost7 || 0) + dt : 0;
    const n = f.trail?.[0] || to, l = max(0.01, hypot(n.x - f.x, n.z - f.z));
    f.face = undefined;
    return { go: [(n.x - f.x) / l, (n.z - f.z) / l], speed: f.spec.speed * k };
  }
  // A blow has pushed him away from his bags: back to them, one step is enough. When he is farther away he has gone there himself.
  function homeward(f) {
    const off = f.keeps && f.home ? far(f, f.home) : 0;
    return off > 0.12 && off < 1.6 ? { go: [(f.home.x - f.x) / off, (f.home.z - f.z) / off], speed: 0.9 } : STAY;
  }
  // He hears or sees him for the first time.
  function rouse(f) {
    f.woke = true;
    if (!f.mild && !s.count["kill:" + KIND] && (f.keeps?.first || !g.foes.some((o) => o !== f && o.mild && o.hp > 0))) f.mild = true;
    // He has less in him as well: as long as nothing has hit him nobody can tell.
    if (f.mild && f.spec.hp > FIRST.hp) { f.hp = max(1, round((f.hp / f.spec.hp) * FIRST.hp)); f.spec = { ...f.spec, hp: FIRST.hp }; }
    if (!f.spot) spot(f, s);
    f.glass = 0;
    turn.at = max(turn.at, clock + 0.6);
  }

  function act(f, dt, d, prey) {
    const K = kit(f);
    // How far he is down: his figure follows what he has made up his mind to.
    f.down = (f.down || 0) + max(-dt / 0.2, min(dt / 0.2, (f.sits ? 1 : 0) - (f.down || 0)));
    f.glass = f.alert && g.glass(f) ? (f.glass || 0) + dt : 0;
    if (!f.alert) return f.stun > 0 ? void (f.face = undefined) : calm(f, dt);
    if (!f.woke) rouse(f);
    // He keeps somebody in mind for himself, and nobody else has to tell him when it is enough.
    f.scent = 1;
    f.rest = (f.rest || 0) - dt;
    f.prey8 = prey;
    look(f, dt, prey);
    if (f.stun > 0) { if (f.do === "lift" || f.do === "burst") drop(f, 0.4); f.sits = false; f.face = undefined; return; }
    if (d < AWAY) g.fight(1.5);
    const fires = f.do === "lift" || f.do === "burst", loads = f.do === "load";
    // Somebody stands right before him: that is what the butt is for. Who has his magazine in his hand finishes that first.
    if (!loads && d < (fires ? K.close : K.near) && f.sees) { if (fires || f.do) drop(f); f.sits = false; f.face = undefined; return; }
    if (f.do === "lift") {
      f.u = min(1, (f.n += dt) / K.lift);
      f.sits = false;
      face(f, goal(f, prey, 0.1), dt);
      if (f.n < K.lift) return STAY;
      // The row comes from that side from which he is running away, or from any: first beside him and a little too short.
      const at = goal(f, prey, 0), was = (prey === s ? trail : other).was(clock - 0.3), a = atan2(at.x - f.x, at.z - f.z), by = f.sees ? (prey.x - was.x) * cos(a) - (prey.z - was.z) * sin(a) : 0;
      begin(f, "burst");
      Object.assign(f, { fired: 0, hit: false, past: false, over: false, luck: random() < K.half, row: a + PI - (abs(by) > 0.25 ? -sign(by) : random() < 0.5 ? 1 : -1) * 1.15 });
      // Somebody near wakes up from it, but not when it is the first time. By himself he works no longer now, and the very first bullet of his life he sees coming.
      if (!f.mild) g.noise(10, f);
      if (prey === s) { g.halt("Стреляют! Дальше сами"); if (!s.count["once:fire"]) { s.count["once:fire"] = 1; g.slow(1.5); } }
    }
    if (f.do === "burst") {
      f.u = min(1, (f.n += dt) / (K.n * K.every));
      face(f, goal(f, prey, K.bold), dt);
      while (f.fired < K.n && f.n >= f.fired * K.every) { f.shot = true; g.cry("sentry-shot", f, 1.25); bang(f, K, f.fired++ * K.every, prey); if (g.gone || !(f.hp > 0)) return STAY; }
      if (f.fired < K.n || f.n < K.n * K.every) return STAY;
      // Click: there is nothing left in it, and everybody hears it.
      drop(f);
      begin(f, "load");
      g.cry("sentry-click", f, 1.7);
      if ((s.count["told:loads"] || 0) < K.tell) { s.count["told:loads"] = (s.count["told:loads"] || 0) + 1; g.float(f, "Заряжает!", "good"); }
      return STAY;
    }
    if (loads || f.do === "load") {
      f.sits = true;
      f.u = min(1, (f.n += dt) / K.load);
      if (f.n >= K.load) { f.do = ""; f.n = f.u = 0; }
      return homeward(f);
    }
    // He has not seen him for too long: one of them goes to where he has seen him last, and the others wait for what he finds.
    if (f.do === "seek") {
      f.sits = false;
      if (f.sees) { f.do = ""; f.rest = 0.3; return STAY; }
      const q = far(f, f.spot);
      if (q > 0.9 && q < 90 && !(f.lost7 > 1.5)) return stride(f, f.spot, dt);
      begin(f, "stare");
      f.watch8 = f.dir;
    }
    if (f.do === "stare") {
      f.sits = false;
      if (f.sees) { f.do = ""; f.rest = 0.3; return STAY; }
      f.face = f.watch8 + 2.2 * sin((f.n += dt) * 2.1);
      f.dir = f.face;
      // Nobody is there: he goes back to his post, and everything is as it was.
      if (f.n > K.stare) { f.do = ""; f.alert = f.woke = false; f.scent = f.calm = f.lost7 = 0; }
      return STAY;
    }
    if (f.blind > K.seek && f.rest <= 0 && !g.foes.some((o) => o !== f && live(o) && (o.do === "seek" || o.do === "stare"))) { begin(f, "seek"); f.lost7 = 0; f.think = 0; return STAY; }
    // Down behind his bags, until it is his turn. Only the first one of his life stands there and looks at him until he aims: so one sees who that is.
    f.sits = post.begun || !f.mild;
    face(f, f.spot || prey, dt, 5);
    return homeward(f);
  }

  // How far somebody looks who has noticed nothing: to the next thing in his way.
  function glance(f) {
    if ((f.glimpse = (f.glimpse || 0) - 1) <= 0) { f.glimpse = 6; const c = cos(f.dir), n = sin(f.dir), all = f.keeps?.first ? EARLY : LIGHT, e = stop(g.world, f, at3(f.x + n * all, f.z + c * all, flat(f)), true, cut); f.glow = e ? max(1.4, e.far) : all; f.hits7 = !!e; }
    return f.glow;
  }

  // ---------- whose turn it is ----------
  const wakes = (f) => live(f) && f.alert && f.woke && far(f, s) < AWAY;
  const able = (f) => { const K = kit(f), d = f.spot ? far(f, f.spot) : 99; return !f.do && f.rest <= 0 && !(f.stun > 0) && !(f.act > 0) && f.glass >= K.show && f.blind < K.seek && d <= K.far && d >= K.close; };
  // Who will be next, whether he can now or a little later: the one who sees him before the one who does not, and then whoever has waited longest. As long as the first one of his life is there only that one fires.
  function next(now) {
    let best = null, bv = 0;
    const one = g.foes.some((f) => f.mild && wakes(f));
    for (const f of g.foes) {
      if (!wakes(f) || (one && !f.mild) || (now && !able(f))) continue;
      const v = (f.do === "load" ? 40 - 10 * f.n : 0) + (f.sees ? 0 : 20) + (f.do === "seek" || f.do === "stare" ? 30 : 0) + (f.had || 0) * 1e-3;
      if (!best || v < bv) { best = f; bv = v; }
    }
    return best;
  }
  const beside = { x: 0, z: 0, l: 0 };
  function edge(f) {
    const d = far(f, s) || 1, x = ((s.z - f.z) / d) * EDGE, z = ((f.x - s.x) / d) * EDGE;
    for (const k of [1, -1]) { beside.x = s.x + x * k; beside.z = s.z + z * k; beside.l = flat(s); if (stop(g.world, f, beside, false, mine)) return true; }
    return false;
  }
  function tick(dt) {
    clock += dt;
    trail.put(clock, s.x, s.z);
    if (g.mate) other.put(clock, g.mate.x, g.mate.z);
    const t = turn.who;
    if (t && (!live(t) || !(t.do === "lift" || t.do === "burst"))) { turn.who = null; turn.at = max(turn.at, clock + kit(t).gap); }
    some = g.foes.some(wakes);
    if (!some) { eye = null; kneels = false; covered = 0; if (post.on && (waits += dt) > 8) Object.assign(post, { on: false, begun: false, hits: 0, xp: 0, n: 0 }); return; }
    waits = 0;
    post.on = true;
    if (!turn.who && clock >= turn.at) {
      const f = next(true);
      if (f) {
        turn.who = f;
        post.begun = true;
        f.had = clock;
        begin(f, "lift");
        g.cry("sentry-bolt", f, 1.4);
      }
    }
    // He looks at whoever has the turn, or will have it, and hides from that one. Something between them, right before him: he goes down, as soon as he has been behind it for a moment.
    const was = eye;
    eye = turn.who || next(false) || eye;
    if (!eye) return;
    // Two measures, or he would bob up and down at the edge of a block: to be hidden his middle has to be behind it, and to be seen again all of him has to look out.
    const old = was === eye && mine.of;
    if (!stop(g.world, eye, s, false, mine) && !(old && edge(eye))) mine.of = null;
    covered = mine.of && mine.down ? covered + dt : 0;
    kneels = covered > 0.07;
  }

  return {
    act, tick, trail, turn, post,
    // on: also for a few seconds after the last of them who is near has fallen, while the next one is still on his way.
    get some() { return some; }, get on() { return some || post.on; }, get eye() { return eye; }, get kneels() { return kneels && !up(s); }, get dazed() { return clock < dazed; }, get hidden() { return eye ? !!hid(eye, s) : false; }, get clock() { return clock; },
    // He has just fired: now they know where he is, and when it was loud all of them do.
    fired(loud) { shotAt = clock; if (loud) this.heard(s); },
    heard(at) { for (const f of g.foes) if (live(f) && f.alert && far(f, at) < AWAY) { spot(f, at); if (f.do === "seek") f.think = 0; } },
    // Bags are in the way of the hero as well: whoever is down behind them cannot be hit at all, and of those who look over them only every second shot finds him. From the side nothing is in the way.
    shut: (f) => is(f) && !!f.sits && f.down > 0.3 && !!stop(g.world, s, f, false, cut),
    half: (f) => (is(f) && stop(g.world, s, f, false, cut) ? POST.half : 1),
    // A shot of the hero that has gone into what he is behind. Returns whether it has.
    graze(f) {
      const q = is(f) && stop(g.world, s, f, false, cut);
      if (!q) return false;
      const { x, z, of, high } = q;
      g.tracer(x, z);
      chips(x, ground(x, z, flat(f)) + high * (0.7 + random() * 0.3), z, stuffOf(of), s);
      return true;
    },
    // Something has hit him: he knows from where. A blow, and the shotgun from near, tear him away from what he was doing.
    takes(f, n, gun, by) {
      if (!f.woke && f.alert) rouse(f);
      if (f.alert && by?.kind !== KIND) { spot(f, by); if (f.do === "seek" || f.do === "stare") f.do = ""; }
      if ((!gun || (gun === "shotgun" && far(f, by) < 4)) && (f.do === "lift" || f.do === "burst")) drop(f, 0.8);
      return n;
    },
    // He is dead. The one who was behind him comes out, and when there is nobody left that is a thing to be proud of.
    gone(f) {
      if (turn.who === f) { turn.who = null; turn.at = clock + kit(f).gap; }
      if (eye === f) eye = null;
      post.n++; post.xp += f.spec.xp;
      const rest = g.foes.filter((o) => o !== f && is(o) && far(o, f) < 25);
      for (const o of rest) if (f.mild && !g.hidden(o)) { o.alert = true; o.sleep = false; spot(o, s); o.blind = POST.seek; o.glass = 0; }
      if (rest.length) return;
      g.cleared(post.hits ? "" : "Ни одной пули", post.hits ? 0 : round(post.xp / 2));
      Object.assign(post, { on: false, begun: false, hits: 0, xp: 0, n: 0 });
    },
    // Is he the first one of his life?
    mild: (f) => !!f.mild || !!f.keeps?.first || !s.count["kill:" + KIND],
    clear() { trail.clear(); other.clear(); Object.assign(turn, { who: null, at: 0 }); Object.assign(post, { on: false, begun: false, hits: 0, xp: 0, n: 0 }); eye = null; kneels = some = false; covered = 0; dazed = shotAt = -9; lean.x = lean.z = lean.k = 0; mine.of = null; },
    // ---------- the picture ----------
    show(omens, dt) { for (const q of holes) if (q.t < 2.2) { q.t += dt; omens.put(omens.SPOT, 0x120c06, q.x, q.y, q.z, 0.27, { light: 0.95 * min(1, (2.2 - q.t) * 1.4) }); } },
    // In the dark a pale light shows where somebody looks who has noticed nothing. It goes out when he has.
    marks(f, y, omens) {
      if (f.alert || !(g.night > 0.2) || !(f.hp > 0)) return;
      const d = glance(f), from = min(1.05, d * 0.5), c = cos(f.dir), n = sin(f.dir), u = (from + d) / 2, light = 0.5 * g.night;
      omens.put(omens.BEAM, PALE, f.x + n * u, y, f.z + c * u, 1.3, { light, long: (d - from) / 2, turn: f.dir, own: d - from });
      if (f.hits7) omens.put(omens.SPOT, PALE, f.x + n * d, y, f.z + c * d, 1.4, { light: light * 0.55 });
    },
    // Once for every picture: it leans over to all of them who are awake, softly, and softly back.
    sway(dt) {
      let x = 0, z = 0, n = 0;
      if (some) for (const f of g.foes) if (wakes(f)) { x += f.x - s.x; z += f.z - s.z; n++; }
      const l = n ? hypot(x, z) / n : 0, k = l ? min(LEAN, l / 2) / (l * n) : 0, soft = 1 - exp(-dt * 2.6);
      lean.x += (x * k - lean.x) * soft; lean.z += (z * k - lean.z) * soft; lean.k += ((n ? 1 : 0) - lean.k) * soft;
    },
    get lean() { return lean; }, get wide() { return 1 + (WIDE - 1) * lean.k; },
  };
}
