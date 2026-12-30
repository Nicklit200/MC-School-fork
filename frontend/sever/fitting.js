// The moments in the room of the car. Something is mounted: the bonnet goes up, the part comes down on its chain, sparks, and
// when the dust is gone another piece of the car is new. Something is hung on it, it is painted, it is mended. And the one
// moment when it runs. Each of them takes a second or two, nothing has to be pressed, and nothing is lost if he goes away: what
// is written down in the game is written before the picture begins.
import * as T from "three";
import { item, dispose } from "./models.js";
import { car, piece } from "./car.js";
import { shape } from "./grom.js";
import { v8 } from "./roar.js";

const { sin, cos, min, max, PI: P, random } = Math, ease = (t) => { t = t < 0 ? 0 : t > 1 ? 1 : t; return t * t * (3 - 2 * t); }, part = (t, a, b) => ease((t - a) / (b - a));
const SPARKS = [0xfff2c0, 0xffb040, 0xffd880], DUST = 0xd8d0c4;
// What each part does. from, to: its way, seen from the car. hood: the bonnet opens for it, lift: so high the car is raised.
const WAYS = {
  v8: { from: [0.15, 2.5, 1.5], to: [0, 0.42, 1.44], hood: true, chain: true, long: 2.1, word: "Ставлю двигатель" },
  radiator: { from: [1.5, 1.5, 3], to: [0, 0.42, 2.14], hood: true, long: 1.7, word: "Ставлю радиатор" },
  battery: { from: [-1.6, 1.6, 2.3], to: [-0.56, 0.42, 2], hood: true, long: 1.6, word: "Ставлю аккумулятор" },
  gearbox: { from: [-2, 0.05, 0.6], to: [0, 0.2, 0.3], lift: 0.42, long: 1.8, word: "Ставлю коробку передач" },
  pump: { from: [2, 1.3, -1.2], to: [0.82, 0.92, -1.78], long: 1.5, word: "Ставлю бензонасос" },
  bigwheel: { lift: 0.3, long: 2, word: "Ставлю колёса" },
  ram: { slide: [0, 0, 1.7], long: 1.5, word: "Ставлю таран" }, plates: { slide: [0, 1.5, 0.3], long: 1.6, word: "Навешиваю броню" },
  rack: { slide: [0, 1.7, 0], long: 1.6, word: "Ставлю багажник и прожектор" }, spikes: { slide: [0, -0.5, 0], lift: 0.22, long: 1.5, word: "Точу шипы" }, turbo: { slide: [0, 0.1, -1.6], hood: false, long: 1.7, word: "Ставлю турбину" },
  paint: { long: 1.7, word: "Крашу" }, mend: { long: 1.5, word: "Чиню" },
};
const SHOWS = { rack: ["rack", "lamps"], turbo: ["pipes"] };
export const LONG = Object.fromEntries(Object.entries(WAYS).map(([k, v]) => [k, v.long]));

// g: what the cars lend it, see cars.js. swap(c, m): from now on the car looks like this.
export function createFitting(g, swap) {
  const { s } = g;
  let act = null, run = null;
  const world = (c, x, y, z) => { const n = sin(c.rot), k = cos(c.rot); return [c.x + x * k + z * n, (c.y || 0) + y, c.z + z * k - x * n]; };
  const spark = (c, x, y, z, n = 7, power = 0.9) => { const q = world(c, x, y, z); g.burst(q[0], q[1], q[2], SPARKS, n, power, 0.045); };
  const puff = (c, x, y, z, hex = DUST, wide = 1.7, long = 0.8) => { const q = world(c, x, y, z); g.puff(q[0], q[1], q[2], hex, wide, long); };

  // k: a part, a piece of the kit, "paint" or "mend". then: called when the picture is over.
  function begin(c, k, then) {
    end();
    const how = WAYS[k], root = c.model, u = root.userData, next = k === "mend" ? null : car(shape(s)), stage = new T.Group();
    act = { c, k, how, t: 0, knock: 0.25, n: 0, then, next, stage, props: [], base: u.body.position.y, done: false };
    root.add(stage);
    const bring = (key, at) => { const m = item(key).mesh(); m.children[0]?.rotation.set(0, 0, 0); stage.add(m); m.position.set(...at); act.props.push(m); return m; };
    if (how.from) bring(k, how.from);
    if (k === "bigwheel") for (const x of [1, -1]) for (const z of [1.5, -1.36]) { const m = bring(k, [x * 2.3, 0.345, z]); m.userData = { x, z }; }
    if (how.slide) for (const v of SHOWS[k] || [k]) { const m = piece(v); stage.add(m); act.props.push(m); }
    if (how.chain) { const m = new T.Mesh(new T.CylinderGeometry(0.012, 0.012, 1, 5).translate(0, 0.5, 0), new T.MeshStandardMaterial({ color: 0x8a9296, roughness: 0.4, metalness: 0.4 })); stage.add(m); act.line = m; }
    g.hush();
    g.play("ratchet");
  }
  // The new car stands where the old one stood.
  function change(a) {
    if (a.changed) return;
    a.changed = true;
    if (!a.next) return;
    const hood = a.c.model.userData.hood?.j.rotation.x || 0;
    swap(a.c, a.next);
    a.next = null;
    a.c.model.add(a.stage);
    if (a.c.model.userData.hood) a.c.model.userData.hood.j.rotation.x = hood;
    a.base = a.c.model.userData.body.position.y;
  }
  function step(a, dt) {
    const { c, how, k, stage } = a, L = how.long, t = (a.t += dt), u = c.model.userData, near = part(t, 0.15, L * 0.55), hit = L * 0.62;
    if (u.hood && how.hood) u.hood.j.rotation.x = u.hood.open * part(t, 0, 0.32) * (1 - part(t, L - 0.42, L - 0.1));
    if (how.lift) u.body.position.y = a.base + how.lift * part(t, 0, 0.3) * (1 - part(t, L - 0.4, L - 0.2));
    if (how.from) a.props.forEach((m) => { m.position.set(...[0, 1, 2].map((i) => how.from[i] + (how.to[i] - how.from[i]) * near)); m.rotation.y = (1 - near) * 0.8; m.visible = !a.changed; });
    if (a.line) { const m = a.props[0]; a.line.visible = m.visible; a.line.position.set(m.position.x, m.position.y + 0.55, m.position.z); a.line.scale.y = max(0.1, 2.75 - m.position.y); }
    if (k === "bigwheel") a.props.forEach((m, i) => { const q = part(t, 0.25 + i * 0.16, 0.6 + i * 0.16), { x, z } = m.userData; m.position.set(x * (2.3 - 1.48 * q), 0.345 + how.lift * part(t, 0, 0.3), z); m.rotation.x = (1 - q) * 7; m.visible = !a.changed && t > 0.1; if (q >= 1 && !m.userData.on) { m.userData.on = true; g.play("ratchet"); spark(c, x, 0.5, z, 5); } });
    if (how.slide) a.props.forEach((m) => { m.position.set(...how.slide.map((v) => v * (1 - near))); m.visible = !a.changed; });
    // Paint goes over it from the nose to the tail.
    if (k === "paint" && t < L * 0.8) { const z = 2.4 - (t / (L * 0.8)) * 4.8, hex = a.next?.userData.hex ?? c.model.userData.hex ?? 0xa83a08; if ((a.spray = (a.spray || 0) - dt) < 0) { a.spray = 0.055; puff(c, (random() - 0.5) * 1.9, 0.8 + random() * 0.5, z + (random() - 0.5) * 0.7, hex, 1.5, 0.6); } if ((a.knock -= dt) < 0) { a.knock = 0.5; g.play("boil", 0.12); } }
    else if (k !== "paint" && (a.knock -= dt) < 0 && t < L - 0.45) {
      // They work on it: a spanner, a hammer, an arc that spits.
      a.knock = 0.2;
      const at = k === "mend" ? [(random() - 0.5) * 1.6, 0.9, 1 + random() * 1.4] : how.to || [(random() - 0.5) * 1.8, k === "rack" ? 1.4 : k === "bigwheel" ? 0.4 : 0.7, k === "ram" ? 2.6 : (random() - 0.5) * 3.4];
      if (t > hit - 0.5 || k === "mend") { g.play(["weld", "anvil", "ratchet"][a.n++ % 3], 0.9); spark(c, at[0], at[1] + 0.1, at[2]); } else g.play("ratchet", 0.5);
    }
    if (t > hit && !a.changed) { change(a); g.shake(0.1); g.play("clang", 0.9); for (const x of [-0.8, 0.8]) puff(c, x, 0.5, how.to?.[2] ?? 0.4, DUST, 2.2, 0.8); }
    if (t > L - 0.12 && !a.fell) { a.fell = true; g.play("shut", 0.8); c.shake = 0.16; }
    if (t < L) return;
    end();
  }
  // Ends the picture, also in the middle: nothing hangs in the air.
  function end() {
    if (!act) return;
    const a = act;
    act = null;
    change(a);
    a.stage.removeFromParent();
    dispose(a.stage);
    const u = a.c.model.userData;
    u.body.position.y = a.base;
    if (u.hood) u.hood.j.rotation.x = 0;
    a.then?.();
  }
  // It runs for the first time: the starter, the roar, smoke behind, and the lamps come on.
  const start = (c, then) => { run = { c, t: 0, n: 0, then }; };
  function alive(q, dt) {
    const { c } = q, was = q.t, t = (q.t += dt), at = (v) => was < v && t >= v, tail = () => { for (const x of [-0.5, 0.5]) puff(c, x, 0.3, -2.7, 0x8f8f8c, 1.5 + random(), 1.5); };
    if (at(0.35)) g.play("crank");
    if (t > 0.35 && t < 1.5) c.shake = max(c.shake || 0, 0.07);
    if (at(1.35)) { g.play("roar8"); g.shake(0.3); c.glow = 5; for (let i = 0; i < 3; i++) tail(); }
    if (t > 1.35) { v8(t < 2.3 ? 0.75 * (1 - part(t, 1.9, 2.4)) : t > 3 && t < 3.6 ? 0.6 : 0.03, { load: 0.7 }); c.shake = max(c.shake || 0, t < 2.4 ? 0.13 : 0.05); if ((q.n -= dt) < 0) { q.n = 0.24; tail(); } }
    if (at(1.75)) q.then?.();
    if (t > 6.5) run = null;
  }
  return {
    begin, start, end,
    animate(dt) { if (act) step(act, dt); if (run) alive(run, dt); },
    rest() { if (act) { act.then = null; end(); } run = null; },
    get on() { return !!act || (!!run && run.t < 3.4); }, get word() { return act ? act.how.word : ""; },
    // Where to look meanwhile, and from how near.
    get at() { return act?.c || (run && run.t < 4.6 ? run.c : null); },
  };
}
export const hoodUp = (c, k) => { const h = c.model?.userData.hood; if (h) h.j.rotation.x = h.open * min(1, k); };
