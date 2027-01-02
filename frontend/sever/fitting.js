// The moments in the room of the car once it runs. Something is hung on it, it is painted, it is mended: sparks, a piece that comes
// from the side, and when the dust is gone it is another car. Each of them takes a second or two, nothing has to be pressed, and
// nothing is lost if he goes away: what is written down in the game is written before the picture begins. How its parts get into
// it, and the moment when it runs for the first time: rigview.js.
import * as T from "three";
import { dispose } from "./models.js";
import { car, piece } from "./car.js";
import { shape } from "./grom.js";
import { sparely } from "./spare.js";

const { sin, cos, min, max, PI: P, random } = Math, ease = (t) => { t = t < 0 ? 0 : t > 1 ? 1 : t; return t * t * (3 - 2 * t); }, part = (t, a, b) => ease((t - a) / (b - a));
const SPARKS = [0xfff2c0, 0xffb040, 0xffd880], DUST = 0xd8d0c4;
// What each piece does. slide: from where it comes, seen from the car. lift: so high the car is raised.
const WAYS = {
  ram: { slide: [0, 0, 1.7], long: 1.5, word: "Ставлю таран" }, plates: { slide: [0, 1.5, 0.3], long: 1.6, word: "Навешиваю броню" },
  rack: { slide: [0, 1.7, 0], long: 1.6, word: "Ставлю раму с фарами" }, spikes: { slide: [0, -0.5, 0], lift: 0.22, long: 1.5, word: "Точу шипы" }, turbo: { slide: [0, 0.1, -1.6], long: 1.7, word: "Ставлю турбину" },
  paint: { long: 1.7, word: "Крашу" }, mend: { long: 1.5, word: "Чиню" },
};
const SHOWS = { rack: ["rack", "lamps"], turbo: ["pipes"] };
export const LONG = Object.fromEntries(Object.entries(WAYS).map(([k, v]) => [k, v.long]));

// g: what the cars lend it, see cars.js. swap(c, m): from now on the car looks like this.
export function createFitting(g, swap) {
  const { s } = g;
  let act = null;
  const world = (c, x, y, z) => { const n = sin(c.rot), k = cos(c.rot); return [c.x + x * k + z * n, (c.y || 0) + y, c.z + z * k - x * n]; };
  const spark = (c, x, y, z, n = 7, power = 0.9) => { const q = world(c, x, y, z); g.burst(q[0], q[1], q[2], SPARKS, n, power, 0.045); };
  const puff = (c, x, y, z, hex = DUST, wide = 1.7, long = 0.8) => { const q = world(c, x, y, z); g.puff(q[0], q[1], q[2], hex, wide, long); };

  // k: a piece of the kit, "paint" or "mend". then: called when the picture is over.
  function begin(c, k, then) {
    end();
    const how = WAYS[k], root = c.model, u = root.userData, next = sparely(() => car(shape(s))), stage = new T.Group();
    act = { c, k, how, t: 0, knock: 0.25, n: 0, then, next, stage, props: [], base: u.body.position.y, done: false };
    root.add(stage);
    if (how.slide) for (const v of SHOWS[k] || [k]) { const m = sparely(() => piece(v)); stage.add(m); act.props.push(m); }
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
    const { c, how, k } = a, L = how.long, t = (a.t += dt), u = c.model.userData, near = part(t, 0.15, L * 0.55), hit = L * 0.62;
    if (how.lift) u.body.position.y = a.base + how.lift * part(t, 0, 0.3) * (1 - part(t, L - 0.4, L - 0.2));
    if (how.slide) a.props.forEach((m) => { m.position.set(...how.slide.map((v) => v * (1 - near))); m.visible = !a.changed; });
    // Paint goes over it from the nose to the tail.
    if (k === "paint" && t < L * 0.8) { const z = 2.4 - (t / (L * 0.8)) * 4.8, hex = a.next?.userData.hex ?? c.model.userData.hex ?? 0xa83a08; if ((a.spray = (a.spray || 0) - dt) < 0) { a.spray = 0.055; puff(c, (random() - 0.5) * 1.9, 0.8 + random() * 0.5, z + (random() - 0.5) * 0.7, hex, 1.5, 0.6); } if ((a.knock -= dt) < 0) { a.knock = 0.5; g.play("boil", 0.12); } }
    else if (k !== "paint" && (a.knock -= dt) < 0 && t < L - 0.45) {
      // They work on it: a spanner, a hammer, an arc that spits.
      a.knock = 0.2;
      const at = k === "mend" ? [(random() - 0.5) * 1.6, 0.9, 1 + random() * 1.4] : [(random() - 0.5) * 1.8, k === "rack" ? 1.4 : 0.7, k === "ram" ? 2.6 : (random() - 0.5) * 3.4];
      if (t > hit - 0.5 || k === "mend") { g.play(["weld", "anvil", "ratchet"][a.n++ % 3], 0.9); spark(c, at[0], at[1] + 0.1, at[2]); } else g.play("ratchet", 0.5);
    }
    if (t > hit && !a.changed) { change(a); g.shake(0.1); g.play("clang", 0.9); for (const x of [-0.8, 0.8]) puff(c, x, 0.5, 0.4, DUST, 2.2, 0.8); }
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
  return {
    begin, end,
    animate(dt) { if (act) step(act, dt); },
    rest() { if (act) { act.then = null; end(); } },
    get on() { return !!act; }, get word() { return act ? act.how.word : ""; },
    // Where to look meanwhile, and from how near.
    get at() { return act?.c || null; },
  };
}
export const hoodUp = (c, k) => { const h = c.model?.userData.hood; if (h) h.j.rotation.x = h.open * min(1, k); };
