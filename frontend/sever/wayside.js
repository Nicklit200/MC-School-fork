// The backpack he has lost stands beside a road, with a burning flare next to it, until he comes past and takes it along. What a run has to know
// of it: where it stands and when he has it. Nothing else: what lies in it and what becomes of it is in fallen.js, how it looks in flare.js.
const { abs, min, max, hypot, sign } = Math, clamp = (v, a, b) => max(a, min(b, v));
// So near he has to come past it, on his feet and on wheels: he bends down for it, or leans out of the saddle.
export const REACH = { foot: 1.3, wheels: 1.8 };
// It stands so far beside the middle at most, wherever he fell: there he gets at it on everything he rides. And not so near to either end
// that he sees it only when he is past it.
const ASIDE = 2.4, NEAR = 1, END = { foot: 14, wheels: 36 };
// Nobody stands right at it: so far to both sides there is room for whoever wants to take it.
const ROOM = 2.1;

// Is the spot free, and can he run straight at it? Something high right before it would hide it, and whoever runs there does not get there.
// On wheels whoever rides into something high is dead: there the way is clear for longer, and behind it there is time to swerve again.
const free = (things, x, m, wheels) => things.every((o) => {
  const side = abs(o.x - x) - o.w, before = m - (o.z + o.d), behind = o.z - o.d - m;
  return abs(o.z - m) < o.d + 1 ? side > 0.8 : !(o.high && ((before > 0 && before < (wheels ? 16 : 7)) || (wheels && behind > 0 && behind < 10))) || side > 0.5;
});
// at: { m, x }, metres along the road from its near end and to the side, as they are written down. Returns the same for this run: whoever runs
// back comes from the other end, and right is left for him.
export function stand(run, road, at) {
  const L = road.length, wheels = run.feel.speed > 8, end = wheels ? END.wheels : END.foot, m = clamp(run.back ? L - at.m : at.m, end, L - end), x0 = run.back ? -at.x : at.x, s = sign(x0) || (at.m % 2 < 1 ? 1 : -1), x = s * clamp(abs(x0), NEAR, ASIDE);
  for (let i = 0; i < 24; i++) {
    const z = clamp(m + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 1.5, end, L - end);
    for (const k of [x, s * NEAR, s * ASIDE, -x, -s * ASIDE]) if (free(run.things, k, z, wheels)) return { m: z, x: k, got: false };
  }
  return { m, x, got: false };
}
// Whoever would wait on top of it waits a step farther aside. list: those who are not in sight yet.
export function room(run, list = run.near) {
  const p = run.pack;
  if (p && !p.got) for (const f of list) if (f.state === "hidden" && abs(f.z - p.m) < 1.8 && abs(f.x - p.x) < ROOM) f.x = p.x + (sign(f.x - p.x) || 1) * ROOM;
}
// Has he come near enough in this step? x0, m0: where he was before it. True once, and from then on he has it.
export function grabs(run, x0, m0) {
  const p = run.pack;
  if (!p || p.got || run.m < p.m - 3 || m0 > p.m + 3) return false;
  const ax = x0 - p.x, az = m0 - p.m, dx = run.x - x0, dz = run.m - m0, l = dx * dx + dz * dz, t = l ? clamp(-(ax * dx + az * dz) / l, 0, 1) : 0;
  return (p.got = hypot(ax + dx * t, az + dz * t) <= (run.feel.speed > 8 && run.by !== "foot" ? REACH.wheels : REACH.foot));
}
