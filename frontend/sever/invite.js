// He is free, and what comes then: he says who he is and asks whether he may come along. No window and no pause, only two
// or three short plates over their heads and two buttons, see bubble.js. Yes: they set out at once. No: he goes back to his
// door and stays there, and whenever the hero comes near he asks again. Who was lost on the way waits there as well.
// What is remembered of it: met: he has said his name, way: they have been on their way together, both in s.count.
// s.follow.yes: the hero has agreed, but they have not set out yet.
import { FOLK } from "./data.js";
import { NEAR, long } from "./bubble.js";
import { pose } from "./models.js";
import { lives, open, waits } from "./people.js";

// Everybody in his own words, and never more than these. who: his name and his trade, take: he asks, off: they set out,
// stay: the hero has said no. again: the hero is back after that, lost: they had been on their way before.
// Nothing in them may depend on whether the hero is a man or a woman.
export const PLEA = {
  gunsmith: { who: "Чисто. Я Семён, оружейник.", take: "Один тут долго не протяну. Возьмёшь к себе?", off: "Договорились. Прорываемся.", stay: "Понял. Буду здесь.", again: "Я ещё здесь. Возьмёшь к себе?", lost: "Второй раз будем умнее. Идём?" },
  carpenter: { who: "Не задело? Я Егор, плотник.", take: "Один я тут пропаду. Возьмёшь к себе?", off: "Тогда прорываемся!", stay: "Понял. Буду здесь.", again: "Ну что, возьмёшь к себе?", lost: "Опять за мной? Ну что, идём?" },
  smelter: { who: "Этот остыл. Я Тимур, шахтёр.", take: "Тут холодно и скучно. Возьмёшь к себе?", off: "Прорываемся. Заодно согреемся.", stay: "Понял. Остываю дальше.", again: "Я почти остыл. Возьмёшь к себе?", lost: "План тот же. Пробуем ещё раз?" },
  mechanic: { who: "Ух, зараза! Михалыч я, механик.", take: "Ни одной гайки тут. Возьмёшь к себе?", off: "Вот это дело! Прорываемся!", stay: "Эх! Ладно, буду здесь.", again: "Ну как, возьмёшь к себе?", lost: "Заводим по новой? Идём?" },
  farmer: { who: "Не поели тебя? Я Галина, фермер.", take: "Засиделась я тут. Возьмёшь к себе?", off: "Тогда живо, живо! За мной!", stay: "Ладно. Посижу ещё, дверь закрою.", again: "Ну что, возьмёшь к себе?", lost: "Опять за мной? Ну, теперь вместе!" },
};
const big = (t) => t[0].toUpperCase() + t.slice(1);
// What the hero says to it is true in every game: does anybody live with him already?
export const many = (s) => Object.keys(FOLK).some((k) => lives(s, k));
export const need = (s, k) => (many(s) ? "У нас поселение. " + big(FOLK[k].job) + " нам нужен." : "Строю поселение. " + big(FOLK[k].job) + " мне нужен.");
// How long the first words, and those of the hero, can be read, in seconds. And what it is worth to have found him.
export const read = (text) => Math.min(2.8, long(text)), AGREED = 25;
// So near nobody may be who has noticed the hero, or they fight first. STUCK: but nobody waits longer than that for one who
// cannot get to them. LEFT: so far away the hero has said no without a word. ANEW: so far he has to go before he is asked again.
// CLOSE: and so near he has to come then. PEACE: so many seconds nobody disturbs them, and not longer, or he could stand there for ever.
export const UPON = 7, STUCK = 12, LEFT = 15, ANEW = 9, CLOSE = 4, PEACE = 40;
const turned = (a) => Math.atan2(Math.sin(a), Math.cos(a)), gap = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

// g: what the game lends it. figure: puts somebody into the world, bubble: see there, den: where he sat, mate: whoever walks
// with the hero.
export function createInvite(g) {
  const { s, bubble } = g;
  // on: whom he speaks to for the first time. due: what comes next, and in how many seconds. host: who stays at his door.
  let on = null, due = null, held = 0, host = null, mute = false, peace = 0;
  const been = (k) => !!s.count["way:" + k], then = (t, fn) => (due = { t, fn }), quiet = () => !g.hunted(UPON) || held > STUCK;
  const door = () => g.den.step1;

  // He says his name once, then he only asks.
  function start(m) {
    const { k } = m, w = PLEA[k];
    if (s.follow?.yes) return off(m);
    if (been(k)) return plea(m, w.lost);
    if (s.count["met:" + k]) return plea(m, w.again);
    s.count["met:" + k] = 1;
    m.name = FOLK[k].name;
    // His first words are about what he has just done. If the page was gone in between, only his name is left of them.
    const who = g.scene() ? w.who : w.who.replace(/^.*?[.!?] /, "");
    bubble.say(m, who, read(who));
    then(read(who), () => plea(m, w.take));
    g.changed();
  }
  function plea(m, text) {
    const old = been(m.k);
    bubble.ask(m, text, [old ? "Идём" : many(s) ? "Пойдём с нами" : "Пойдём со мной", () => yes(m)], ["Не сейчас", () => no(m)], { hand: "Позвать" });
  }
  function yes(m) {
    const { k } = m;
    // He stood at his door: from now on he walks with the hero.
    if (m === host) {
      host = null;
      Object.assign(g.den.o, { empty: true });
      s.follow = { k, hp: 100, left: been(k) ? 5 : g.chase(), met: 0, go: 0, x: m.x, z: m.z };
      g.mate = m;
    }
    on = m;
    s.follow.yes = 1;
    g.changed();
    if (been(k)) return off(m);
    bubble.say(s, need(s, k), read(need(s, k)) - 0.1);
    then(read(need(s, k)), () => off(m));
  }
  // They set out at once, while his words can still be read.
  function off(m) {
    const { k } = m, again = been(k);
    on = due = null;
    held = 0;
    bubble.say(m, PLEA[k].off, 1.9);
    if (!again) g.gainXp(AGREED);
    s.count["way:" + k] = 1;
    delete s.follow.yes;
    s.follow.met = 1;
    g.ally.go(m, again);
    g.changed();
  }
  function no(m, silent) {
    // The place he has come from is no more, see draw() in people.js: then he does not stay there either.
    if (!g.den.o) return off(m);
    on = due = null;
    held = 0;
    if (!silent) bubble.say(m, PLEA[m.k].stay);
    if (m !== host) {
      s.follow = null;
      g.mate = null;
      stay(m);
    }
    mute = true;
    g.changed();
  }
  // From now on he stands at his door, and the way in stays open.
  function stay(m) {
    host = Object.assign(m, { way: null, think: 0, still: 0, post: door(), lie: 0, act: 0 });
    Object.assign(g.den.o, { empty: false, open: true });
  }
  // On his way back, or he stands there and looks at the hero, or out into the wood.
  function stand(m, dt) {
    const world = g.world, d = gap(m, s), away = gap(m, m.post);
    let go = null;
    m.idle = (m.idle || 0) + dt;
    if (away > 0.25 && !due) {
      if ((m.think -= dt) < 0) { m.think = 0.8; m.way = world.path(m, m.post); }
      while (m.way?.length && gap(m.way[0], m) < 0.3) m.way.shift();
      const n = m.way?.[0] || m.post, l = Math.max(0.01, gap(n, m)), v = Math.min(l, 1.7 * dt), x = m.x, z = m.z;
      go = [(n.x - m.x) / l, (n.z - m.z) / l];
      g.slide(m, go[0] * v, go[1] * v, 0.24, "hero");
      m.phase += v * 2.6;
      m.still = Math.hypot(m.x - x, m.z - z) < v * 0.15 ? m.still + dt : 0;
      if (m.still > 1.2) { m.still = 0; m.x = n.x; m.z = n.z; g.unstick(m); }
    }
    m.dir += turned((go ? Math.atan2(go[0], go[1]) : d < 10 ? Math.atan2(s.x - m.x, s.z - m.z) : g.den.o.turn || 0) - m.dir) * Math.min(1, dt * (go ? 7 : 4));
    m.move += ((go ? 0.55 : 0) - m.move) * Math.min(1, dt * 10);
    if (g.ally.bear) g.ally.bear(m, dt); else pose(m.rig, { phase: m.phase, move: m.move, idle: m.idle, crouch: 0 });
    m.g.position.set(m.x, g.foot(m), m.z);
    m.g.rotation.set(0, m.dir, 0, "YXZ");
    m.g.visible = g.seen(m);
    if (d > ANEW) mute = false;
    if (!mute && !due && d < CLOSE && (m.l || 0) === (s.l || 0) && !bubble.asks() && !g.hunted(UPON)) start(m);
  }
  return {
    get host() { return host; },
    // They speak with each other for the first time, and nobody disturbs them until he has his answer.
    get lull() { return !!on && peace > 0 && gap(on, s) < 9; },
    // He stands outside: called again and again until they talk, see update() in game.js.
    begin(m, dt = 0.04) {
      if (on || !m || m.down || !s.follow || s.follow.go) return;
      if (!quiet()) return void (held += dt);
      on = m;
      held = 0;
      peace = PEACE;
      g.halt();
      start(m);
    },
    // The hand button before the open door: the hero calls him himself.
    call() { if (host && !g.hunted(UPON) && !due) { bubble.drop(host); yes(host); } },
    step(dt) {
      peace -= dt;
      // Whoever is after him from further away loses him now.
      if (this.lull) for (const f of g.foes) if (f.alert && !f.sleep && !f.spec.timid && gap(f, s) > 3.5) Object.assign(f, { alert: false, calm: 0, aim: 0, act: 0, home: { x: f.x, z: f.z } });
      if (due && (due.t -= dt) <= 0) { const { fn } = due; due = null; fn(); }
      if (host) stand(host, dt);
      // He was asked, and the hero has walked away.
      else if (on && s.follow && !s.follow.yes && gap(on, s) > LEFT) { bubble.drop(on); no(on, true); }
    },
    // Another place, or the page has been loaded again: does somebody wait here for him?
    enter() {
      if (host) g.leave(host);
      on = due = host = null;
      mute = false;
      held = 0;
      const { o } = g.den;
      if (!o || s.follow || !waits(s, o.who) || !open(s, o.who)) return;
      const m = g.figure(o.who);
      // He is not in there any more.
      g.den.fetch(m);
      delete m.out;
      Object.assign(m, { ...door(), dir: o.turn || 0, high: 0, move: 0 });
      g.unstick(m);
      stay(m);
    },
  };
}
