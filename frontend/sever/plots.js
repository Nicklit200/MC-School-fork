// The beds and the hens in the yard while he is there: what his hand does at them, the window in which he chooses what to sow,
// how they grow before his eyes, who tramples them, and the hens that walk about. What grows and how fast: field.js, how it
// looks: beds.js, how the window looks: plots.css.
import * as T from "three";
import { ITEMS } from "./data.js";
import { needOf } from "./cycle.js";
import { enough } from "./inventory.js";
import { wider } from "./stock.js";
import { glyph } from "./icons.js";
import { glass, CROPS, FLOCK, NEST, RIPE, WHEN, beds, choose, collect, hers, label, made, reap, ripe, packets, seeds, seen, starving, tread, until, yieldOf } from "./field.js";
import { HOUSE, NESTS, RUN, TROUGH, hen, raise } from "./beds.js";
import { Kit, ball } from "./models.js";
import { mow } from "./mine.js";
import { more } from "./sound.js";
import { pace, unitOf } from "./village.js";

more(({ tone, hiss, rnd, sfx }) => ({
  // Leaves that rustle and something that comes out of the ground.
  pluck(t, v = 1) { for (let i = 0; i < 3; i++) hiss(t + i * 0.07, 0.09, rnd(2400, 4200), 0.13 * v, { q: 0.9, attack: 0.02 }); tone(150, t + 0.16, 0.09, 0.2 * v, "sine", sfx(), 0.004, 1.9); },
  // Earth under the hoe, and water on dry ground.
  hoe(t, v = 1) { hiss(t, 0.07, 620, 0.42 * v, { type: "lowpass" }); hiss(t + 0.03, 0.12, 1900, 0.14 * v, { q: 0.8 }); tone(96, t, 0.09, 0.2 * v, "sine", sfx(), 0.002, 0.6); },
  pour(t, v = 1) { hiss(t, 0.7, 1300, 0.11 * v, { q: 0.6, attack: 0.12, bend: 1.4 }); for (let i = 0; i < 6; i++) tone(rnd(420, 900), t + rnd(0.05, 0.6), 0.05, 0.03 * v, "sine", sfx(), 0.004, 1.5); },
  // A hen has something to say, and one that runs for her life has more.
  cluck(t, v = 1) { const f = rnd(420, 560); for (const [i, l] of [[0, 0.05], [0.13, 0.05], [0.26, 0.16]].slice(rnd(0, 2) | 0)) { tone(f * (l > 0.1 ? 1.25 : 1), t + i, l, 0.055 * v, "sawtooth", sfx(), 0.008, l > 0.1 ? 0.72 : 0.86); hiss(t + i, l, 1700, 0.05 * v, { q: 3 }); } },
  squawk(t, v = 1) { for (let i = 0; i < 4; i++) { tone(rnd(560, 820), t + i * 0.11, 0.1, 0.075 * v, "sawtooth", sfx(), 0.006, 1.3); hiss(t + i * 0.11, 0.08, 2300, 0.08 * v, { q: 1.6 }); } },
}));

const JUICE = { potato: [0xe0b070, 0x5f4231, 0x7f9040], cabbage: [0xc6e59a, 0x5fae86, 0x5f4231], corn: [0xffcf33, 0x8fa844, 0x5f4231], gourd: [0xff8418, 0x6f9a48, 0x5f4231] };
const CLOD = [0x5f4231, 0x7a5742, 0x4a3125];
const over = (o, p) => Math.abs(p.x - o.x) < o.desk.hw && Math.abs(p.z - o.z) < o.desk.hd;
const turned = (o, x, z) => { const c = Math.cos(o.rot || 0), n = Math.sin(o.rot || 0); return { x: o.x + x * c + z * n, z: o.z + z * c - x * n }; };
const angle = (a) => Math.atan2(Math.sin(a), Math.cos(a));

// g: what the game lends it. open(id): a window, speak(words): what the hero says, float, burst, play: what is seen and heard.
export function createPlots(g) {
  const { s } = g, far = (o) => Math.hypot(o.x - s.x, o.z - s.z), loud = (o) => Math.max(0, 1 - far(o) / 12), speed = () => pace(s);
  // at: the bed the window is about. sure: a second tap digs over what grows there.
  let at = null, sure = "";

  // ---------- his hand ----------
  function told(o, k, n) { g.float({ x: o.x, z: o.z }, "+" + n + " " + ITEMS[k].name + " на склад"); g.gainXp(4); g.event("get:" + k, n); g.changed(); }
  function harvest(o) {
    const b = o.built, k = b.crop, n = reap(s, b, !hers(s));
    if (!n) return g.fail("Склад полон. " + wider(s));
    g.play("pluck");
    g.burst(o.x, 0.35, o.z, JUICE[k], 16, 1.1, 0.09);
    told(o, k, n);
    if (b.left) g.say("Склад полон: на грядке осталось " + b.left);
  }
  function gather(o) {
    const n = collect(s, o.built), q = turned(o, NESTS.x, NESTS.z);
    if (!n) return g.fail("Склад полон. " + wider(s));
    g.play("pick");
    g.burst(q.x, 0.6, q.z, [0xf2d890, 0xfdf3e2], 7, 0.5, 0.05);
    told(o, "egg", n);
  }
  // Returns what keeps him busy for a moment, or nothing: then it is done already or a window has opened.
  function use(o) {
    const b = o.built;
    if (o.t === "coop") return b.eggs ? gather(o) : void g.say(label(s, b));
    if (ripe(b)) return { o, t: 0, long: 1.3, sound: "hoe", word: "Собираю урожай", done: () => harvest(o) };
    open(b);
  }
  function open(b = null) {
    at = b || beds(s).find((q) => !q.crop) || beds(s)[0] || null;
    sure = "";
    g.open("field");
  }

  // ---------- the window ----------
  // Where the seed can be had, as long as he has none of it. Before anything gets him to the farm: a packet of them, and that can become any of these.
  const PACKET = "Семена из ящиков в бору", WHERE = { potato: "Огород на Тихой ферме", cabbage: "Огород на Тихой ферме", corn: "Поле на Тихой ферме", gourd: "За огородом на Тихой ферме" };
  const FOR = { potato: "Для котла и яичницы", cabbage: "Для котла, хрустит", corn: "Курам, в кашу и на бензин", gourd: "Для рагу и супа" };
  function view({ art, btn }) {
    if (!at || !s.built.includes(at)) at = beds(s)[0] || null;
    const b = at, all = beds(s), her = hers(s), v = speed() * glass(s);
    if (!b) return '<section class="plan narrow"><h1>Грядка</h1><p>Грядки за кухней: их разбивают в окне «База».</p></section>';
    const state = !b.crop ? (b.flat ? "Затоптали. Посеять заново" : "Пустая. Что посеять?") : ripe(b) ? ITEMS[b.crop].name + ": созрело" : ITEMS[b.crop].name + ": ещё " + WHEN(until(b, v));
    const tab = (q, i) => '<button data-op="plot:bed:' + i + '" class="' + (q === b ? "on" : "") + (ripe(q) ? " ripe" : "") + '" aria-label="Грядка ' + (i + 1) + '">' + (q.crop ? art(q.crop) : glyph("sprout")) + '<i class="line"><i style="width:' + (q.crop ? Math.min(100, q.grown * 100) : 0) + '%"></i></i></button>';
    const more = enough(s, "field") ? "" : '<button data-op="plot:more" class="more" aria-label="Ещё грядка">' + glyph("plus") + "</button>";
    const card = (k) => {
      const have = seeds(s, k), here = b.crop === k && !ripe(b), next = b.next === k, later = her && b.crop && !here, n = yieldOf(k, !her);
      const go = here && !b.next ? ["Растёт", ""] : here ? ["Оставить", ""] : next ? ["Будет следующей", "on"] : !have ? ["Нет семян", ""] : later ? ["Следующей", "teal"] : b.crop && !ripe(b) ? [sure === k ? "Точно?" : "Вместо этой", sure === k ? "red" : "teal"] : ["Посеять", "gold"];
      return '<article class="' + (here ? "here" : next ? "next" : "") + (have || here || next ? "" : " short") + '"><h3>' + ITEMS[k].name + '</h3><div class="in">' + art(k) + "<b>" + (have > packets(s) ? "есть " + (have - packets(s)) : have ? "семена: " + have : "нет") + "</b></div><p><b>+" + Math.round(n * unitOf(k)) + " еды" + (her ? " в день" : "") + "<small>" + n + " шт.</small></b>" + (have || here || next ? FOR[k] : needOf(s, 4) ? PACKET : WHERE[k]) + "</p>" + btn("plot:sow:" + k, go[0], go[1] + " wide", (here && !b.next) || (!have && !next && !here)) + "</article>";
    };
    const sum = made(s, v).filter((p) => p.id !== "coop").reduce((a, p) => a + p.units, 0);
    return '<section class="plots"><header>' + glyph("sprout") + "<h2>Грядки</h2><span>" + state + '</span></header><div class="patch"><nav>' + all.map(tab).join("") + more + '</nav><div class="crops">' + Object.keys(CROPS).map(card).join("") + "</div></div>" +
      '<p class="note">' + (sure ? "То, что растёт, пропадёт." : her ? (sum ? "Все грядки вместе дают " + sum + " еды в день. Галина сеет и собирает сама." : "Одна штука на семена. Дальше Галина справится сама.") : "Одна штука на семена, созреет за " + WHEN(RIPE / v) + ". С фермером урожай будет вдвое больше.") + "</p></section>";
  }
  // A tap in it.
  function run(op, a) {
    if (op === "more") return void g.open("craft", { tab: "build", recipe: "field" });
    if (op === "bed") { at = beds(s)[+a] || at; sure = ""; return true; }
    if (op !== "sow" || !at) return true;
    const b = at, o = g.world.objects.find((v) => v.built === b);
    if (b.next === a) { delete b.next; sure = ""; return true; }
    // What grows is only dug over when he says so twice.
    if (!hers(s) && b.crop && !ripe(b) && sure !== a) { sure = a; return true; }
    sure = "";
    if (ripe(b) && !hers(s) && o) harvest(o);
    const done = choose(s, b, a);
    if (done === "sown") { g.play("hoe"); if (o) { show(o, 0, 0); g.burst(o.x, 0.25, o.z, CLOD, 14, 0.8, 0.08); } g.event("sow:" + a, 1); g.changed(); if (beds(s).every((q) => q.crop)) { g.close(); return; } at = beds(s).find((q) => !q.crop) || b; } else g.play(done ? "drop" : "full");
    return true;
  }

  // ---------- how they grow ----------
  function show(o, clock, dt) {
    // No grass between the plants. Where it stands now is written down with it.
    const spot = o.x + ":" + o.z + ":" + o.rot, box = o.desk || o;
    if (o.mown !== spot) { o.mown = spot; mow(o.g.parent, { x: o.x, z: o.z, hw: box.hw, hd: box.hd }); }
    if (o.t === "coop") return roam(o, clock, dt);
    const b = o.built, now = seen(b), was = o.fill || {};
    if (now.crop !== was.crop || now.step !== was.step || now.flat !== was.flat) {
      o.fill = now;
      g.restyle(o);
      // One step further before his eyes: it stretches for a moment.
      if (now.crop && now.step > (was.step || 0) && dt && far(o) < 16) { o.pop = 1; g.burst(o.x, 0.3, o.z, now.step === 3 ? JUICE[now.crop] : [0x7fc055, 0x4f9a44], 9, 0.6, 0.06); }
      // The first time nobody else will do it.
      if (now.step === 3 && now.crop && !hers(s) && !s.count["once:ripe"] && dt) { s.count["once:ripe"] = 1; g.speak("Созрело! Пора собирать урожай."); }
    }
    o.pop = Math.max(0, (o.pop || 0) - dt * 1.6);
    const [from, to] = [[0, 0.12], [0.12, 0.5], [0.5, 1], [1, 2]][now.step];
    if (far(o) < 26) raise(o.g, now, Math.min(1, (b.grown - from) / (to - from)), Math.sin(o.pop * Math.PI) * 0.22);
  }

  // ---------- the hens ----------
  const EGG = [0xfdf3e2, 0xe8c09a, 0xfaead2, 0xfdf3e2, 0xe2b48c];
  function flock(o) {
    if (!o.flock) {
      o.flock = new T.Group();
      o.hens = Array.from({ length: FLOCK }, (_, i) => { const m = hen(i); o.flock.add(m); return { m, x: 0.2 + (i % 3) * 0.45, z: -0.1 + (i % 2) * 0.6, a: i * 1.7, t: i * 0.5, go: false, peck: 0, phase: i, y: 0 }; });
      o.eggs = EGG.map((hex, i) => { const m = new Kit().add("plain", ball, hex, [0, 0, 0], [0.11, 0.1, 0.145], [0, i, 0]).mesh(o.flock); m.position.set(NESTS.x + (i % 2) * 0.1 - 0.04, 0.6, NESTS.z - 0.26 + i * 0.13); m.traverse((q) => (q.castShadow = false)); return m; });
    }
    if (o.flock.parent !== o.g) o.g.add(o.flock);
  }
  const wall = (x, z) => Math.abs(x) > RUN[0] - 0.24 || Math.abs(z) > RUN[1] - 0.24 || (Math.abs(x - HOUSE.x) < HOUSE.hw + 0.14 && Math.abs(z - HOUSE.z) < HOUSE.hd + 0.14) || (Math.abs(x - NESTS.x) < 0.28 && z < NESTS.z + 0.5) || (Math.abs(x - TROUGH.x) < 0.42 && Math.abs(z - TROUGH.z) < 0.16) || Math.hypot(x - 1.25, z + 0.35) < 0.26;
  function roam(o, clock, dt) {
    flock(o);
    const b = o.built, away = far(o);
    o.eggs.forEach((m, i) => { m.visible = i < Math.min(NEST, b.eggs || 0); });
    if (away > 26 || !dt) return;
    // Somebody comes who is no farmer: they run about and cry.
    const danger = g.foes.some((f) => f.alert && !f.spec.timid && Math.hypot(f.x - o.x, f.z - o.z) < 9);
    o.fear = danger ? 1.6 : Math.max(0, (o.fear || 0) - dt);
    if ((o.voice = (o.voice ?? 3) - dt) < 0) { o.voice = o.fear ? 0.5 + Math.random() * 0.7 : 5 + Math.random() * 9; if (away < 11) g.play(o.fear ? "squawk" : "cluck", loud(o) * (o.fear ? 0.9 : 0.6)); }
    if (o.fear && (o.fluff = (o.fluff || 0) - dt) < 0) { o.fluff = 0.35; const q = o.hens[Math.floor(Math.random() * FLOCK)], p = turned(o, q.x, q.z); if (away < 14) g.burst(p.x, 0.4, p.z, [0xf6efe0, 0xe0a050, 0xc8743a], 2, 0.5, 0.05); }
    const c = Math.cos(o.rot || 0), n = Math.sin(o.rot || 0), hx = (s.x - o.x) * c - (s.z - o.z) * n, hz = (s.z - o.z) * c + (s.x - o.x) * n;
    for (const q of o.hens) {
      const shy = Math.hypot(q.x - hx, q.z - hz) < 0.8, fast = o.fear > 0 || shy;
      if ((q.t -= dt) < 0 || (fast && !q.fast)) {
        q.fast = fast;
        q.go = fast || !q.go;
        q.t = fast ? 0.35 + Math.random() * 0.5 : q.go ? 0.6 + Math.random() * 1.6 : 1.2 + Math.random() * 3;
        q.a = shy ? Math.atan2(q.x - hx, q.z - hz) + Math.random() - 0.5 : fast ? q.a + (Math.random() - 0.5) * 4 : q.go ? Math.atan2((Math.random() - 0.35) * 2.4 - q.x, (Math.random() - 0.4) * 2 - q.z) : q.a;
        // Where the corn lies they stay longest.
        if (q.go && !fast && !starving(s) && Math.random() < 0.4) q.a = Math.atan2(TROUGH.x + (Math.random() - 0.5) * 0.6 - q.x, TROUGH.z - 0.3 - q.z);
      }
      q.turn = (q.turn ?? q.a) + angle(q.a - (q.turn ?? q.a)) * Math.min(1, dt * (q.fast ? 14 : 6));
      if (q.go) {
        const v = dt * (q.fast ? 2.4 : 0.55), x = q.x + Math.sin(q.turn) * v, z = q.z + Math.cos(q.turn) * v;
        if (wall(x, z) && !wall(q.x, q.z)) { q.a += 2.2; q.turn += 0.5; } else { q.x = x; q.z = z; }
        q.phase += dt * (q.fast ? 24 : 11);
        if (wall(q.x, q.z)) { q.x += (0.55 - q.x) * dt * 2; q.z += (0.25 - q.z) * dt * 2; }
      }
      // It pecks when it stands, and nods when it walks.
      const down = !q.go && Math.sin(clock * 2.3 + q.phase * 9) > -0.1 ? 1 : 0;
      q.peck += (down - q.peck) * Math.min(1, dt * 10);
      q.m.position.set(q.x, 0.04 + (q.go ? Math.abs(Math.sin(q.phase)) * (q.fast ? 0.1 : 0.025) : 0), q.z);
      q.m.rotation.set(q.peck * 0.42, q.turn, q.fast ? Math.sin(q.phase) * 0.14 : 0, "YXZ");
      const { head } = q.m.userData;
      head.rotation.x = q.peck * (0.75 + Math.sin(clock * 13 + q.phase) * 0.25);
      head.position.z = 0.13 + (q.go ? Math.sin(q.phase) * 0.03 : 0);
    }
  }

  // ---------- who runs over them ----------
  let look = 0;
  function tick(dt) {
    if (s.zone || (look -= dt) > 0) return;
    const step = 0.12 - Math.min(0, look);
    look = 0.12;
    if (!g.foes.length) return;
    for (const o of g.world.objects) if (o.t === "field" && o.built.crop) {
      const on = g.foes.filter((f) => !f.sleep && !f.spec.timid && over(o, f)), k = o.built.crop;
      if (!on.length || !tread(o.built, step * on.reduce((a, f) => a + (f.spec.big || f.kind === "heavy" ? 2 : 1), 0))) { if (on.length && Math.random() < 0.3) g.burst(on[0].x, 0.2, on[0].z, JUICE[k], 2, 0.5, 0.05); continue; }
      g.burst(o.x, 0.3, o.z, [...JUICE[k], ...CLOD], 18, 1.2, 0.09);
      g.play("crumble");
      g.say("Урожай пропал: " + ITEMS[k].name.toLowerCase());
      g.changed();
    }
  }
  return {
    use, open, view, run, show, tick, harvest, gather,
    said: (o) => label(s, o.built, speed()),
    // Is there something for his hand to do? If not, whoever stands beside him comes first.
    due: (o) => (o.t === "coop" ? !!o.built.eggs : !o.built.crop || ripe(o.built)),
    get at() { return at; },
    // For her, see farmwork.js: she brings it in before his eyes. Returns what and how many.
    take(o) {
      const b = o.built;
      if (o.t === "coop") { const n = b.eggs ? collect(s, b) : 0; if (n) g.changed(); return n ? ["egg", n] : null; }
      if (!ripe(b)) return null;
      const k = b.crop, n = reap(s, b, false);
      if (n) { g.burst(o.x, 0.35, o.z, JUICE[k], 14, 1, 0.08); if (far(o) < 13) { g.play("pluck", loud(o)); g.float({ x: o.x, z: o.z }, "+" + n + " " + ITEMS[k].name); } g.changed(); }
      return n ? [k, n] : null;
    },
  };
}
