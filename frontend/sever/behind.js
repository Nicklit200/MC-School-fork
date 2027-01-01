// The ride from outside: he sees himself on what he rides, from behind and a little from above, the way before him, and whoever hangs on to him.
// The rules: chase.js and roads.js, the bodies of the others: chaseview.js, the road around it: fog.js.
import * as T from "three";
import { createFollow } from "./follow.js";
import { mount, moves, sit } from "./mounts.js";

const P = Math.PI, { sin, min } = Math, mix = (a, b, t) => a + (b - a) * t;
// figure: makes the hero in his own clothes. grade: the box of the bicycle, kit: what hangs on the motorcycle.
export function createBehind({ scene, by, figure, grade = 0, kit = {}, steady = false }) {
  const eye = createFollow(by, steady), car = by === "grom", all = new T.Group(), m = car ? null : mount(by === "moto" ? "moto" : "bike", grade, kit), r = car ? null : figure();
  if (m) { all.add(m.g); m.g.add(r.g); r.g.position.z = m.seat[2]; all.rotation.y = P; scene.add(all); all.traverse((o) => { if (o.isMesh) o.castShadow = false; }); }
  let far = 0, pedal = 0, turn = 0, lean = 0;
  return {
    all, m, r,
    move(run, dt, cam, z, clock, shake) {
      const { x, vx } = run, v = run.feel.speed * run.pace * (run.off ? 0 : 1), sway = vx / run.feel.strafe;
      if (m) {
        far += v * dt; pedal += v * dt * 0.62; turn = mix(turn, -sway * 0.3, min(1, dt * 9)); lean = mix(lean, sway * 0.34 + (run.chase?.tilt || 0) * 0.95, min(1, dt * 8));
        all.position.set(x, 0, z); all.rotation.set(0, P - sway * 0.22, 0, "YXZ"); m.g.rotation.z = lean;
        moves(m, far, turn, pedal);
        sit(r, m, 1, pedal, { hurry: min(1, run.pace), sway: m.crank ? sin(pedal) * 0.5 : 0 });
      }
      eye.move(cam, { x, z, sway, shake }, dt, clock);
    },
  };
}
