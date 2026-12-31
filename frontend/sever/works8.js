// What works in the trading city: the generator, and after it the lamps, the signs and a tune that calls the crowd; shutters
// that roll up, the goods lift, the door to the roof and the one behind it, the safe, a book. And the story of the place as it
// goes on: what is said, and where the mark leads. The rules of it are in mall.js, how everything looks in city.js, who lives
// on the roof in stalls.js.
import * as T from "three";
import { BRIGHT, Batch, setCut } from "./batch.js";
import { SPOTS8 } from "./city.js";
import { FOES, ITEMS } from "./data.js";
import { count, current, give, take } from "./inventory.js";
import { dispose } from "./models.js";
import { CALL8, DID8, GUARD8, MALL, SAYS8, barred, calls, did, lifts, lit, safe } from "./mall.js";
import { createStalls } from "./stalls.js";
import { PHRASE } from "./tannoy.js";

const { hypot, sin, cos, max, abs, PI } = Math;
// How long he works at each of them. door: so long the door to the roof stands open behind him.
const LONG = { lever: 3, hoist: 1.2, top: 1.2, safe: 4.2, book: 3.2, shutter: 1.1, knock: 0.9, door: 0.9 };
const DOOR = "guard8";

export function createWorks(g) {
  const { s } = g, roof = createStalls(g);
  let W = null, place = null, deeds = [], ill = [], want = [], book = null, seen = {}, waits = null, won = false, talk = 0, tuneAt = 0, bar = 0, gate = null, greeted = 0, inside = false, clock = 0, humAt = 0;
  const here = () => s.zone === MALL && !!W, L = () => s.l || 0, far = (o) => ((o.l || 0) === L() ? hypot(o.x - s.x, o.z - s.z) : 99);
  const mark = (k) => { s.count[DID8[k]] = max(1, s.count[DID8[k]] || 0); };
  // Said once, and only when nothing else is going on.
  const says = (k) => { if (seen[k] || s.count["said8:" + k]) return false; if (g.bubble.busy || g.combat > 0) return false; seen[k] = true; s.count["said8:" + k] = 1; g.speak(SAYS8[k]); return true; };
  // What cannot be said now is tried again for a while: most of it falls into the middle of a fight.
  const tell = (k, sec = 15) => { if (!says(k) && !seen[k] && !s.count["said8:" + k]) want.push({ k, until: clock + sec }); };
  const fuel = () => count(s, "fuel") > 0, roomOf = () => W.roomAt(s.x, s.z, L())?.name || "";
  // What shines outside of the rooms, on the front and on the masts.
  const signs = () => { setCut(W.on8, lit(s) ? BRIGHT : 0); setCut(W.off8, lit(s) ? 0 : BRIGHT); };
  // Some letters burn, go out, stutter and burn again, each of the three groups at its own time.
  const tremble = () => W.sick8.forEach((part, i) => { const t = (clock * (1 + i * 0.13) + i * 1.9) % (3.4 + i), on = lit(s) && place.grid.on && (t > 1.3 || (t > 0.55 && sin(t * 61) + sin(t * 37 + i) > -0.2)); if (on !== ill[i]) setCut(part, (ill[i] = on) ? BRIGHT : 0); });

  // ---------- things to be done by hand ----------
  function deed(k, at, o) { const q = { t: "deed", k, x: at.x, z: at.z, l: at.l || 0, rot: 0, r: 0, size: 1, high: 1.5, g: new T.Group(), deed: o, ...(at.hw ? { hw: at.hw, hd: at.hd } : {}) }; deeds.push(q); g.world.objects.push(q); return q; }
  function lever(up) { if (W.lever) W.lever.rotation.x = up ? 0.35 : 2.3; }
  // One lamp after the other, a needle that falls on an old record, and then the tune: whoever is in the hall turns around.
  function start() {
    take(s, "fuel", 1);
    mark("power");
    g.play("engine7"); g.shake(0.3);
    lever(true);
    for (const [y, x] of [[1.9, -1.6], [2.3, -1.2], [1.6, -1.9]]) g.smoke(SPOTS8.lever.x + x, 0.1 + y, SPOTS8.lever.z - 1.4, 0x5a5650, 2.2, 1.2, 1);
    const long = place.power(SPOTS8.lever, (R) => { const d = hypot((R.r[0] + R.r[2]) / 2 - s.x, (R.r[1] + R.r[3]) / 2 - s.z); if (R.l === L() && d < 24) g.play("relay", max(0.15, 1 - d / 26)); });
    g.later(1500, () => { if (!here()) return; signs(); g.play("jingle8", 0.9); tell("power"); });
    tuneAt = 3.6; bar = 0;
    g.later(2600, () => { if (here()) rouse(); });
    g.gainXp(80); g.event("power8"); g.changed();
    return long;
  }
  // The tune comes out of the middle of the hall. They leave the screens and gather around the fountain, and somebody else has
  // heard it too.
  function rouse() {
    const [x, z] = [SPOTS8.hall.x, SPOTS8.hall.z - 4.9], crowd = g.foes.filter((f) => !(f.l || 0) && !f.alert && !g.hidden(f) && W.roomAt(f.x, f.z, 0)?.name === "Атриум" && !f.spec.boss);
    crowd.forEach((f, i) => { const a = (i / crowd.length) * 2 * PI, r = 2.8 + (i % 3) * 0.7; Object.assign(f, { gaze: [x, z], busy: true, seek: { x: x + sin(a) * r, z: z + cos(a) * r } }); });
    if (!did(s, "boss")) g.later(2400, () => { if (here()) summon(true); });
  }
  // He breaks in through the doors of glass, his row of trolleys before him.
  function summon(loud) {
    if (!FOES.storekeeper || g.foes.some((f) => f.kind === "storekeeper")) return;
    const at = loud ? { x: SPOTS8.door.x - 2.6, z: SPOTS8.door.z - 2.6 } : SPOTS8.boss, f = g.spawn("storekeeper", at.x, at.z, { l: 0, id: "storekeeper" });
    f.dir = f.face = PI;
    if (!loud) return;
    for (const d of place.doors) if (!d.l && !d.free && !d.lock && abs(d.z - (SPOTS8.door.z - 1.4)) < 0.5) place.openDoor(d, -1);
    g.play("glass8", 0.5 + 0.5 * max(0, 1 - far(at) / 24)); g.play("roll8", 0.8); g.shake(0.25);
    g.burst(at.x, 1, at.z + 1.2, [0xd8f0f4, 0xb0d4dc, 0xffffff], 26, 2.4, 0.09);
    g.noise(14, { x: at.x, z: at.z, l: 0 });
  }
  // Up and down in the cage of steel.
  function ride(to) { g.play("hoist8"); g.veil(() => { g.land(to); g.play("bolt8", 0.6); }); }
  // The gold that finds no room in his backpack stays in the safe until he comes back for it.
  const gold = () => s.places[MALL]?.gold || [];
  function loot8(list) {
    const rest = [];
    list.forEach(([k, n], i) => { const no = give(s, k, n); if (no) rest.push([k, no]); if (n - no) g.later(300 + i * 330, () => g.float("+" + (n - no) + " " + ITEMS[k].name, "good", k)); });
    if (rest.length) (s.places[MALL] ??= {}).gold = rest; else if (s.places[MALL]) delete s.places[MALL].gold;
    return rest.length;
  }
  function open() {
    if (did(s, "plan")) { if (loot8(gold())) g.fail("Рюкзак полон"); else g.play("clang", 0.7); return g.changed(); }
    if (give(s, "plan2", 1)) return g.fail("Ваш рюкзак полон");
    mark("plan");
    g.play("clang", 0.7); g.play("chapter"); g.float("+1 " + ITEMS.plan2.name, "good", "plan2"); g.gainXp(150);
    g.banner("Часть 2 из 3", "Чертёж тарана и брони");
    if (loot8([["gold", 4], ["gem", 1]])) g.later(1200, () => g.say("Рюкзак полон. Золото ждёт в сейфе"));
    g.later(3600, () => tell("plan", 25));
    if (W.safe8) W.safe8.visible = true;
    g.changed();
  }
  function read() {
    s.count["once:book8"] = 1;
    book?.removeFromParent(); if (book) { dispose(book); const own = book.userData.h?.own, i = own?.indexOf(book) ?? -1; if (i >= 0) own.splice(i, 1); } book = null;
    g.play("level"); g.float("+1 очко навыков", "good"); g.gainXp(60);
    g.later(900, () => says("book"));
    g.changed();
  }
  // key: what the hand button says, no: why it does not work now, busy: while he is at it.
  const DEED = {
    lever: () => ({ on: () => !lit(s), key: "Запустить генератор", no: () => (fuel() ? "" : "Генератор: нужна канистра бензина"), busy: "Завожу генератор", sound: "crank", loud: 6, done: start }),
    hoist: () => ({ on: () => true, key: "Подняться на рынок", no: () => lifts(s), busy: "Вызываю подъёмник", sound: "beep7", done: () => ride(SPOTS8.top) }),
    top: () => ({ on: () => true, key: "Спуститься на парковку", no: () => lifts(s), busy: "Вызываю подъёмник", sound: "beep7", done: () => ride({ ...SPOTS8.hoist, z: SPOTS8.hoist.z + 0.3 }) }),
    safe: () => ({ on: () => !did(s, "plan") || gold().length > 0, get key() { return did(s, "plan") ? "Забрать золото" : "Открыть сейф ключом"; }, no: () => safe(s), get busy() { return did(s, "plan") ? "Забираю золото" : "Открываю сейф"; }, get sound() { return did(s, "plan") ? "rummage" : "dial"; }, done: open }),
    book: () => ({ on: () => !s.count["once:book8"], key: "Прочитать учебник", busy: "Читаю", sound: "page8", done: read }),
  };

  // ---------- the door to the roof ----------
  // Somebody sits behind it. It opens for him alone, and falls shut as soon as he is through.
  const within = () => roomOf() === "Лестница на крышу";
  function knock(o) {
    const d = o.door, out = within(), first = !did(s, "roof");
    g.job({ o, t: 0, long: LONG[out ? "door" : "knock"], sound: out ? "" : "knock8", loud: 0, word: out ? "Отодвигаю засов" : "Стучу", done() {
      const side = (s.x - d.x) * sin(d.turn) + (s.z - d.z) * cos(d.turn) > 0 ? 1 : -1, go = () => { if (!here() || d.free) return; g.play("bolt8"); place.openDoor(d, side); g.play("door", 0.7); gate = { d, inside: out, t: 0 }; };
      if (out) { roof.speak("guard", GUARD8.out); return go(); }
      if (first && greeted < 1) { greeted = 1; roof.speak("guard", GUARD8.knock, 1.3); g.later(1300, () => { if (!here()) return; roof.speak("guard", GUARD8.in); go(); }); } else { roof.speak("guard", first ? GUARD8.in : GUARD8.again); g.later(420, go); }
    } });
  }
  function shut(d) { Object.assign(d, { free: false, lock: DOOR, to: 0, still: false }); W.changed?.(d.x, d.z, d.l); g.play("door", 0.6); g.later(260, () => { if (here()) g.play("bolt8", 0.7); }); gate = null; }
  function doorway(dt) {
    if (!gate) return;
    gate.t += dt;
    const { d } = gate, z = s.z - d.z, near = abs(s.x - d.x) < 0.9 && abs(z) < 0.85 && L() === d.l;
    if (!near && (gate.t > 5 || (z < 0) !== gate.inside || hypot(s.x - d.x, z) > 3)) shut(d);
  }

  // ---------- the tune ----------
  // Loud in the hall, less on the gallery and in the shops, on the roof one only hears that there is something.
  function tune(dt) {
    if (!lit(s) || (tuneAt -= dt) > 0) return;
    tuneAt = PHRASE;
    const l = L(), d = hypot(s.x - SPOTS8.hall.x, s.z - (SPOTS8.hall.z - 4.9)), v = (l > 1 ? 0.12 : W.inside ? (l ? 0.62 : 1) * max(0.24, 1 - d / 26) : 0.2 * max(0, 1 - d / 46)) * (g.combat > 0 ? 0.7 : 1);
    if (v > 0.03) g.play("tune8", v * 0.8, bar);
    bar = (bar + 1) % 4;
  }

  // The nearest way to something that lies on another floor: the stairs.
  function lead(p) {
    const to = p.l || 0, l = L();
    if (to === l) return { ...p, l };
    const next = to < l ? l - 1 : l + 1, list = place.stairs.filter((q) => (q.a === l && q.b === next) || (q.b === l && q.a === next)).map((f) => g.world.ends(f, l)[0]), near = list.sort((a, b) => hypot(a.x - s.x, a.z - s.z) - hypot(b.x - s.x, b.z - s.z))[0];
    return near ? { x: near.x, z: near.z, l } : { ...p, l };
  }
  const mine = (lock) => lock === "shutter" || lock === DOOR;

  return {
    // He has come to a place, or the page was loaded again.
    enter() {
      deeds = []; ill = []; want = []; W = place = book = gate = null; seen = {}; greeted = 0; tuneAt = 1.2; bar = 0; inside = false;
      roof.leave();
      // At home with the drawing: that was the last of it.
      if (s.zone === 0 && did(s, "plan") && !did(s, "home")) { mark("home"); g.later(2600, () => { if (s.zone === 0) g.speak(SAYS8.home); }); g.gainXp(60); g.changed(); }
      if (s.zone !== MALL || !g.world.place) return;
      place = g.world.place; W = place.W;
      for (const k of Object.keys(DEED)) deed(k, SPOTS8[k], DEED[k]());
      roof.enter(W, place, deed);
      if (!s.count["once:book8"]) textbook();
      for (const q of place.doors) if (mine(q.lock)) q.slow = q.lock === DOOR ? 6 : 1.25;
      signs();
      won = did(s, "boss");
      if (lit(s)) { place.power(null); lever(true); if (!won) summon(false); }
      // Nobody is left without petrol: as long as it is dark a canister stands where the lorries were unloaded.
      else if (!fuel()) { const f = place.finds.find((q) => q.o.sure?.fuel && !q.l), m = s.places[MALL]?.loot; if (f && m?.[f.id] && !m[f.id].k) { delete m[f.id]; f.list = null; f.at.clear(); f.empty = false; } }
    },
    // ---------- the hand ----------
    on: (o) => o.deed.on(),
    label: (o) => o.deed.no?.() || o.deed.key,
    no: (o) => o.deed.no?.() || "",
    use(o) {
      if (o.deed.open) return o.deed.open(o);
      const no = o.deed.no?.();
      if (no) { g.play("deny"); if (o.k === "lever") says("fuel"); return g.fail(no); }
      g.job({ o, t: 0, long: LONG[o.k], sound: o.deed.sound, loud: o.deed.loud || 0, word: o.deed.busy, done: o.deed.done });
    },
    // ---------- doors ----------
    owns: mine,
    why: (lock) => barred(s, lock),
    get says() { return { shutter: "Поднять роллету", [DOOR]: here() && within() ? "Выйти к магазинам" : "Постучать" }; },
    hue: { shutter: "#ffb040", [DOOR]: "#7fe08a" },
    open(o, wake) {
      const d = o.door, no = barred(s, d.lock);
      if (d.lock === DOOR) return knock(o);
      if (no) { g.play("drop"); says("shutter"); return g.fail(no); }
      g.job({ o, t: 0, long: LONG.shutter, sound: "beep7", loud: 0, word: "Поднимаю роллету", done() {
        const side = (s.x - d.x) * sin(d.turn) + (s.z - d.z) * cos(d.turn) > 0 ? 1 : -1;
        g.play("grant");
        g.later(240, () => {
          if (!here() || d.free) return;
          place.openDoor(d, side); s.open[d.id] = side;
          g.play("shutter8"); g.shake(0.1); g.noise(9, { x: d.x, z: d.z, l: d.l });
          const c = cos(d.turn), n = sin(d.turn), y = g.foot({ x: d.x, z: d.z, l: d.l });
          for (let i = -2; i < 3; i++) g.smoke(d.x + c * i * 0.5, y + 0.2, d.z - n * i * 0.5, 0xb8b4aa, 1.6, 0.9, 1);
          g.gainXp(20); wake(d); g.changed();
        });
      } });
    },
    muster() {},
    // From the roof the lift is the way down to the car, once it runs. Nothing: then it is the stairs, like everywhere.
    exit: () => (here() && L() === 2 && !lifts(s) ? { ...SPOTS8.top } : null),
    // ---------- the story ----------
    calling(since) {
      if (!calls(s)) { waits = null; return false; }
      if (waits === null || since < waits) waits = since;
      return since > 5 && since - waits > 20;
    },
    call() {
      mark("call");
      // As with the bunker: as long as the story goes on the mark stays with that. In the city it leads through the city.
      if (s.zone === MALL) s.count.led = 1;
      if ((!current(s) || s.zone === MALL) && (["main", "wheels"].includes(s.track || "main") || g.follows() !== s.track)) s.track = "city";
      g.play("bell"); g.banner(...CALL8);
      g.later(900, () => g.speak(SAYS8.call));
      g.event("call8");
    },
    // Where the mark leads for a step of the line.
    goal(k) {
      if (k === "home") return { zone: 0 };
      if (s.zone !== MALL || !W) return { zone: MALL };
      if (k === "go") return { at: lead(SPOTS8.lever) };
      if (k === "power") return fuel() ? { at: lead(SPOTS8.lever), tip: "Залейте бензин в генератор" } : { at: lead(SPOTS8.fuel), tip: "Найдите канистру бензина" };
      if (k === "boss") { const f = g.foes.find((v) => v.kind === "storekeeper"); return { at: f && (f.l || 0) === L() && far(f) < 16 ? f : lead(SPOTS8.hall) }; }
      if (k === "roof") return { at: lit(s) && !W.inside ? SPOTS8.hoist : L() === 1 && !within() ? SPOTS8.knock : lead(SPOTS8.market) };
      return { at: lead(SPOTS8.safe) };
    },
    step(dt) {
      if (!here()) return;
      clock += dt;
      doorway(dt);
      tune(dt);
      roof.step(dt);
      if (lit(s) && !L() && (humAt -= dt) < 0) { humAt = 2.2; const d = far(SPOTS8.lever); if (d < 9) g.play("hum7", 0.5 * (1 - d / 10)); }
      if (L() === 2 && !did(s, "roof")) { mark("roof"); g.banner("Живой рынок", "Крыша торгового города"); g.play("chapter"); g.event("roof8"); g.changed(); }
      if ((talk -= dt) < 0) {
        talk = 0.5;
        const R = roomOf();
        if (R === "Атриум" && !lit(s) && s.z < SPOTS8.hall.z - 2) says("hall");
        else if (R === "Атриум" && !lit(s) && s.count["said8:hall"]) says("dark");
        else if (R === "Продукты") says("food");
        else if (R === "Игрушки") says("toys");
        else if (R === "Кинотеатр") says("film");
        else if (R === "Ювелирный") says("gold");
        else if (L() === 2) says("roof");
        if (want.length) want = want.filter((q) => clock < q.until && !says(q.k));
      }
      if (!won && did(s, "boss")) { won = true; g.later(3600, () => tell("won", 25)); }
    },
    // For every picture: whoever lives on the roof moves, his torch in dark shops.
    show(dt, dark, facing, floor) {
      if (!here()) return;
      roof.show(dt);
      tremble();
      if (book) { const own = L() === 1 && W.inside; book.visible = !!own; book.userData.light.material.opacity = 0.42 + 0.24 * sin(clock * 3); }
      const R = W.roomAt(s.x, s.z, L()), k = R && L() < 2 && !R.lit && !R.bare0 ? max(0, 1 - (place.dusk - 0.3) * 1.6) : 0;
      if (k > 0.02) { const t = g.torch; t.color.setHex(0xffe2b0); t.distance = 9; t.intensity = 15 * k; t.position.set(s.x + sin(facing) * 1.7 + 0.35, floor + 1.7, s.z + cos(facing) * 1.7 + 0.6); }
    },
    get deeds() { return deeds; }, get on8() { return !!W; }, power: start, rouse, summon, roof, get gate() { return gate; },
  };

  // It lies open on the desk of the bookshop, under a lamp that is out. One sees that it is something.
  function textbook() {
    const old = [W.l, W.level], at = SPOTS8.book; W.l = 1; W.level = W.houses.find((h) => h.id === "mall:1");
    const b = new Batch(); b.at(0, 0); b.box("*plain", 0x2a6a4a, 0, 0, 0, 0.42, 0.02, 0.3); for (const k of [-1, 1]) b.soft("*plain", 0xf4efe0, k * 0.1, 0.02, 0, 0.19, 0.035, 0.27, 0.012, 0, 0, k * -0.08).box("plain", 0x3a3a34, k * 0.1, 0.058, -0.03, 0.13, 0.002, 0.16, 0, 0, k * -0.08); b.box("*plain", 0xc83a2c, 0.02, 0.05, 0.1, 0.016, 0.012, 0.16);
    book = W.own(b.mesh(), at.x, W.level.y + 0.1 + 0.79, at.z - 0.78, 0.25);
    book.userData.h = W.level;
    const light = new T.Sprite(new T.SpriteMaterial({ map: g.halo, color: 0xffe0a0, transparent: true, opacity: 0.5, depthWrite: false, blending: T.AdditiveBlending, fog: false }));
    light.scale.setScalar(0.9); light.position.y = 0.1; book.add(light); book.userData.light = light;
    [W.l, W.level] = old;
  }
}

