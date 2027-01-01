// The camera of a ride: behind what he rides and above it, so that he sees himself, the way before him, and whoever hangs on his sides.
// Who rides there: behind.js, the car: outcar.js, the road around it: fog.js.
const { atan2, min, abs, sin } = Math, mix = (a, b, t) => a + (b - a) * t;
// up: so high above the road, back: so far behind him. It looks at a spot so far ahead of him, low: so high. fov: how wide it sees.
export const VIEW = {
  bike: { up: 4.2, back: 6, ahead: 6, low: 0.1, fov: 58 },
  moto: { up: 4.5, back: 6.8, ahead: 7, low: 0.1, fov: 60 },
  grom: { up: 5.4, back: 9.6, ahead: 8, low: 0, fov: 58 },
};
// by: bike, moto or grom. steady: it keeps still, for those whom it makes dizzy.
export function createFollow(by, steady = false) {
  const v = VIEW[by] || VIEW.bike;
  let x0 = null, roll = 0;
  return {
    view: v,
    // x, z: where he is, sway: how fast he goes to the side, from -1 to 1, shake: how hard it is shaken.
    move(cam, { x, z, sway = 0, shake = 0 }, dt, clock = 0) {
      x0 = x0 === null ? x : mix(x0, x, min(1, dt * 7));
      roll = mix(roll, steady ? 0 : -sway * 0.03, min(1, dt * 6));
      const j = shake * (steady ? 0.3 : 1);
      cam.position.set(x0 * 0.92 + sin(clock * 53) * j * 0.08, v.up + sin(clock * 47) * j * 0.07, z + v.back);
      cam.rotation.set(-atan2(v.up - v.low, v.back + v.ahead), 0, roll, "YXZ");
      if (abs(cam.fov - v.fov) > 0.05) { cam.fov = v.fov; cam.updateProjectionMatrix(); }
    },
  };
}
