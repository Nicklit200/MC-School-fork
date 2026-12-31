// The moment something is hung on his motorcycle, where it stands in the yard: they work on it with a spanner and a torch, the piece comes
// from the side, and when the dust is gone it is another motorcycle. It takes a second and a half, nothing has to be pressed, and nothing
// is lost if he goes away: what is written down is written before. The same for the car: fitting.js.
import { Batch } from "./batch.js";
import { dispose, unpack } from "./models.js";
import { piece } from "./motokit.js";

const { sin, cos, min, random } = Math, ease = (t) => { t = t < 0 ? 0 : t > 1 ? 1 : t; return t * t * (3 - 2 * t); }, part = (t, a, b) => ease((t - a) / (b - a));
const SPARKS = [0xfff2c0, 0xffb040, 0xffd880], DUST = 0xd8d0c4;
// So long it takes, and from here on it sits.
export const LONG = 1.6;
const HIT = 0.98;
// From where each of them comes, seen from the motorcycle, and where the sparks fly.
const FROM = { ram: [0, 0.1, 1.3], plates: [0, -0.35, 0], lamp: [0, 0.7, 0.4], spikes: [0, 0, 0], bags: [0, 1.1, 0], turbo: [0, 0.2, -1.1], can: [0.9, 0.3, 0.2] }, AT = { ram: [0, 0.5, 1.1], plates: [0.45, 0.4, 0.1], lamp: [0, 0.9, 0.6], spikes: [0.1, 0.2, 0.75], bags: [0.25, 0.85, 0.2], turbo: [-0.4, 0.4, -0.2], can: [0.3, 0.6, 0.5] };

// g: what the saddle lends. o: the motorcycle as a thing of the world.
export function createHanging(g) {
  let act = null;
  const world = (o, [x, y, z]) => { const n = sin(o.rot || 0), k = cos(o.rot || 0); return [o.x + x * k + z * n, o.g.position.y + y, o.z + z * k - x * n]; };
  const spark = (o, at, n = 7) => { const q = world(o, at.map((v) => v + (random() - 0.5) * 0.3)); g.burst(q[0], q[1], q[2], SPARKS, n, 0.9, 0.045); };
  function begin(o, k, then) {
    end();
    // What comes hangs on the motorcycle already, only not yet in its place.
    const b = new Batch();
    b.at(0, 0);
    piece(b, k);
    const p = unpack(b, [Infinity]);
    p.visible = false;
    o.g.add(p);
    act = { o, k, p, then, t: 0, knock: 0.1, n: 0, y: o.g.position.y, done: false };
    g.hush();
    g.play("ratchet");
  }
  function change(a) {
    if (a.done) return;
    a.done = true;
    a.p.removeFromParent();
    dispose(a.p);
    if (g.world?.objects.includes(a.o)) g.world.restyle(a.o);
  }
  function animate(dt) {
    const a = act;
    if (!a) return;
    const { o, k } = a, t = (a.t += dt), hop = part(t, 0.1, 0.45) * (1 - part(t, HIT - 0.12, HIT));
    if (!g.world?.objects.includes(o)) return void (act = null);
    const near = 1 - part(t, 0.2, HIT - 0.05);
    if (!a.done) { a.p.visible = t > 0.2; a.p.position.set(...FROM[k].map((v) => v * near)); }
    // It is lifted a little while they work, and drops onto its wheels.
    o.g.position.y = a.y + hop * 0.16 + (t > HIT ? Math.max(0, sin((t - HIT) * 15)) * 0.045 * Math.max(0, 1 - (t - HIT) * 2.2) : 0);
    if ((a.knock -= dt) < 0 && t < HIT) { a.knock = 0.17; g.play(["ratchet", "anvil", "weld"][a.n++ % 3], 0.85); spark(o, AT[k]); }
    if (t > HIT && !a.done) { change(a); g.shake(0.1); g.play("clang", 0.9); spark(o, AT[k], 14); const q = world(o, AT[k]); g.puff(q[0], q[1], q[2], DUST, 1.9, 0.8); g.puff(o.x, a.y + 0.1, o.z, DUST, 2.2, 0.8); }
    if (t >= LONG) end();
  }
  // Ends the picture, also in the middle.
  function end() {
    const a = act;
    if (!a) return;
    act = null;
    change(a);
    a.o.g.position.y = a.y;
    a.then?.();
  }
  return { begin, animate, end, gaze: (at) => (act ? { x: at.x + (act.o.x - at.x) * min(0.92, act.t * 3), z: at.z + (act.o.z - at.z) * min(0.92, act.t * 3) } : at), get on() { return !!act; }, get word() { return act ? "Ставлю" : ""; } };
}
