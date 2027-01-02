// What works in the bunker: the generator and the lamps, readers for the cards, the lift, the vault, mines in the clearing,
// steam, the torch of the hero. And the story of the place as it goes on: what he hears of it, what is said, where the mark
// leads. The rules of it are in vault.js, how everything looks in casemate.js.
import * as T from "three";
import { BRIGHT, Batch, setCut } from "./batch.js";
import { GUARDS, MINES, SPOTS } from "./bunker.js";
import { ITEMS } from "./data.js";
import { count, current, give, take } from "./inventory.js";
import { dispose } from "./models.js";
import { BLUE7, RED7, card, sheet } from "./papers.js";
import { createPuffs } from "./puffs.js";
import { CALL7, CARD, DID, OBJECT, SAYS7, barred, calls, did, isCard, lifts, lit } from "./vault.js";
import "./alarms.js";

const { hypot, sin, cos, max, min, abs, random, PI } = Math;
// near: so close a foot has to come to it, wide, hurt, foes: what it does to him and to them.
export const MINE = { near: 0.5, wide: 2.4, hurt: 30, foes: 400 };
// How long he works at each of them.
const LONG = { lever: 3, blue: 0.9, red: 0.9, hoist: 1.3, top: 1.3, plan: 1.2, card: 0.75, vault: 3.2 };

export function createCircuit(g) {
  const { s } = g;
  let W = null, place = null, deeds = [], cards = {}, field = null, live = [], clock = 0, humAt = 0, puffAt = 0, mood = "", talk = 0, won = false, seen = {}, waits = null, want = [], look = 0, lean = 0, aim = null;
  // Steam and gas have puffs of their own, or they would take those of the dust away.
  // Below there is no sun that would make them shine.
  const clouds = createPuffs(g.scene, g.halo, 30), tone = new T.Color(), smoke = (x, y, z, hex, wide, long, glow = 0.42, rise) => clouds.add(x, y, z, y < 0 ? tone.setHex(hex).multiplyScalar(glow).getHex() : hex, wide, long, rise);
  const here = () => s.zone === OBJECT && !!W, L = () => s.l || 0, far = (o) => ((o.l || 0) === L() ? hypot(o.x - s.x, o.z - s.z) : 99);
  const mark = (k) => { s.count[DID[k]] = max(1, s.count[DID[k]] || 0); };
  // Said once, and only when nothing else is going on.
  const says = (k) => { if (seen[k] || s.count["said7:" + k]) return false; if (g.bubble.busy || g.combat > 0) return false; seen[k] = true; s.count["said7:" + k] = 1; g.speak(SAYS7[k]); return true; };
  // What cannot be said now is tried again for a while: most of it falls into the middle of a fight.
  const tell = (k, sec = 12) => { if (!says(k) && !seen[k] && !s.count["said7:" + k]) want.push({ k, until: clock + sec }); };
  const fuel = () => count(s, "fuel") > 0;
  const readers = () => { for (const q of W?.readers || []) { const door = place.doors.filter((d) => d.l === q.l && isCard(d.lock || q.card) && hypot(d.x - q.x, d.z - q.z) < 2.4)[0], open = !!door?.free, on = lit(s) && place.grid.on; setCut(q.shut, on && !open && !(q.blink > 0 && q.blink % 0.2 < 0.1) ? BRIGHT : 0); setCut(q.open, on && open ? BRIGHT : 0); } };

  // ---------- things to be done by hand ----------
  function deed(k, at, o) { const q = { t: "deed", k, x: at.x, z: at.z, l: at.l || 0, rot: 0, r: 0, size: 1, high: 1.5, g: new T.Group(), deed: o }; deeds.push(q); g.world.objects.push(q); return q; }
  // A card shines in the hand of the dead: that is seen from the other end of the room.
  function shine(k, hex, x, y, z, l, turn, wide = 0.95) {
    const old = [W.l, W.level]; W.l = l; W.level = W.houses.find((h) => h.l === l && h.tower === "bunker");
    const m = W.own((b) => (k === "plan" ? sheet(b) : card(b, hex)), x, y, z, turn);
    m.visible = !!W.level.shown;
    Object.assign(m.userData, { l, R: W.roomAt(x, z, l) });
    [W.l, W.level] = old;
    cards[k] = m;
    // The light it throws, without current.
    const light = new T.Sprite(new T.SpriteMaterial({ map: g.halo, color: hex, transparent: true, opacity: 0.75, depthWrite: false, blending: T.AdditiveBlending, fog: false }));
    light.scale.setScalar(wide); light.position.y = 0.1; m.add(light); m.userData.light = light;
  }
  function taken(k) { const m = cards[k]; if (!m) return; m.removeFromParent(); dispose(m); for (const h of W.houses) { const i = h.own.indexOf(m); if (i >= 0) h.own.splice(i, 1); } delete cards[k]; }
  // The generator runs: one lamp after the other, a howl through all floors, and what slept wakes up.
  function start() {
    take(s, "fuel", 1);
    mark("power");
    g.play("engine7"); g.shake(0.3);
    lever(true);
    for (const [y, x] of [[1.9, -1.6], [2.3, -1.2], [1.6, -1.9]]) smoke(SPOTS.lever.x + x, foot(-1) + y, SPOTS.lever.z - 1.4, 0x5a5650, 2.2, 1.2);
    const long = place.power(SPOTS.lever, (R) => { const d = hypot((R.r[0] + R.r[2]) / 2 - s.x, (R.r[1] + R.r[3]) / 2 - s.z); if (R.l === L() && d < 24) g.play("relay", max(0.15, 1 - d / 26)); });
    readers();
    g.later(900, () => { if (!here()) return; g.play("siren7", 0.9); tell("power"); });
    g.later(1700, () => { if (here()) rouse(); });
    g.gainXp(80); g.event("power7"); g.changed();
    return long;
  }
  const foot = (l) => (W.houses.find((h) => h.l === l && h.tower === "bunker")?.y ?? 0) + 0.1;
  function lever(up) { if (W.lever) W.lever.rotation.x = up ? 0.35 : 2.3; }
  function rouse() {
    for (const f of g.foes) {
      if (f.dormant) { f.dormant = false; f.rise = -random() * 1.6; continue; }
      // They have heard the siren: whoever is on this floor and near comes to look.
      if ((f.l || 0) === -1 && !g.hidden(f) && far(f) < 17) Object.assign(f, { alert: true, calm: 0 });
    }
  }
  function pick(k, name) {
    const [t] = [CARD[k]];
    mark(k);
    // The card itself he does not carry about: whoever had it once can open with it for good.
    taken(k);
    g.play("bell"); g.float("+1 " + ITEMS[t].name, "good", t); g.gainXp(40);
    g.later(700, () => tell(k, 20));
    g.changed();
  }
  function ride(to) {
    g.play("lift7");
    g.veil(() => { g.land(to); g.play("grant", 0.6); });
  }
  function fetch() {
    if (give(s, "plan", 1)) return g.fail("Ваш инвентарь полон");
    mark("plan"); taken("plan");
    g.play("chapter"); g.float("+1 " + ITEMS.plan.name, "good", "plan"); g.gainXp(150);
    g.banner("Часть 1 из 3", "Схема мотора");
    g.later(3600, () => tell("plan", 20));
    g.changed();
  }
  // key: what the hand button says, no: why it does not work now, busy: while he is at it.
  const DEED = {
    lever: () => ({ on: () => !lit(s), key: "Запустить генератор", no: () => (fuel() ? "" : "Генератор: нужна канистра бензина"), busy: "Завожу генератор", sound: "crank", loud: 6, done: start }),
    blue: () => ({ on: () => !did(s, "blue"), key: "Взять синюю карту", busy: "Забираю карту", sound: "rummage", done: () => pick("blue") }),
    red: () => ({ on: () => !did(s, "red"), key: "Взять красную карту", busy: "Забираю карту", sound: "rummage", done: () => pick("red") }),
    hoist: () => ({ on: () => true, key: "Подняться на поверхность", no: () => lifts(s), busy: "Вызываю лифт", sound: "beep7", done: () => ride(SPOTS.top) }),
    top: () => ({ on: () => true, key: "Спуститься на лифте", no: () => lifts(s), busy: "Вызываю лифт", sound: "beep7", done: () => ride(SPOTS.hoist) }),
    plan: () => ({ on: () => did(s, "vault") && !did(s, "plan"), key: "Забрать схему", busy: "Сворачиваю чертёж", sound: "rummage", done: fetch }),
  };

  // ---------- mines ----------
  // All that are left in one drawing: a plate in the grass, and the flag somebody has put beside it.
  function plant() {
    if (field) { field.removeFromParent(); dispose(field); }
    const b = new Batch();
    for (const [x, z] of live) {
      b.at(x, z, x * 7).cyl("*metal", 0x5a6048, 0, -0.02, 0, 0.17, 0.06, 14, 0.15).cyl("*metal", 0x2c3028, 0, 0.04, 0, 0.06, 0.025, 10).ring("*metal", 0x3c4234, 0, 0.035, 0, 0.12, 0.012, 0, 0, 0, 14, 4);
      b.rod("*metal", 0xc8c8c0, 0.3, 0, 0.06, 0.3, 0.92, 0.06, 0.013, 5); for (const q of [[[0.3, 0.6, 0.06], [0.74, 0.75, 0.08], [0.3, 0.91, 0.06]]]) b.face("*plain", 0xe8341c, q).face("*plain", 0xe8341c, [...q].reverse());
    }
    field = b.mesh();
    (W.root).add(field);
  }
  function blast(i, by) {
    const [x, z] = live.splice(i, 1)[0];
    (s.places[OBJECT] ??= {}).mines = [...(s.places[OBJECT].mines || []), x + ":" + z];
    plant();
    g.world.parked({ x, z, l: 0 });
    g.play("boom", max(0.25, 1 - hypot(x - s.x, z - s.z) / 26)); g.shake(max(0.1, 0.5 - hypot(x - s.x, z - s.z) * 0.03));
    g.burst(x, 0.3, z, [0xffb040, 0xff7020, 0x5a4a38, 0x3c3228], 26, 3.4, 0.17); g.burst(x, 0.2, z, [0x6a5a44, 0x4a3e30], 16, 2, 0.24);
    for (let k = 0; k < 8; k++) smoke(x + cos(k) * 0.5 * (k % 3), 0.4 + (k % 4) * 0.45, z + sin(k) * 0.5 * (k % 3), k < 3 ? 0xffc46a : 0x6a6258, 2.6, 0.9 + (k % 3) * 0.3);
    g.noise(18, { x, z, l: 0 });
    if (by && by !== s && g.foes.includes(by)) { by.hp = 0; g.kill(by); }
    g.hurtAround(x, z, MINE.wide, MINE.hurt, { foes: MINE.foes, from: "мина", by });
  }
  function mines() {
    for (let i = live.length; i--; ) {
      const [x, z] = live[i], step = (o) => !(o.l || 0) && abs(o.x - x) < MINE.near && abs(o.z - z) < MINE.near && hypot(o.x - x, o.z - z) < MINE.near;
      const by = !L() && step(s) ? s : g.foes.find((f) => !f.sleep && f.spec.size && step(f) && !g.hidden(f));
      if (by) { blast(i, by); if (g.gone) return; }
    }
  }

  // ---------- what goes on by itself ----------
  function steam(dt) {
    if ((puffAt -= dt) > 0) return;
    puffAt = 0.16;
    for (const v of W.vents) {
      if ((v.l || 0) !== L() || hypot(v.x - s.x, v.z - s.z) > 13 || random() > 0.34 * (v.much || 1)) continue;
      // Behind a closed door nothing is seen of it.
      if (v.l && !(v.R ??= W.roomAt(v.x, v.z, v.l))?.open) continue;
      const w = v.wide || 0, side = v.way || [0, 0];
      smoke(v.x + (random() - 0.5) * w * 1.6 + side[0] * 0.2, v.y + random() * 0.2, v.z + (random() - 0.5) * w * 1.6 + side[1] * 0.2, v.l ? 0xd8dedc : 0xd4dad8, v.l ? 1.5 : 2.6, v.l ? 0.9 : 2, 0.42, v.l ? 0.5 : 1.7);
      if (v.l && random() < 0.06) g.play("steam7", 0.5 * max(0, 1 - far(v) / 10));
    }
  }
  // His torch throws a fan of light on the floor before him. It ends where a wall stands.
  const FAN = { rays: 17, half: 0.52, near: 0.35, mid: 2.4, far: 6.6 }, glow = (r) => (r < FAN.mid ? 0.9 - 0.28 * (r / FAN.mid) : 0.62 * (1 - (r - FAN.mid) / (FAN.far - FAN.mid)));
  const beam = (() => {
    const n = FAN.rays, geo = new T.BufferGeometry(), idx = [];
    for (let i = 1; i < n; i++) for (const k of [0, 1]) { const a = (i - 1) * 3 + k, c = i * 3 + k; idx.push(a, c, c + 1, a, c + 1, a + 1); }
    for (const k of ["position", "color"]) geo.setAttribute(k, new T.Float32BufferAttribute(new Float32Array(n * 9), 3));
    geo.setIndex(idx);
    const o = new T.Mesh(geo, new T.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: T.AdditiveBlending, depthWrite: false, fog: false, side: T.DoubleSide }));
    o.visible = o.frustumCulled = false; o.renderOrder = 2;
    g.scene.add(o);
    return o;
  })();
  // How far a ray from him gets before a wall or a closed door stops it.
  function reach(dx, dz, near) {
    let far = FAN.far;
    for (const w of near) {
      const x0 = (w.x - w.hw - s.x) / (dx || 1e-6), x1 = (w.x + w.hw - s.x) / (dx || 1e-6), z0 = (w.z - w.hd - s.z) / (dz || 1e-6), z1 = (w.z + w.hd - s.z) / (dz || 1e-6), from = max(min(x0, x1), min(z0, z1)), to = min(max(x0, x1), max(z0, z1));
      if (to > max(from, 0) && from < far) far = max(FAN.near + 0.05, from);
    }
    return far;
  }
  function spread(facing) {
    const l = L(), close = (w) => abs(w.x - s.x) < FAN.far + w.hw && abs(w.z - s.z) < FAN.far + w.hd, near = W.walls.filter((w) => (w.l || 0) === l && close(w));
    for (const d of place.doors) if (d.l === l && !d.free && isCard(d.lock)) { const along = abs(cos(d.turn)) > 0.5, w = { x: d.x, z: d.z, hw: along ? d.w / 2 : 0.09, hd: along ? 0.09 : d.w / 2 }; if (close(w)) near.push(w); }
    const pos = beam.geometry.attributes.position, tint = beam.geometry.attributes.color;
    for (let i = 0; i < FAN.rays; i++) {
      const a = -FAN.half + (2 * FAN.half * i) / (FAN.rays - 1), end = reach(sin(facing + a), cos(facing + a), near), edge = (1 - (a / FAN.half) ** 2) ** 0.8;
      [FAN.near, min(FAN.mid, end), end].forEach((r, k) => { const v = glow(r) * edge; pos.setXYZ(i * 3 + k, sin(a) * r, 0, cos(a) * r); tint.setXYZ(i * 3 + k, v, v * 0.9, v * 0.72); });
    }
    pos.needsUpdate = tint.needsUpdate = true;
  }

  // The nearest way to something that lies on another floor: the stairs.
  function lead(p) {
    const to = p.l || 0, l = L();
    if (to === l) return { ...p, l };
    // The lift is quicker than three floors, once it runs.
    if (!lifts(s) && ((l === 0 && to === -3) || (l === -3 && to === 0))) return { ...(l ? SPOTS.hoist : SPOTS.top), l };
    const next = to < l ? l - 1 : l + 1, f = place.stairs.find((q) => (q.a === l && q.b === next) || (q.b === l && q.a === next));
    if (!f) return { ...p, l };
    const [near] = g.world.ends(f, l);
    return { x: near.x, z: near.z, l };
  }
  const roomOf = () => W.roomAt(s.x, s.z, L())?.name || "";

  return {
    // He has come to a place, or the page was loaded again.
    enter() {
      deeds = []; cards = {}; field = null; W = place = null; seen = {}; mood = ""; beam.visible = false; want = []; look = lean = 0; aim = null;
      // At home with the drawing: that was the last of it.
      if (s.zone === 0 && did(s, "plan") && !did(s, "home")) { mark("home"); g.later(2600, () => { if (s.zone === 0) g.speak(SAYS7.home); }); g.gainXp(60); g.changed(); }
      if (s.zone !== OBJECT || !g.world.place) return;
      place = g.world.place; W = place.W;
      for (const k of Object.keys(DEED)) deed(k, SPOTS[k], DEED[k]());
      if (!did(s, "blue")) shine("blue", BLUE7, SPOTS.blue.x, foot(-1) + 0.03, SPOTS.blue.z, -1, 0.7);
      if (!did(s, "red")) shine("red", RED7, SPOTS.red.x, foot(-2) + 0.7, SPOTS.red.z, -2, 0.2);
      if (!did(s, "plan")) shine("plan", 0x6ab4ff, SPOTS.plan.x, foot(-3) + 0.79, SPOTS.plan.z - 0.75, -3, 0.12, 1.5);
      if (lit(s)) { place.power(null); lever(true); }
      // Nobody is left without petrol: as long as it is dark a canister stands on the first floor.
      else if (!fuel()) { const f = place.finds.find((q) => q.o.sure?.fuel && q.l === -1), m = s.places[OBJECT]?.loot; if (f && m?.[f.id] && !m[f.id].k) { delete m[f.id]; f.list = null; f.at.clear(); f.empty = false; } }
      for (const d of place.doors) if ((d.lock === "vault" && did(s, "vault")) || (d.lock === "guard" && did(s, "boss"))) place.openDoor(d, 1, true);
      readers();
      // On every new outing all of them lie there again.
      const p = (s.places[OBJECT] ??= {});
      if (p.minesOf !== s.trips) Object.assign(p, { mines: [], minesOf: s.trips });
      live = MINES.filter(([x, z]) => !p.mines.includes(x + ":" + z));
      plant();
      won = did(s, "boss");
    },
    // ---------- the hand ----------
    on: (o) => o.deed.on(),
    label: (o) => o.deed.no?.() || o.deed.key,
    no: (o) => o.deed.no?.() || "",
    use(o) {
      const no = o.deed.no?.();
      if (no) { g.play("deny"); if (o.k === "lever") says("fuel"); return g.fail(no); }
      g.job({ o, t: 0, long: LONG[o.k], sound: o.deed.sound, loud: o.deed.loud || 0, word: o.deed.busy, done: o.deed.done });
    },
    // ---------- doors ----------
    // Which locks are opened here and nowhere else.
    owns: (lock) => isCard(lock) || lock === "vault" || lock === "guard",
    why: (lock) => barred(s, lock),
    says: { blue: "Приложить синюю карту", red: "Приложить красную карту", vault: "Открыть хранилище", guard: "" },
    hue: { blue: "#5fb4ff", red: "#ff5a48", vault: "#ffd060", guard: "#8a9296" },
    open(o, wake) {
      const d = o.door, lock = d.lock, no = barred(s, lock), q = W.readers.find((v) => v.l === d.l && hypot(d.x - v.x, d.z - v.z) < 2.4);
      if (no) { g.play(lit(s) ? "deny" : "drop"); if (q && lit(s)) q.blink = 0.7; if (lock === "blue" && lit(s)) says("noblue"); return g.fail(no); }
      const big = lock === "vault";
      g.job({ o, t: 0, long: LONG[big ? "vault" : "card"], sound: big ? "wheel7" : "beep7", loud: big ? 5 : 0, word: big ? "Поворачиваю колесо" : "Прикладываю карту", done() {
        const side = (s.x - d.x) * sin(d.turn) + (s.z - d.z) * cos(d.turn) > 0 ? 1 : -1;
        if (!big) g.play("grant");
        g.later(big ? 0 : 260, () => {
          if (!here() || d.free) return;
          place.openDoor(d, side); s.open[d.id] = side; readers();
          g.play(big ? "vault7" : "slide7"); g.shake(big ? 0.35 : 0.05);
          if (big) { mark("vault"); g.gainXp(120); for (let i = -2; i < 3; i++) smoke(d.x + i * 0.5, foot(d.l) + 0.3, d.z + 0.4, 0xd8dede, 2, 1); g.event("vault7"); }
          wake(d); g.changed();
        });
      } });
    },
    // He is half beaten and calls them: both shutters go up.
    muster() {
      if (!here()) return;
      for (const d of place.doors) if (d.lock === "guard") { place.openDoor(d, 1); s.open[d.id] = 1; }
      g.play("shutter7"); g.shake(0.15);
      GUARDS.forEach((p, i) => g.later(420 + i * 260, () => { if (here() && !did(s, "boss")) g.spawn("soldier", p.x, p.z, { l: p.l, alert: true, id: "muster" + i + ":" + s.trips }); }));
    },
    // ---------- the story ----------
    // The motorcycle stands: somebody can be heard on the old frequency. Only in a quiet moment at home.
    // since: so long he has been at home. It leaves him a moment for the motorcycle itself.
    calling(since) {
      if (!calls(s)) { waits = null; return false; }
      if (waits === null || since < waits) waits = since;
      return since > 5 && since - waits > 20;
    },
    call() {
      mark("call");
      // The mark only when nothing else has it: as long as the story goes on it stays with that. Also when what he follows has
      // nothing left to do. Down there it leads through this place.
      if (s.zone === OBJECT) s.count.led = 1;
      if ((!current(s) || s.zone === OBJECT) && (["main", "wheels", "bunker"].includes(s.track || "main") || g.follows() !== s.track)) s.track = "bunker";
      g.play("bell"); g.banner(...CALL7);
      g.later(900, () => g.speak(SAYS7.call));
      g.event("call7");
    },
    // Where the mark leads for a step of the line.
    goal(k) {
      if (s.zone !== OBJECT || !W) return { zone: OBJECT };
      if (k === "home") return { zone: 0 };
      if (k === "go") return { at: lead(SPOTS.lever) };
      if (k === "power") return fuel() ? { at: lead(SPOTS.lever), tip: "Залейте бензин в генератор" } : { at: lead(SPOTS.fuel), tip: "Найдите канистру бензина" };
      if (k === "boss") { const f = g.foes.find((v) => v.kind === "commandant"); return { at: f && (f.l || 0) === L() && far(f) < 14 ? f : lead(f?.woken ? { x: f.x, z: f.z, l: f.l } : SPOTS.hall) }; }
      return { at: lead(SPOTS[k]) };
    },
    step(dt) {
      if (!here()) return;
      clock += dt;
      mines();
      if (g.gone) return;
      steam(dt);
      for (const q of W.readers) if (q.blink > 0) { q.blink -= dt; readers(); }
      if (lit(s) && L() === -1 && (humAt -= dt) < 0) { humAt = 2.2; const d = far(SPOTS.lever); if (d < 15) g.play("hum7", 0.5 * (1 - d / 16)); }
      // What he says to it.
      if ((talk -= dt) < 0) {
        talk = 0.5;
        const R = roomOf();
        // He finds his way already: then it need not be said.
        if (L() === -1 && !lit(s) && !fuel() && far(SPOTS.lever) > 6) says("dark");
        if (lit(s) && L() === -2) { if (R === "Кинозал") says("film"); if (R === "Продсклад") says("food"); }
        if (want.length) want = want.filter((q) => clock < q.until && !says(q.k));
        // From now on the lift brings him back to here.
        if (L() === -3 && !did(s, "deep")) { mark("deep"); g.play("grant"); g.float("Лифт наверх работает", "good"); g.changed(); }
      }
      if (!won && did(s, "boss")) { won = true; g.later(3600, () => tell("won", 20)); }
    },
    // For every picture: cards that shine, the fan of the torch.
    show(dt, dark, facing, floor) {
      clouds.move(dt);
      look -= dt; lean += ((look > 0 ? 1 : 0) - lean) * min(1, dt * (look > 0 ? 3 : 2));
      if (!here()) return void (beam.visible = false);
      // Behind a closed door nothing shines.
      for (const m of Object.values(cards)) { m.visible = m.userData.l === L() && !!m.userData.R?.open; m.userData.light.material.opacity = 0.5 + 0.25 * sin(clock * 3.4); }
      const k = dark * max(0, 1 - place.gloom(s));
      beam.visible = k > 0.04;
      if (beam.visible) { spread(facing); beam.material.opacity = 0.34 * k; beam.position.set(s.x, floor + 0.12, s.z); beam.rotation.y = facing; }
    },
    // He hears the hero for the first time: the picture leans over to him, so that one sees who that is.
    meet(f) { aim = f; look = 2; },
    gaze(eye) {
      if (lean < 0.004 || !aim) return eye;
      const x = aim.x - eye.x, z = aim.z - eye.z, d = max(0.01, hypot(x, z)), k = (min(d * 0.6, 5) * lean) / d;
      return { x: eye.x + x * k, z: eye.z + z * k };
    },
    // Out of the third floor the lift is the way, if it runs. Nothing: then it is the stairs, like everywhere.
    exit: () => (here() && L() === -3 && !lifts(s) ? { ...SPOTS.hoist } : null),
    // Would he tread on a mine on this way? And does something lie too close to one? For the automatic mode, which has no eyes.
    mined: (o, r = 1.1) => here() && !(o.l || 0) && live.some(([x, z]) => hypot(o.x - x, o.z - z) < r),
    crosses(from, list) {
      if (!here() || L() || !live.length) return false;
      let a = from;
      for (const b of list) {
        const dx = b.x - a.x, dz = b.z - a.z, q = dx * dx + dz * dz || 1e-6;
        if (live.some(([x, z]) => { const t = max(0, min(1, ((x - a.x) * dx + (z - a.z) * dz) / q)); return hypot(a.x + dx * t - x, a.z + dz * t - z) < MINE.near + 0.35; })) return true;
        a = b;
      }
      return false;
    },
    get mines() { return live; }, get deeds() { return deeds; }, get on7() { return !!W; }, power: start, rouse, smoke,
  };
}
