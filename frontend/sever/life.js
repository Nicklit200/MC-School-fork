// The people at home. Everybody has his round: his door, his work, the campfire, the well, a word with a neighbour. While
// his house is not finished he builds it. In a fight they are behind their doors. Where they are is never saved: it is
// thought up anew whenever the yard is laid out. They have no body for others: nobody is ever stopped by them, and they
// make room themselves.
import * as T from "three";
import { FOLK } from "./data.js";
import { built } from "./inventory.js";
import { Kit, box, cyl, dispose, pose } from "./models.js";
import { HOMES } from "./homes.js";
import { SETTLE } from "./world.js";
import { choose, mood } from "./gossip.js";
import { jobs, under } from "./bay.js";
import { homed } from "./carbay.js";
import { isBig, jobs as inside } from "./halls.js";
import { busyAt, outOf, stay as staysHome } from "./works.js";
import { AFTER, besieged } from "./forage.js";
import { arms, hang, laid, posture, spotOf, strokes, tools } from "./workshop.js";
import * as burden from "./burden.js";
import * as farm from "./farmwork.js";
import { rest, second } from "./folk3d.js";
import { createPlate } from "./bubble.js";
import { SEATS, SIT, beside as access } from "./pot.js";
import { idle } from "./village.js";
import { GATES, SHELTER } from "./plot.js";
import { spots, wordOf } from "./seats.js";
import { sit } from "./sitting.js";

const CALM = 1.35, ASIDE = 2.6, HURRY = 4.3, SHY = 2, EVERY = 90, AGAIN = 2400, NEAR = 7.5;
// Out of the yard he walks a little faster, with something on his shoulder a little slower. OUT: so far before the gate the way through the grass
// begins, and so far beyond the border it ends. WHILE: so many seconds at least nobody sees him.
const BRISK = 1.6, LADEN = 1.45, OUT = 1.7, BEYOND = 12, WHILE = 24;
// How often he does what, and for how many seconds.
const ROUND = { build: [6, 12, 20], fetch: [3, 2.5, 3.5], work: [3, 18, 32], fire: [2, 11, 19], door: [1.1, 8, 14], well: [1, 6, 8], chat: [2.6, 11, 15] };
const angle = (a) => Math.atan2(Math.sin(a), Math.cos(a)), far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), mix = (a, b, k) => a + (b - a) * k;
// A point seen from a thing: x to its right, z in front of it.
const beside = (o, x, z) => { const c = Math.cos(o.rot || 0), n = Math.sin(o.rot || 0); return { x: o.x + x * c + z * n, z: o.z + z * c - x * n }; };
// How far somebody is from the edge of a thing.
const edge = (o, p) => (o.hw ? Math.hypot(Math.max(0, Math.abs(p.x - o.x) - o.hw), Math.max(0, Math.abs(p.z - o.z) - o.hd)) : Math.max(0, far(o, p) - (o.r || 0) * (o.size || 1)));

// ---------- what his hands do ----------
// Every gesture says how both arms are held, first the left, then the right one, each as shoulder and elbow, and how far
// back and head are bent. t: seconds since he began. The list is always the same one: this runs in every picture.
const J = new Float32Array(14);
function hold(a, b, c, d, e, f, g, h, i, j, k, l, back, head) { J[0] = a; J[1] = b; J[2] = c; J[3] = d; J[4] = e; J[5] = f; J[6] = g; J[7] = h; J[8] = i; J[9] = j; J[10] = k; J[11] = l; J[12] = back; J[13] = head; }
const ARMS = {
  // A few blows, then he looks at what he has done.
  nail(t) { const n = t * 1.75, u = n % 1, rest = Math.floor(n) % 9 > 4, up = rest ? 0.35 : u < 0.62 ? u / 0.62 : u < 0.76 ? 1 - (u - 0.62) / 0.14 : 0; hold(-0.85, 0, -0.18, -0.8, 0, 0.2, -0.72 - up * 1.05, 0, 0.06, -0.5 - up * 1.1, 0, 0, 0.16 - up * 0.1, rest ? -0.12 : 0.18); },
  saw(t) { const v = t % 9 > 6.6 ? 0 : Math.sin(t * 7.2); hold(-0.85, 0, -0.1, -0.55, 0, 0.3, -0.55 + v * 0.42, 0, 0.02, -1.05 - v * 0.5, 0, 0, 0.36, 0.1); },
  file(t) { const v = t % 8 > 6 ? 0 : Math.sin(t * 9); hold(-0.78 + v * 0.1, 0, -0.22, -0.95, 0, 0.35, -0.72 + v * 0.17, 0, -0.16, -0.95 - v * 0.2, 0, -0.2, 0.24, 0.22); },
  poke(t) { const v = t % 7 > 5 ? -0.6 : Math.sin(t * 3.1); hold(-0.7 + v * 0.22, 0, -0.3, -0.75 - v * 0.2, 0, 0.2, -0.62 + v * 0.26, 0, -0.1, -0.7 - v * 0.24, 0, 0, 0.3 + v * 0.07, 0.05); },
  // He holds his palms to the fire, and now and then he rubs them.
  warm(t) { const v = Math.sin(t * 9) * 0.09, w = Math.sin(t * 1.3) * 0.05; if (t % 6.5 < 2.2) hold(-0.82 + v, 0, 0.1, -1, 0, 0.42, -0.82 - v, 0, -0.1, -1, 0, -0.42, 0.1, 0.12); else hold(-1.18, 0, -0.02, -0.4 + w, 0, 0, -1.18, 0, 0.02, -0.4 - w, 0, 0, 0.12, 0.1); },
  // First the bucket, then a long drink.
  drink(t) { const v = Math.sin(t * 5) * 0.3; if (t < 2.6) hold(-0.95 + v, 0, -0.1, -0.7, 0, 0, -0.95 - v, 0, 0.1, -0.7, 0, 0, 0.4, 0); else hold(0.02, 0, -0.14, -0.3, 0, 0, -1.28, 0, -0.1, -1.95, 0, -0.1, -0.06, -0.32); },
  tell(t) { hold(0.02, 0, -0.14, -0.45, 0, 0, -0.5 + Math.sin(t * 3.1) * 0.16, 0, 0.12, -1.2 + Math.sin(t * 4.3) * 0.26, 0, 0, 0.05, Math.sin(t * 2.6) * 0.07); },
  // A log on his shoulder, a stone in both hands.
  stone() { hold(-0.5, 0, 0.12, -1.02, 0, 0.12, -0.5, 0, -0.12, -1.02, 0, -0.12, -0.05, 0.05); },
  log() { hold(0.1, 0, -0.16, -0.4, 0, 0, -1.05, 0, 0.3, -2.05, 0, -0.35, 0.02, 0.02); },
  // A spoon to the mouth and back, and now and then he only chews. Out of a tin it is the same.
  spoon(t) { const n = t % 2.6, u = t % 13 > 10.4 ? 0 : n < 1 ? Math.sin((n * Math.PI) / 2) : n < 1.5 ? 1 : Math.max(0, 1 - (n - 1.5) * 1.6); hold(-0.62, 0, 0.12, -1.25, 0, 0.35, -0.62 - u * 0.62, 0, -0.06, -0.95 - u, 0, -0.18, 0.16 - u * 0.1, 0.16 - u * 0.14); },
  tin(t) { ARMS.spoon(t); },
  // A long spoon goes round in the pot, now and then he tastes it. A needle goes through leather and far out to the side.
  stir(t) { const taste = t % 11 > 9.4, a = t * 3.4; if (taste) hold(-0.5, 0, 0.1, -0.9, 0, 0.3, -1.05, 0, -0.1, -1.9, 0, -0.1, 0.02, -0.1); else hold(-0.72, 0, -0.06, -0.85, 0, 0.35, -0.86 + Math.sin(a) * 0.13, 0, -0.1 + Math.cos(a) * 0.14, -0.78 - Math.sin(a) * 0.1, 0, 0, 0.24, 0.22); },
  sew(t) { const u = t % 1.6 / 1.6, out = Math.sin(Math.min(1, u * 1.4) * Math.PI); hold(-0.82, 0, -0.05, -1.2, 0, 0.55, -0.82 - out * 0.12, 0, 0.02 + out * 0.42, -1.2 + out * 0.32, 0, -0.55 + out * 0.4, 0.2, 0.32); },
  // How each of them just stands there.
  gunsmith() { hold(-0.62, 0, 0.2, -1.5, 0, 0.95, -0.62, 0, -0.2, -1.38, 0, -0.95, 0, 0); },
  carpenter() { hold(0.32, 0, -0.62, -1.25, 0, 0.9, 0.32, 0, 0.62, -1.25, 0, -0.9, 0.02, 0); },
  // His thumbs in the straps of his overall.
  mechanic() { hold(-0.32, 0, -0.42, -1.72, 0, 0.62, -0.32, 0, 0.42, -1.72, 0, -0.62, -0.04, 0); },
  smelter() { hold(0.38, 0, -0.16, -0.6, 0, 0.75, 0.38, 0, 0.16, -0.6, 0, -0.75, 0, 0.03); },
  // What only the mechanic does, see workshop.js, and what only the farmer does, see farmwork.js.
  ...arms(hold), ...farm.arms(hold), ...burden.arms(hold),
};
// What he holds while he works. The handle points along the forearm or up from it.
const TOOLS = {
  nail: () => new Kit().add("wood", cyl, 0xd8b88c, [0, 0.12, 0], [0.035, 0.36, 0.035]).add("shiny", box, 0x59666e, [0, 0.29, 0.02], [0.06, 0.07, 0.17]),
  saw: () => new Kit().add("shiny", box, 0xc7d0d4, [0, 0.34, 0], [0.012, 0.56, 0.11]).add("wood", box, 0xa8703c, [0, 0.02, 0], [0.04, 0.13, 0.13]),
  file: () => new Kit().add("wood", cyl, 0xa8703c, [0, 0.02, 0], [0.045, 0.12, 0.045]).add("shiny", box, 0x7a868a, [0, 0.2, 0], [0.04, 0.26, 0.02]),
  poke: () => new Kit().add("shiny", cyl, 0x3f4a50, [0, 0.42, 0], [0.032, 1, 0.032]).add("shiny", box, 0x3f4a50, [0, 0.92, 0.05], [0.035, 0.04, 0.13]).add("wood", cyl, 0xa8703c, [0, -0.06, 0], [0.055, 0.16, 0.055]),
  log: () => new Kit().add("wood", cyl, 0xdccb92, [0.2, 0.62, 0.05], [0.16, 1.75, 0.16], [Math.PI / 2 - 0.12, 0, 0]).add("plain", cyl, 0xf6d9a4, [0.2, 0.725, 0.925], [0.14, 0.012, 0.14], [Math.PI / 2 - 0.12, 0, 0]),
  stone: () => new Kit().add("rock", box, 0xc8bdbd, [0, 0.2, 0.4], [0.46, 0.28, 0.32], [0, 0.1, 0.05]),
  drink: () => new Kit().add("shiny", cyl, 0xb9c4c8, [0, 0.03, 0.03], [0.1, 0.12, 0.1]),
  spoon: () => new Kit().add("wood", cyl, 0xe8cfa0, [0, 0.08, 0], [0.02, 0.2, 0.02]).add("wood", cyl, 0xe8cfa0, [0, 0.2, 0], [0.055, 0.02, 0.07]),
  tin: () => new Kit().add("shiny", cyl, 0xd8dcd8, [0, 0.03, 0.03], [0.12, 0.15, 0.12]).add("plain", cyl, 0xb8432c, [0, 0.03, 0.03], [0.125, 0.09, 0.125]),
  stir: () => new Kit().add("wood", cyl, 0xe0c090, [0, 0.24, 0], [0.028, 0.62, 0.028]).add("wood", cyl, 0xe0c090, [0, 0.55, 0.01], [0.09, 0.05, 0.09]),
  ...tools, ...farm.tools,
};
const toolFor = (name) => TOOLS[name] || burden.tools[name];
const HANG = { ...hang, ...farm.hang, stir: Math.PI * 0.94, spoon: Math.PI / 2, tin: Math.PI / 2, nail: Math.PI / 2, saw: Math.PI * 0.86, file: Math.PI * 0.9, poke: Math.PI * 0.94, drink: Math.PI / 2 };
// What he carries to the house he builds.
const loadOf = (p) => (p.k === "smelter" ? "stone" : "log");
// What everybody does at his station, one after the other.
const CRAFT = { gunsmith: ["file", "nail"], carpenter: ["saw", "nail"], smelter: ["poke", "poke"], mechanic: ["turn", "turn"], farmer: ["stir", "stir"] };
// One stroke of it: seconds between two, the sound, what flies about, and how far in front of him.
const STROKE = {
  nail: { every: 1 / 1.75, at: 0.76, pause: (n) => n % 9 > 4, sound: "nail", chips: [0xe6cfae, 0xb8946c], n: 2, size: 0.045, metal: [0xffd060, 0xffb040] },
  saw: { every: 0.873, at: 0.2, pause: (n) => (n * 0.873) % 9 > 6.4, sound: "handsaw", chips: [0xf0d8a8, 0xe2c188], n: 3, size: 0.035 },
  file: { every: 0.698, at: 0.2, pause: (n) => (n * 0.698) % 8 > 5.8, sound: "rasp", chips: [0xffd060, 0xff9030], n: 1, size: 0.022 },
  poke: { every: 2.03, at: 0.25, pause: (n) => (n * 2.03) % 7 > 4.8, sound: "poke", chips: [0xff9030, 0xffd060, 0xff5a20], n: 4, size: 0.03 },
  stir: { every: 1.85, at: 0.3, pause: (n) => (n * 1.85) % 11 > 8.6, sound: "poke", chips: [], n: 0, size: 0.03 },
  sew: { every: 1.6, at: 0.55, pause: () => false, sound: "rummage", chips: [], n: 0, size: 0.03 },
  ...strokes, ...farm.strokes,
};
// The same for the hero, when he works at a station himself, see toil.js. A gesture is laid over the pose of somebody who just
// stands there, w: from 0 to 1, how far he is into it.
export function gesture(rig, name, t, w = 1) {
  ARMS[name](t);
  for (let i = 0; i < 2; i++) { const { up, low } = rig.arms[i], j = i * 6; up.rotation.set(mix(up.rotation.x, J[j], w), J[j + 1] * w, mix(up.rotation.z, J[j + 2], w)); low.rotation.set(mix(low.rotation.x, J[j + 3], w), J[j + 4] * w, J[j + 5] * w); }
  rig.torso.rotation.x = mix(rig.torso.rotation.x, J[12] + 0.04, w);
  rig.head.rotation.x = mix(rig.head.rotation.x, J[13] - J[12] * 0.4, w);
}
export const strokeOf = (name) => STROKE[name] || null;
export const toolOf = (name) => (TOOLS[name] ? { make: (hand) => TOOLS[name]().mesh(hand), hang: HANG[name] ?? 0 } : null);
// The mechanic is at his work all day: so much more often than the others, and so much longer. The farmer as well.
const KEEN = { mechanic: 1.6, farmer: 2.4 };

// The smoke over the chimneys: one drawing for all of them, moved by the graphics chip.
function smoke() {
  // The homes, and the smeltery and the smithy while somebody works there.
  const each = 9, most = Object.keys(FOLK).length + 4, g = new T.BufferGeometry(), pos = new Float32Array(each * most * 12), at = new Float32Array(each * most * 12), idx = [];
  for (let i = 0; i < each * most; i++) {
    for (let c = 0; c < 4; c++) { pos.set([(c & 1) - 0.5, (c >> 1) - 0.5, (i % each) / each], (i * 4 + c) * 3); }
    idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 2, i * 4 + 1, i * 4 + 3);
  }
  g.setAttribute("position", new T.BufferAttribute(pos, 3));
  g.setAttribute("at", new T.BufferAttribute(at, 3));
  g.setIndex(idx);
  const time = { value: 0 }, m = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { time }, vertexShader: `attribute vec3 at; uniform float time; varying vec2 vP; varying float vA;
    void main() {
      float u = fract(time * .16 + position.z + at.x * .37), s = sin(position.z * 40. + at.z);
      vec4 v = viewMatrix * vec4(at + vec3(u * u * 1.1 + s * .16 * u, u * 2.3, -u * .4 + s * .12 * u), 1.);
      v.xy += position.xy * (.42 + u * 1.5);
      vP = position.xy * 2.; vA = smoothstep(0., .08, u) * pow(1. - u, 1.4);
      gl_Position = projectionMatrix * v;
    }`, fragmentShader: "varying vec2 vP; varying float vA; void main() { float r = dot(vP, vP), d = max(0., exp(-r * 2.6) - .075); gl_FragColor = vec4(vec3(.8, .77, .75), min(1., d * vA * 1.05)); }" }));
  m.frustumCulled = false;
  g.setDrawRange(0, 0);
  return {
    mesh: m,
    // One entry for each chimney: where its top is.
    set(tops) {
      g.setDrawRange(0, tops.length * each * 6);
      tops.slice(0, most).forEach((t, i) => { for (let j = 0; j < each * 4; j++) at.set(t, (i * each * 4 + j) * 3); });
      g.attributes.at.needsUpdate = true;
    },
    show(t) { time.value = t % 1000; },
  };
}

// g: what the game lends them. point: where a place is on the screen, calm: nothing important is going on or to be read,
// usable: whether he could do something with a thing, called: whom he is on his way to.
export function createLife(g) {
  const { s } = g, dice = g.dice || Math.random, between = (a, b) => a + dice() * (b - a);
  const puff = smoke(), said = new Map();
  g.scene?.add(puff.mesh);
  let list = [], now = 0, hush = 25, talk = null, last = { x: s.x, z: s.z }, pace = { x: 0, z: 0, v: 0 }, still = false, alarm = false, news = null, seen = null, zone = s.zone, look = 0, faint = false;

  const loud = (p, v = 1) => Math.max(0, 1 - far(p.o, s) / 13) * v, floor = (o) => (g.world.floor ? g.world.floor(o.x, o.z) : 0);
  const free = (q, r = 0.26) => !g.world.blocked(q.x, q.z, r) && Math.max(Math.abs(q.x), Math.abs(q.z)) < g.world.edge - 1.2;
  const clear = (a, b, r = 0.27) => { const l = far(a, b), n = Math.ceil(l / 0.2); for (let i = 1; i <= n; i++) if (g.world.blocked(a.x + ((b.x - a.x) * i) / n, a.z + ((b.z - a.z) * i) / n, r, "hero")) return false; return true; };
  // The player has not said yet where this one may live: he waits beside the hero, then at the fire, does nothing else and talks with nobody.
  const guest = (p) => !!s.folk[p.k]?.raw;
  const done = (p) => p.home?.t !== "camp", door = (p) => HOMES[p.k]?.door || 0;
  // At home everybody has a chamber in the great house, or a sleeping bag by the fire, see homeOf() in estate.js. There he stands
  // in the evening, and there he hides: nobody goes through a door of his own.
  // The site at home, as long as nobody is there who has to be driven away.
  const raising = () => { const q = g.site?.(); return q?.on ? q : null; };
  const room = (p) => p.home?.t === "room", own = (p) => ({ x: p.home.x, z: p.home.z });
  // Before his door there is always a place to stand, unless something was put there. Then the next one will do.
  const step = (p) => room(p) ? (free(own(p)) ? own(p) : nearby(own(p)) || p.o) : [0, 0.45, -0.45, 0.9].map((x) => beside(p.home, door(p) + x, 1.66)).find((q) => free(q)) || nearby(beside(p.home, 0.9, 1.9)) || p.o;
  // The nearest free spot around a point that he can walk to.
  function nearby(q, r = 3) {
    for (let d = 0; d <= r; d += 0.35) for (let i = 0; i < Math.max(1, d * 9); i++) { const a = (i / Math.max(1, d * 9)) * Math.PI * 2, at = { x: q.x + Math.cos(a) * d, z: q.z + Math.sin(a) * d }; if (free(at)) return at; }
    return null;
  }

  // ---------- where he could go ----------
  const round = (o, r, n = 9) => { const from = dice() * 7; return Array.from({ length: n }, (_, i) => ({ x: o.x + Math.cos(from + (i * 6.283) / n) * r, z: o.z + Math.sin(from + (i * 6.283) / n) * r, look: o })); };
  const PLACES = {
    // At any side of the house he builds.
    // Where a part of the great house is being built, see scaffold.js: everybody hammers there who has nothing else to do.
    build: (p) => (raising() ? raising().places().map((q) => ({ ...q, hands: "nail" })).sort((a, b) => far(a, p.o) - far(b, p.o) + (dice() - 0.5) * 9) : done(p) ? [] : [[-0.75, 1.68], [0.8, 1.68], [1.86, 0.4], [1.86, -0.5], [-1.86, 0.3], [-1.86, -0.5], [0.5, -1.68], [-0.6, -1.68]].map(([x, z]) => ({ ...beside(p.home, x, z), look: beside(p.home, x * 0.6, z * 0.6), hands: "nail" })).sort((a, b) => b.x + b.z - a.x - a.z + (dice() - 0.5) * 3)),
    // What he builds from next lies at the saw, and as long as there is none, at the old car.
    fetch(p) {
      if (raising() && !p.load) return raising().heaps.flatMap((h) => [[0, 1], [0, -1], [1.3, 0], [-1.3, 0]].map(([x, z]) => ({ ...beside(h, x, z), look: h, stone: h.k === "stone" })));
      if (done(p) || p.load) return [];
      const o = g.world.objects.find((v) => v.t === "saw" || v.t === "sawmill") || g.world.objects.find((v) => v.t === "truck");
      if (o?.t === "sawmill") return [beside(o, 1.3, 2.7), beside(o, 0.3, 2.7), beside(o, -0.8, 2.7), beside(o, 3.9, 1)].map((q) => ({ ...q, look: o }));
      return o ? [beside(o, 1.5, 0.5), beside(o, 1.5, -0.4), beside(o, -1.5, 0.4), beside(o, 0.6, 1), beside(o, -0.5, -1), beside(o, 1.6, 3), beside(o, -1.6, 3)].map((q) => ({ ...q, look: o })) : [];
    },
    work(p) {
      // Whoever has an order works at the station where that is made, everybody else at his own.
      const seat = busy(p.k), b = seat === "stove" ? null : built(s, seat || FOLK[p.k].at), o = seat === "stove" ? g.world.objects.find((v) => v.t === seat) : b && g.world.objects.find((v) => v.built === b);
      if (p.k === "farmer" && !seat) return farm.chores(g.world, s, (p.turn = (p.turn || 0) + 1), g.take);
      if (!o) return [];
      p.turn = (p.turn || 0) + 1;
      // In the garage every place has its own work. Between two of them he is drawn to the old car.
      if (b?.t === "garage") { const all = jobs(o, b.grade || 0, built(s, "moto")?.loose === undefined && !!built(s, "moto"), p.turn), car = g.world.objects.find((v) => v.t === "truck"); return [...(car && !seat && p.turn % 4 === 1 ? under(car, homed(s) < 0).map((q) => ({ ...q, bench: car })) : []), ...all.map((q) => ({ ...q, bench: o }))]; }
      // In the big houses everything has its place.
      if (isBig(o.t)) return inside(o, p.turn).map((q) => ({ ...q, bench: o }));
      const deep = (o.r || 0) + 0.5, hands = CRAFT[p.k][p.turn % 2];
      return [[0.3, 0.98], [-0.35, 0.98], [0, 0.98], [0.75, 0.98]].map(([x, z]) => beside(o, o.r ? x * 0.5 : x, o.r ? deep + 0.02 : z)).concat([beside(o, 1.45, 0), beside(o, -1.45, 0), beside(o, 0, -1)]).map((q) => ({ ...q, look: o, hands, bench: o }));
    },
    fire: () => { const o = g.world.objects.find((v) => v.t === "fire"); return o ? round(o, 1.38).map((q) => ({ ...q, hands: "warm" })) : []; },
    well: () => { const o = g.world.objects.find((v) => v.t === "well"); return o ? round(o, 1.4).map((q) => ({ ...q, hands: "drink" })) : []; },
    // Who has just come home with the hero stands beside him and asks him something: to his left or right in the picture, so
    // that there is room over his head.
    side: () => { const c = Math.cos(0.62), n = Math.sin(0.62), off = (q) => { const x = q.x - s.x, z = q.z - s.z, down = x * n + z * c; return Math.abs(down - 0.6) - Math.abs(x * c - z * n) * 0.3; }; return round(s, 2.4, 16).sort((a, b) => off(a) - off(b)); },
    door: (p) => room(p) ? [{ ...step(p), look: beside(p.home, 0, 6), low: !!p.home.home?.bag }] : [{ ...beside(p.home, 0.9, 1.9), look: beside(p.home, 1.1, 6) }, { ...step(p), look: beside(p.home, 0, 6) }],
    // Whoever stands somewhere with time to spare gets a visit, the one the hero can see first.
    chat(p) {
      const q = list.filter((v) => v !== p && v.at && !v.way && !v.pal && !v.inside && !["well", "company"].includes(v.at.id) && !guest(v)).sort((a, b) => far(a.o, s) - far(b.o, s))[0];
      return q ? round(q.o, 1.25, 12).map((v) => ({ ...v, look: q.o, pal: q })) : [];
    },
  };
  const taken = (p, q) => list.some((v) => v !== p && !v.inside && far(v.way ? v.at || v.o : v.o, q) < 0.8);
  // The first place of this kind that is free, that he can reach, and where nobody stands. shy: so far from the hero. Whoever
  // has an order works beside him at the same station.
  const find = (p, id, shy = id === "work" && busy(p.k) ? 0.75 : ["work", "fire", "well"].includes(id) ? SHY + 0.45 : 1.2) => PLACES[id](p).find((q) => free(q) && far(q, s) > shy && !taken(p, q) && g.world.joined(p.o, q, "hero"));

  // It is time to eat. Whoever finds a seat at the common table comes there when something hot is ready, all the others stand
  // around the fire with a tin in their hands.
  // All of them are called to the fire, see founding.js.
  let council = false;
  const call = (p) => { const q = find(p, "fire", 0.9); if (!q) return false; if (p.pal) p.pal = p.pal.pal = null; Object.assign(p, { aside: null, load: false, carry: null }); go(p, { id: "fire", ...q }, 2.5); p.left = 60; return true; };
  let supper = null;
  const table = () => g.world.objects.find((v) => v.t === "pot");
  function gather(hot) {
    if (s.zone || alarm) return;
    supper = { hot, until: now + 16 };
    const o = (hot && table()) || { x: 1.4, z: 0.6 };
    for (const p of list) p.fed = false;
    for (const p of [...list].sort((a, b) => far(a.o, o) - far(b.o, o))) if (!guest(p) && !p.inside && !p.out && !p.seat && !p.trip) eat(p);
  }
  // He sets out for his seat, or to the fire. Whoever does not get there the first time tries again, see next().
  function eat(p) {
    const o = supper.hot && table(), his = g.sat?.()?.q, seat = o && SEATS.map((q) => { const to = access(q); return { id: "table", ...beside(o, to.x, to.z), seat: { ...beside(o, q.x, q.z), dir: (o.rot || 0) + q.face } }; }).find((v) => free(v) && !list.some((w) => w !== p && w.at?.seat && far(w.at.seat, v.seat) < 0.3) && !(his && far(his, v.seat) < 0.3) && g.world.joined(p.o, v, "hero")), at = seat || find(p, "fire");
    if (!at) return false;
    if (p.pal) p.pal = p.pal.pal = null;
    Object.assign(p, { aside: null, load: false });
    go(p, seat || { id: "meal", ...at, hands: "tin" });
    p.left = between(17, 25);
    return true;
  }
  // Has somebody this place already, or is he on his way to it?
  const seated = (q) => list.some((p) => [p.seat, p.at?.seat].some((v) => v && Math.hypot(v.x - q.x, v.z - q.z) < 0.35));
  // The hero sits somewhere: after a while whoever is free comes and sits down beside him, at the same table, on the same sofa or at the fire.
  // He stays as long as the hero does, or until his work calls him, and has a word to say. Nobody comes who is on his way out or home.
  let asked = 0;
  const LOGS = ["log", "plank"], together = (a, b) => { const d = far(a, b); return LOGS.includes(a.kind) && LOGS.includes(b.kind) ? d < 5 : a.top && b.top ? d < 2.1 : d < (a.kind === b.kind ? 1.7 : 2.6); };
  function join() {
    if (asked > now) return;
    asked = now + 0.5;
    const sat = g.sat?.(), mates = list.filter((p) => p.at?.id === "company");
    for (const p of mates) {
      if (!sat || busy(p.k) || trip(p) || !together(p.at.seat.q, sat.q)) { p.left = Math.min(p.left, p.seat ? 0.6 + dice() * 2.4 : -1); if (!p.seat) p.at = p.way = null; continue; }
      if (!p.seat) continue;
      p.left = Math.max(p.left, 4);
      if (p.said || word || p.sit < 0.95 || p.t < 1.4) continue;
      // As soon as nobody else talks.
      const text = wordOf(p.k, p.at.seat.q, dice);
      api.tell((k) => (k === p.k ? text : null), 6, () => (p.said = true));
    }
    if (!sat || alarm || council || sat.q.l || mates.length > 1 || sat.since < (mates.length ? 24 : 6)) return;
    const seats = (g.world.place?.W.seats || []).filter((q) => q !== sat.q && !q.l && far(q, sat.q) > 0.4 && together(q, sat.q) && !seated(q)).map((q) => [q, far(q, sat.q) + (sat.pack && far({ x: q.x + Math.sin(q.dir) * 0.5, z: q.z + Math.cos(q.dir) * 0.5 }, sat.pack) < 0.4 ? 0.8 : 0)]).sort((a, b) => a[1] - b[1]).slice(0, 5).map(([q]) => q);
    if (!seats.length) return;
    const who = list.filter((p) => !guest(p) && !p.inside && !p.out && !p.seat && !p.aside && !busy(p.k) && !trip(p) && !p.trip && !p.come && p.at?.id !== "company" && !["table", "meal", "hide"].includes(p.at?.id) && !talk?.who.includes(p) && far(p.o, s) < 24).sort((a, b) => far(a.o, s) - far(b.o, s)).slice(0, 2);
    for (const p of who) for (const q of seats) {
      const to = spots(q, (v) => free(v), (v) => !g.world.place?.parted(v, q, 0)).find((v) => g.world.joined(p.o, v, "hero"));
      if (!to) continue;
      if (p.pal) p.pal = p.pal.pal = null;
      Object.assign(p, { load: false, carry: null, said: false });
      go(p, { id: "company", x: to.x, z: to.z, seat: { x: q.x, z: q.z, dir: q.dir, q } });
      p.left = 30;
      asked = now + 3;
      return;
    }
    asked = now + 4;
  }
  // Somebody has given him something to do: that is why he goes there now, and stays longer than usual.
  // Where he has something in his hands now, or nothing.
  const busy = (k) => busyAt(s, k);
  function next(p) {
    if (council && !guest(p) && call(p)) return;
    if (p.trip === "back" && bring(p)) return;
    if (trip(p) && p.trip !== "back" && leave(p)) return;
    p.trip = "";
    if (supper && now < supper.until && !p.fed && !guest(p) && eat(p)) return;
    // Nobody works with an empty stomach: they sit down at the fire and wait.
    const hungry = !guest(p) && idle(s) && find(p, "fire");
    if (hungry) { go(p, { id: "fire", ...hungry, low: true }); p.left = between(30, 50); return; }
    if (guest(p)) {
      // A while beside the hero, then at the fire. Once: whoever had to step aside for him on the way there does not begin anew.
      if (p.was === "side") p.stood = true;
      const by = !p.stood && far(p.o, s) < 9 && find(p, "side"), q = by || find(p, "fire");
      if (q) { go(p, { id: by ? "side" : "fire", ...q }); p.left = by ? 40 : 1e9; } else Object.assign(p, { at: { id: "wait", x: p.o.x, z: p.o.z }, left: 5, way: null });
      return;
    }
    // An order comes before everything else, and he stays at it.
    const seat = busy(p.k), bench = seat && find(p, "work");
    if (bench) return go(p, { id: "work", duty: seat, ...bench });
    // Nobody lets him to his station: he tries again in a moment.
    if (seat) p.again = now + 4;
    const due = hush < 30 && far(p.o, s) < 16, order = Object.entries(ROUND).filter(([id]) => id !== p.was).map(([id, [often]]) => [id, dice() * often * (id === "chat" && due ? 4 : id === "work" ? (busy(p.k) ? 4 : KEEN[p.k] || 1) : 1)]).sort((a, b) => b[1] - a[1]);
    if (p.rush) { p.rush = false; order.unshift(["work"]); }
    // What is ripe does not wait until she has warmed her hands.
    if (p.k === "farmer" && farm.urgent(s)) order.unshift(["work"]);
    // With a log on his shoulder there is only one way.
    if (p.load && (raising() || !done(p))) order.unshift(["build"]);
    else p.load = false;
    for (const [id] of order) { const q = find(p, id); if (q) return go(p, { id, ...q }); }
    // Nothing can be reached: he waits where he is.
    Object.assign(p, { at: { id: "wait", x: p.o.x, z: p.o.z }, left: between(4, 7), way: null });
  }
  // Sets out for a place. The corners of the way are cut, so that he does not walk in zigzag.
  function go(p, at, speed = CALM) {
    const o = p.o, all = far(o, at) < 0.25 ? [] : g.world.path({ x: o.x, z: o.z }, at), way = [];
    for (let i = 0, from = o; i < all.length; i++) {
      let j = i;
      while (j + 1 < all.length && j - i < 14 && clear(from, all[j + 1])) j++;
      way.push((from = all[(i = j)]));
    }
    const [, a, b] = ROUND[at.id] || [0, 4, 7];
    p.pal = p.carry = null;
    Object.assign(p, { at, way: [...way, at], speed, left: at.long || between(a, b) * (at.id === "work" ? (busy(p.k) ? 5 : KEEN[p.k] || 1) : 1), late: 5 + (way.length * 2 + [...way, at].reduce((sum, q, i, l) => sum + far(q, l[i - 1] || o), 0) * 1.3) / speed, stuck: 0, t: 0, n: 0 });
    // Whoever gets a visit does not run away meanwhile.
    if (at.pal) at.pal.left = Math.max(at.pal.left, p.late + 6);
  }

  // One thing leads to the other: from the well to the bed, from the bed to the shelves. See farmwork.js.
  function onward(p) {
    const to = p.at.then?.(), at = to && to.list.find((q) => free(q) && !taken(p, q) && g.world.joined(p.o, q, "hero"));
    if (!at) return false;
    go(p, { id: "work", ...at });
    lift(p, to.carry);
    return true;
  }
  const lift = (p, name) => { p.carry = name; p.tools[name] ??= toolFor(name)().mesh(p.rig.torso); };

  // ---------- out for what his room works with, and home again ----------
  // When somebody goes and what he finds is a rule, see forage.js and works.js. Here one sees it: through a gate, on through the grass until nobody
  // can see him any more, and after a while the same way back with what he has found, into the storehouse. trip: "out" or "back", gone: he is away,
  // off: the last part of the way, where no path leads, come: the same on the way home, gate: which one he takes.
  const trip = (p) => outOf(s, p.k), ways = () => Object.values(GATES).map(({ x, z }) => ({ x, z: z + OUT }));
  const gateFor = (o) => ways().filter((q) => free(q) && g.world.joined(o, q, "hero")).sort((a, b) => far(a, o) - far(b, o))[0];
  const hidden = (q) => { const [x, y] = g.point(q.x, 1, q.z), m = 46; return x < -m || y < -m || x > innerWidth + m || y > innerHeight + m; };
  // Where he is out of sight, on a straight line from the gate.
  const limit = (q) => ({ x: q.x, z: g.world.edge + BEYOND }), brink = (q) => { for (let z = q.z + 1.5; z < limit(q).z; z++) if (hidden({ x: q.x, z })) return { x: q.x, z }; return limit(q); };
  function leave(p) {
    const q = trip(p), gate = gateFor(p.o);
    // Somebody has come to the house meanwhile, or no way leads out, or something has held him up again and again: he stays.
    if (besieged(s) || !gate || (p.tries = (p.tries || 0) + 1) > 6) { staysHome(s, p.k); Object.assign(p, { trip: "", tries: 0 }); return false; }
    if (p.pal) p.pal = p.pal.pal = null;
    Object.assign(p, { aside: null, load: false, trip: "out", gate });
    go(p, { id: "gate", ...gate, tells: "Идёт " + AFTER[p.k] }, BRISK);
    lift(p, burden.toolOf(p.k));
    // However long he takes to the gate, he is away for a while.
    q.till = Math.max(q.till, s.time + p.late + WHILE);
    return true;
  }
  // quiet: he was away already when the yard was laid out.
  function vanish(p, quiet) {
    const q = trip(p);
    p.gate ||= gateFor(own(p)) || ways()[0];
    Object.assign(p, { gone: true, inside: true, trip: "", tries: 0, off: null, come: null, at: null, way: null, aside: null, pal: null, seat: null, carry: null, v: 0, w: 0 });
    Object.assign(p.o, limit(p.gate), { empty: true });
    p.o.g.visible = false;
    // So long it takes from there to the storehouse.
    const to = q && shelf(p.gate, q.load[0][0]);
    p.long = to ? [p.gate, ...g.world.path(p.gate, to), to].reduce((n, v, i, l) => n + (i ? far(v, l[i - 1]) : 6), 0) / LADEN : 30;
    if (q && !quiet) q.till = Math.max(q.till, s.time + WHILE + p.long);
    // From now on it waits for him: a window or some work with his own hands may be before the hero's eyes when it is time.
    if (q) q.far = 1;
  }
  // He is away. As soon as it is time, and nobody is at the house, he can be seen again.
  function outside(p) {
    const q = trip(p), at = p.gate;
    if (q && (alarm || besieged(s) || s.time < q.till - p.long)) return;
    Object.assign(p, { gone: false, inside: false, trip: q ? "back" : "", come: at, dir: Math.PI });
    Object.assign(p.o, brink(at), { empty: false });
    p.o.g.visible = true;
    place(p);
    if (!q) return;
    q.here = 1;
    lift(p, burden.keyOf(q.load));
  }
  // Into the storehouse with it, before the pile of its own kind or as near to it as he gets.
  const rimOf = (o, m = 0.46) => { const list = []; for (let u = -o.hw; u <= o.hw + 0.01; u += Math.max(0.3, o.hw / 2)) list.push([u, -o.hd - m], [u, o.hd + m]); for (let v = -o.hd; v <= o.hd + 0.01; v += Math.max(0.3, o.hd / 2)) list.push([-o.hw - m, v], [o.hw + m, v]); return list.map(([x, z]) => ({ x: o.x + x, z: o.z + z, look: { x: o.x + x * 0.3, z: o.z + z * 0.3 }, bench: o })); };
  function shelf(from, k, p) {
    const to = g.world.store?.spot(k) || from;
    return g.world.objects.filter((v) => v.store === "chest" && v.hw).flatMap((v) => rimOf(v)).filter((q) => free(q) && !(p && taken(p, q))).sort((a, b) => far(a, to) - far(b, to)).find((q) => g.world.joined(from, q, "hero"));
  }
  function bring(p) {
    const q = trip(p), at = q && shelf(p.o, q.load[0][0], p);
    if (!at) { p.trip = ""; if (q) g.lay?.(p); return false; }
    go(p, { id: "store", ...at, hands: "lay", long: 1.5, tells: "Несёт находки на склад" }, LADEN);
    lift(p, burden.keyOf(q.load));
    return true;
  }
  const loaded = (p) => p.carry || (p.load ? loadOf(p) : null);

  // ---------- one step ----------
  const turn = (p, a, k) => { p.dir += angle(a - p.dir) * Math.min(1, k); };
  function shift(o, dx, dz) {
    const w = g.world, inside = w.blocked(o.x, o.z, 0.18, "hero"), { x, z } = o, want = Math.hypot(dx, dz);
    if (inside || !w.blocked(o.x + dx, o.z, 0.2, "hero")) o.x += dx;
    if (inside || !w.blocked(o.x, o.z + dz, 0.2, "hero")) o.z += dz;
    // At the end of a log, or at a corner, he goes along it and does not stay there.
    if (want < 1e-4 || Math.hypot(o.x - x, o.z - z) > want * 0.3) return;
    const side = o.lean || 1;
    for (const k of [side, -side]) for (const a of [0.5, 1, 1.35, 1.65]) { const c = Math.cos(a) * 0.8, n = Math.sin(a) * k * 0.8, X = x + dx * c + dz * n, Z = z + dz * c - dx * n; if (!w.blocked(X, Z, 0.2, "hero")) { o.x = X; o.z = Z; o.lean = k; return; } }
  }
  // Walks towards a point and says how fast he really was.
  function walk(p, to, speed, dt, ghost) {
    const { o } = p, l = far(o, to);
    if (l < 0.02) return 0;
    const a = Math.atan2(to.x - o.x, to.z - o.z), v = Math.min(l, speed * dt * Math.max(0.25, Math.cos(angle(a - p.dir)))), x = o.x, z = o.z;
    turn(p, a, dt * 8);
    if (ghost) { o.x += Math.sin(a) * v; o.z += Math.cos(a) * v; } else shift(o, Math.sin(a) * v, Math.cos(a) * v);
    return Math.hypot(o.x - x, o.z - z) / dt;
  }
  // Is the hero about to run into him?
  function rushed(p) {
    const dx = p.o.x - s.x, dz = p.o.z - s.z, d = Math.hypot(dx, dz), { v } = pace;
    if (d < 0.5) return true;
    if (v < 0.6 || d > 2.2) return false;
    const along = (dx * pace.x + dz * pace.z) / v, off = Math.abs(dx * pace.z - dz * pace.x) / v;
    return along > 0 && along < 0.4 + v * 0.45 && off < 0.55;
  }
  // Makes room: to the nearest free spot that is not in the way of the hero.
  function giveWay(p, wide, thing) {
    // Where there is no room he does not look for it in every picture again.
    if (p.tried > now) return;
    p.tried = now + 0.3;
    const { v } = pace, hx = v > 0.6 ? pace.x / v : 0, hz = v > 0.6 ? pace.z / v : 0;
    let best = null, bd = 1e9;
    for (const d of [0.7, 1.1, 1.6, 2.2]) for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2, q = { x: p.o.x + Math.sin(a) * d, z: p.o.z + Math.cos(a) * d }, x = q.x - s.x, z = q.z - s.z, off = Math.abs(x * hz - z * hx), along = x * hx + z * hz;
      const c = d + (Math.hypot(x, z) < wide ? 5 : 0) + (v > 0.6 && along > -0.5 && off < 0.85 ? 3 : 0) + (thing && edge(thing, q) < 0.9 ? 2 : 0) + (taken(p, q) ? 4 : 0);
      if (c < bd && free(q) && clear(p.o, q, 0.22)) { bd = c; best = q; }
    }
    // From a thing he goes only if there is a place further away, out of his way in any case.
    if (best && (bd < 5 || !thing)) p.aside = { ...best, until: now + 1.4 };
  }
  const FIXED = ["fire", "well", "bench", "loom", "saw", "furnace", "gunbench", "stove", "sofa", "board", "radio", "siren", "bike", "garage", "carbay", "smeltery", "smithy", "sawmill"];
  // The thing he stands at, if the hero could use it.
  const blocking = (p) => g.world.objects.find((o) => o !== p.o && (FIXED.includes(o.t) || o.store) && edge(o.desk || o, p.o) < 1.25 && (g.usable?.(o) ?? true));

  // At the table: over the bench, then he sits and eats. When he has finished, or when somebody cries out, he gets up again.
  function dine(p, dt) {
    const { seat, o } = p, up = alarm || p.left < 0, to = up ? seat.back : seat;
    if (far(o, to) > 0.05) return walk(p, to, alarm ? 2.4 : 1.1, dt, true);
    if (up) { p.seat = null; p.was = p.at?.id; p.at = null; return 0; }
    turn(p, seat.dir, dt * 7);
    p.t += dt;
    p.left -= dt;
    p.lit = 1;
    return 0;
  }
  function live(p, dt) {
    const { o } = p, d = far(o, s);
    p.idle += dt;
    p.lit = 0;
    let v = 0;
    // Whoever lies on his back gets up first.
    if (p.low > 0.15 && (alarm || p.aside || p.way || !p.at)) { p.low = Math.max(0, p.low - dt * 1.5); p.v = 0; return; }
    if (p.gone) return outside(p);
    if (p.inside) {
      if (alarm || (p.wait -= dt) > 0) return;
      // Out again: first the door, then he.
      p.inside = false;
      o.empty = false;
      o.g.visible = true;
      if (room(p)) return void (p.at = null);
      Object.assign(o, beside(p.home, door(p), 0.75));
      p.dir = p.home.rot || 0;
      p.out = step(p);
      p.open = 1.6;
      g.play("door", loud(p, 0.6));
    }
    // Who is still outside when somebody comes to the house turns around again.
    if (p.come && (alarm || besieged(s))) { const q = trip(p); if (q) delete q.here; if (q) return vanish(p); p.come = null; }
    if (p.seat) v = dine(p, dt);
    else if (p.off) { v = walk(p, p.off, BRISK, dt, true); if (far(o, p.off) < 0.3 || (far(o, p.gate) > 1.5 && hidden(o))) return vanish(p); }
    else if (p.come) { v = walk(p, p.come, p.trip ? LADEN : CALM, dt, true); if (far(o, p.come) < 0.12) p.come = p.at = null; }
    else if (p.out) {
      v = walk(p, p.out, 1.2, dt, true);
      if (far(o, p.out) < 0.1) { p.out = null; p.at = null; }
    } else if (alarm) {
      // Home, as fast as he can. Whoever does not find the way in time is taken for being inside.
      if (p.at?.id !== "hide") { p.aside = null; p.load = false; go(p, { id: "hide", ...(open(p) ? refuge(p) : step(p)) }, HURRY); p.late += 3; }
      // In his chamber he crouches in the corner. Whoever has none runs into the house.
      if (room(p)) { if (!p.way.length || p.late < 0 || far(o, p.at) < 0.2) hide(p); else v = follow(p, dt); }
      else if (p.at.enter || !p.way.length || p.late < 0) {
        p.at.enter = true;
        p.open = 0.7;
        v = walk(p, beside(p.home, door(p), 0.6), 3, dt, true);
        if (far(o, beside(p.home, door(p), 0.6)) < 0.15 || far(o, p.home) > 3.2) hide(p);
      } else v = follow(p, dt);
    } else if (g.called?.() === o) {
      // He wants to talk: he waits for him.
      p.aside = null;
      turn(p, Math.atan2(s.x - o.x, s.z - o.z), dt * 6);
      if (p.way) p.stop = now + 0.5;
    } else {
      // Has the hero come to the very thing he works at, warms himself at or drinks from?
      const { at } = p, his = !!at && ["work", "fire", "well"].includes(at.id) && !(p.duty && at.id === "work") && far(at, s) < SHY + 0.4;
      if ((p.look -= dt) < 0) {
        p.look = 0.3;
        // It is time to go, or somebody has come to the house and he had better not.
        if (trip(p) && !p.trip && !council && !p.low && !["hide", "side"].includes(at?.id) && !talk?.who.includes(p)) { if (leave(p)) return; } else if (p.trip === "out" && besieged(s)) { staysHome(s, p.k); Object.assign(p, { trip: "", at: null, way: null, carry: null }); return; }
        p.duty = busy(p.k);
        p.thing = d < SHY && !p.way && !(p.duty && at?.id === "work") ? blocking(p) : null;
        // He has an order and is somewhere else: he leaves what he does and goes to his station.
        if (p.duty && at && (at.id !== "work" || at.duty !== p.duty) && !["hide", "table", "meal", "side", "store"].includes(at.id) && !at.low && !council && !(p.again > now) && !talk?.who.includes(p)) {
          if (p.pal) p.pal = p.pal.pal = null;
          Object.assign(p, { at: null, way: null, aside: null, was: null });
          return void (p.v += (0 - p.v) * Math.min(1, dt * 10));
        }
      }
      // The hero stays where he worked: with an order he looks for another place at the same station at once.
      if (p.aside ? now > p.aside.until + (p.duty ? 0.2 : 4) : p.way && his && far(o, at) < 3.5) Object.assign(p, { aside: null, at: null, way: null, was: at?.id });
      else if (p.aside && now > p.aside.until && !his && d > 1.3) back(p);
      // For a thing he makes room once. If the hero is about to run into him, whenever that is.
      if (p.aside ? far(o, p.aside) < 0.15 && rushed(p) : rushed(p) || (p.thing && d < SHY - 0.15)) giveWay(p, p.aside || !p.thing ? 1 : SHY + 0.1, p.thing);
      if (p.aside) {
        const l = far(o, p.aside);
        if (l > 0.06) v = walk(p, p.aside, l > 0.3 ? ASIDE : 1.4, dt);
        else turn(p, Math.atan2(s.x - o.x, s.z - o.z), dt * 5);
      } else if (p.way) v = p.stop > now ? 0 : follow(p, dt);
      else stay(p, d, dt);
    }
    // Two of them on the same path: each keeps to his right.
    if (v > 0.3 && !p.out && !p.seat && !p.at?.enter) for (const q of list) if (q !== p && !q.inside && far(q.o, o) < 0.62) shift(o, -Math.cos(p.dir) * dt * 0.9, Math.sin(p.dir) * dt * 0.9);
    p.v += (v - p.v) * Math.min(1, dt * 10);
  }
  // To where he was before he made room, and on with what he did.
  function back(p) {
    p.aside = null;
    if (!p.at || p.way || far(p.o, p.at) < 0.2) return;
    const { left, t } = p;
    go(p, p.at);
    Object.assign(p, { left, t });
  }
  // Along the way. True speed, so that his feet do not slide when something holds him up.
  function follow(p, dt) {
    const { o } = p;
    while (p.way.length > 1 && far(o, p.way[0]) < 0.16) p.way.shift();
    const v = walk(p, p.way[0], p.speed, dt);
    p.stuck = v < p.speed * 0.12 ? p.stuck + dt : 0;
    p.late -= dt;
    if (far(o, p.way[0]) < 0.07 || (p.way.length < 2 && p.stuck > 0.3 && far(o, p.at) < 0.7)) {
      p.way.shift();
      if (!p.way.length) arrived(p);
    } else if (p.at.id !== "hide" && (p.stuck > 1 || p.late < 0)) { p.was = p.at.id; p.at = p.way = null; }
    return v;
  }
  function arrived(p) {
    if (p.at.id === "hide") return;
    p.way = null;
    p.t = p.n = 0;
    if (p.at.id === "gate") { p.off = limit(p.gate); return; }
    if (p.carry) { if (p.carry !== "yoke") g.play("drop", loud(p, 0.4)); p.carry = null; }
    if (p.load) { p.load = false; g.play("drop", loud(p, 0.4)); if (far(p.o, s) < 13) g.burst(p.at.x, 0.3, p.at.z, [0xe6cfae, 0xb8946c], 3, 0.5, 0.05); }
    // Now it lies there.
    if (p.at.id === "store") { p.trip = ""; g.lay?.(p); }
    if (["table", "meal"].includes(p.at.id)) p.fed = true;
    if (p.at.seat) { p.seat = { ...p.at.seat, back: { x: p.o.x, z: p.o.z } }; g.play(p.at.seat.q ? "rustle" : "eat", loud(p, 0.35)); }
    if (!p.at.pal) return;
    // The one he came to see is still there: they stand face to face for a while.
    const q = p.at.pal;
    if (q.way || q.inside || far(q.o, p.o) > 2) return void (p.left = 1);
    p.pal = q;
    q.pal = p;
    q.left = Math.max(q.left, p.left);
  }
  function stay(p, d, dt) {
    const { o, at } = p;
    if (!at) return next(p);
    // His tent stands: the waiting is over.
    if (p.left > 1e6 && !guest(p)) p.left = 0;
    // Something has grown up where he stands.
    if ((p.check = (p.check || 0) - dt) < 0) { p.check = 1; if (g.world.blocked(o.x, o.z, 0.16)) { const q = nearby(o); if (q) return go(p, { id: "wait", ...q }); } }
    p.t += dt;
    if (p.k === "farmer" && at.id !== "work" && p.left > 1 && farm.urgent(s)) p.left = 1;
    // As long as he talks or the hero stands before him he does not leave.
    if (!(talk?.who.includes(p)) && !(d < 1.9 && !at.bench) && (p.left -= dt) < 0) {
      if (p.pal) { p.pal.pal = null; p.pal = null; }
      p.was = at.id;
      if (at.id === "fetch") { p.load = true; p.tools[loadOf(p)] ??= TOOLS[loadOf(p)]().mesh(p.rig.torso); }
      return (at.then && onward(p)) || next(p);
    }
    if (p.pal && (p.pal.way || p.pal.inside)) p.pal = null;
    const speaks = talk?.who.includes(p), to = speaks ? talk.who.find((q) => q !== p)?.o || s : p.pal ? p.pal.o : d < 2.6 && !at.bench && at.id !== "build" && at.id !== "well" ? s : at.look;
    if (to) turn(p, Math.atan2(to.x - o.x, to.z - o.z), dt * 4);
    if (at.hands && !speaks && !p.pal && (to === at.look || at.hands === "warm")) work(p, at.hands, dt);
  }
  // One stroke after the other: sound and chips when he is near enough to notice.
  function work(p, hands, dt) {
    const k = STROKE[hands], { o, at } = p;
    p.lit = 1;
    if (!k) return;
    const n = Math.floor(p.t / k.every - k.at);
    if (n <= p.n || k.pause(n)) return void (p.n = Math.max(p.n, n));
    p.n = n;
    if (k.hit) return k.hit(g, { ...spotOf(p), loud: loud(p, 1), near: far(o, s) < 13 });
    if (hands === "poke" && at.bench) at.bench.hot = g.clock() + 1.6;
    if (far(o, s) > 13) return;
    const x = o.x + Math.sin(p.dir) * 0.58, z = o.z + Math.cos(p.dir) * 0.58, metal = hands === "nail" && ["gunbench", "smithy", "bench"].includes(at.bench?.t);
    g.play(metal ? "anvil" : k.sound, loud(p, 0.4));
    if (hands !== "file" || n % 3 === 0) g.burst(x, hands === "poke" ? 0.75 : 1.02, z, metal ? k.metal : k.chips, k.n, 0.5, metal ? 0.025 : k.size);
  }
  // Whoever sleeps by the fire or in a wing without walls runs into the hall: there he is under a roof with walls, away from the windows.
  const open = (p) => p.home.home?.bag || p.home.home?.shed;
  const refuge = (p) => nearby({ x: SHELTER[0] + (list.indexOf(p) % 3) * 0.9, z: SHELTER[1] + Math.floor(list.indexOf(p) / 3) * 0.8 }) || step(p);
  function hide(p, quiet) {
    p.inside = true;
    p.o.empty = true;
    if (room(p)) {
      const q = p.at?.id === "hide" ? p.at : open(p) ? refuge(p) : step(p);
      Object.assign(p.o, { x: q.x, z: q.z });
      Object.assign(p, { way: null, at: { id: "hide", x: q.x, z: q.z, low: true }, aside: null, pal: null, seat: null, v: 0, wait: 1.2 + list.indexOf(p) * 1.4 + dice() * 1.5 });
      return;
    }
    p.o.g.visible = false;
    p.way = p.at = p.aside = p.pal = p.seat = null;
    p.wait = 1.2 + list.indexOf(p) * 1.4 + dice() * 1.5;
    Object.assign(p.o, beside(p.home, 0.9, 1.9));
    if (!quiet) g.play("door", loud(p, 0.5));
  }

  // ---------- how he looks ----------
  function draw(p, dt) {
    const { o, rig } = p;
    if (p.gone || (p.inside && !room(p))) return;
    const run = p.v > 2.4, go = Math.min(1, p.v / 0.6), moves = run ? Math.min(1, p.v / 4) : go * 0.62;
    p.move += (moves - p.move) * Math.min(1, dt * 10);
    p.phase += dt * p.v * (run ? 2.35 : 4.2);
    pose(rig, { phase: p.phase, move: p.move, idle: p.idle + p.k.length });
    // Whoever does not walk stands at ease, each of them in a time of his own.
    rest(rig, p.idle + p.k.length * 5, 1 - p.move * 8 - p.sit - (p.low || 0), { taken: true });
    const about = rig.fists ? rig.head.rotation.y : 0;
    // On the bench, or on the ground at the fire when they are hungry: hips down, knees up.
    const low = !p.seat && !!p.at?.low && !p.way && !p.aside, down = p.seat && far(o, p.seat) < 0.07 && p.left >= 0 && !alarm;
    p.sit += ((down || low ? 1 : 0) - p.sit) * Math.min(1, dt * 7);
    if (p.seat?.q) p.chair = p.seat.q;
    if (p.sit < 0.02 || low) p.chair = null;
    if (p.sit > 0.01 && !p.chair) {
      p.deep = down ? 0 : low ? 1 : p.deep;
      rig.hips.position.y = mix(rig.hips.position.y, p.deep ? 0.17 : SIT + 0.12, p.sit);
      for (const { up, low: shin } of rig.legs) { up.rotation.x = mix(up.rotation.x, p.deep ? -1.95 : -1.48, p.sit); shin.rotation.x = mix(shin.rotation.x, p.deep ? 1.75 : 1.5, p.sit); }
    }
    // What his hands do comes and goes softly.
    const speaks = talk && talk.who[talk.i] === p && talk.text, name = p.chair ? null : speaks ? "tell" : p.lit ? p.at.hands : loaded(p) ? loaded(p).split("_")[0] : p.v < 0.2 && !p.aside ? p.k : null;
    if (name && name !== p.hands) { if (p.w > 0.05) p.w -= dt * 6; else { p.hands = name; p.w = 0; } } else p.w += ((name ? 1 : 0) - p.w) * Math.min(1, dt * 7);
    if (p.hands) {
      gesture(rig, p.hands, p.lit ? p.t : now, Math.max(0, Math.min(1, p.w)));
    }
    if (p.k === "mechanic") { p.dt = dt; posture(p, p.t, Math.max(0, Math.min(1, p.w))); }
    // On a chair, a sofa or a log he sits like the hero does, see sitting.js.
    if (p.chair) sit(rig, p.chair, p.idle, p.sit * p.sit * (3 - 2 * p.sit), p.k.length);
    // His head follows whoever is near.
    const d = far(o, s), eye = p.lit && d > 1.8 ? 0 : d < 5 ? Math.max(-1, Math.min(1, angle(Math.atan2(s.x - o.x, s.z - o.z) - p.dir))) : 0;
    p.eye += ((Math.abs(eye) > 0.95 && !p.aside ? 0 : eye) - p.eye) * Math.min(1, dt * 5);
    p.lone += ((d < 5 || p.lit ? 0 : 1) - p.lone) * Math.min(1, dt * 3);
    rig.head.rotation.y = p.eye + about * p.lone;
    const tool = p.lit && TOOLS[p.at.hands] ? p.at.hands : null;
    if (tool && !p.tools[tool]) { const own = farm.WORN.includes(tool), m = (p.tools[tool] = TOOLS[tool]().mesh(own ? rig.torso : rig.hold)); m.rotation.x = own ? 0 : HANG[tool]; }
    let holds = "";
    for (const k in p.tools) { p.tools[k].visible = k === loaded(p) || (k === tool && p.w > 0.3 && p.hands === tool); if (p.tools[k].visible && !farm.WORN.includes(k) && !burden.isBurden(k) && k !== "stone") holds = k; }
    // His fist closes around it, and a long handle wants the other one as well.
    rig.fists?.(!!holds, holds === "hoe");
    if (holds === "hoe") second(rig, p.tools.hoe, 0.36, p.w);
    if (p.carry && p.hands === p.carry.split("_")[0]) burden.grasp(rig, p.carry, Math.min(1, p.w));
    place(p);
  }
  function place(p) { const { o } = p, y = floor(o); o.g.position.set(o.x, y, o.z); o.g.rotation.y = p.dir; if (p.low !== undefined) laid(p, y); }

  // ---------- his house ----------
  let glance = 0, roofs = -1;
  // The doors move in every picture, the rest is looked after a few times in a second.
  function houses(dt) {
    for (const p of list) {
      if (room(p)) continue;
      const { leaf } = p.home.g.userData;
      p.open = Math.max(0, p.open - dt);
      if (leaf) leaf.rotation.y += ((p.open > 0 ? 1.35 : 0) - leaf.rotation.y) * Math.min(1, dt * 8);
    }
    if ((glance -= dt) > 0) return;
    glance = 0.3;
    let sum = 0;
    for (const p of list) {
      const h = p.home, who = guest(p) ? "guest" : p.k, age = guest(p) ? 0 : s.time - s.folk[p.k].t;
      if (room(p)) continue;
      // Before the tent has its place nothing grows around it, and it does not tell his trade.
      if (h.fill !== who && h.g.visible) { h.fill = who; if (guest(p)) h.t = "camp"; g.world.restyle?.(h); p.logs = undefined; }
      if (h.t === "camp") {
        const n = h.g.userData.grow?.(age / SETTLE);
        if (n !== p.logs) {
          // One more log is in its place.
          if (p.logs !== undefined && far(h, s) < 16) g.burst(h.x, 0.6 + (n / h.g.userData.steps) * 1.4, h.z, [0xe6cfae, 0xb8946c], 6, 0.8, 0.07);
          p.logs = n;
          h.tall = null;
        }
        if (age > SETTLE) { h.t = "hut"; h.tall = null; if (["build", "fetch"].includes(p.at?.id)) p.at = p.way = null; g.finished(h, p.k); }
      }
      if (h.g.userData.top && h.g.visible) sum += 1 + h.x * 7.13 + h.z * 0.317 + (h.rot || 0) * 0.0131;
    }
    // Where metal is melted or forged it smokes as well.
    const stacks = g.world.objects.filter((o) => o.g?.userData.smoke && o.busy > 0.4);
    for (const o of stacks) sum += 3 + o.x * 5.3 + o.z * 0.71 + (o.rot || 0) * 0.017;
    // The chimneys of the house itself: in the hall and in the kitchen there is always a fire.
    const own = g.world.place?.W.smokes || [];
    for (const [x, y, z] of own) sum += 5 + x * 3.7 + y * 0.31 + z * 0.13;
    // Only when a chimney is new or stands somewhere else.
    if (sum === roofs) return;
    roofs = sum;
    puff.set([...list.map((p) => p.home).filter((h) => h.g.userData.top && h.g.visible).map((h) => [h, h.g.userData.top]), ...stacks.map((o) => [o, o.g.userData.smoke])].map(([h, [x, y, z]]) => { const q = beside(h, x, z); return [q.x, y, q.z]; }).concat(own));
  }

  // ---------- what they say ----------
  // Over his head, or a little beside it if there is no room: nothing he needs may be covered, and the hero not either.
  // look: 2 before he begins, 1 while he speaks (then the hero may walk behind it), 0 only to move it along.
  const plate = createPlate("chatter");
  let checked = 0;
  function say(p, text, look = 2) {
    if (!text) { plate.hide(); return true; }
    plate.show(text, { k: p.k, name: p.o.name });
    return put(p, look);
  }
  function put(p, look = 2) {
    const over = (tall, more) => { const [x, y] = g.point(p.o.x, tall + floor(p.o), p.o.z); return plate.over(x, y, look, more); };
    if (look < 2) return over(p.tall || 2.12);
    // Whoever sits has his head lower. If the hero sits behind him there is room for it higher up, over both of them.
    const [hx, bottom] = g.point(s.x, 0, s.z), [, top] = g.point(s.x, g.sat?.() ? 1.4 : 1.9, s.z);
    return [2.12 - p.sit * 0.5, 2.12].some((v) => over((p.tall = v), [{ left: hx - 14, right: hx + 14, top, bottom }]));
  }
  const long = (text) => Math.max(2.2, Math.min(3.6, 1.35 + text.length * 0.05));
  // Somebody has a word to say for once, see settle.js: whoever stands nearest says it, before any small talk. words: what
  // he would say. It waits for a quiet moment, but not for ever.
  let word = null;
  function utter() {
    if (now > word.until) return void (word = null);
    if (alarm || !g.calm()) return;
    // Nobody talks on his way to somewhere: he would be gone before it is read. At the table he sits down first.
    const near = list.filter((p) => !guest(p) && !p.inside && !p.out && !p.way && !p.aside && (!p.seat || p.sit > 0.9) && far(p.o, s) < NEAR + 1).sort((a, b) => far(a.o, s) - far(b.o, s));
    for (const p of near) {
      const text = word.words(p.k);
      if (!text || !say(p, text)) continue;
      const { done } = word;
      word = null;
      talk = { who: [p], lines: [text], i: 0, t: long(text), text };
      done?.();
      return;
    }
    say(null, "");
  }
  function stop(rest) { if (talk) { talk = null; say(null, ""); hush = rest; } }
  function speak(dt) {
    hush -= dt;
    if (talk) {
      const p = talk.who[talk.i];
      if (!g.calm() || !p || p.inside || p.v > 1 || far(p.o, s) > NEAR + 3) return stop(EVERY);
      if ((talk.t -= dt) > 0) return;
      if (talk.text) { talk.text = ""; talk.t = 0.3; say(null, ""); talk.i++; if (talk.i >= talk.who.length) return stop(EVERY + dice() * 45); return; }
      const text = talk.lines[talk.i];
      if (!say(p, text, 1)) return stop(EVERY);
      talk.text = text;
      talk.t = long(text);
      return;
    }
    // Small talk waits as long as somebody has to say something.
    if (word) { if ((look -= dt) <= 0) { look = 0.3; utter(); } return; }
    if (hush > 0 || (look -= dt) > 0) return;
    look = 0.7;
    if (alarm || !g.calm()) return;
    const here = list.filter((p) => !guest(p) && !p.inside && !p.way && !p.aside && !p.out && p.at && far(p.o, s) < NEAR && far(p.o, s) > 1.1);
    if (!here.length) return;
    // Who stands together: all around the fire, or two of them.
    const groups = [];
    for (const p of here) { const near = here.filter((q) => q === p || far(q.o, p.o) < 2.7); if (near.length > 2) groups.push(near); for (const q of near) if (q !== p) groups.push([p, q]); if (near.length < 2 && !list.some((q) => q !== p && !q.inside && far(q.o, p.o) < 4)) groups.push([p]); }
    groups.sort((a, b) => b.length - a.length + (dice() - 0.5) * 1.6);
    const q = mood(s, news && now - news.t < 240 ? news.id : "", list.filter((p) => !done(p) && !guest(p)).map((p) => p.k));
    // Two are better than one: for a while they wait whether somebody comes by before one of them talks to himself.
    if (list.filter((p) => !guest(p)).length > 1 && !q.news && (hush > -18 || list.some((p) => p.way && p.at?.pal && far(p.at, s) < NEAR))) { for (let i = groups.length; i--;) if (groups[i].length < 2) groups.splice(i, 1); }
    // First whoever has a word about what has just happened, also in company. Then something new, then what was said long ago.
    const hot = (t) => !!t.when && !t.when({ ...q, news: "" });
    for (const [who, old, must] of [...(q.news ? here.map((p) => [[p], -1, true]) : []), ...groups.map((v) => [v, -1]), ...groups.map((v) => [v, now - AGAIN])]) {
      q.fire = who.every((p) => p.at.id === "fire");
      const t = choose(who.map((p) => p.k), q, said, dice, old);
      if (!t || (must && !hot(t))) continue;
      const cast = t.say.map(([k]) => who.find((p) => p.k === k));
      // There has to be room for every line of it, or nobody begins.
      if (!t.say.every(([, text], i) => say(cast[i], text))) { say(null, ""); continue; }
      say(cast[0], t.say[0][1]);
      said.delete(t);
      said.set(t, now);
      if (q.news) news = null;
      talk = { who: cast, lines: t.say.map(([, text]) => text), i: 0, t: long(t.say[0][1]), text: t.say[0][1] };
      return;
    }
  }

  // ---------- what the game calls ----------
  const api = {
    seated, get list() { return list; }, get talk() { return talk; }, get hush() { return hush; }, set hush(v) { hush = v; }, said,
    // The yard was laid out anew: everybody is somewhere on his round already.
    start() {
      stop(EVERY / 2);
      council = false;
      for (const p of list) dispose(p.o.g);
      list = [];
      // Ready from the beginning, so that nothing stops when the first chimney begins to smoke.
      puff.mesh.visible = !s.zone;
      puff.set([]);
      roofs = -1;
      glance = 0;
      if (zone && !s.zone) { news = { id: "home", t: now }; hush = Math.min(hush, Math.max(6, hush - 40)); }
      zone = s.zone;
      last = { x: s.x, z: s.z };
      pace.x = pace.z = pace.v = 0;
      seen = s.hordes;
      alarm = !!s.wave || !!g.danger?.();
      if (s.zone) return;
      for (const o of g.world.objects.filter((v) => v.rig && v.folk)) {
        const home = g.world.objects.find((v) => v.folk === o.folk && !v.rig);
        if (!home) continue;
        // Nobody bumps into him and no way leads around him.
        o.r = 0;
        list.push({ k: o.folk, o, rig: o.rig, home, dir: o.rot || 0, rot: o.rot, v: 0, move: 0, phase: dice() * 6, idle: dice() * 20, w: 0, hands: null, eye: 0, lone: 0, tools: {}, open: 0, at: null, way: null, t: 0, n: 0, left: 0, wait: 0, look: 0, thing: null, tried: 0, load: false, seat: null, sit: 0, deep: 0 });
      }
      for (const p of list) {
        // Whoever is out is out, and nobody has seen him with anything yet.
        if (trip(p)) { delete trip(p).here; vanish(p, true); continue; }
        if (alarm) { hide(p, true); continue; }
        const o = p.o, new_ = s.time - s.folk[p.k].t < 5, all = new_ ? ["door"] : Object.keys(ROUND).filter((id) => id !== "chat").sort(() => dice() - 0.5);
        if (guest(p)) all.splice(0, 9, "side", "fire", "door");
        if (g.world.blocked(o.x, o.z, 0.2)) Object.assign(o, step(p));
        // Whoever has an order is found at it.
        const seat = !guest(p) && busy(p.k);
        if (seat) all.unshift("work");
        const id = all.find((id) => (p.at = find(p, id, 2.2))), look = p.at?.look;
        if (p.at) { Object.assign(p.at, { id, ...(seat && id === "work" ? { duty: seat } : {}) }); Object.assign(o, { x: p.at.x, z: p.at.z }); p.left = guest(p) ? (id === "side" ? 40 : 1e9) : between(5, 16); }
        if (look) p.dir = Math.atan2(look.x - o.x, look.z - o.z);
        place(p);
      }
      glance = 0;
      houses(0);
    },
    update(dt) {
      if (s.zone || !list.length) return;
      now += dt;
      if (still) {
        // He has been building: everybody looks again where he is and what there is to do.
        still = false;
        for (const p of list) if (!p.inside) Object.assign(p, { at: null, way: null, aside: null, pal: null, out: null, was: null, seat: null });
      }
      // How fast he goes, and where to. Whoever is set down somewhere else has not run there.
      pace.x = (s.x - last.x) / dt;
      pace.z = (s.z - last.z) / dt;
      pace.v = Math.hypot(pace.x, pace.z);
      if (pace.v > 9) pace.x = pace.z = pace.v = 0;
      last.x = s.x;
      last.z = s.z;
      if (s.hordes > seen) news = { id: "won", t: now };
      seen = s.hordes;
      const danger = !!s.wave || (g.danger?.() ?? g.foes.some((f) => f.alert && !f.sleep && !f.spec.timid));
      if (danger !== alarm) { alarm = danger; if (danger) stop(EVERY); else for (const p of list) if (!p.inside) p.at = p.way = null; }
      // Hunger stops the work at once, and the first meal starts it again.
      if (idle(s) !== faint) { faint = !faint; for (const p of list) if (!p.inside && !p.seat && !p.out && !alarm) p.at = p.way = null; }
      // Nobody sets out while they hide, and what he would have found does not come by itself. Whoever is through the gate already goes on.
      if (alarm) for (const p of list) if (trip(p) && !p.gone && !p.off && p.trip !== "back") { staysHome(s, p.k); p.trip = ""; }
      // guard: he fights, see guards.js.
      join();
      for (const p of list) if (!p.guard) { live(p, dt); draw(p, dt); }
      houses(dt);
      speak(dt);
    },
    // In every picture. on: he is building, and the world stands still.
    show(dt, on, time) {
      if (s.zone) return;
      puff.show(time);
      if (talk?.text && !on) { const check = (checked -= dt) < 0; if (check) checked = 0.3; if (!put(talk.who[talk.i], +check)) stop(EVERY); }
      if (!on) return;
      still = true;
      for (const p of list) {
        if (p.inside) continue;
        // His home was moved, and he stands at his new door already.
        if (p.o.rot !== p.rot) p.dir = p.rot = p.o.rot;
        if (g.world.blocked(p.o.x, p.o.z, 0.2)) Object.assign(p.o, nearby(p.o, 6) || step(p));
        p.v = p.lit = 0;
        p.seat = null;
        draw(p, dt);
      }
      glance = 0;
      houses(0);
    },
    // done: what happens when it has been said. A word that waits longer is not taken away by a short one.
    tell(words, seconds = 60, done = null) { if (word && word.until > now + seconds) return; word = { words, until: now + seconds, done }; look = Math.min(look, 0.6); },
    get waits() { return !!word; },
    table: gather,
    // A part of the house grows: whoever has time comes and looks. at: around this point, look: that way.
    watch(at, look) {
      for (const p of list) {
        if (guest(p) || p.inside || p.out || p.seat || p.trip || alarm) continue;
        const q = [2.2, 3.4].flatMap((r) => round(at, r, 10)).filter((v) => free(v) && !taken(p, v)).sort((a, b) => far(a, p.o) - far(b, p.o)).find((v) => g.world.joined(p.o, v, "hero"));
        if (q) { go(p, { id: "look", ...q, look }, 2.6); p.left = 6; }
      }
    },
    // A station of theirs has gone, or stands somewhere else now: everybody looks again what there is to do.
    refresh() { for (const p of list) if (!p.inside && !p.seat && !p.out && !p.off && !p.come && !alarm && !guest(p)) p.at = p.way = null; },
    // on: all of them come to the fire and stay there, off: everybody goes on with his day.
    council(on) {
      if (council === on) return;
      council = on;
      for (const p of list) if (!guest(p) && !p.inside && !p.out && !p.seat && !p.off && !p.come && !alarm) { if (on) call(p); else p.at = p.way = null; }
    },
    // Those who have come, the one the hero sees best first.
    there: () => list.filter((p) => !guest(p) && !p.inside && !p.way && p.at?.id === "fire").sort((a, b) => b.o.x + b.o.z - a.o.x - a.o.z).map((p) => p.o),
    many: () => list.filter((p) => !guest(p) && !p.inside).length,
    // His master has something to do now: he leaves what he does and goes there. Whoever was about to go out, or is on his way, turns around for it.
    hurry(k) {
      const p = list.find((v) => v.k === k), turns = !!p && !!trip(p) && !p.gone && p.trip !== "back" && !alarm;
      if (turns) { staysHome(s, k); Object.assign(p, { trip: "", come: p.off ? p.gate : null, off: null }); }
      if (!p || p.inside || p.out || p.seat || p.trip || p.come || alarm || council || (!turns && p.at?.id === "work" && (p.at.duty || null) === busy(k))) return;
      if (p.pal) p.pal = p.pal.pal = null;
      Object.assign(p, { rush: true, look: 0, again: 0, at: null, way: null, aside: null, was: null });
    },
    // The yard is laid out anew while somebody is on his way out or home: he goes on from where he was. Out in the grass nobody looks at him.
    resume(p, was) { if (!p.gone || alarm || !was.trip || was.gone || was.off || was.come) return; Object.assign(p, { gone: false, inside: false, trip: was.trip === "back" ? "back" : "" }); p.o.empty = false; p.o.g.visible = true; if (p.trip) trip(p).here = 1; },
    // Somebody comes through this gate.
    near: (o, r = 1.3) => list.some((p) => !p.inside && far(p.o, o) < r),
    // The one the hero could talk to, if there is nothing else for his hand.
    close() { let best = null, bd = 1.55; for (const p of list) { const d = far(p.o, s); if (!p.inside && !p.out && d < bd) { bd = d; best = p.o; } } return best; },
  };
  return api;
}
