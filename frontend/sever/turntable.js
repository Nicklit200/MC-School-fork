// The motorcycle in its window, large and alive: it turns slowly by itself, and under his finger as he likes. What he could hang on it
// hangs on it already, so that he sees what he works for. Its place in the page: motoview.js.
import * as T from "three";
import { Batch } from "./batch.js";
import { MORE, dispose, unpack } from "./models.js";
import { motorcycle } from "./moto.js";
import { ICONS } from "./motokit.js";

const { sin, cos, max, min, abs, exp, PI: P } = Math;
// From where one sees best what it is about: how far it is turned then. Its nose looks to the left.
const SEE = { ram: -0.78, plates: -1.2, lamp: -0.66, spikes: -1.1, bags: -1.75, turbo: -2.1, can: -0.95 }, REST = -1.02;

// Drawn with a Batch, and turned a little: as every picture of a thing is made, see item() in models.js.
const drawn = (draw, turn) => ({ mesh: (at) => { const b = new Batch(), g = new T.Group(); b.at(0, 0); draw(b); const m = unpack(b, [Infinity]); m.rotation.y = turn; g.add(m); at?.add(g); return g; } });
// His motorcycle with what hangs on it, see outfit.js. large: for its page and the big picture. And each of those things alone, for its card.
export const ridden = (kit, large = false) => drawn((b) => motorcycle(b, { kit, fine: large }), large ? REST : 1.05);
for (const [k, [draw, turn]] of Object.entries(ICONS)) MORE[k] = () => drawn(draw, turn);

// g: what the game lends: { shoot(object, canvas, width, height, frame), cam, kit() }.
export function createTurntable(g) {
  const plate = new T.Mesh(new T.CircleGeometry(1.24, 48).rotateX(-P / 2), new T.MeshBasicMaterial({ color: 0x0a1626, transparent: true, opacity: 0.42 }));
  let on = null;
  const drop = () => { if (on) { dispose(on.ride); on = null; } };
  // host: the place in the page, or nothing when the window is gone. The page may be drawn anew at any tap: then it goes on as it stood.
  function show(host) {
    if (!host) return drop();
    const look = host.dataset.look || "", kit = { ...g.kit(), ...(look ? { [look]: 1 } : {}) }, key = look + ":" + Object.keys(kit).sort().join();
    if (on?.key !== key) {
      const was = on;
      drop();
      const ride = new T.Group(), holder = new T.Group();
      const m = ridden(kit, true).mesh(ride);
      m.children[0].rotation.y = 0;
      // It turns around its middle, also with a ram before it.
      m.position.z = kit.ram ? -0.09 : 0;
      holder.add(plate, ride);
      on = { key, look, ride, holder, long: !!kit.ram, yaw: SEE[look] ?? REST, tip: 0.3, w: 0, idle: was && was.look === look ? was.idle : 1.6, t: 0 };
    }
    const c = document.createElement("canvas");
    host.replaceChildren(c);
    Object.assign(on, { host, canvas: c, id: null });
    host.onpointerdown = (e) => { e.preventDefault(); e.stopPropagation(); Object.assign(on, { id: e.pointerId, x: e.clientX, y: e.clientY, at: performance.now(), w: 0, idle: 3 }); try { host.setPointerCapture(e.pointerId); } catch { /* The finger is up again already. */ } };
    host.onpointermove = (e) => { if (!on || on.id !== e.pointerId) return; const dx = e.clientX - on.x, now = performance.now(), dt = max(0.004, (now - on.at) / 1000), a = dx * 0.0135; on.tip = max(0.02, min(0.95, on.tip + (e.clientY - on.y) * 0.006)); on.yaw += a; on.w = max(-9, min(9, on.w * 0.5 + (a / dt) * 0.5)); Object.assign(on, { x: e.clientX, y: e.clientY, at: now }); };
    host.onpointerup = host.onpointercancel = (e) => { if (!on || on.id !== e.pointerId) return; on.id = null; if (performance.now() - on.at > 90) on.w = 0; };
    frame(0);
  }
  function frame(dt) {
    if (!on) return;
    const q = on, b = q.host.getBoundingClientRect(), d = min(2, devicePixelRatio || 1);
    if (!q.host.isConnected || b.width < 20 || b.height < 20) return;
    if (q.id === null) { q.yaw += q.w * dt; q.w *= exp(-dt * 2.4); if (abs(q.w) < 0.1 && (q.idle -= dt) < 0) q.yaw += dt * 0.32 * min(1, -q.idle); }
    q.ride.rotation.y = q.yaw;
    // As near as all of it fits, however it stands: it is so long, and so high.
    const { cam } = g, far = max(4.3, ((q.long ? 6.9 : 6.2) * b.height) / b.width);
    g.shoot(q.holder, q.canvas, b.width * d, b.height * d, () => { cam.position.set(0, 0.6 + sin(q.tip) * far, cos(q.tip) * far); cam.lookAt(0, 0.6, 0); });
  }
  return { show, frame, get on() { return !!on; }, get yaw() { return on?.yaw; } };
}
