// What works on the old airfield: the generator at the tower, and after it the lamps, the table of departures whose letters fall into
// place, the belt with the cases; the big switch on top of the tower and what it sets going; a pump that fills his cans; black marks
// of tyres on the concrete. And the story of the place as it goes on: what is said, and where the mark leads. The rules of it are in
// flight.js, the plan in airfield.js, how things look in apron.js.
import * as T from "three";
import { SPOTS12 } from "./airfield.js";
import { bag } from "./apron.js";
import { BRIGHT, Batch, setCut } from "./batch.js";
import { FOES, ITEMS } from "./data.js";
import { CALL12, CASES, DID12, FIELD, FLIGHTS, HER, LOCKS, RELOAD, SAYS12, TOWER, barred, calls, dark, did, firm, inside, lit } from "./flight.js";
import { sheet as drawing } from "./gromparts.js";
import { count, current, give, take } from "./inventory.js";
import { hash, random } from "./loot.js";
import { dispose } from "./models.js";
import "./airsounds.js";

const { hypot, sin, cos, max, min, abs, floor, PI } = Math;
// How long he works at each of them.
const LONG = { gen: 3, pump: 1.5, lights: 1.6, radio: 1.1, plan: 1.2, case: 0.95, shop: 1.4 };
// How big the thing is his hand reaches for: he may stand at any side of it.
const SIZE = { gen: 0.95, pump: 0.6, lights: 0.4, radio: 0.3, plan: 0.5 };
// The belt: metres in a second, how far one case is behind the other, how high it drops.
const BELT = { pace: 0.62, gap: 2.1, drop: 1.1 };
const TONES = [0x7a4a30, 0x3f5a6a, 0x8a3a4a, 0x4a6a4a, 0xc8a04a, 0x2f4a7a, 0xb8b0a0, 0xc8502c, 0x5a3a6a];

export function createField(g) {
  const { s } = g;
  let W = null, place = null, deeds = [], seen = {}, want = [], waits = null, won = false, clock = 0, talk = 0, humAt = 0, idleAt = 20, said = -99, wide = 1, look = 0, sheet = null, hero = null, table = null, belt = null, scope = null, marks = null, sleeper = null, heard = 0, flow = -1, glows = null;
  const here = () => s.zone === FIELD && !!W, L = () => s.l || 0, far = (o) => ((o.l || 0) === L() ? hypot(o.x - s.x, o.z - s.z) : 99);
  const mark = (k) => { s.count[DID12[k]] = max(1, s.count[DID12[k]] || 0); };
  // Said once, and only when nothing else is going on.
  const says = (k) => { if (seen[k] || s.count["said12:" + k]) return false; if (g.bubble.busy || g.combat > 0) return false; seen[k] = true; s.count["said12:" + k] = 1; g.speak(SAYS12[k]); return true; };
  // What cannot be said now is tried again for a while: most of it falls into the middle of a fight.
  const tell = (k, sec = 15) => { if (!says(k) && !seen[k] && !s.count["said12:" + k]) want.push({ k, until: clock + sec }); };
  const fuel = () => count(s, "fuel") > 0, roomOf = () => W.roomAt(s.x, s.z, L())?.name || "";
  // What shines outside of the rooms, and the six pieces of the runway. on: how many of them.
  const shine = (on = did(s, "lights") ? 6 : 0) => { setCut(W.on12, lit(s) ? BRIGHT : 0); W.strip12.forEach((part, i) => setCut(part, i < on ? BRIGHT : 0)); W.lit12 = lit(s); glows?.geometry.setDrawRange(0, lit(s) ? glows.userData.upTo[on] : 0); };

  // ---------- the voice of the field ----------
  // It comes out of the horn that is nearest to him, or up there out of the desk itself. Never twice in a breath.
  function voice(text, sec = 3.2, own = null) {
    const list = L() ? [] : W.horns12, q = list.map((h) => [hypot(h.x - s.x, h.z - s.z), h]).sort((a, b) => a[0] - b[0])[0], at = L() || !q || q[0] > 15 ? { x: s.x + 1.6, z: s.z - 2.2, l: L() } : q[1];
    said = clock;
    g.play(own ? "ether" : "tannoy12", own ? 0.7 : max(0.3, 1 - (q?.[0] || 0) / 60));
    g.bubble.say({ x: at.x, z: at.z, l: at.l, k: "radio", name: own || TOWER.name }, text, sec);
  }
  // In the fight it says what is coming, but not every time.
  function tell12(k) {
    if (!here() || !lit(s) || clock - said < (k === "stuck" ? 5 : 9)) return;
    const list = [TOWER[k]].flat();
    voice(list[floor(clock) % list.length], 2.2);
  }

  // ---------- things to be done by hand ----------
  function deed(k, at, o, more = {}) { const q = { t: "deed", k, x: at.x, z: at.z, l: at.l || 0, rot: 0, r: 0, size: 1, high: 1.5, g: new T.Group(), deed: o, ...more }; deeds.push(q); g.world.objects.push(q); return q; }
  function start() {
    take(s, "fuel", 1);
    mark("power");
    g.play("engine7"); g.shake(0.3);
    for (const [y, x] of [[1.9, 0.4], [2.3, 0.6], [2.7, 0.3]]) g.smoke(SPOTS12.gen.x + x, y, SPOTS12.gen.z - 2.6, 0x4a4640, 2.4, 1.4, 1);
    const long = place.power(SPOTS12.gen, (R) => { const d = hypot((R.r[0] + R.r[2]) / 2 - s.x, (R.r[1] + R.r[3]) / 2 - s.z); if (!R.l && d < 34) g.play("relay", max(0.12, 1 - d / 36)); });
    g.later(1100, () => { if (!here()) return; shine(); g.play("hum7", 0.8); unlock("tower12"); tell("power"); if (table) table.turn(1.2); });
    g.later(2600, () => { if (here()) { g.noise(20); belt?.load(1); } });
    g.gainXp(80); g.event("power12"); g.changed();
    return long;
  }
  function unlock(lock, quiet = false) { for (const d of place.doors) if (d.lock === lock) { place.openDoor(d, 1, quiet); if (!quiet) { g.play(lock === "den12" ? "shutter8" : "slide7", max(0.2, 1 - far({ x: d.x, z: d.z, l: 0 }) / 40)); s.open[d.id] = 1; } } }
  // As he throws the switch we follow the lamps along the runway, one piece after the other, and come back to him. How much of it.
  const TOUR = 5.2, ALONG = [-25, 17], soft = (u) => u * u * (3 - 2 * u), tour = () => (flow < 0 ? 0 : min(soft(min(1, flow / 0.7)), soft(min(1, max(0, TOUR - flow) / 1))));
  // The light around every lamp of the runway: by day the lamp alone is only a dot. In the order in which they go on.
  function halos() {
    const lamps = W.lamps12.slice().sort((a, b) => a[2] - b[2]), pos = [], hue = [], c = new T.Color(), upTo = [0, 1, 2, 3, 4, 5, 6].map((n) => lamps.filter((l) => l[2] < n).length);
    for (const [x, z, , hex] of lamps) { pos.push(x, 0.34, z); c.setHex(hex); hue.push(c.r, c.g, c.b); }
    const geo = new T.BufferGeometry(); geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); geo.setAttribute("color", new T.Float32BufferAttribute(hue, 3));
    const o = new T.Points(geo, new T.PointsMaterial({ map: g.halo, size: 3.4, vertexColors: true, transparent: true, opacity: 0.85, depthWrite: false, blending: T.AdditiveBlending, fog: false }));
    o.frustumCulled = false; o.renderOrder = 3; o.userData.upTo = upTo;
    W.root.add(o);
    return o;
  }
  // One piece of the runway after the other, then the voice, then hers, and at last the gate of the first hangar.
  function lights() {
    mark("lights");
    if (W.switch12) W.switch12.rotation.x = 0.7;
    g.play("vault7", 0.6); g.shake(0.15); g.gainXp(60); g.event("lights12"); g.changed();
    flow = 0;
    for (let i = 1; i <= 6; i++) g.later(450 + i * 430, () => { if (!here()) return; shine(i); g.play("relay", 0.9); });
    const then = (ms, fn) => g.later(ms, () => { if (here()) fn(); });
    then(3300, () => voice(TOWER.lights, 2.6));
    then(6000, () => voice(HER.said[0], 2.6, HER.name));
    then(8200, () => { voice(HER.said[1], 2.6, HER.name); if (table) table.call(); });
    then(11000, () => { heard = 1; tell("answer", 12); });
    then(9800, () => { if (!did(s, "boss")) summon(true); });
    then(13600, () => { if (!did(s, "boss")) voice(TOWER.tug, 3); });
  }
  // The gate goes up, and he drives out into the light.
  function summon(loud) {
    if (!FOES.tug || g.foes.some((f) => f.kind === "tug")) return;
    const f = g.spawn("tug", loud ? SPOTS12.den.x : SPOTS12.tug.x, loud ? SPOTS12.den.z : SPOTS12.tug.z, { l: 0, id: "tug" });
    // The page was loaded again in the middle of the fight: he is as weak as he was. On a new trip he is whole again.
    const was = s.places?.[FIELD]?.tug; if (was?.[0] === s.trips && was[1] > 0) f.hp = min(f.hp, was[1]);
    f.dir = 0;
    unlock("den12", !loud);
    if (!loud) return;
    g.play("siren7", 0.6); g.play("engine12", 0.7);
    for (let i = -3; i < 4; i++) g.smoke(SPOTS12.den.x + i, 0.4, SPOTS12.den.z + 4.8, 0xc8c0b4, 2.4, 1.4, 1);
  }
  // On one visit the tank gives so many cans: petrol stays something he has to think about. Kept with the number of the trip.
  const TANK = 6, poured = () => (floor((s.count.pump12 || 0) / 100) === (s.trips || 0) ? s.count.pump12 % 100 : 0);
  // He goes on as long as he stands there and has room.
  function fill() {
    if (give(s, "fuel", 1)) return g.fail("Канистры больше некуда класть");
    s.count.pump12 = (s.trips || 0) * 100 + poured() + 1;
    g.float("+1 " + ITEMS.fuel.name, "good", "fuel"); g.play("pour12"); g.changed();
    says("store");
    const o = deeds.find((q) => q.k === "pump");
    g.later(260, () => { if (here() && poured() < TANK && far(o) < 1.9 && !g.busyJob && g.pull() < 0.1 && !(g.combat > 0)) use(o); });
  }
  function fetch() {
    if (give(s, "plan3", 1)) return g.fail("Ваш рюкзак полон");
    mark("plan");
    if (sheet) { sheet.removeFromParent(); dispose(sheet); sheet = null; }
    g.play("chapter"); g.float("+1 " + ITEMS.plan3.name, "good", "plan3"); g.gainXp(150);
    g.banner("Часть 3 из 3", "Чертёж турбины");
    g.later(3600, () => tell("plan", 25));
    g.changed();
  }
  function set() {
    if (give(s, "airradio", 1)) return g.fail("Ваш рюкзак полон");
    mark("radio");
    if (W.set12) { const m = W.set12, h = W.houses.find((q) => q.own.includes(m)); if (h) h.own.splice(h.own.indexOf(m), 1); m.removeFromParent(); dispose(m); W.set12 = null; }
    g.play("bell"); g.float("+1 " + ITEMS.airradio.name, "good", "airradio"); g.gainXp(40); g.changed();
  }
  // key: what the hand button says, no: why it does not work now, busy: while he is at it.
  const DEED = {
    gen: () => ({ on: () => !lit(s), key: "Запустить генератор", no: () => (fuel() ? "" : "Генератор: нужна канистра бензина"), busy: "Завожу генератор", sound: "crank", loud: 6, done: start }),
    pump: () => ({ on: () => true, key: "Налить канистру", no: () => (poured() < TANK ? "" : "Бак пуст, загляните в другой раз"), busy: "Наливаю бензин", sound: "pump12", loud: 3, done: fill }),
    lights: () => ({ on: () => !did(s, "lights"), key: "Включить огни полосы", no: () => dark(s), busy: "Перевожу рубильник", sound: "wheel7", done: lights }),
    radio: () => ({ on: () => !did(s, "radio"), key: "Забрать рацию", busy: "Отключаю рацию", sound: "rummage", done: set }),
    plan: () => ({ on: () => !did(s, "plan"), key: "Забрать чертёж", busy: "Сворачиваю чертёж", sound: "rummage", done: fetch }),
  };
  function use(o) {
    const no = o.deed.no?.();
    if (no) { g.play("deny"); if (o.k === "gen") says("fuel"); return g.fail(no); }
    o.deed.begin?.();
    g.job({ o, t: 0, long: LONG[o.k], sound: o.deed.sound, loud: o.deed.loud || 0, word: o.deed.busy, done: o.deed.done });
  }

  // ---------- the table of departures ----------
  // Its letters hang on little leaves: they turn over and over until the right one has come up.
  function departures() {
    const at = W.board12; if (!at) return null;
    const N = 21, c = document.createElement("canvas"), x = c.getContext("2d"); c.width = 630; c.height = 176;
    const m = new T.Mesh(new T.PlaneGeometry(at.w, at.h), new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), toneMapped: false, fog: false })); m.material.map.anisotropy = 4;
    m.position.set(at.x, at.y + at.h / 2, at.z); W.own(m, m.position.x, m.position.y, m.position.z, at.turn);
    const R = W.roomAt(at.x, at.z + 1, 0), line = ([no, to, how]) => (no + " " + to.padEnd(9) + " " + how).padEnd(N).slice(0, N), ABC = "АБВГДЕЖЗИКЛМНОПРСТУФХЦЧШЭЮЯ0123456789 ";
    const goal = ["РЕЙС КУДА     СТАТУС ".padEnd(N).slice(0, N), ...FLIGHTS.map((v) => line(v))], now = goal.map((v) => [...v].map((q, i) => (i % 3 ? " " : q))), left = goal.map(() => Array(N).fill(0));
    let wait = 0, next = 9, dirty = true;
    if (did(s, "lights")) goal[1] = line(["07", "СЕВЕРНЫЙ", "НА СВЯЗИ"]);
    if (lit(s)) goal.forEach((v, i) => (now[i] = [...v]));
    const draw = () => {
      const h = c.height / goal.length, w = c.width / N, on = lit(s); x.fillStyle = "#0e1214"; x.fillRect(0, 0, c.width, c.height); x.textAlign = "center"; x.textBaseline = "middle"; x.font = "bold " + (h * 0.74) + "px 'Arial Narrow', Arial, sans-serif";
      goal.forEach((v, r) => { for (let i = 0; i < N; i++) { x.fillStyle = r ? "#1d2428" : "#16303a"; x.fillRect(i * w + 1, r * h + 1.5, w - 2, h - 3); x.fillStyle = !on ? "#3a3c34" : r === 0 ? "#bfe4ee" : r === 1 && did(s, "lights") ? "#7dff8a" : v.includes("ОТМЕНЁН") && i > 12 ? "#ff7a5a" : "#ffd868"; x.fillText(now[r][i], (i + 0.5) * w, (r + 0.54) * h); x.fillStyle = "#0a0d0e"; x.fillRect(i * w + 1, (r + 0.5) * h - 0.7, w - 2, 1.4); } });
      m.material.map.needsUpdate = true;
    };
    return {
      // All of it turns, from the left to the right. slow: until the last of them hangs still.
      turn(slow = 1) { left.forEach((l, r) => l.forEach((_, i) => { l[i] = 5 + floor((i * 0.9 + r * 3) * slow) + floor(Math.random() * 5); })); },
      row(r) { left[r] = left[r].map((_, i) => 4 + i + floor(Math.random() * 4)); },
      call() { goal[1] = line(["07", "СЕВЕРНЫЙ", "НА СВЯЗИ"]); this.row(1); },
      step(dt) {
        m.visible = !!R?.open && !(W.inside?.id === "term" && s.z < at.z - 0.1) && L() === 0;
        if (!lit(s)) { if (dirty) { draw(); dirty = false; } return; }
        if ((next -= dt) < 0) { next = 6 + Math.random() * 7; this.row(1 + floor(Math.random() * 5)); }
        if ((wait -= dt) > 0) return; wait = 0.06;
        let any = false; left.forEach((l, r) => l.forEach((n, i) => { if (!n) return; any = true; l[i]--; now[r][i] = l[i] ? ABC[floor(Math.random() * ABC.length)] : goal[r][i]; }));
        if ((any || dirty) && m.visible) { draw(); dirty = false; if (any && far({ x: at.x, z: at.z + 2, l: 0 }) < 13) g.play("flap12", max(0.15, 1 - far({ x: at.x, z: at.z + 2, l: 0 }) / 14)); } else if (any) dirty = true;
      },
    };
  }

  // ---------- the belt ----------
  // Every case drops onto it at the back and goes round. As long as he has one of them open the belt stands.
  function carousel() {
    const at = W.belt12; if (!at) return null;
    const p = (s.places[FIELD] ??= {}); if (!p.cases || s.time - p.cases.t > RELOAD) p.cases = { t: s.time, trip: s.trips, got: [] };
    const { l, r } = at, len = 2 * l + 2 * PI * r, list = [], R = W.roomAt(at.x, at.z + r + 0.8, 0), dice = (n) => random(hash("case" + n))();
    // So far along: first in front from the left to the right, round, behind back again, round.
    const pos = (u) => { u = ((u % len) + len) % len; if (u < l) return [-l / 2 + u, r, 0]; if (u < l + PI * r) { const a = (u - l) / r; return [l / 2 + sin(a) * r, cos(a) * r, a]; } if (u < 2 * l + PI * r) return [l / 2 - (u - l - PI * r), -r, PI]; const a = (u - 2 * l - PI * r) / r; return [-l / 2 - sin(a) * r, -cos(a) * r, PI + a]; };
    let due = 0, wait = 0, rolls = 0, hold = null;
    const picture = (i, open) => { const b = new Batch(), hex = TONES[i % TONES.length]; b.at(0, 0); if (!open) bag(b, hex); else { b.soft("*plain", hex, 0, 0, 0, 0.62, 0.13, 0.42, 0.04).box("plain", 0x1a1412, 0, 0.125, 0, 0.54, 0.012, 0.34).frame(0, 0.13, -0.2, -1.95, 0, 0, () => b.soft("*plain", hex, 0, 0, 0.21, 0.62, 0.1, 0.42, 0.04)); } return b.mesh(); };
    const put = (c) => { const [x, z, a] = pos(c.u), up = c.fall > 0 ? BELT.drop * (c.fall / 0.4) ** 2 : 0; c.x = at.x + x; c.z = at.z + z; c.m.position.set(c.x, at.y + up, c.z); c.m.rotation.y = -a + c.tilt; if (c.q) { c.q.x = c.x; c.q.z = c.z; } };
    function take12(c) {
      const left = (p.cases.left ??= {}), got = left[c.i] || inside(c.i, p.cases.trip, dice), rest = [];
      got.forEach(([k, n], j) => { const no = give(s, k, n); if (no) rest.push([k, no]); if (n - no > 0) g.later(j * 330, () => g.float("+" + (n - no) + " " + ITEMS[k].name, "good", k)); });
      // What finds no room stays in it and goes round once more.
      if (rest.length) { left[c.i] = rest; hold = null; g.fail("Рюкзак полон. Чемодан едет дальше"); return g.changed(); }
      delete left[c.i];
      p.cases.got.push(c.i);
      g.play("latch"); g.gainXp(6);
      const old = c.m; c.m = W.own(picture(c.i, true), 0, 0, 0); old.removeFromParent(); dispose(old); put(c);
      const i = g.world.objects.indexOf(c.q); if (i >= 0) g.world.objects.splice(i, 1); deeds.splice(deeds.indexOf(c.q), 1); c.q = null; hold = null;
      g.changed();
    }
    const add = (i, u, fall) => {
      const open = p.cases.got.includes(i), c = { i, u, fall, tilt: ((i * 37) % 10) * 0.05 - 0.22, m: W.own(picture(i, open), 0, 0, 0), q: null }; list.push(c);
      if (!open) c.q = deed("case", { x: at.x, z: at.z }, { on: () => !(c.fall > 0), key: "Открыть чемодан", busy: "Открываю чемодан", sound: "rummage", begin: () => { hold = c; }, done: () => take12(c) }, { r: 0.3 });
      put(c);
    };
    return {
      list, len,
      // They come one after the other. now: all of them lie there already, somebody was here before.
      load(slow) { if (due || list.length) return; if (slow) { due = CASES; g.play("belt12", 0.8); return; } for (let i = 0; i < CASES; i++) add(i, i * (len / CASES), 0); },
      step(dt) {
        const busy = hold && g.busyJob; if (hold && !busy) hold = null;
        const on = lit(s) && !busy; rolls += ((on ? 1 : 0) - rolls) * min(1, dt * 5);
        if (due && (wait -= dt * rolls) <= 0) { wait = len / CASES / BELT.pace; add(CASES - due, l + PI * r + 0.4, 0.4); due--; if (far({ x: at.x, z: at.z, l: 0 }) < 14) g.play("drop12", 0.8); }
        const near = far({ x: at.x, z: at.z, l: 0 }), show = !!R?.open && !L();
        for (const c of list) { c.u += BELT.pace * rolls * dt; if (c.fall > 0) c.fall -= dt; put(c); c.m.visible = show; }
        if (on && near < 11 && (this.humAt = (this.humAt || 0) - dt) < 0) { this.humAt = 1.1; g.play("belt12", 0.5 * (1 - near / 12)); }
        if (lit(s) && near < 5) says("belt");
      },
    };
  }

  // ---------- black marks on the concrete ----------
  // Where the car is thrown around or brakes hard its rear wheels leave two lines.
  function tyres() {
    const N = 160, m = new T.InstancedMesh(new T.PlaneGeometry(0.2, 1).rotateX(-PI / 2), new T.MeshBasicMaterial({ color: 0x14110e, transparent: true, opacity: 0.34, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), N), q = new T.Object3D(); m.count = 0; m.frustumCulled = false; m.renderOrder = 1; W.root.add(m);
    let was = null, n = 0;
    return {
      step(dt) {
        if (s.riding !== "grom" || L()) return void (was = null);
        const a = g.facing, x = s.x, z = s.z; if (!was) return void (was = { x, z, a, v: 0, p: null });
        const d = hypot(x - was.x, z - was.z), v = d / max(dt, 1e-3), w = abs(Math.atan2(sin(a - was.a), cos(a - was.a))) / max(dt, 1e-3), hard = g.world.hard(x, z, 0), slips = hard && v > 4 && (w > 1.5 || was.v - v > dt * 9 || (v - was.v > dt * 6.5 && v < 8));
        const c = cos(a), k = sin(a), rear = [-0.66, 0.66].map((u) => [x + u * c - 1.5 * k, z - u * k - 1.5 * c]);
        if (slips && was.p) { rear.forEach(([X, Z], i) => { const [px, pz] = was.p[i], l = hypot(X - px, Z - pz); if (l < 0.02 || l > 1.4) return; q.position.set((X + px) / 2, 0.022, (Z + pz) / 2); q.rotation.y = Math.atan2(X - px, Z - pz); q.scale.set(1, 1, l + 0.06); q.updateMatrix(); m.setMatrixAt(n % N, q.matrix); n++; }); m.count = min(n, N); m.instanceMatrix.needsUpdate = true; if (random12(dt)) g.play("skid", 0.7); }
        was = { x, z, a, v, p: rear };
      },
    };
  }
  const random12 = (dt) => Math.random() < dt * 3;

  // A green hand goes round on the round picture, and what is big out there shines on it.
  function radar() {
    const at = W.scope12; if (!at) return null;
    const c = document.createElement("canvas"), x = c.getContext("2d"); c.width = c.height = 96; const m = new T.Mesh(new T.CircleGeometry(0.29, 28).rotateX(-PI / 2), new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), toneMapped: false, fog: false }));
    const old = [W.l, W.level]; W.l = at.l; W.level = W.houses.find((h) => h.l === at.l && h.tower === "tower"); W.own(m, at.x, at.y, at.z, 0); [W.l, W.level] = old;
    let wait = 0;
    return { step(dt) { if (L() !== at.l || (wait -= dt) > 0) return; wait = 0.05; const a = clock * 1.9; x.fillStyle = "rgba(6,20,12,.16)"; x.fillRect(0, 0, 96, 96); if (!lit(s)) return void (m.material.map.needsUpdate = true); x.strokeStyle = "#1f7a44"; x.lineWidth = 1; for (const r of [14, 28, 42]) { x.beginPath(); x.arc(48, 48, r, 0, 7); x.stroke(); } x.strokeStyle = "#7dffa0"; x.lineWidth = 2.4; x.beginPath(); x.moveTo(48, 48); x.lineTo(48 + cos(a) * 46, 48 + sin(a) * 46); x.stroke(); const f = g.foes.find((v) => v.kind === "tug"); if (f) { x.fillStyle = clock % 0.8 < 0.5 ? "#ffd02e" : "#7a6a20"; x.beginPath(); x.arc(48 + f.x * 1.25, 48 + f.z * 1.25, 4.6, 0, 7); x.fill(); } m.material.map.needsUpdate = true; } };
  }

  // The nearest way to something that lies on another floor: the stairs. The door of the tower first, when he is outside.
  function lead(p) {
    const to = p.l || 0, l = L();
    if (to === l) return { ...p, l };
    const next = to < l ? l - 1 : l + 1, f = place.stairs.find((q) => (q.a === l && q.b === next) || (q.b === l && q.a === next));
    if (!f) return { ...p, l };
    const [near] = g.world.ends(f, l);
    return { x: near.x, z: near.z, l };
  }
  function paper() {
    const b = new Batch(); b.at(0, 0); drawing(b, 3); sheet = W.own(b.mesh(), SPOTS12.plan.x, 1.03, SPOTS12.plan.z - 0.86, 0.12); sheet.rotation.x = 0.16;
    const light = new T.Sprite(new T.SpriteMaterial({ map: g.halo, color: 0x6ab4ff, transparent: true, opacity: 0.6, depthWrite: false, blending: T.AdditiveBlending, fog: false })); light.scale.setScalar(1.6); light.position.y = 0.12; sheet.add(light); Object.assign(sheet.userData, { light, R: W.roomAt(SPOTS12.plan.x, SPOTS12.plan.z, 0) });
  }

  return {
    // He has come to a place, or the page was loaded again.
    enter() {
      if (g.world?.mood && g.world.mood.far12) { g.world.mood.near = g.world.mood.near12; g.world.mood.far = g.world.mood.far12; }
      deeds = []; want = []; seen = {}; W = place = sheet = hero = table = belt = scope = marks = sleeper = glows = null; flow = -1; wide = 1; look = 0; said = -99; idleAt = 16; heard = 0;
      // At home with the drawing: that was the last of it.
      if (s.zone === 0 && did(s, "plan") && !did(s, "home")) { mark("home"); g.later(2600, () => { if (s.zone === 0) g.speak(SAYS12.home); }); g.gainXp(60); g.changed(); }
      if (s.zone !== FIELD || !g.world.place) return;
      place = g.world.place; W = place.W;
      const m = g.world.mood; m.near12 ??= m.near; m.far12 ??= m.far;
      for (const k of Object.keys(DEED)) deed(k, SPOTS12[k], DEED[k](), { r: SIZE[k] });
      if (!did(s, "plan")) paper();
      if (did(s, "radio") && W.set12) { const m = W.set12, h = W.houses.find((q) => q.own.includes(m)); if (h) h.own.splice(h.own.indexOf(m), 1); m.removeFromParent(); dispose(m); W.set12 = null; }
      glows = halos();
      shine();
      table = departures(); belt = carousel(); scope = radar(); marks = tyres();
      won = did(s, "boss");
      if (W.switch12 && did(s, "lights")) W.switch12.rotation.x = 0.7;
      sleeper = g.foes.find((f) => f.kind === "screamer" && f.l === 2) || null;
      if (lit(s)) { place.power(null); unlock("tower12", true); belt?.load(0); }
      if (did(s, "lights")) { if (won) unlock("den12", true); else summon(false); }
      if (did(s, "plan")) unlock("shop12", true);
      // Whoever comes without having been asked hears it in his car.
      if (!did(s, "call")) g.later(4200, () => { if (here() && !did(s, "call")) this.call(); });
    },
    // ---------- the hand ----------
    on: (o) => o.deed.on(), label: (o) => o.deed.no?.() || o.deed.key, no: (o) => o.deed.no?.() || "", use,
    // ---------- doors ----------
    owns: (lock) => LOCKS.includes(lock),
    why: (lock) => barred(s, lock),
    says: { tower12: "Открыть вышку", den12: "Открыть ангар", shop12: "Открыть мастерскую" },
    hue: { tower12: "#ffb040", den12: "#ff5a48", shop12: "#ffd060" },
    open(o, wake) {
      const d = o.door, no = barred(s, d.lock);
      if (no) { g.play(d.lock === "den12" ? "bang" : "deny"); if (d.lock === "tower12") says("fuel"); return g.fail(no); }
      g.job({ o, t: 0, long: LONG.shop, sound: "wheel7", loud: 0, word: "Открываю ключом", done() { if (!here() || d.free) return; place.openDoor(d, 1); s.open[d.id] = 1; g.play("shutter8"); g.shake(0.1); g.gainXp(20); wake(d); g.changed(); } });
    },
    muster() {}, rouse() {},
    exit: () => null,
    // ---------- the story ----------
    calling(since) {
      if (!calls(s)) { waits = null; return false; }
      if (waits === null || since < waits) waits = since;
      return since > 5 && since - waits > 20;
    },
    // Her voice first, out of the radio, and then what he makes of it.
    call() {
      mark("call");
      // As with the others: as long as the story goes on the mark stays with that. Out here it leads through this place.
      if (here()) s.count.led = 1;
      if ((!current(s) || here()) && (["main", "wheels"].includes(s.track || "main") || g.follows() !== s.track)) s.track = "air";
      g.play("ether"); g.bubble.say({ x: s.x + 0.8, z: s.z - 1.4, l: L(), k: "radio", name: "Рация" }, HER.call, 3.2);
      g.later(3400, () => { g.play("bell"); g.banner(...CALL12); });
      g.later(4600, () => g.speak(SAYS12.call));
      g.event("call12");
    },
    // Where the mark leads for a step of the line.
    goal(k) {
      if (k === "home") return { zone: 0 };
      if (s.zone !== FIELD || !W) return { zone: FIELD };
      if (k === "go" || k === "power") return fuel() ? { at: lead(SPOTS12.gen), tip: "Залейте бензин в генератор" } : { at: lead(SPOTS12.pump), tip: "Наберите бензина на складе" };
      if (k === "hush") { const f = g.foes.includes(sleeper) ? sleeper : null; return { at: lead(f || SPOTS12.howler), tip: "Поднимайтесь пригнувшись" }; }
      if (k === "lights") return { at: lead(SPOTS12.lights) };
      if (k === "boss") { const f = g.foes.find((v) => v.kind === "tug"); return { at: f && !L() ? f : lead(SPOTS12.field), tip: "Заманите его в грязь или бейте машиной сбоку" }; }
      return { at: lead(SPOTS12.plan) };
    },
    tell12,
    // On top of the tower the picture goes far back and leans out over the field.
    get wide() { return wide; },
    gaze(eye) {
      const a = look > 0.01 && here() ? { x: eye.x + 9.8 * look, z: eye.z + 6.6 * look } : eye, k = here() ? tour() : 0;
      return k ? { x: a.x + (ALONG[0] + (ALONG[1] - ALONG[0]) * soft(min(1, max(0, flow - 0.3) / 3.3)) - a.x) * k, z: a.z + (4 - a.z) * k } : a;
    },
    step(dt) {
      if (!here()) return;
      clock += dt;
      table?.step(dt); belt?.step(dt); marks?.step(dt); scope?.step(dt);
      if (lit(s) && !L() && (humAt -= dt) < 0) { humAt = 2.2; const d = far(SPOTS12.gen); if (d < 14) g.play("hum7", 0.5 * (1 - d / 15)); }
      // He in the tower has been silenced, before anybody has heard him or after.
      if (!did(s, "hush") && sleeper && !g.foes.includes(sleeper)) { mark("hush"); tell("hush", 12); g.changed(); }
      // Now and then it speaks to nobody.
      if (lit(s) && !(g.combat > 0) && !g.bubble.busy && (idleAt -= dt) < 0) { idleAt = 34 + Math.random() * 30; if (clock - said > 14) voice(TOWER.idle[floor(Math.random() * TOWER.idle.length)], 3); }
      if ((talk -= dt) < 0) {
        talk = 0.5;
        const R = roomOf();
        if (!L() && s.z < 9 && s.z > -1 && (s.riding === "grom" || abs(s.x) < 20)) says("field");
        if (lit(s) && L() === 0 && R === "Вход в вышку" && !did(s, "hush")) says("howler");
        if (R === "Диспетчерская") says("top");
        if (R.startsWith("Салон")) says("liner");
        if (R === "Ангар № 1") says("plane");
        // Higher up already he does not tell himself to go up any more.
        if (want.length) want = want.filter((q) => clock < q.until && !(q.k === "hush" && L() > 2) && !says(q.k));
      }
      const he = g.foes.find((v) => v.kind === "tug"); if (he && he.hp > 0 && he.hp !== he.kept) { he.kept = he.hp; ((s.places ??= {})[FIELD] ??= {}).tug = [s.trips, Math.ceil(he.hp)]; }
      if (!won && did(s, "boss")) { won = true; g.later(1500, () => { if (here()) voice(TOWER.down, 3); }); g.later(5200, () => tell("won", 25)); }
    },
    // For every picture: how far one sees from up there, the drawing that shines, his torch in dark rooms.
    show(dt, night, facing, floorY) {
      if (!here()) return;
      const up = L() === 4 && W.inside?.tower === "tower" ? 1 : 0; look += (up - look) * min(1, dt * 1.6); if (look < 0.004 && !up) look = 0;
      if (flow >= 0) { flow += dt; if (flow > 1.2 && g.pull() > 0.3) flow = max(flow, TOUR - 1); if (flow > TOUR) flow = -1; }
      wide = 1 + 1.05 * look; wide += (1.5 - wide) * tour(); const m = g.world.mood; m.near = m.near12 + 46 * look; m.far = m.far12 + 70 * look;
      if (sheet) { sheet.visible = !!sheet.userData.R?.open && !L(); sheet.userData.light.material.opacity = 0.45 + 0.24 * sin(clock * 3.4); }
      const R = W.roomAt(s.x, s.z, L()), k = R && !L() && !R.lit && !R.bare ? max(0, 1 - (place.dusk - 0.3) * 1.5) : 0;
      if (k > 0.02 && !night) { const t = g.torch; t.color.setHex(0xffe2b0); t.distance = 9; t.intensity = 13 * k; t.position.set(s.x + sin(facing) * 1.7 + 0.35, floorY + 1.7, s.z + cos(facing) * 1.7 + 0.6); }
    },
    get deeds() { return deeds; }, get on12() { return !!W; }, power: start, lights, summon, get belt() { return belt; }, get table() { return table; }, voice, get heard() { return heard; }, firm,
  };
}
