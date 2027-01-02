// The big places: a farm, a town and a hospital. All houses can be entered, some have storeys and cellars.
import * as T from "three";
import { soil, rand, reseed, dispose } from "./models.js";
import { dice } from "./dice.js";
import { Batch, MAT, U, PARTS, loadArt, tileOf } from "./batch.js";
import { house, reveal, swing, bolt, FLOOR } from "./houses.js";
import { deal, findOf, stock, show, recall, forget, fill, redraw, remember, carry } from "./finds.js";
import { PROPS, kit, stone, tree, bush, hedge } from "./props.js";
import { YARD, crops, fence, pumpkin } from "./outdoor.js";
import { farm } from "./farm.js";
import { town } from "./town.js";
import { hospital } from "./hospital.js";
import { bunker } from "./bunker.js";
import { city } from "./city.js";
import { homestead } from "./homestead.js";
import { airfield } from "./airfield.js";
import { plan as wild } from "./grounds.js";
import { isWild } from "./atlas.js";
import { weather } from "./weather.js";
import { createGrid } from "./grid.js";
import { sparely } from "./spare.js";
import { blade as leaf, nearby } from "./lawn.js";
import { ROOMS, boxOf, doorAt } from "./rooms.js";
import { SEATS, TOPS, pair, seatsOf, turnAway } from "./seats.js";

const P = Math.PI;
const ROUND = new Set(["round", "parasol", "stool", "barstool", "barrel", "biobarrel", "cask", "stump", "well", "tires", "fountain", "silo", "carousel", "bucket", "milkcan", "bin", "ficus", "hydrant", "figurestand"]);
export const prepare = (sharp) => loadArt(sharp);
const PLACES = { 0: homestead, 4: farm, 5: town, 6: hospital, 7: bunker, 8: city, 12: airfield };

export const waterMat = new T.MeshStandardMaterial({ roughness: 0.1, transparent: true });
waterMat.onBeforeCompile = (sh) => {
  Object.assign(sh.uniforms, { wind: U.wind, air: U.air });
  sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nattribute float shore; attribute vec3 deep; varying float vShore; varying vec3 vDeep; varying vec2 vPool;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvShore = shore; vDeep = deep; vPool = (modelMatrix * vec4(position, 1.)).xz;");
  sh.fragmentShader = sh.fragmentShader.replace("#include <common>", `#include <common>
    uniform float wind; uniform vec3 air; varying float vShore; varying vec3 vDeep; varying vec2 vPool;
    vec2 wave(vec2 p) { vec2 a = vec2(sin(p.x * 2.1 + wind * .9 + sin(p.y * 1.7 + wind * .6)), sin(p.y * 2.4 - wind * .8 + sin(p.x * 1.9 - wind * .5))); vec2 b = vec2(sin(p.y * 6.3 + p.x * 3.1 + wind * 1.9), sin(p.x * 5.7 - p.y * 2.9 - wind * 1.7)); return a * .6 + b * .4; }`)
    .replace("#include <map_fragment>", `
    vec2 w = wave(vPool); float edge = vShore + (w.x + w.y) * .018;
    vec3 tone = mix(vDeep, vDeep * 2.4 + vec3(.035, .04, .02), smoothstep(.45, 1., edge));
    float foam = smoothstep(.93, .985, edge) * (.55 + .45 * sin(wind * .8 + vPool.x * 2.));
    diffuseColor = vec4(mix(tone, vec3(.5, .55, .5), foam * .5), mix(.95, .66, smoothstep(.7, 1., edge)));`)
    .replace("#include <normal_fragment_begin>", "#include <normal_fragment_begin>\nnormal = normalize(normal + (viewMatrix * vec4(w.x, 0., w.y, 0.)).xyz * .16);")
    .replace("#include <emissivemap_fragment>", "totalEmissiveRadiance += air * (.05 + .75 * pow(1. - max(0., dot(normal, normalize(vViewPosition))), 3.));");
};

// yard: stuffed up from inside, held: somebody sits behind it.
// Cards count as well: blue is as good as a crowbar, red and the vault as good as a saw. A shutter wants current.
const LIGHTS = 6, TIER = { bar: 1, saw: 2, yard: 1, held: 2, blue: 1, red: 2, vault: 2, shutter: 1 };
// Everything pushed into such a list remembers the storey it was built in.
const storeyed = (W) => { const list = []; list.push = (...more) => Array.prototype.push.apply(list, more.map((o) => ({ l: W.l, ...o }))); return list; };
// draw: only this is drawn, without ground and light: a picture of one part of the house, or the pale shape of what will stand
// there. Nothing of it sinks or fades.
// In a window one looks at it from near by: then it is drawn with all its corners.
export const sketch = (zone, state, draw) => laid(zone, { root: new T.Group(), walls: [], openings: [], mood: {}, state, draw });
// All of it is seen from above and from far away: with as few corners as that needs, see spare.js.
export const createPlace = (...a) => sparely(() => laid(...a));
function laid(zone, { root: scene, walls, openings, mood, state, arrive, draw, knocks = () => [] }) {
  const plan = isWild(zone) ? wild(zone, state, mood) : PLACES[zone], ALL = { ...PROPS, ...YARD, ...plan.things }, E = plan.edge, half = E + 16, batch = new Batch(), movers = [], junk = [];
  reseed(plan.seed ?? 4000 + zone * 77);
  // Where little stands bigger squares do: fewer of them have to be drawn.
  if (plan.square) batch.square = plan.square;
  batch.shy = !draw;
  if (!draw) { U.cuts.value.forEach((v) => v.set(99, 99, 99, 99)); U.air.value.setHex(mood.sky).multiplyScalar(mood.air ?? 0.8); }
  // Cellars hang under a node of their own: down there the yard is out of sight.
  // What moves down there is kept apart as well.
  const root = new T.Group(), deep = new T.Group(), lamps = [], grid2 = createGrid(), stirs = [];
  scene.add(root, deep);
  deep.visible = false;
  const floorAt = (x, z, l = 0) => {
    for (const f of W.stairs) if (l === f.a || l === f.b) { const t = f.along(x, z); if (t !== null) return f.y0 + (f.y1 - f.y0) * t; }
    let y = l ? null : 0;
    for (const f of W.floors) if (f.l === l && (y === null || f.y > y) && x > f.box[0] && x < f.box[2] && z > f.box[1] && z < f.box[3]) y = f.y;
    return y ?? W.houses.find((h) => h.l === l)?.y ?? 0;
  };
  const W = {
    zone, edge: E, half, batch, root, deep, walls, openings, movers, stirs, junk, grid: grid2, state, cars: [], beds: [], seats: [], tops: [], trod: [], houses: [], rooms: [], doors: [], stairs: [], pits: [], chart: [], finds: [], spawns: [], nodes: [], parts: 1, l: 0, level: null, inside: null, floorAt,
    part() { if (draw) return 0; if (W.parts > PARTS) throw new Error("Too many walls and rooms"); return W.parts++; },
    roomAt: (x, z, l = W.l) => W.rooms.find((R) => R.l === l && x > R.r[0] && x < R.r[2] && z > R.r[1] && z < R.r[3]) || null,
    // Places a thing: turn 0 looks south, a quarter turn looks east.
    put(name, x, z, turn = 0, o = {}) {
      const p = ALL[name];
      if (!p) throw new Error("No thing " + name);
      // It knows itself how it stands: what it brings with it, a body or something that moves, turns with it.
      o = { turn, ...o };
      const [w, d, h, draw, mode] = p, wall = mode === "wall", R = W.roomAt(wall ? x + Math.sin(turn) * 0.4 : x, wall ? z + Math.cos(turn) * 0.4 : z), find = findOf(name, o, zone);
      // Shelves that can be searched are drawn without their goods.
      batch.bare = !!find;
      if (wall) {
        // Hangs on the nearest wall of that direction and sinks together with it.
        const c = Math.round(Math.cos(turn)), s = Math.round(Math.sin(turn)), v = c ? z : x, u = c ? x : z;
        const line = W.houses.filter((q) => q.l === W.l).flatMap((q) => q.lines).filter((l) => (l.dir === "h") === !!c && u > l.from - 0.1 && u < l.to + 0.1).sort((a, q) => Math.abs(a.at - v) - Math.abs(q.at - v))[0];
        if (!line || Math.abs(line.at - v) > 0.8) throw new Error("No wall for " + name + " at " + [x, z, W.l]);
        const span = line.spans.find((q) => u > q.from + line.from - line.spans[0].from - 0.01 && u < q.to + line.from - line.spans[0].from + 0.01) || line.spans[0], at = line.at + (c || s) * span.th;
        batch.at(c ? x : at, c ? at : z, turn, o.y0 ?? FLOOR).on({ part: line.id, hung: 1, room: R?.id || 0 }, (b) => draw(b, o, W));
        batch.bare = false;
        if (find) stock(W, find, name, c ? x : at, c ? at : z, turn, o, R, [w || o.w || 1, 0.4], o.y0 ?? FLOOR, line.id);
        return;
      }
      const each = o.n && { lockers: 0.4, files: 0.5, seats: 0.5, orebins: 0.8 }[name];
      const lift = o.lift ?? floorAt(x, z, W.l) - batch.base, hw = (o.w || (each ? each * o.n : w)) / 2, hd = (o.d || d) / 2;
      const seed = dice(), drawn = (name === "car" || name === "tractor") && !o.lift && !o.still ? traces(batch) : null;
      // What hangs above a head, like the car on its lift, may not hide the hero either.
      batch.at(x, z, turn, lift).on({ room: R?.id || 0, ...(o.lift > 1 && { tall: true }) }, () => {
        if (w && o.shade !== 0) batch.shade(hw * 2, hd * 2, o.shade ?? 0.5);
        draw(batch, o, W);
      });
      batch.bare = false;
      // What is round stops him as a round thing: its corners would be there and not to be seen.
      if (w && o.solid !== 0) W.solids.push({ x, z, hw, hd, turn, h, tall: h > 1.3, name, ...(ROUND.has(name) && hw === hd ? { round: hw, test: (X, Z, m) => Math.hypot(X - x, Z - z) < hw + m } : {}) });
      // Where one can sit, and the tables before which one does, see seats.js. What hangs over his head is for nobody.
      if (!(o.lift > 0.6)) { if (SEATS[name] && o.seat !== 0) W.seat(name, x, z, turn, o); if (TOPS[name]) { const [y, a = 9, b = 9] = TOPS[name]; W.tops.push({ x, z, y, turn, l: W.l, hw: Math.min(a, hw), hd: Math.min(b, hd), ...(ROUND.has(name) ? { r: hw } : {}) }); } }
      // Where somebody can lie, for knocker.js: along its own x, his head at the left end.
      if (name === "mattress") W.beds.push([x, z, turn - Math.PI / 2]);
      if (find) stock(W, find, name, x, z, turn, o, R, [hw * 2, hd * 2], lift, 0);
      // A car can be moved: then it needs a body of its own.
      if (drawn) W.cars.push({ name, o, x, z, rot: turn, l: W.l, y: batch.base + lift, seed, trace: drawn(), solid: W.solids.at(-1), find: find ? W.finds.at(-1) : null });
    },
    // Who waits here, and what grows here.
    foe(kind, x, z, o = {}) { W.spawns.push({ kind, x, z, l: W.l, id: [zone, kind, Math.round(x * 5), Math.round(z * 5), W.l].join(":"), ...o }); },
    // A loose group around a point.
    pack(x, z, kinds, r = 2.4, o = {}) { kinds.forEach((k, i) => { const a = i * 2.4 + x, d = i ? r * (0.4 + (i % 3) * 0.3) : 0; W.foe(k, x + Math.cos(a) * d, z + Math.sin(a) * d, o); }); },
    node(t, x, z, o = {}) { W.nodes.push({ t, x, z, ...o }); },
    draw: (name, b, o = {}) => ALL[name][3](b, o, W),
    // Somebody can sit here, on something that is drawn elsewhere.
    seat(name, x, z, turn = 0, o = {}) { W.seats.push(...seatsOf(name, x, z, turn, o, W.l)); },
    rock(x, z, s, hex = kit.pick([0xc0b8b0, 0xa8a29a, 0xd0c8bc])) { batch.at(x, z, rand() * 6).shade(s * 1.3, s * 1.1, 0.5).geo("rock", hex, stone(), 0, s * 0.18, 0, [s, s * 0.62, s * 0.85], 0, 0, 0, 1.4); if (s > 0.5) W.solids.push({ x, z, hw: s * 0.75, hd: s * 0.65, turn: 0, h: s * 0.6 }); },
    // A rail beside or across a flight of stairs: `u` to the right, `v` up the stairs.
    post2(f, u, v, hu, hv) { W.solids.push({ x: f.x0 - f.dz * u + f.dx * v, z: f.z0 + f.dx * u + f.dz * v, hw: f.dz ? hu : hv, hd: f.dz ? hv : hu, turn: 0 }); },
    // A thin post inside the current frame.
    post(x, z, r = 0.07) { const [X, Z] = W.world(x, z); W.solids.push({ x: X, z: Z, hw: r, hd: r, turn: 0 }); },
    world: (x, z) => [batch.X + batch.R[0] * x + batch.R[2] * z, batch.Z + batch.R[6] * x + batch.R[8] * z],
    floor(x0, z0, x1, z1, y, wood = true) { W.floors.push({ box: [x0, z0, x1, z1], y: y + batch.base, wood }); },
    // The nearest lamps share a few real lights, so a place may have as many as it likes.
    // live: it needs current, see grid.js.
    lamp(x, y, z, hex, power = 18, far = 9, flicker = 0, live = false) { const R = W.roomAt(x, z), q = { x, y: y + batch.base, z, hex: new T.Color(hex), power, far, flicker, live, l: W.l, tower: W.level?.tower, R }; if (live) grid2.wire(R); lamps.push(q); return q; },
    // What shines only with current: everything drawn in here is dark until its room has got its light.
    lit(x, z, draw) { const R = W.roomAt(x, z), id = grid2.wire(R, W); batch.on({ room: id }, draw); },
    // A roof on posts: it vanishes when somebody stands below or behind it.
    // `near` is a room in front of which it would stand in the way.
    cover(id, [x0, z0, x1, z1], high, draw, near) {
      const q = { name: "cover:" + id, box: [x0, z0, x1, z1], shown: 1, high, near };
      W.houses.push({ id, tower: id, l: 0, y: 0, name: "", box: q.box, rooms: [], lines: [], tops: [q], own: [], high, shown: true });
      batch.at((x0 + x1) / 2, (z0 + z1) / 2).on({ name: q.name }, () => draw(batch));
    },
    // A round wooden pavilion, open to the south-east.
    pavilion(gx, gz, hex) {
      const b = batch, white = 0xf0ece2; b.at(gx, gz).cyl("wood", 0xc8b49c, 0, 0, 0, 2.1, 0.14, 8); W.floor(gx - 1.5, gz - 1.5, gx + 1.5, gz + 1.5, 0.14);
      for (let i = 0; i < 8; i++) {
        const a = (i + 0.5) * 0.785, q = (i + 1.5) * 0.785, x = Math.sin(a) * 1.9, z = Math.cos(a) * 1.9, X = Math.sin(q) * 1.9, Z = Math.cos(q) * 1.9;
        b.box("grain", white, x, 0.1, z, 0.12, 2.3, 0.12); W.solids.push({ x: gx + x, z: gz + z, hw: 0.08, hd: 0.08, turn: 0 });
        if (i < 2 || i > 5) continue;
        b.bar("grain", white, x, 0.95, z, X, 0.95, Z, 0.08, 0.07); for (let k = 1; k < 7; k++) b.box("grain", white, x + ((X - x) * k) / 7, 0.14, z + ((Z - z) * k) / 7, 0.04, 0.8, 0.04);
        W.solids.push({ x: gx + (x + X) / 2, z: gz + (z + Z) / 2, hw: Math.hypot(X - x, Z - z) / 2, hd: 0.06, turn: Math.atan2(z - Z, X - x) });
      }
      W.cover("pavilion", [gx - 2, gz - 2, gx + 2, gz + 2], 3.6, (g) => g.lathe("sheet", hex, [[2.35, 2.35], [1.3, 2.95], [0.12, 3.6], [0, 3.6]], 0, 0, 0, 8, 0, 0.39).lathe("grain", white, [[2.2, 2.2], [2.36, 2.36]], 0, 0, 0, 8, 0, 0.39).ball("*metal", 0xc89a3c, 0, 3.72, 0, 0.13));
    },
    // Flames that never stand still: red, in it orange, in it yellow.
    flame(X, Y, Z) {
      const g = new T.Group();
      for (let i = 0; i < 3; i++) { const f = new Batch(); for (let k = 0; k < 2; k++) f.lathe("!plain", [0xd8380a, 0xee7412, 0xf8b848][i], [[0.001, 0], [0.12 - i * 0.034, 0.08], [0.1 - i * 0.03, 0.18], [0.04 - i * 0.01, 0.36 - i * 0.08], [0, 0.52 - i * 0.13]], (k - 0.5) * 0.24, 0, k * 0.05 + i * 0.03, 7); g.add(f.mesh()); }
      W.own(g, X, Y - 0.12, Z);
      movers.push((t) => g.children.forEach((m, i) => { m.scale.set(1 + Math.sin(t * 9 + i) * 0.12, 1 + Math.sin(t * 13 + i * 2) * 0.22, 1); m.rotation.y = Math.sin(t * 3 + i) * 0.3; }));
      return g;
    },
    fire(b, x, y, z) {
      const [X, Z] = W.world(x, z), Y = b.Y + y;
      W.flame(X, Y, Z);
      W.lamp(X, Y - b.base + 0.7, Z + 0.7, 0xff9040, 13, 7, 0.35);
    },
    pool(x, z, r, y, hex) { const [X, Z] = W.world(x, z); water(W, X, Z, () => r, batch.Y + y, hex); },
    // A thing that moves by itself.
    own(draw, x, y, z, turn = 0) {
      const g = draw.isObject3D ? draw : (() => { const b = new Batch(); b.at(0, 0); draw(b); return b.mesh(); })();
      g.position.set(x, y, z);
      g.rotation.y = turn;
      (W.l < 0 ? deep : root).add(g);
      if (W.l || W.level?.apart) { W.level.own.push(g); g.visible = W.level.shown; }
      return g;
    },
    // ---------- doors and rooms ----------
    // While the place is being built nothing is put on a shelf yet: first deal() has to know what lies where, then all open rooms are shown.
    openRoom(R, now) { if (R.open) return; R.open = true; R.sink = now ? 1 : 0; if (W.dealt) show(W, R); grid2.look(R); R.next.forEach((q) => W.openRoom(q, now)); },
    openDoor(d, side = 1, now) {
      Object.assign(d, { free: true, lock: null, still: false, to: d.side ? -d.side : side });
      if (now) d.now = d.roll ? 0.96 : d.slide ? 1 : d.to * (d.wide || 1.5) * 0.99;
      if (d.guard) { d.guard.removeFromParent(); dispose(d.guard); d.guard = null; }
      for (const R of [d.a, d.b]) if (R) W.openRoom(R, now);
      W.changed?.(d.x, d.z, d.l);
    },
    bush: (x, z, o = {}) => { bush(batch, x, z, o); if (o.solid) W.solids.push({ x, z, hw: 0.3, hd: 0.3, turn: 0, thin: true }); },
    hedge: (x1, z1, x2, z2, o = {}) => { hedge(batch, x1, z1, x2, z2, o); W.solids.push({ x: (x1 + x2) / 2, z: (z1 + z2) / 2, hw: Math.hypot(x2 - x1, z2 - z1) / 2, hd: (o.w || 0.6) / 2, turn: Math.atan2(z1 - z2, x2 - x1), tall: (o.h || 0.9) > 1.3, h: o.h || 0.9, thin: !((o.h || 0.9) > 1.3) }); },
    fence: (...a) => fence(W, ...a),
    house: (o) => house(W, o),
    water: (x, z, shape, y, hex) => water(W, x, z, shape, y, hex),
  };

  W.lamps = lamps;
  W.solids = storeyed(W);
  W.floors = storeyed(W);
  if (draw) { draw(W); batch.build(root, deep); return { root, W }; }
  const paint = brush(half);
  plan.build(W, paint);
  pair(W.seats, W.tops);
  grade(W, "tier");
  for (const d of W.doors) if (d.lock && d.lock !== "yard") bolt(W, d);
  const free = grid(W);
  W.hits = free;
  turnAway(W.seats, free.parted);
  const { ground, turf } = land(W, plan, paint, mood, free);
  const built = batch.build(root, deep), sheets = new Map();
  for (const side of [root, deep]) for (const m of side.children) if (m.userData.square) sheets.set(m.userData.square.slice(2) + "|" + m.userData.type, m);
  W.groups = built.groups;
  for (const [name, list] of built.groups) if (name.startsWith("lvl:")) for (const m of list) m.visible = false;
  junk.push(ground, turf);
  leaves(W, plan);
  // Rain, snow, fog between the trees and the smoke of whatever burns, see weather.js.
  if (plan.sky) weather(W, plan);
  // A fixed number of lights: another count would make every material compile again.
  const pool = Array.from({ length: LIGHTS }, () => { const l = new T.PointLight(0xffffff, 0, 9, 1.7); scene.add(l); return { l, lamp: null, k: 0 }; });
  let look = 0;
  function shine(t, dt, hero) {
    if ((look -= dt) < 0) {
      look = 0.25;
      const L = hero.l || 0, near = W.hush ? [] : lamps.filter((q) => (!q.live || q.R?.lit) && (plan.single ? q.l === L : L < 0 ? q.l === L : q.l === 0 || (q.l > 0 && q.l <= L && q.tower === W.inside?.tower)) && (!q.R || q.R.open)).map((q) => [Math.hypot(q.x - hero.x, q.z - hero.z), q]).filter(([d]) => d < 30).sort((a, b) => a[0] - b[0]).slice(0, LIGHTS).map((q) => q[1]);
      for (const p of pool) p.on = near.includes(p.lamp);
      for (const q of near) if (!pool.some((p) => p.lamp === q)) { const p = pool.find((v) => !v.on && v.k <= 0.02); if (p) { Object.assign(p, { lamp: q, on: true }); p.l.color.copy(q.hex); p.l.distance = q.far; p.l.position.set(q.x, q.y, q.z); } }
    }
    for (const p of pool) {
      p.k = Math.max(0, Math.min(1, p.k + (p.on ? dt : -dt) * 4));
      const q = p.lamp, f = q?.flicker || 0;
      // A fire that burns up reaches farther.
      if (q && p.l.distance !== q.far) p.l.distance = q.far;
      p.l.intensity = q ? p.k * q.power * (q.live ? grid2.stutter(q.R) : 1) * (1 - f / 2 + f * (0.5 * Math.sin(t * 11) + 0.3 * Math.sin(t * 17.3) + 0.2 * Math.sin(t * 5.1))) : 0;
    }
  }

  const rim = new T.MeshBasicMaterial({ color: 0x3fd44a, transparent: true, opacity: 0.2, depthWrite: false });
  for (const [x, z, w, d] of [[0, -E - 8, E * 2 + 32, 16], [0, E + 8, E * 2 + 32, 16], [-E - 8, 0, 16, E * 2], [E + 8, 0, 16, E * 2]]) {
    const p = new T.Mesh(new T.PlaneGeometry(w, d), rim);
    p.rotation.x = -P / 2;
    p.position.set(x, 0.03, z);
    root.add(p);
    (W.rim ??= []).push(p);
  }
  junk.push({ material: rim });

  // Locks that were broken before stay broken for a while, doors opened on this trip stay open, and
  // nobody stands in the dark.
  const memory = (state.places[zone] ??= {}), charts = {};
  forget(memory, state.time);
  // Doors somebody has shut behind herself stay shut, whatever he has broken open there before.
  const shut = plan.shut?.(state) || [], free1 = new Map(plan.free?.(state) || []);
  // So do those somebody knocks at from inside, until they are opened on this trip, see knocker.js. A bare door has a bolt then.
  // Whether there is a wagon or a trailer in this wood is known only now that it stands there.
  const marks = W.marks || [], taps = new Map(knocks(marks).map((K) => { const box = !ROOMS[K.id] && boxOf(marks, K.id); return [box ? doorAt(W.doors, box)?.id : ROOMS[K.id]?.door, K]; }));
  for (const d of W.doors) if (shut.includes(d.id)) Object.assign(d, { was: d.lock, lock: "held" });
  for (const d of W.doors) if (taps.has(d.id)) { const K = taps.get(d.id); if (K.open) W.openDoor(d, K.open, true); else Object.assign(d, { was: d.lock, lock: K.lock }); } else if (free1.has(d.id)) W.openDoor(d, free1.get(d.id), true); else if (d.lock !== "held" && (memory.cut?.[d.id] || state.open?.[d.id])) W.openDoor(d, state.open?.[d.id] || 1, true);
  grade(W, "sealed");
  for (const f of W.finds) recall(W, f);
  deal(W);
  W.dealt = true;
  const home = !arrive && state.zone === zone && W.roomAt(state.x, state.z, state.l || 0);
  // Who comes from elsewhere starts at the entrance. So does a save of an earlier version that stands
  // behind a lock that was not there. At home the game says where he steps in.
  if ((arrive && zone) || home?.sealed) { [state.x, state.z] = plan.start; state.l = 0; } else if (home) W.openRoom(home, true);
  // lazy: so many rooms stand open that their goods come one room after the other, the nearest first.
  const queue = W.rooms.filter((q) => q.bare || q.open), late = plan.lazy ? queue.splice(0) : [];
  for (const R of [null, ...queue]) show(W, R);
  let dusk = 1, wait = 0;
  function goods(hero) {
    if (!late.length || (wait = (wait + 1) % 3)) return;
    const far = (R) => (R.l === (hero.l || 0) ? 0 : 100) + Math.hypot(Math.max(R.r[0] - hero.x, 0, hero.x - R.r[2]), Math.max(R.r[1] - hero.z, 0, hero.z - R.r[3])), i = late.reduce((a, R, k) => (far(R) < far(late[a]) ? k : a), 0);
    if (far(late[i]) < 20) show(W, late.splice(i, 1)[0]);
  }

  return {
    W, edge: E, start: plan.start, faces: built.faces, solids: W.solids, near: free.near, floor: floorAt, root, deep, spawns: W.spawns, nodes: W.nodes, finds: W.finds, deal: W.deal, doors: W.doors, stairs: W.stairs, roomAt: W.roomAt,
    chart: (l = 0) => (charts[l] ??= chart(W, paint, l)),
    hits: free.hits,
    inHouse: (x, z, l = 0) => !!W.roomAt(x, z, l),
    // How bright it is under the ground where he stands, and how far his torch shines there.
    gloom: (o) => (plan.gloom ? grid2.gloom(W.roomAt(o.x, o.z, o.l || 0)) : 0.95), torch: plan.torch || null, plan,
    // How much of the sky gets to him under a roof, and whether o on storey l can be seen from the storey L.
    get dusk() { return dusk; }, seen: (l, L, o) => (plan.single ? l === L || !!plan.sees?.(l, L, o) : L < 0 ? l === L : l >= 0 && l <= L), power: (...a) => grid2.power(W, ...a), grid: grid2,
    hard(x, z, l = 0) {
      if (W.stairs.some((f) => (l === f.a || l === f.b) && f.look === "grain" && f.along(x, z) !== null)) return 1;
      const f = W.floors.findLast((q) => q.l === l && x > q.box[0] && x < q.box[2] && z > q.box[1] && z < q.box[3]);
      return f ? (f.wood ? 1 : 2) : l || (plan.hard || [0, 1]).some((ch) => paint.at(x, z, ch) > 110) ? 2 : 0;
    },
    thing: free.thing, stops: free.stops, parted: free.parted,
    stairAt: (x, z, l = 0) => W.stairs.find((f) => (l === f.a || l === f.b) && f.along(x, z) !== null) || null,
    // Whoever is half way up the stairs belongs to the next storey.
    step(o) {
      const l = o.l || 0;
      for (const f of W.stairs) {
        if (l !== f.a && l !== f.b) continue;
        const t = f.along(o.x, o.z), to = t === null ? l : t > (l === f.a ? 0.55 : 0.45) ? f.b : f.a;
        if (to !== l) { o.l = to; return true; }
      }
      return false;
    },
    bike: plan.bike, carry: (f, body) => carry(W, f, body), fill: (f) => fill(W, f), redraw: (f) => redraw(W, f), remember: (f, mine) => remember(W, f, mine),
    // Things that grow here look like the rest of the place.
    model: (t, bare) => sparely(() => {
      const b = new Batch();
      b.name = "thing";
      if (t === "tree") tree(b, 0, 0, { kind: "pine", k: 0.86 });
      else if (t === "birch") tree(b, 0, 0, { kind: "birch", tone: "gold", k: 1 });
      else if (t === "oak") tree(b, 0, 0, { kind: "round", tone: "olive", k: 1.3, r: 1.4 });
      else if (t === "maple") tree(b, 0, 0, { kind: "round", tone: rand() < 0.6 ? "red" : "gold", h: 2.5, k: 1.15 });
      else if (t === "maize") { b.at(0, 0).shade(0.5, 0.5); for (let i = 0; i < 3; i++) b.plant("corn", 0xffffff, (i - 1) * 0.24, (i % 2) * 0.2, 0.9, 1.7, i * 1.1, 2, 0.4); for (const [x, y, z] of [[-0.2, 0.75, 0.18], [0.16, 0.9, 0.22], [0.02, 0.6, 0.26]]) b.rod("*plain", 0xf0c03c, x, y, z, x + 0.05, y + 0.24, z + 0.05, 0.05, 7, 0.02); }
      else if (t === "patch") { b.at(0, 0).shade(0.6, 0.6); for (let i = 0; i < 4; i++) b.tuft("vineleaf", 0xf0f4d8, Math.cos(i * 1.6) * 0.36, 0.14, Math.sin(i * 1.6) * 0.36, 0.5, 0.5, 2, 0.1); pumpkin(b, 0, 0, 0.3); }
      else if (t === "kale") { b.at(0, 0).shade(0.5, 0.5).card("cabbage", 0xffffff, 0, 0.12, 0.42, 0.9, 0.9, 0, { lean: -Math.PI / 2 + 0.1, up: 0.8 }); for (let i = 0; i < 5; i++) b.card("cabbage", 0xe8f0d8, 0, 0.1, 0, 0.62, 0.42, i * 1.26, { lean: 0.9, up: 0.7 }); b.ball("*plain", 0xc8e69c, 0, 0.3, 0, 0.21, 0.19, 0.21, 12, 8); }
      else if (t === "tuber") { b.at(0, 0).shade(0.55, 0.55).plant("tops", 0xffffff, 0, -0.06, 0.78, 0.56, rand() * 3, 3, 0.3, 0.1); for (const [x, z, r] of [[-0.24, 0.2, 0.1], [0.05, 0.3, 0.12], [0.27, 0.16, 0.09], [0.14, 0.42, 0.08], [-0.12, 0.4, 0.09]]) b.ball("*plain", [0xf0c078, 0xe2aa60, 0xf8d090][Math.floor(rand() * 3)], x, 0.12, z, r, r * 0.74, r * 0.8, 8, 6); }
      else if (t === "fruit") {
        const hex = [0xb8342a, 0xd8a83c, 0xc84a2c][Math.floor(rand() * 3)];
        tree(b, 0, 0, { h: 1.55, r: 1.15, k: 1.05, tone: rand() < 0.5 ? "green" : "olive", fruit: bare ? 0 : hex });
        if (!bare) for (let i = 0; i < 9; i++) { const a = i * 2.4, r = 0.5 + rand() * 0.9; b.ball("*plain", hex, Math.cos(a) * r, 0.06, Math.sin(a) * r, 0.066, 0.062, 0.066, 7, 5); }
      }
      else return null;
      return b.mesh();
    }),
    openDoor: W.openDoor,
    // The cars that stand here, see cars.js. take: one of them leaves the big drawing, shift: what stops others goes along.
    cars: W.cars, take(c) { for (const [k, a, b] of c.trace) { const { index: i, userData: { where } } = sheets.get(k)?.geometry || { userData: {} }; if (!i) continue; for (const [p, q] of where ? where(a, b) : [[a, b]]) { i.array.fill(0, p, q); i.addUpdateRange?.(p, q - p); } i.needsUpdate = true; } c.trace = []; }, shift: free.shift,
    onchange(fn) { W.changed = fn; },
    // Returns the doors that start to open.
    // by: everybody for whom a door opens by itself, at home.
    update(t, dt, who, by) {
      U.wind.value = t;
      U.focus.value.forEach((v, i) => { const p = who[i]; if (p) v.set(p.x, 0.95 + (p.y || 0), p.z, i ? 1.2 : 1.75); else v.w = 0; });
      // Stairs have no door: the storey he comes to opens around him.
      const here = W.roomAt(who[0].x, who[0].z, who[0].l || 0);
      if (here && !here.open) W.openRoom(here);
      reveal(W, who, dt);
      shine(t, dt, W.heart || who[0]);
      grid2.step(t);
      if (plan.gloom) grid2.feel(here, dt);
      if (plan.dusk) { dusk += (plan.dusk(here, W) - dusk) * Math.min(1, dt * 4); goods(who[0]); }
      for (const m of (who[0].l || 0) >= 0 ? movers : stirs) m(t, dt, who[0]);
      return swing(W, who, dt, by);
    },
    clear() { junk.forEach((m) => { m.material.dispose(); m.dispose?.(); }); W.houses.forEach((h) => h.tops.forEach((q) => q.mat?.dispose())); paint.tex?.dispose(); },
  };
}

// Which corners of the big drawing were added since: all of one car.
function traces(batch) {
  const count = () => { const m = new Map(); for (const [key, q] of batch.squares) for (const type of ["solid", "tall", "cut", "decal", "glass"]) if (q[type]) m.set(key + "|" + type, q[type].i); return m; }, was = count();
  return () => [...count()].filter(([k, n]) => n > (was.get(k) || 0)).map(([k, n]) => [k, was.get(k) || 0, n]);
}

// How well a room is locked: the easiest way in decides.
function grade(W, key) {
  for (const R of W.rooms) R[key] = R.bare ? 0 : 9;
  for (let again = true; again;) {
    again = false;
    const pass = (a, b, lock) => { const t = Math.max(a ? a[key] : 0, lock); if (b && t < b[key]) { b[key] = t; again = true; } };
    // A door that opens for a card or by current is no new lock on every trip: what lay behind it stays taken like everywhere.
    for (const d of W.doors) { const k = key === "sealed" && ["blue", "red", "vault", "guard", "shutter", "guard8"].includes(d.lock) ? 0 : TIER[d.lock] || 0; pass(d.a, d.b, k); pass(d.b, d.a, k); }
    for (const R of W.rooms) for (const q of R.next) pass(R, q, 0);
    for (const f of W.stairs) { const a = W.roomAt(f.x0 + f.dx * f.run * 0.5, f.z0 + f.dz * f.run * 0.5, f.a), b = W.roomAt(f.x0 + f.dx * f.run * 0.5, f.z0 + f.dz * f.run * 0.5, f.b); if (a && b) { pass(a, b, 0); pass(b, a, 0); } else if (a || b) pass(null, a || b, 0); }
  }
  for (const R of W.rooms) if (R[key] > 2) R[key] = 0;
}

// Collisions: everything goes into two-unit squares, so a step only looks at its neighbours.
function grid(W) {
  const cells = new Map(), key = (x, z) => Math.floor(x / 2) * 512 + Math.floor(z / 2);
  const doors = W.doors.map((d) => { const along = Math.abs(Math.cos(d.turn)) > 0.5; return { x: d.x, z: d.z, hw: along ? d.w / 2 : 0.09, hd: along ? 0.09 : d.w / 2, l: d.l, door: d }; });
  const lay = (o) => {
    o.l ??= 0;
    // A post and a rail stop whoever walks, and no bullet.
    if (!o.wall && !o.door && !o.tall) o.thin ??= Math.min(o.hw, o.hd) < 0.12;
    o.c = Math.cos(o.turn || 0);
    o.s = Math.sin(o.turn || 0);
    const X = Math.abs(o.hw * o.c) + Math.abs(o.hd * o.s) + 0.66, Z = Math.abs(o.hw * o.s) + Math.abs(o.hd * o.c) + 0.66;
    for (let x = Math.floor((o.x - X) / 2); x <= Math.floor((o.x + X) / 2); x++) for (let z = Math.floor((o.z - Z) / 2); z <= Math.floor((o.z + Z) / 2); z++) { const k = x * 512 + z; (cells.get(k) || cells.set(k, []).get(k)).push(o); }
  };
  for (const o of [...W.walls.map((w) => ({ ...w, turn: 0, wall: w })), ...doors, ...W.solids]) lay(o);
  // Something was pushed to another place.
  const shift = (o, x, z, turn) => { for (const list of cells.values()) { const i = list.indexOf(o); if (i >= 0) list.splice(i, 1); } lay(Object.assign(o, { x, z, turn })); };
  const inside = (o, x, z, r) => { if (o.test) return o.test(x, z, r); const dx = x - o.x, dz = z - o.z; return Math.abs(dx * o.c - dz * o.s) < o.hw + r && Math.abs(dx * o.s + dz * o.c) < o.hd + r; };
  // The hero opens unlocked doors by himself, everybody else stops at a closed one.
  // pass: he walks through it, and nobody else does. barred: at home, as long as the dead are there: it is shut for them, see siegers.js.
  const hits = (x, z, r, who, l = 0) => { for (const o of cells.get(key(x, z)) || []) if (o.l === l && o !== who && !(o.pass && who === "hero") && !(o.door && (who === "dead" ? !o.door.barred : o.door.free || (who === "hero" && !o.door.lock))) && inside(o, x, z, r)) return o; return null; };
  // What stands between two points and blocks the view. A wall that is only being built is no cover before it is high enough.
  hits.near = (x, z, shot, l = 0) => { for (const o of cells.get(key(x, z)) || []) if (o.l === l && (o.door ? (!o.door.free || o.door.barred) && !(shot && o.door.see) : o.wall ? !(shot && (o.see || o.wall.line.top < 1.2)) : o.tall && !o.manned) && inside(o, x, z, 0)) return o; return null; };
  // What a bullet meets at this point and how high that is, see cover.js. Not what is thin: wire, cloth, a hedge, a post. Through a glass door and through bars it goes, and a window counts up to its sill.
  const met = { of: null, high: 0 };
  const stops = (x, z, l = 0) => { met.of = null; met.high = 0; for (const o of cells.get(key(x, z)) || []) { if (o.l !== l || o.thin || o.manned || (o.door && (o.door.free || o.door.see)) || !inside(o, x, z, 0)) continue; const high = o.door ? 2.1 : o.wall ? (o.see ? +o.see : o.wall.line.top) : o.h ?? (o.tall ? 1.8 : 0.9); if (high > met.high) { met.of = o; met.high = high; } } return met.of && met; };
  // What a finger points at, with its present height, and whether two points lie on different sides of a wall.
  const thing = (x, z, l = 0) => { for (const o of cells.get(key(x, z)) || []) if (o.l === l && !(o.door && o.door.free) && inside(o, x, z, 0)) return { x: o.x, z: o.z, high: o.wall ? o.wall.line.now - o.wall.house.y : o.door ? 2.1 : o.h ?? (o.tall ? 1.8 : 0.9) }; return null; };
  function parted(a, b, l = 0) {
    const d = Math.hypot(b.x - a.x, b.z - a.z), n = Math.ceil(d / 0.1);
    for (let i = 0; i <= n; i++) { const x = a.x + ((b.x - a.x) * i) / (n || 1), z = a.z + ((b.z - a.z) * i) / (n || 1); for (const o of cells.get(key(x, z)) || []) if (o.l === l && (o.wall || (o.door && !o.door.free && o.door.lock)) && inside(o, x, z, 0)) return true; }
    return false;
  }
  return Object.assign(hits, { hits, near: hits.near, thing, stops, parted, shift });
}

// Paint for the ground: red, green and blue are three surfaces on top of the soil.
function brush(half) {
  const N = 1024, k = N / (half * 2), c = document.createElement("canvas"), x = c.getContext("2d", { willReadFrequently: true });
  c.width = c.height = N;
  x.fillStyle = "#000";
  x.fillRect(0, 0, N, N);
  const px = (v) => (v + half) * k, tone = (ch, a) => "rgba(" + [0, 1, 2].map((i) => (i === ch ? 255 : 0)).join() + "," + a + ")";
  x.lineCap = x.lineJoin = "round";
  let data = null;
  const draw = (f) => { data = null; x.globalCompositeOperation = "lighter"; f(); };
  const cuts = [];
  const api = {
    canvas: c, N, k, px,
    // Where the ground is open: a brook, a trench. It is cut out when all the paint is on, see land().
    cuts, cut(pts) { cuts.push(pts); },
    dig() { if (!cuts.length) return; data = null; x.globalCompositeOperation = "destination-out"; x.fillStyle = "#000"; for (const pts of cuts) { x.beginPath(); pts.forEach((p, i) => x[i ? "lineTo" : "moveTo"](px(p[0]), px(p[1]))); x.fill(); } },
    // A line through points with soft shoulders.
    road(ch, pts, w, soft = 1) { draw(() => { for (let i = 0; i < 5; i++) { x.strokeStyle = tone(ch, 0.26); x.lineWidth = (w + (soft * (4 - i)) / 2) * k; x.beginPath(); pts.forEach((p, j) => (j && j < pts.length - 1 ? x.quadraticCurveTo(px(p[0]), px(p[1]), px((p[0] + pts[j + 1][0]) / 2), px((p[1] + pts[j + 1][1]) / 2)) : x[j ? "lineTo" : "moveTo"](px(p[0]), px(p[1])))); x.stroke(); } }); },
    area(ch, x0, z0, x1, z1, a = 1) { draw(() => { x.fillStyle = tone(ch, a); x.fillRect(px(x0), px(z0), (x1 - x0) * k, (z1 - z0) * k); }); },
    blob(ch, X, Z, r, a = 1) { draw(() => { for (let i = 0; i < 13; i++) { const t = i * 0.55 + rand(), d = i ? r * (0.45 + rand() * 0.36) : 0, q = r * (i ? 0.3 + rand() * 0.3 : 0.72) * k, cx = px(X + Math.cos(t) * d), cz = px(Z + Math.sin(t) * d), g = x.createRadialGradient(cx, cz, 0, cx, cz, q); g.addColorStop(0, tone(ch, 0.75 * a)); g.addColorStop(0.55, tone(ch, 0.45 * a)); g.addColorStop(1, tone(ch, 0)); x.fillStyle = g; x.fillRect(cx - q, cz - q, q * 2, q * 2); } }); },
    disc(ch, X, Z, r, a = 1) { draw(() => { x.fillStyle = tone(ch, a); x.beginPath(); x.arc(px(X), px(Z), r * k, 0, 7); x.fill(); }); },
    // Takes all paint away again.
    wipe(x0, z0, x1, z1) { data = null; x.globalCompositeOperation = "source-over"; x.fillStyle = "#000"; x.fillRect(px(x0), px(z0), (x1 - x0) * k, (z1 - z0) * k); },
    at(X, Z, ch) { data ??= x.getImageData(0, 0, N, N).data; const u = Math.floor(px(X)), v = Math.floor(px(Z)); return u < 0 || v < 0 || u >= N || v >= N ? 0 : data[(v * N + u) * 4 + ch]; },
  };
  return api;
}

function land(W, plan, paint, mood, hits) {
  paint.dig();
  const H = W.half, tex = (paint.tex = new T.CanvasTexture(paint.canvas)), P3 = plan.paint.map(([n, hex, k]) => ({ ...tileOf(n), hex: new T.Color(hex), k }));
  tex.flipY = false;
  tex.anisotropy = 4;
  const earth = (o) => { const mat = new T.MeshStandardMaterial({ map: soil, roughness: 1, ...o });
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { pits: { value: Array.from({ length: 4 }, (_, i) => new T.Vector4(...(W.pits[i] || [0, 0, 0, 0]))) }, tilesMap: U.tilesMap, air: U.air, maskMap: { value: tex }, grass: { value: new T.Color(mood.grass) }, wet: { value: plan.wet || 0 }, tones: { value: P3.map((p) => p.hex) }, sizes: { value: P3.map((p) => new T.Vector3(p.layer, p.size * (p.k || 1), 0)) } });
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec2 vGround;").replace("#include <uv_vertex>", "#include <uv_vertex>\nvGround = position.xy * vec2(1., -1.);");
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", `#include <common>
      precision highp sampler2DArray; uniform vec4 pits[4]; uniform sampler2DArray tilesMap; uniform sampler2D maskMap; uniform vec3 grass, air, tones[3], sizes[3]; uniform float wet; varying vec2 vGround; float pud;
      float dots(vec2 p) { p = fract(p * vec2(.1031, .1127)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.y * 17.); }
      float soft(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(dots(i), dots(i + vec2(1, 0)), f.x), mix(dots(i + vec2(0, 1)), dots(i + 1.), f.x), f.y); }
      vec3 layer(int i) { return texture(tilesMap, vec3(vGround / sizes[i].y, sizes[i].x)).rgb * tones[i]; }`)
      .replace("#include <map_fragment>", `
      // The ground is open where stairs lead down.
      for (int i = 0; i < 4; i++) if (vGround.x > pits[i].x && vGround.x < pits[i].z && vGround.y > pits[i].y && vGround.y < pits[i].w) discard;
      vec3 a = texture2D(map, vGround / 7.).rgb, b = texture2D(map, vGround.yx / 17. + .37).rgb, g = mix(a, b, .42);
      g = mix(vec3(dot(g, vec3(.33))), g, 1.25);
      vec4 paint = texture2D(maskMap, (vGround + ${H.toFixed(1)}) / ${(H * 2).toFixed(1)});
      if (paint.a < .5) discard;
      vec3 m = paint.rgb;
      float n = (g.g - .13) * 1.6, big = soft(vGround * .16) * .6 + soft(vGround * .47) * .4;
      vec3 col = g * grass * (1.18 + big * .62);
      col = mix(col, layer(2) * (.74 + big * .5), smoothstep(.3, .62, m.b + n + (big - .5) * .22));
      col = mix(col, layer(1) * (.8 + big * .38), smoothstep(.4, .6, m.g + n * .5));
      col = mix(col, layer(0) * (.8 + big * .4), smoothstep(.42, .58, m.r + n * .35));
      pud = wet * smoothstep(.56, .64, soft(vGround * .32 + 7.) * .75 + soft(vGround * 1.1) * .25) * smoothstep(.5, .9, max(m.r, m.g * .9));
      diffuseColor.rgb *= mix(col, col * .34, pud);`)
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = mix(roughness, .08, pud);")
      .replace("#include <emissivemap_fragment>", "totalEmissiveRadiance += air * pud * .11;");
  };
  mat.customProgramCacheKey = () => "land" + H;
  return mat; };
  const mat = earth(), ground = new T.Mesh(new T.PlaneGeometry(H * 2, H * 2), mat);
  ground.rotation.x = -P / 2;
  ground.receiveShadow = true;
  W.root.add(ground);
  // A hill is made of the same soil, and grass grows on it as well. It vanishes together with the roof below it.
  const lift = plan.mound?.high || (() => 0);
  if (plan.mound) {
    const hill = new T.Mesh(plan.mound.shape(), mat), roof = W.houses.find((h) => h.id === plan.mound.over)?.tops[0];
    let soft = null;
    hill.rotation.x = -P / 2;
    hill.receiveShadow = hill.castShadow = true;
    W.root.add(hill);
    W.movers.push(() => { const v = roof?.shown ?? 1; hill.visible = v > 0.02; hill.castShadow = v > 0.5; hill.material = v < 1 ? (soft ??= earth({ transparent: true })) : mat; hill.material.opacity = v; if (W.lawn) W.lawn.visible = v > 0.6; });
    W.junk.push({ material: { dispose() { hill.geometry.dispose(); soft?.dispose(); } } });
  }

  // Blades of grass in one draw call, tufts and flowers between them.
  const open = (x, z, r = 0.1) => !(paint.cuts.length && paint.at(x, z, 3) < 200) && paint.at(x, z, 0) < 70 && paint.at(x, z, 1) < 70 && paint.at(x, z, 2) < 95 && !hits(x, z, r) && !W.pits.some((q) => x > q[0] - 0.05 && x < q[2] + 0.05 && z > q[1] - 0.05 && z < q[3] + 0.05) && !W.floors.some((f) => x > f.box[0] - 0.1 && x < f.box[2] + 0.1 && z > f.box[1] - 0.1 && z < f.box[3] + 0.1) && !plan.bare?.(x, z);
  // Where people have sat and lain nothing grows, see tread() in layout.js. All the rest stands where it always stood.
  const trod = (x, z) => W.trod.some((q) => Math.hypot(x - q.x, z - q.z) < q.r), none = new T.Matrix4().makeScale(0, 0, 0);
  const blade = leaf(), grassMat = new T.MeshStandardMaterial({ side: T.DoubleSide, roughness: 1 });
  // Every blade leans its own way and stays like that: the air is calm.
  grassMat.onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\ntransformed.x += position.y * position.y * .16 * sin(instanceMatrix[3].x * .5 + instanceMatrix[3].z * .3);"); };
  const total = plan.turf, turf = new T.InstancedMesh(blade, grassMat, total), high = [], m4 = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), col = new T.Color(), R = W.edge + 5;
  let used = 0;
  for (let i = 0, cx = 0, cz = 0; i < total * 1.6 && used < total; i++) {
    if (i % 7 === 0) { cx = rand() * R * 2 - R; cz = rand() * R * 2 - R; }
    const x = cx + rand() * 0.5 - 0.25, z = cz + rand() * 0.5 - 0.25;
    const up = lift(x, z);
    if (up > 0.02 ? up < 0 : !open(x, z, 0)) continue;
    m4.compose(new T.Vector3(x, Math.max(0, up), z), q.setFromEuler(e.set(-rand() * 0.3, rand() * 6.3, 0, "YXZ")), new T.Vector3(1, 0.16 + rand() * 0.3, 1));
    col.setHex(mood.grass).multiply(new T.Color((plan.blades || [0x8a9452, 0x6f7f42, 0xa89a58, 0x5d7340])[i % 4])).multiplyScalar(1.15);
    if (up > 0.02) { high.push([m4.clone(), col.clone()]); continue; }
    turf.setMatrixAt(used, trod(x, z) ? none : m4);
    turf.setColorAt(used++, col);
  }
  turf.count = used;
  turf.receiveShadow = true;
  turf.frustumCulled = false;
  W.root.add(nearby(turf));
  if (high.length) {
    const lawn = (W.lawn = new T.InstancedMesh(blade, grassMat, high.length));
    high.forEach(([m, c], i) => { lawn.setMatrixAt(i, m); lawn.setColorAt(i, c); });
    lawn.receiveShadow = true;
    lawn.frustumCulled = false;
    W.root.add(lawn);
    W.junk.push(lawn);
  }
  const b = W.batch;
  for (let i = 0; i < plan.tufts; i++) {
    const x = rand() * R * 2 - R, z = rand() * R * 2 - R, [name, hex, w, h] = plan.herbs[Math.floor(rand() ** 1.5 * plan.herbs.length)];
    if (!open(x, z, 0.12)) continue;
    const tuft = () => b.at(x, z).on({ vary: 0.2 }, () => b.plant(name, hex, 0, 0, w * (0.8 + rand() * 0.5), h * (0.8 + rand() * 0.5), rand() * 3, 2, 0.4));
    if (trod(x, z)) b.unseen(tuft); else tuft();
  }
  for (let i = 0; i < (plan.litter || 0); i++) { const x = rand() * W.edge * 2 - W.edge, z = rand() * W.edge * 2 - W.edge, w = 1.3 + rand() * 1.2; if (!hits(x, z, 0.4)) b.at(x, z, 0, W.floors.find((f) => !f.inside && x > f.box[0] + 0.5 && x < f.box[2] - 0.5 && z > f.box[1] + 0.5 && z < f.box[3] - 0.5)?.y || 0).mark(rand() < 0.5 ? "leavesA" : "leavesB", 0xffffff, 0, 0, w, w, rand() * 6, 0.95); }
  return { ground, turf };
}

function water(W, x, z, shape, y, hex) {
  const n = 40, rings = [0, 0.4, 0.7, 0.86, 0.94, 1], pos = [], shore = [], deep = [], idx = [], c = new T.Color(hex);
  rings.forEach((k, i) => { for (let j = 0; j <= n; j++) { const a = (j / n) * 6.28319, r = shape(a) * k; pos.push(Math.cos(a) * r, 0, Math.sin(a) * r); shore.push(k); deep.push(c.r, c.g, c.b); if (i && j < n) { const p = i * (n + 1) + j, o = p - n - 1; idx.push(o, p + 1, p, o, o + 1, p + 1); } } });
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  g.setAttribute("shore", new T.Float32BufferAttribute(shore, 1));
  g.setAttribute("deep", new T.Float32BufferAttribute(deep, 3));
  g.setAttribute("normal", new T.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  g.setIndex(idx);
  const m = new T.Mesh(g, waterMat);
  m.position.set(x, y, z);
  m.receiveShadow = true;
  m.renderOrder = 2;
  W.root.add(m);
  return m;
}

// Now and then a leaf comes down around the hero. The air is calm: it sinks where it is and only rocks a little.
function leaves(W, plan) {
  const n = Math.ceil((plan.drift?.n ?? 26) / 2), tones = plan.drift?.tones || [0xd8942e, 0xc8702a, 0xb8502a, 0xe0b048], g = new T.PlaneGeometry(0.13, 0.09), m = new T.InstancedMesh(g, new T.MeshStandardMaterial({ side: T.DoubleSide, roughness: 1 }), n), list = [], M = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), v = new T.Vector3(), one = new T.Vector3(1, 1, 1), c = new T.Color();
  for (let i = 0; i < n; i++) { list.push({ x: rand() * 24, y: rand() * 6, z: rand() * 20, a: rand() * 6, v: 0.5 + rand() * 0.5 }); m.setColorAt(i, c.setHex(tones[i % tones.length])); }
  m.frustumCulled = false;
  m.userData.falls = true;
  W.root.add(m);
  W.movers.push((t, dt, hero) => {
    list.forEach((l, i) => {
      l.y -= dt * l.v * 0.5;
      l.x += dt * Math.sin(t * 0.9 + l.a) * 0.2;
      l.z += dt * Math.sin(t * 0.7 + l.a * 2) * 0.16;
      if (l.y < 0.03) l.y = 6;
      // Indoors nothing falls from the sky.
      const x = hero.x - 12 + ((((l.x - hero.x) % 24) + 24) % 24), z = hero.z - 9 + ((((l.z - hero.z) % 20) + 20) % 20), hide = W.houses.some((h) => x > h.box[0] - 0.4 && x < h.box[2] + 0.4 && z > h.box[1] - 0.4 && z < h.box[3] + 0.4);
      m.setMatrixAt(i, M.compose(v.set(x, hide ? -3 : l.y, z), q.setFromEuler(e.set(Math.sin(t * 0.8 + l.a) * 0.7, t * l.v * 0.4 + l.a, Math.sin(t * 0.6 + l.a) * 0.6)), one));
    });
    m.instanceMatrix.needsUpdate = true;
  });
}

// A drawing of the place for the round map, one for every storey.
function chart(W, paint, l) {
  const k = 5, half = W.edge + 2, c = document.createElement("canvas"), x = c.getContext("2d");
  c.width = c.height = half * 2 * k;
  const p = (v) => (v + half) * k, img = x.createImageData(c.width, c.height);
  if (!l) for (let j = 0; j < c.height; j++) for (let i = 0; i < c.width; i++) {
    const X = i / k - half, Z = j / k - half, o = (j * c.width + i) * 4, r = paint.at(X, Z, 0), g = paint.at(X, Z, 1), b = paint.at(X, Z, 2), [R, G, B, A] = r > 120 ? [150, 158, 164, 120] : g > 120 ? [186, 180, 166, 120] : b > 130 ? [176, 146, 108, 110] : [0, 0, 0, 0];
    img.data.set([R, G, B, A], o);
  }
  x.putImageData(img, 0, 0);
  for (const f of W.floors) if (!f.inside && f.l === l) { x.fillStyle = "#c8c0b070"; x.fillRect(p(f.box[0]), p(f.box[1]), (f.box[2] - f.box[0]) * k, (f.box[3] - f.box[1]) * k); }
  for (const o of W.chart) {
    if ((o.l || 0) !== l) continue;
    if (o.t === "house") {
      x.fillStyle = o.hex;
      for (const { r } of o.house.rooms) x.fillRect(p(r[0]), p(r[1]), (r[2] - r[0]) * k, (r[3] - r[1]) * k);
      x.strokeStyle = "#f0e2c8";
      x.lineWidth = 2;
      for (const w of W.walls) if (w.house === o.house && !w.see) { x.fillStyle = "#f0e2c8"; x.fillRect(p(w.x - w.hw), p(w.z - w.hd), Math.max(2, w.hw * 2 * k), Math.max(2, w.hd * 2 * k)); }
    } else { x.fillStyle = o.hex; x.beginPath(); o.pts.forEach(([a, b], i) => x[i ? "lineTo" : "moveTo"](p(a), p(b))); x.fill(); }
  }
  return { canvas: c, half };
}
