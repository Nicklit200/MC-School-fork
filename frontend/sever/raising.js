// The moment the old house becomes the strong one. The world holds its breath, the picture glides back until the whole house
// is in it, and then it is built anew before his eyes: from the well across all rooms, piece by piece, with dust and
// hammering. Everything is paid and written down before it begins, so nothing can be lost on the way.
import * as T from "three";
import { play } from "./sound.js";

const SIN = Math.sin(0.62), COS = Math.cos(0.62);
// GLIDE: the way of the camera. LEAD: until the first piece, LAY: from the first to the last one, FALL: how long one of them
// comes down, STAY: so long he looks at it. FAR: from here the whole house can be seen.
export const GLIDE = 0.55, LEAD = 0.4, LAY = 2, FALL = 0.32, STAY = 1.7, FAR = 35;
// A little below the middle: over the roof there is room for what is said.
const HOUSE = new T.Vector3(8.75, 0, -7.95), ease = (k) => k * k * (3 - 2 * k);

export function createRaising(g) {
  const { cam, sun, scene, el } = g, eye = new T.Vector3(), at = new T.Vector3();
  let on = false, k = 0, t = 0, steps = [], next = 0, falling = [], knock = 0, stood = -1;

  function start() {
    on = true;
    t = next = knock = 0;
    stood = -1;
    falling = [];
    // From the left of the picture to the right.
    const across = ({ x, z }) => x * COS - z * SIN;
    steps = g.world.house.steps().sort((a, b) => across(a) - across(b));
    g.still(true);
  }
  function lay(step, quiet) {
    const m = step.put();
    if (!m || quiet) return;
    falling.push({ m, y: step.floor ? 0.3 : 1.15, base: m.position.y + (step.floor ? 0.012 : 0), u: 0 });
    m.position.y += 9;
    g.puff(step.x + 0.3, 0.35, step.z + 0.4, 0xe2d6bc, step.floor ? 2.4 : 2.1, 0.75);
    g.burst(step.x, step.floor ? 0.2 : 1, step.z, [0xe6cfae, 0xb8946c, 0x8f6843], 4, 1, 0.11);
  }
  // The last word: everything in one piece, as it will be drawn from now on.
  function stand() {
    while (next < steps.length) lay(steps[next++], true);
    falling = [];
    g.world.house.wear();
    stood = t;
    g.done();
  }
  function build(dt) {
    t += dt;
    if (stood >= 0) { if (t - stood > STAY) on = false; return; }
    const due = Math.floor(((t - LEAD) / LAY) * steps.length);
    while (next < steps.length && next <= due) lay(steps[next++]);
    if (t > LEAD && next < steps.length && (knock -= dt) < 0) { knock = 0.42; play("build"); }
    falling = falling.filter((q) => {
      q.u = Math.min(1, q.u + dt / FALL);
      // Down quickly, one small bounce.
      const u = q.u, h = u < 0.72 ? 1 - (u / 0.72) ** 2 : Math.sin(((u - 0.72) / 0.28) * Math.PI) * 0.06;
      q.m.position.y = q.base + q.y * h;
      return u < 1;
    });
    if (next >= steps.length && !falling.length) stand();
  }
  // Called when the usual picture is set, in every frame.
  function look(dt) {
    if (!on && !k) return;
    if (on) build(dt);
    k = Math.max(0, Math.min(1, k + (on ? dt : -dt) / GLIDE));
    const e = ease(k), { dir } = g.world.mood, { fog } = scene, from = g.eye();
    eye.set(from.x, from.y + 0.7, from.z).lerp(HOUSE, e);
    cam.position.lerp(at.set(HOUSE.x + SIN * FAR * 0.6, FAR * 0.8, HOUSE.z + COS * FAR * 0.6), e);
    cam.lookAt(eye);
    cam.updateMatrixWorld();
    fog.near += (FAR * 1.1 - fog.near) * e;
    fog.far += (FAR * 1.1 + 60 - fog.far) * e;
    if (k) { sun.target.position.set(HOUSE.x, 0, HOUSE.z); sun.position.set(HOUSE.x + dir[0] * 1.9, dir[1] * 1.9, HOUSE.z + dir[2] * 1.9); }
    if (!on && !k) g.still(false);
  }
  // Whoever does not want to wait taps on the picture.
  el.addEventListener("pointerdown", () => { if (!on || t < 0.3) return; if (stood < 0) stand(); else on = false; });
  return { start, look, get on() { return on || k > 0; } };
}
