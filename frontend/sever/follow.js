// The camera of a ride: behind what he rides and above it, so that he sees himself, the way before him, and whoever hangs on his sides. Nothing may
// stand between it and him: see clear().
// Who rides there: behind.js, the car: outcar.js, the road around it: fog.js.
import { U } from "./batch.js";

const { atan2, min, abs, sin } = Math, mix = (a, b, t) => a + (b - a) * t;
// up: so high above the road, back: so far behind him. It looks at a spot so far ahead of him, low: so high. fov: how wide it sees.
export const VIEW = {
  bike: { up: 4.2, back: 6, ahead: 6, low: 0.1, fov: 58 },
  moto: { up: 4, back: 5.7, ahead: 6.6, low: 0.1, fov: 60 },
  grom: { up: 4.4, back: 7.7, ahead: 6.6, low: 0, fov: 58 },
};
// The same when he lies on the ground: nearer, and it looks down at him, so that he lies above the red button.
const DOWN = { up: 3.3, back: 4.5, ahead: -0.5, low: 0.1 };
// by: bike, moto or grom. steady: it keeps still, for those whom it makes dizzy.
export function createFollow(by, steady = false) {
  const v = VIEW[by] || VIEW.bike, focus = U.focus.value;
  let x0 = null, roll = 0, wide = 0;
  // What grows, stands or hangs between him and the camera gets a hole with soft edges, and so does what covers the next twenty five metres of his way:
  // see HOLES in batch.js. The last one of them is right before the camera: whatever is too near to be seen is not there at all.
  // lies: when he lies there nobody needs the way ahead, and what he has ridden into is to be seen beside him. whole: something stands right on his way, from
  // 0 to 1, and that is the one thing he has to see, whatever it hides. beside: the same for what stands right beside him, because somebody is torn off at it.
  // near: so far from the camera nothing is seen.
  function clear(cam, x, z, lies, whole, beside, near) {
    const open = 1.9 * (1 - lies) * (1 - whole);
    U.slim.value = 0.5;
    focus[0].set(x, 0.9, z, (2.5 - 1.1 * lies) * (1 - 0.62 * beside));
    focus[1].set(x, 2.2, z - 9, open);
    focus[2].set(x, 1.6, z - 22, open);
    focus[3].set(cam.position.x, cam.position.y - near * 0.32, cam.position.z - near * 0.86, near * 0.9);
  }
  return {
    view: v,
    // x, z: where he is, sway: how fast he goes to the side, from -1 to 1, shake: how hard it is shaken. rush: how much faster than usual he is, lies: how far he
    // has gone down, both from 0 to 1, lean: how far it leans over with him, whole, beside: see clear().
    move(cam, { x, z, sway = 0, shake = 0, rush = 0, lies = 0, lean = 0, whole = 0, beside = 0 }, dt, clock = 0) {
      x0 = x0 === null ? x : mix(x0, x, min(1, dt * 7));
      roll = mix(roll, steady ? 0 : -sway * 0.03 - lean * 0.06, min(1, dt * 6));
      wide = mix(wide, steady ? 0 : rush, min(1, dt * 3));
      const j = shake * (steady ? 0.3 : 1), up = mix(v.up, DOWN.up, lies), back = mix(v.back + wide * 0.5, DOWN.back, lies), fov = v.fov + wide * 8;
      cam.position.set(mix(x0 * 0.92, x0, lies) + sin(clock * 53) * j * 0.08, up + sin(clock * 47) * j * 0.07, z + back);
      cam.rotation.set(-atan2(up - mix(v.low, DOWN.low, lies), back + mix(v.ahead, DOWN.ahead, lies)), 0, roll * (1 - lies), "YXZ");
      if (abs(cam.fov - fov) > 0.05) { cam.fov = fov; cam.updateProjectionMatrix(); }
      clear(cam, x, z, lies, whole, beside, v.back * (1 - 0.62 * lies));
    },
  };
}
