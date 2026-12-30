// The shop in the town: somebody has locked herself in, and more of them stand before it than anybody could beat. They have
// to be led away with the siren of a police car that stands a street further on. Only rules, numbers and places, no picture,
// so that the list of tasks, the layout of the town and the tests can ask as well. What goes on there: patrol.js.

const P = Math.PI, SOUTH = 0, NORTH = P, EAST = P / 2, WEST = -P / 2;

// ---------- the siren ----------
// It howls for so many seconds, the battery needs so many to come round again, and it does that so often on one trip. START:
// how long it takes to get it going. FAINT: from here on one can hear that it will not last. LISTEN: when it is silent they
// stand there for a while before they go back.
export const HOWL = 45, REST = 60, TIMES = 3, START = 2, FAINT = 9, LISTEN = [1.6, 4.2];
// As long as it howls they have eyes and ears for nothing else: so near he may come to one of them, and so near when he
// crouches. FEW: no more of them than that turn away from it at the same time, the others only when he touches them. PACE: how
// fast they go for it, BACK: how fast they go home.
export const NEAR = 2, LOW = 1.15, FEW = 4, TOUCH = 0.75, PACE = [2, 2.5], BACK = 1.45;
// When it dies for good, with both of them half way home, so many have heard where they are and come after them. The big ones
// are too slow for that.
export const CHASE = 3;
// What is remembered of it as long as he stays in the town, in s.open: howl: seconds it still howls, rest: seconds until it
// can howl again, times: how often it has, shop: how far the back door is.
export const howling = (s) => (s.open?.howl || 0) > 0;
export const spent = (s) => (s.open?.times || 0) >= TIMES && !howling(s);
export const ready = (s) => !howling(s) && !spent(s) && !(s.open?.rest > 0);

// ---------- where everything is, in metres of the town ----------
// door: the back door of the shop in the yard, sill: where he stands who works at it. car: the police car at the curb, and how
// long and wide it is. hatch: from where the voice comes out as long as she looks at the street. look: the middle of what the
// picture shows when the siren begins: the car, the crowd, the shop and the yard behind it.
export const DOOR = { x: -9.75, z: -14 }, SILL = { x: -9.75, z: -15.02 }, CAR = { x: -21.3, z: 6.3, hw: 2.2, hd: 0.95 }, HATCH = { x: -18, z: -3 }, LOOK = { x: -15.5, z: -3.4 };
// The doors of the shop that stay shut as long as somebody has barricaded herself behind them, as houses.js calls them: to the
// street and to the side.
export const SHUT = ["0:-57:-12", "0:-32:-51"], YARD = "0:-39:-56", INNER = "0:-40:-43";

// Everybody has a place before the shop and one around the car. The first ones beat against the glass, those behind them
// press on. x, z, where he looks, 1: he reaches the wall.
const FRONT = [
  ["brute", -14.95, -2.42, 1], ["citizen", -16.7, -2.42, 1], ["cop", -13.9, -2.42, 1], ["citizen", -15.85, -2.4, 1], ["sprinter", -20.25, -2.42, 1], ["citizen", -13, -2.42, 1], ["citizen", -12.55, -1.95, 1],
  ["citizen", -18.7, -1.72, 1], ["cop", -17.75, -1.72, 1], ["citizen", -19.65, -1.55], ["citizen", -16.85, -1.5], ["brute", -15.7, -1.35], ["citizen", -14.45, -1.5], ["sprinter", -13.45, -1.45],
  ["citizen", -18.6, -0.95], ["citizen", -17.5, -0.75], ["cop", -16.4, -0.5], ["citizen", -14.7, -0.55], ["citizen", -13.7, -0.55], ["citizen", -12.6, -1], ["sprinter", -11.9, -0.1],
];
// Around the car: along both sides and at both ends, then a second row on the side from which they come.
const ring = () => {
  const { x, z, hw, hd } = CAR, out = 0.58, list = [];
  for (const u of [-1.55, -0.62, 0.3, 1.2, 2.05]) list.push([x + u, z - hd - out, SOUTH]);
  // Behind it somebody has left his suitcase.
  for (const v of [-0.45, 0.45]) list.push([x + hw + out, z + v, WEST], [x - hw - out + 0.18, z + v * 2.5, EAST]);
  for (const u of [-1.7, -0.8, 0.1, 1, 1.85]) list.push([x + u, z + hd + out, NORTH]);
  for (const u of [-1.9, -1, -0.05, 0.9, 1.85, 2.7]) list.push([x + u, z - hd - out - 0.95, SOUTH]);
  list.push([x + hw + out + 0.75, z - 1.25, WEST]);
  return list;
};
export const PLACES = ring();
// Who comes to which place: those who stand nearest to it now come first, that looks like a stream and not like a knot.
const ORDER = FRONT.map(([, x, z], i) => [Math.hypot(x - CAR.x, z - CAR.z), i]).sort((a, b) => a[0] - b[0]).map(([, i]) => i);

const id = (i) => "mob:" + i;
export const size = FRONT.length;
// All of them, and whoever has fallen on this trip stays away, also after a new start of the page.
export const mob = () => FRONT.map(([kind, x, z], i) => ({ id: id(i), kind, x, z }));
export const left = (s) => FRONT.reduce((n, _, i) => n + !s.dead.includes(id(i)), 0);
// What he does there: his place before the shop, and the one at the car.
export function duty(name) {
  const i = String(name).startsWith("mob:") ? +String(name).slice(4) : -1;
  if (!FRONT[i]) return null;
  const [, x, z, wall] = FRONT[i], [cx, cz, look] = PLACES[ORDER.indexOf(i) % PLACES.length];
  return { i, home: { x, z, look: NORTH, wall: !!wall }, car: { x: cx, z: cz, look, wall: ORDER.indexOf(i) < 14 } };
}
// Those of the town who would stand in the way of the scene: they are part of the crowd now.
export const within = ({ x, z, l = 0 }) => !l && ((x > -20.6 && x < -7.9 && z > -14.1 && z < -2.9) || (x > -31.5 && x < 1.6 && z > -3.2 && z < 8.2) || Math.hypot(x + 8.6, z + 13) < 3 || Math.hypot(x + 15.6, z + 18.4) < 3);
// She was out before and the hero has lost her: the crowd has gone after the noise, only these are left in the yard.
export const rear = () => [["citizen", -12.6, -16.2], ["citizen", -6.4, -14.6], ["sprinter", -14.4, -17]].map(([kind, x, z], i) => ({ id: "again:" + i, kind, x, z }));

// ---------- her lamp ----------
// Three long, three short, a breath: from 0 to 1, how bright it is at this moment.
const LONG = 0.95, SHORT = 0.26, GAP = 0.42, ROUND = 3 * (LONG + GAP) + 0.35 + 3 * (SHORT + 0.3) + 2.4;
export function lamp(t) {
  let u = t % ROUND;
  for (let i = 0; i < 3; i++) { if (u < LONG) return Math.min(1, u * 14, (LONG - u) * 14 + 0.05); u -= LONG + GAP; if (u < 0) return 0; }
  u -= 0.35;
  for (let i = 0; i < 3; i++) { if (u < 0) return 0; if (u < SHORT) return Math.min(1, u * 20, (SHORT - u) * 20 + 0.05); u -= SHORT + 0.3; }
  return 0;
}

// ---------- the back door ----------
// So many heaves until it is open. With the crowbar every one counts, with the shoulder only a part of it: a good five seconds,
// or eight.
export const HEAVES = 10, BARE = 0.65;
