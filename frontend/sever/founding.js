// The moment when the yard becomes a settlement: the fifth one has a place of his own, all of them come to the fire, one says
// it, another one answers. Then the picture goes up until the whole estate is in it, and flags rise over the gates and across the
// court, with dust and hammering. Nothing is asked and nothing has to be pressed. What it changes is written down before the
// picture moves, so nothing can be lost on the way. The rules: works.js, the flags: festive() in estateground.js.
import * as T from "three";
import { REPLY, SPOKEN, found, grown } from "./works.js";
import { LINE } from "./plot.js";

const SIN = Math.sin(0.62), COS = Math.cos(0.62);
// Seconds: CALM: so long nothing else may be going on before it begins, WALK: so long they may need to the fire, TURN: until the
// picture shows the fire, SAY: how long each of the two is heard. GLIDE: the way of the camera, LEAD: until the first post, LAY:
// until the last one, STAY: so long he looks at it.
export const CALM = 1.6, WALK = 13, TURN = 0.7, SAY = 2.6, GLIDE = 0.8, LEAD = 0.55, LAY = 3.4, STAY = 1.6;
const ease = (v) => v * v * (3 - 2 * v);

// g: what the game lends it. quiet(): he can look at it now, crowd(on): sends all of them to the fire, there(): those who
// stand there, far from the rest first, done(): the picture is his again.
export function createFounding(g) {
  const { s, cam, sun, scene, el } = g, at = new T.Vector3(), eye = new T.Vector3();
  let phase = "", t = 0, k = 0, calm = 0, seen = 0, knock = 0, who = [], fire = null, stood = false;

  function stop() {
    if (!phase) return;
    if (phase !== "grow") g.crowd(false);
    phase = "";
    t = calm = k = 0;
    fire = null;
  }
  // In every step of the game at home.
  function tick(dt) {
    if (phase === "grow") return;
    if (s.zone || !grown(s) || g.danger()) return void stop();
    if (!phase) {
      calm = g.quiet() ? calm + dt : 0;
      if (calm < CALM) return;
      phase = "call";
      t = 0;
      return g.crowd(true);
    }
    t += dt;
    fire ||= g.world.objects.find((o) => o.t === "fire") || null;
    if (phase === "call") {
      const all = g.there();
      if ((all.length < g.many() || t < 1.2) && t < WALK) return;
      // Whoever has not come in time hears it anyway.
      who = all.length ? all : g.folk();
      if (!who.length) return stop();
      phase = "say";
      t = 0;
      return;
    }
    // First the picture goes to the fire, then they speak.
    const second = who.find((o) => o !== who[0] && REPLY[o.folk]), due = (at) => t > at && t - dt <= at;
    if (due(TURN)) g.say(who[0], SPOKEN, SAY);
    if (second && due(TURN + SAY + 0.2)) g.say(second, REPLY[second.folk], SAY - 0.3);
    if (t > TURN + (second ? SAY * 2 : SAY) + 0.1) begin();
  }
  function begin() {
    phase = "grow";
    t = knock = seen = 0;
    stood = false;
    found(s);
    g.crowd(false);
    g.still(true);
    g.save();
  }
  // The flags and garlands come up out of the ground.
  const raise = (u) => { for (const m of g.world.place?.W.groups.get("town") || []) { m.visible = u > 0; m.position.y = (u - 1) * 5; } };
  // Everything as it will be from now on.
  function stand() {
    if (stood) return;
    stood = true;
    t = LEAD + LAY;
    raise(1);
  }
  function build(dt) {
    const was = t;
    t += dt;
    if (was < LEAD && t >= LEAD) { g.title(); g.play("chapter"); }
    if (stood) return void (t > LEAD + LAY + STAY && ((phase = ""), (t = 0)));
    if (t < LEAD) return;
    const u = Math.min(1, (t - LEAD) / LAY);
    raise(ease(u));
    // Along the fence, one after the other, whoever works there is seen by his dust.
    while (seen < LINE.length * u) { const { x, z, gate } = LINE[seen++]; g.puff(x, 0.3, z, 0xe2d6bc, gate ? 5 : 3, 0.8); g.burst(x, 0.8, z, [0xf0c040, 0xe05a3a, 0x3fa0d0], gate ? 14 : 4, 1.6, 0.1); }
    if ((knock -= dt) < 0) { knock = 0.17; g.play(Math.random() < 0.3 ? "chop" : "nail", 0.9); }
    if (u >= 1) stand();
  }
  // Called when the usual picture is set, in every frame.
  function look(dt) {
    if (phase !== "grow" && !k) return;
    const on = phase === "grow";
    if (on) build(dt);
    k = Math.max(0, Math.min(1, k + (on ? dt : -dt) / GLIDE));
    // From here all of the yard can be seen, on a narrow screen from a little further away.
    const FAR = Math.max(82, 41 / (0.268 * cam.aspect)), e = ease(k), { dir } = g.world.mood, { fog } = scene, from = g.eye();
    eye.set(from.x, from.y + 0.7, from.z).lerp(at.set(1, 0, 1.5), e);
    cam.position.lerp(at.set(1 + SIN * FAR * 0.6, FAR * 0.8, 1.5 + COS * FAR * 0.6), e);
    cam.lookAt(eye);
    cam.far = k ? 160 : 90;
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
    fog.near += (FAR * 1.1 - fog.near) * e;
    fog.far += (FAR * 1.1 + 60 - fog.far) * e;
    // The shadows of the whole yard, as when he builds.
    const f = k ? 34 : 19;
    if (sun.shadow.camera.right !== f) { Object.assign(sun.shadow.camera, { left: -f, right: f, top: f, bottom: -f }); sun.shadow.camera.updateProjectionMatrix(); }
    if (k) { sun.target.position.set(0, 0, 0); sun.position.set(dir[0] * 1.9, dir[1] * 1.9, dir[2] * 1.9); }
    if (!on && !k) { g.still(false); g.done(); }
  }
  // Whoever does not want to wait taps on the picture.
  el.addEventListener("pointerdown", () => { if (phase !== "grow" || t < 0.4) return; if (!stood) stand(); else { phase = ""; t = 0; } });
  return {
    tick, look, stop,
    // While they speak the picture shows the fire, wherever the hero is.
    gaze(o) { if (phase !== "say" || !fire) return o; const u = Math.hypot(fire.x - o.x, fire.z - o.z) < 6 ? 0.5 : 1; return { x: fire.x * u + o.x * (1 - u), z: fire.z * u + o.z * (1 - u) }; },
    get phase() { return phase; }, get on() { return phase === "grow" || k > 0; },
  };
}
