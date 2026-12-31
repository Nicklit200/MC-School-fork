// The roll: two quick presses on "crouch" carry the hero out of the reach of a blow.
// In seconds and metres. twice: so close together are the two presses. time, way: how long and how far he rolls.
// safe: so long nothing reaches him. rest: the pause before the next one. wait: a press that comes too early still counts.
// stand: so long after a roll he does not crouch, whatever is pressed.
export const ROLL = { twice: 0.42, time: 0.42, way: 2.8, safe: 0.32, rest: 0.25, wait: 0.45, stand: 1.5 };
// Tells the second of two presses, which come with their time in milliseconds. A third one begins anew.
export function pairs() {
  let last = -Infinity;
  return (at) => {
    const second = at - last <= ROLL.twice * 1000;
    last = second ? -Infinity : at;
    return second;
  };
}
// How far he has come. He throws himself forward and is as fast as a runner when he gets up. way, time: with trained legs he rolls
// farther and faster, see rollOf() in skills.js.
export function covered(t, { way, time } = ROLL) {
  const u = Math.min(1, t / time);
  return (way * u * (4 - u)) / 3;
}
const ease = (u) => { const v = Math.max(0, Math.min(1, u)); return v * v * (3 - 2 * v); };
// The ball he makes of himself turns around this point: height and distance from the feet.
const HIGH = 0.5, AHEAD = 0.2;
// The somersault: he tucks himself in, goes over once and comes up again. Call it after the usual pose.
export function somersault(r, t, facing, time = ROLL.time) {
  const u = t / time, k = ease(u / 0.2) * (1 - ease((u - 0.72) / 0.28)), a = 2 * Math.PI * ease((u - 0.02) / 0.92), to = (o, axis, v) => { o[axis] += (v - o[axis]) * k; };
  r.hips.position.y += (0.47 - r.hips.position.y) * k;
  for (const l of r.legs) { to(l.up.rotation, "x", -2.05); to(l.low.rotation, "x", 2.25); }
  for (const l of r.arms) { to(l.up.rotation, "x", -1.05); to(l.up.rotation, "z", 0); to(l.low.rotation, "x", -1.5); }
  to(r.torso.rotation, "x", 1.15);
  to(r.torso.rotation, "y", 0);
  to(r.head.rotation, "x", 0.75);
  // What he holds points to the side, or it would whirl around with him.
  r.hold.rotation.z = -1.5 * k;
  const up = HIGH * (1 - Math.cos(a)) + AHEAD * Math.sin(a), on = AHEAD * (1 - Math.cos(a)) - HIGH * Math.sin(a);
  r.g.rotation.set(a, facing, 0, "YXZ");
  r.g.position.x += Math.sin(facing) * on;
  r.g.position.y += up;
  r.g.position.z += Math.cos(facing) * on;
}
export function upright(r) {
  r.g.rotation.x = 0;
  r.hold.rotation.z = 0;
}
