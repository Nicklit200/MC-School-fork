// Lays out each place: ground, scenery, resources and who waits there.
import * as T from "three";
import { lockOf } from "./roads.js";
import { ITEMS, LOOT, NODES, REGROW, FORT, BUILDS, LOOSE, SPOT, isTree } from "./data.js";
import { put } from "./inventory.js";
import { fillOf, isShelf } from "./stock.js";
import { calling, guest, nameOf, open, shutIn, there, waits } from "./people.js";
import { isWild } from "./atlas.js";
import { knockAt } from "./knock.js";
import { furnish } from "./knocker.js";
import { BOOTH, BOXES as CABINS, boxesIn } from "./rooms.js";
import { WRECK, lair, waiting } from "./cycle.js";
import { shape } from "./grom.js";
import { car } from "./car.js";
import { lies } from "./wheels.js";
import { LANE, crowd as gang } from "./combine.js";
import { boxes } from "./cab.js";
import { DOOR, mob, rear, within } from "./lure.js";
import { worn } from "./guns.js";
import { ways, push, pop } from "./ways.js";
import * as places from "./places.js";
import { mark, moodOf, wake } from "./wild.js";
import { mist } from "./mist.js";
import { things, tumble } from "./shelves.js";
import { dwell, whole } from "./manor.js";
import { villager } from "./homes.js";
import { PARKED, besides, covers, deskOf, park, partsOf, berthOf } from "./bay.js";
import * as hall from "./carbay.js";
import { PLAN as BIG, covers as within2, deskOf as deskIn, isBig, partsOf as wallsOf } from "./halls.js";
import { edgeOf } from "./works.js";
import { house as bighouse } from "./hallview.js";
import { palisade } from "./fence.js";
import { MEASURES, chassis } from "./chassis.js";
import { seen } from "./field.js";
import { M, soil, crackTex, tileTex, tree, scenery, houseWall, floorPiece, rand, reseed, leafFade, broadFade, barkFade, metalFade } from "./models.js";

export const SETTLE = 240;
// Where people wait to be found in a place with rules of its own, behind what, and who walks around it. Everybody else sits behind a
// locked door, see rooms.js and knocker.js.
export const WAITS = {
  // Far from every border: nobody shall think that he only has to take a step to be out. glade: middle and size of the ground before
  // it on which nothing big grows, guard: those who have smelled him.
  cell: { at: [9.3, -9.7, 0], glade: [10.4, -6.6, 2.6], guard: [["walker", 10, -7.8], ["walker", 10.8, -7.8], ["runner", 8.2, -6.8]] },
  // It is a house of the town, only its back door belongs to the scene, see town.js. lure: who stands there is told by lure.js.
  shop: { at: [DOOR.x, DOOR.z, 0], lure: true },
  // moved: where it stands once it has driven. Who comes to it is told by combine.js.
  cab: { at: [LANE.from, LANE.z, 0], moved: [LANE.from + LANE.far, LANE.z, 0], hold: true },
};
// Two of the things that «Гром» needs lie on the small maps, see grom.js, and who stands around them.
export const HEAPS = [
  { zone: 2, t: "wheelstand", piece: "bigwheel", at: [6.7, 15], rot: 0.5, guard: [["walker", 1.8, 0.6], ["heavy", 1.2, -1.6], ["walker", -0.6, 1.7]] },
  { zone: 3, t: "v8stand", piece: "v8", at: [-9.6, -13.8], rot: 0.5, guard: [["heavy", 1.7, 0.9], ["heavy", -1.6, -0.9], ["walker", 0.4, -1.7], ["runner", 2.2, -0.7]] },
];
export const EDGE = 21.5;
export const SIZE = 24;
// The pictures of the big places come when somebody first goes there. Their code comes with the game: a
// page that was open before a release would not find it any more.
export const prepare = async (zone, sharp) => { if (zone > 3 || isWild(zone)) await places.prepare(sharp); };
// Light and colour of every place.
export const MOODS = [
  { sun: 0xffb27a, power: 4.1, dir: [-12, 10.5, 6], sky: 0xb9c4e6, earth: 0x6d7566, fill: 2.5, fog: 0x1b2622, near: 21, far: 40, grass: 0x9db894, stone: 0xa79fae, crack: 0.5 },
  { sun: 0xffd49c, power: 3.6, dir: [-9, 12, 8], sky: 0xb4d8d8, earth: 0x647564, fill: 2.5, fog: 0x1d302c, near: 19, far: 37, grass: 0x8fb394, stone: 0xa8aca0, crack: 0.2 },
  { sun: 0xffc08a, power: 4.2, dir: [-12, 11, 2], sky: 0xcfc6d6, earth: 0x82705f, fill: 2.3, fog: 0x33271f, near: 20, far: 40, grass: 0xbfab90, stone: 0xb8a698, crack: 0.78 },
  { sun: 0xa9c4ff, power: 2.5, dir: [-8, 14, 7], sky: 0x93abd8, earth: 0x4a545e, fill: 2.3, fog: 0x10191f, near: 19, far: 37, grass: 0x809a92, stone: 0x8b9298, crack: 0.92 },
  { sun: 0xffc37e, power: 4.5, dir: [-10, 10.5, 7.5], sky: 0xc4d2e4, earth: 0x7a6c54, fill: 2.7, fog: 0x3a3a2c, near: 26, far: 46, grass: 0xb4b083, air: 0.9 },
  { sun: 0xffe0bc, power: 3.7, dir: [-10, 10, 7], sky: 0xb8cce4, earth: 0x68645e, fill: 2.7, fog: 0x2e363c, near: 26, far: 46, grass: 0x9aa680, air: 0.8 },
  { sun: 0xffc8a8, power: 3.5, dir: [-10, 9.5, 8], sky: 0xa8c0e4, earth: 0x5c646c, fill: 3, fog: 0x1d2a34, near: 25, far: 45, grass: 0x84a08c, air: 0.6 },
  { sun: 0xe0d8d0, power: 3, dir: [-9, 11, 7.5], sky: 0xa8b8cc, earth: 0x545a54, fill: 2.7, fog: 0x1c2428, near: 24, far: 43, grass: 0x98a080, air: 0.55 },
  { sun: 0xffb274, power: 4.2, dir: [-8.5, 10.5, 5], sky: 0xb0b8dc, earth: 0x6c625c, fill: 2.6, fog: 0x2c2a34, near: 26, far: 46, grass: 0xa89c78, air: 0.85 },
  // The woods and the deep mine have moods of their own, see wild.js.
  null, null, null,
  // The old airfield in the evening: the sun stands low, so everything throws a long shadow over the concrete.
  { sun: 0xffac68, power: 5.2, dir: [-13.5, 7.2, 4.6], sky: 0xb0bae0, earth: 0x786a5c, fill: 2.5, fog: 0x342a2c, near: 27, far: 50, grass: 0xc8b67e, air: 0.85 },
];
const RADIUS = { gnome: 0.24, flamingo: 0.24, owl: 0.28, tree: 0.36, birch: 0.3, oak: 0.5, maple: 0.4, fruit: 0.3, saw: 0.7, bike: 0.35, moto: 0.55, oldmoto: 0.8, v8stand: 0.7, wheelstand: 0.75, rock: 0.85, ore: 0.8, copper: 0.78, coal: 0.78, lead: 0.78, sulfur: 0.78, titan: 0.78, print: 0.3, friend: 0.3, furnace: 0.75, siren: 0.25, gunbench: 0.7, fire: 0.6, well: 0.95, bench: 0.7, radio: 0.6, chest: 0.45, box: 0.45, smallbox: 0.35, crate: 0.5, cache: 0.55, barrel: 0.36, table: 0.65, chair: 0.25, cabinet: 0.5, stove: 0.42, board: 0.5, lamp: 0.15, tire: 0.4, sign: 0.15, gift: 0.5 };
const BOXES = { cab: [3.5, 1.4], cell: [2.7, 1.25], ...Object.fromEntries(Object.entries(CABINS).map(([t, q]) => [t, [q.hw, q.hd]])), mine: [1.4, 1.95], hut: [1.4, 1.2], camp: [1.4, 1.2], sofa: [0.85, 0.42], container: [1.3, 2.85], ruin: [2, 0.3], truck: [0.98, 2.5], pickup: [0.9, 2.15], wardrobe: [0.88, 0.36], wall: [1, 0.15], loop: [1, 0.15], gate: [1, 0.15], steelfence: [1, 0.15], fence: [1, 0.1], ...Object.fromEntries(Object.entries(BIG).map(([t, p]) => [t, p.half])),
  // What is longer than deep, so that it matters which way it is turned.
  garage: [2.3, 1.8], carbay: hall.HALF, coop: [1.6, 1.3], moto: [0.46, 1.12], pot: [1.6, 0.9], bench: [1, 0.5], gunbench: [1, 0.5], saw: [1, 0.5], box: [0.55, 0.36], chest: [0.55, 0.36], smallbox: [0.39, 0.25], radio: [0.65, 0.42], stove: [0.46, 0.37], cabinet: [0.59, 0.32], board: [0.8, 0.12], bike: [0.3, 1] };
// Nobody runs into these, but they need their room when he puts something down.
const FLAT = { floor: [1, 1], field: [1.3, 0.9], rug: [1.15, 0.75], junk: [0.75, 0.75], stump: [0.32, 0.32], rubble: [0.95, 0.3] };
// The cars at home and in the quarry and the depot, and what they are measured by.
const CARS = { truck: "grom", pickup: "pickup" };
// Does somebody as wide as r touch a thing that is turned?
const leans = ({ x, z, turned: q }, X, Z, r) => { const dx = X - x, dz = Z - z; return Math.abs(dx * q.c - dz * q.s) < q.hw + r && Math.abs(dx * q.s + dz * q.c) < q.hd + r; };
// The collision box turns with the thing. Boxes are axis aligned: what stands askew keeps its circle, and without one
// it gets its bounding box.
function sized(o) {
  // Only the mark of a wagon or a trailer that the wood has built as a little house: its own walls stop somebody, and one can go in.
  if (CABINS[o.t] && o.door) return o;
  const b = BOXES[o.t], c = Math.abs(Math.cos(o.rot)), n = Math.abs(Math.sin(o.rot));
  if (b && !(o.r && c > 0.01 && n > 0.01)) Object.assign(o, { hw: b[0] * c + b[1] * n, hd: b[1] * c + b[0] * n });
  else delete o.hw, delete o.hd;
  // A car stands as it was pushed, and a booth, a wagon or a trailer as it fell: what stops somebody is turned with it. For everything
  // else its bounding box will do.
  if (CARS[o.t] || CABINS[o.t]) o.turned = { hw: b[0], hd: b[1], c: Math.cos(o.rot), s: Math.sin(o.rot) };
  // Into a garage one can go: only what stands in it stops somebody. desk: what his hand means in there.
  if (o.t === "cab" && o.x !== undefined) Object.assign(o, { parts: boxes(o.x, o.z), high: 3.4 });
  if (o.t === "garage" && o.x !== undefined) Object.assign(o, { parts: partsOf(o, o.built?.grade), desk: deskOf(o), high: 3.2 });
  // Over a bed everybody walks, but his hand reaches it from its edge.
  if (o.t === "field" && o.x !== undefined) { const [w, d] = FLAT.field; o.desk = { x: o.x, z: o.z, hw: w * c + d * n, hd: d * c + w * n }; }
  if (o.t === "carbay" && o.x !== undefined) Object.assign(o, { parts: hall.partsOf(o), desk: hall.deskOf(o), high: 3.4 });
  if (isBig(o.t) && o.x !== undefined) Object.assign(o, { parts: wallsOf(o), desk: deskIn(o), high: 4.2 });
  return o;
}
// The room something takes: a box, or a circle when it has only a radius.
export function footprint(t, rot = 0) {
  const { r, hw, hd } = sized({ t, rot, r: RADIUS[t] || 0 }), f = FLAT[t], side = Math.abs(Math.sin(rot)) > 0.5;
  return hw ? { hw, hd } : r ? { r } : { hw: f?.[side ? 1 : 0] ?? 0.5, hd: f?.[side ? 0 : 1] ?? 0.5 };
}

// Where a car fits near a point: the nearest place, its nose turned a little into the picture. bad: whether something is in
// the way at a spot.
export function stall([x0, z0], bad, { hw, hd } = MEASURES.grom) {
  const fits = (x, z, rot) => {
    const c = Math.cos(rot), n = Math.sin(rot), dx = x0 - x, dz = z0 - z, u = Math.abs(dx * c - dz * n), v = Math.abs(dx * n + dz * c);
    if (u < hw + 0.7 && v < hd + 0.7) return false;
    // So close that not even a post stands under it.
    for (let a = -hw - 0.2; a <= hw + 0.21; a += (hw * 2 + 0.4) / 8) for (let b = -hd - 0.25; b <= hd + 0.26; b += (hd * 2 + 0.5) / 18) if (bad(x + a * c + b * n, z + b * c - a * n)) return false;
    return true;
  };
  // It has come from the border, so it looks into the place.
  const inward = Math.atan2(-x0, -z0);
  for (let r = 2; r < 12; r += 0.5) for (const turn of [0.25, -0.25, 0.9, -0.9, Math.PI / 2, -Math.PI / 2]) for (let i = 0; i < 20; i++) {
    const a = inward + Math.PI / 2 + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * (Math.PI / 10), x = x0 + Math.sin(a) * r, z = z0 + Math.cos(a) * r;
    if (fits(x, z, inward + turn)) return { x, z, rot: inward + turn };
  }
  return { x: x0 + 2.4, z: z0, rot: inward };
}

// Whoever lives at home stands in front of his door.
export const doorstep = ({ x, z, rot = 0 }) => [x + 0.9 * Math.cos(rot) + 1.9 * Math.sin(rot), z + 1.9 * Math.cos(rot) - 0.9 * Math.sin(rot)];

export function lootFor(table) {
  const list = Array(10).fill(null);
  for (const [k, spec] of Object.entries(table)) {
    const [a, b, chance, ...left] = Array.isArray(spec) ? spec : [1, 2, spec];
    if (Math.random() < chance) put(list, 10, k, a + Math.floor(Math.random() * (b - a + 1)), worn(k, ...left));
  }
  if (!list.some(Boolean)) put(list, 10, "cloth", 1);
  return list;
}

// Soil and grass. Nothing grows beyond the green border: what cannot be reached is not shown.
function ground(root, zone, mood, patches, wind, edge) {
  const mask = document.createElement("canvas");
  mask.width = mask.height = 256;
  const c = mask.getContext("2d"), px = (v) => ((v + 35) / 70) * 256;
  c.fillStyle = "#000";
  c.fillRect(0, 0, 256, 256);
  for (const [x, z, r] of patches) for (let i = 0; i < 9; i++) {
    const a = rand() * 7, d = i ? rand() * r * 0.75 : 0, q = (r * (i ? 0.3 + rand() * 0.45 : 0.9) * 256) / 70, X = px(x + Math.cos(a) * d), Y = px(z + Math.sin(a) * d);
    const f = c.createRadialGradient(X, Y, 0, X, Y, q);
    f.addColorStop(0, "#ffffffd0");
    f.addColorStop(0.55, "#ffffff80");
    f.addColorStop(1, "#ffffff00");
    c.fillStyle = f;
    c.fillRect(X - q, Y - q, q * 2, q * 2);
  }
  const maskTex = new T.CanvasTexture(mask);
  maskTex.flipY = false;
  const mat = new T.MeshStandardMaterial({ map: soil, roughness: 1 });
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { crackMap: { value: zone === 3 ? tileTex : crackTex }, maskMap: { value: maskTex }, grass: { value: new T.Color(mood.grass) }, stone: { value: new T.Color(mood.stone) } });
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec2 vGround;").replace("#include <uv_vertex>", "#include <uv_vertex>\nvGround = position.xy * vec2(1., -1.);");
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nuniform sampler2D crackMap, maskMap; uniform vec3 grass, stone; varying vec2 vGround;")
      .replace("#include <map_fragment>", `
        vec3 a = texture2D(map, vGround / 7.).rgb, b = texture2D(map, vGround.yx / 17. + .37).rgb;
        vec3 g = mix(a, b, .42); g = mix(vec3(dot(g, vec3(.33))), g, 1.25);
        vec3 k = texture2D(crackMap, vGround / ${zone === 3 ? '11.' : '5.2'}).rgb;
        float m = texture2D(maskMap, (vGround + 35.) / 70.).r;
        m = smoothstep(.34, .6, m + (k.g - .3) * .5 - (g.g - .13) * 1.1);
        diffuseColor.rgb *= mix(g * grass * 1.5, k * stone * .95, m);`);
  };
  const floor = new T.Mesh(new T.PlaneGeometry(90, 90), mat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  root.add(floor);

  // Short grass, one draw call.
  const blade = new T.PlaneGeometry(0.05, 1, 1, 2).translate(0, 0.5, 0), bp = blade.attributes.position;
  for (let i = 0; i < bp.count; i++) { bp.setX(i, bp.getX(i) * (1 - bp.getY(i) * 0.9)); bp.setZ(i, bp.getY(i) ** 2 * 0.3); }
  const grassMat = new T.MeshStandardMaterial({ side: T.DoubleSide, roughness: 1 });
  grassMat.onBeforeCompile = (sh) => {
    sh.uniforms.wind = wind;
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nuniform float wind;").replace("#include <begin_vertex>", "#include <begin_vertex>\ntransformed.x += position.y * position.y * .22 * sin(wind * 1.6 + instanceMatrix[3].x * .5 + instanceMatrix[3].z * .3);");
  };
  const total = [5200, 6500, 2600, 2200][zone], turf = new T.InstancedMesh(blade, grassMat, total), m4 = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), col = new T.Color();
  const data = c.getImageData(0, 0, 256, 256).data;
  let used = 0;
  for (let i = 0, cx = 0, cz = 0; i < total; i++) {
    if (i % 7 === 0) { cx = rand() * 52 - 26; cz = rand() * 52 - 26; }
    const x = cx + rand() * 0.5 - 0.25, z = cz + rand() * 0.5 - 0.25;
    if (data[4 * (Math.floor(px(z)) * 256 + Math.floor(px(x)))] > 95 && rand() < 0.93) continue;
    if (!zone && x > 2.9 && x < 17.1 && z > -12.1 && z < (x < 11 ? -3.9 : -1.9)) continue;
    m4.compose(new T.Vector3(x, 0, z), q.setFromEuler(e.set(-rand() * 0.3, rand() * 6.3, 0, "YXZ")), new T.Vector3(1, 0.16 + rand() * 0.3, 1));
    turf.setMatrixAt(used, m4);
    turf.setColorAt(used++, col.setHex(mood.grass).multiply(new T.Color([0x8a9452, 0x6f7f42, 0xa89a58, 0x5d7340][i % 4])).multiplyScalar(1.15));
  }
  turf.count = used;
  turf.receiveShadow = true;
  turf.frustumCulled = false;
  root.add(turf);

  // The green rim leads to the world map.
  const rim = new T.MeshBasicMaterial({ color: 0x3fd44a, transparent: true, opacity: 0.2, depthWrite: false });
  const strips = [[0, -1], [0, 1], [-1, 0], [1, 0]].map(([x, z]) => { const p = new T.Mesh(new T.PlaneGeometry(1, 1), rim); p.rotation.x = -Math.PI / 2; root.add(p); return { p, x, z }; });
  // Where it begins. In a yard that becomes a settlement it moves outwards, see founding.js.
  const rimAt = (e) => { for (const { p, x, z } of strips) { p.position.set(x * (e + 8), 0.03, z * (e + 8)); p.scale.set(x ? 16 : 90, x ? e * 2 : 16, 1); } };
  rimAt(edge);
  return { rimAt, dispose() { [mat, grassMat, rim, maskTex].forEach((d) => d.dispose()); turf.dispose(); } };
}

// A wood is built anew on every trip. What there are many of in it is drawn a few times only and then used again and again, also
// in the next wood: that saves half of the time. Whatever is shared is never thrown away.
const MOULD = 4, FLAT_ONES = ["grass", "stick", "pebble"], moulds = new Map();
function cast(t, i, make) {
  const key = t + (i % MOULD);
  let g = moulds.get(key);
  if (!g) { moulds.set(key, (g = make())); g.traverse((m) => { if (m.isMesh) { m.userData.shared = true; if (FLAT_ONES.includes(t)) m.castShadow = false; } }); }
  const twin = g.clone();
  g.children.forEach((m, k) => { if (m.customDepthMaterial) twin.children[k].customDepthMaterial = m.customDepthMaterial; });
  return twin;
}
const fades = [[M.atlas, barkFade], [M.leaf, leafFade], [M.broad, broadFade], [M.metal, metalFade]];
export function createWorld(scene, s, arrive) {
  // Whoever comes into a wood that nobody has drawn yet starts where one comes in.
  if (wake(s)) arrive = true;
  const zone = s.zone, wild = isWild(zone), mood = wild ? moodOf(s) : MOODS[zone], root = new T.Group(), objects = [], walls = [], spawns = [], spots = [];
  scene.add(root);
  let next = 0, grids = {}, rooms = {};
  const plan = [], holes = [];
  let falling = [];
  let kept = null;
  const { glade, yard: ring } = (!wild && Object.entries(WAITS).find(([p]) => SPOT[p].zone === zone)?.[1]) || {};
  // In the depot a wrecked motorcycle lies between the containers and an engine stands on its pallet, in the quarry four wheels
  // lie beside the old pickup. So nothing grows there.
  const scraps = [...(zone === 3 ? [[8.3, 4.4]] : []), ...HEAPS.filter((q) => q.zone === zone && !wild).map((q) => q.at)];
  const free = (x, z, d) => !(wild && place.hits(x, z, d)) && !scraps.some((q) => Math.hypot(q[0] - x, q[1] - z) < d + 1.2) && !(d > 1.25 && [glade, ring].some((q) => q && Math.hypot(q[0] - x, q[1] - z) < q[2] + d * 0.3)) && !(kept && Math.hypot(kept[0] - x, kept[1] - z) < d + RADIUS.print) && !plan.some((o) => Math.hypot(o.x - x, o.z - z) < d + (RADIUS[o.t] || 0)) && !objects.some((o) => Math.hypot(o.x - x, o.z - z) < d + (o.wide || o.r || (o.hw ? Math.max(o.hw, o.hd) : 0))) && !walls.some((w) => Math.abs(w.x - x) < w.hw + d && Math.abs(w.z - z) < w.hd + d);
  function add(t, x, z, rot = 0, extra = {}) {
    // No two shelves carry the same things: which ones depends on the place.
    if (extra.store === "chest") extra.seed = 1 + Math.round(x * 2 + 60) * 211 + Math.round(z * 2 + 60);
    const g = extra.rig ? extra.rig.g : extra.mould !== undefined ? cast(t, extra.mould, () => place.model(t) || scenery(t, 0, extra.seed)) : extra.body || place?.model(t, extra.empty) || (isTree(t) ? tree(Math.floor(rand() * 4), t) : isBig(t) ? bighouse(t, extra.built?.grade, extra.fill) : scenery(t, extra.who ? +!!(extra.empty || extra.open) : extra.ruin || extra.fill || extra.built?.grade, extra.seed)), size = isTree(t) ? 0.86 + rand() * 0.3 : ["rock", "ore", "copper", "coal", "lead", "sulfur"].includes(t) ? 0.9 + rand() * 0.3 : 1;
    g.scale.setScalar(size);
    g.rotation.y = rot;
    g.position.set(x, extra.lift || 0, z);
    (place?.root || root).add(g);
    const o = sized({ t, g, x, z, l: 0, rot, r: RADIUS[t] || 0, size, ...extra });
    objects.push(o);
    return o;
  }
  // Whether it stands in the garage: then it goes wherever that goes, and on the lift it stands higher.
  const lodge = (t) => { const q = berthOf(s, t); return q ? { housed: true, lift: q.y } : {}; };
  // The same thing in another place or turned, with its collision box.
  function set(o, x, z, rot) {
    sized(Object.assign(o, { x, z, rot }));
    o.g.position.set(x, o.g.position.y, z);
    o.g.rotation.y = rot;
    root.add(o.g);
    if (!objects.includes(o)) objects.push(o);
    grids = {};
  }
  const scrub = (g) => { g.removeFromParent(); g.traverse((m) => m.isMesh && !m.userData.shared && m.geometry.dispose()); };
  // A broken wall of the house becomes a whole one.
  function mend(o) {
    const { x, z, along, part } = o, g = whole(s, o.brick);
    g.position.copy(o.g.position);
    g.rotation.copy(o.g.rotation);
    root.add(g);
    scrub(o.g);
    Object.assign(o, { g, whole: true });
    Object.assign(part, { x, z, see: false, hw: along ? 1 : 0.15, hd: along ? 0.15 : 1 });
    openings.splice(openings.findIndex((v) => v.x === x && v.z === z), 1);
    objects.splice(objects.indexOf(o), 1);
    grids = {};
  }
  // Resources get stable ids, so a reload does not bring them back.
  function node(t, x, z, rot = rand() * 6) {
    // Every node keeps its place in the plan, harvested or not.
    plan.push({ t, x, z, rot, id: (wild ? mark(s.wild) : zone + ":") + next++ });
  }
  function grow({ t, x, z, rot, id }, i) {
    const at = s.taken[id];
    const bare = at !== undefined && t === "fruit";
    if (at !== undefined && !bare && (zone || s.time - at < REGROW)) return;
    if (bare) { reseed(1000 + i * 77); return void add(t, x, z, rot, { id, node: NODES[t], seed: 1000 + i * 77, empty: true }); }
    if (place && t !== "crate") { reseed(1000 + i * 77); return void add(t, x, z, rot, { id, node: NODES[t], seed: 1000 + i * 77, ...(wild ? { mould: i } : {}) }); }
    // What he rides stands today here and tomorrow there: before it only its own ground stays free.
    if (!zone && [...s.built, ...s.ruins, ...objects.filter((o) => s.spots[o.spot])].some((b) => (PARKED.includes(b.t) ? besides(b, x, z) < 0.5 : Math.hypot(b.x - x, b.z - z) < 1.5))) return;
    // Nothing grows into a car.
    if (!zone && objects.some((o) => o.turned && leans(o, x, z, 0.6))) return;
    if (!zone && Object.values(s.folk).some((h) => Math.hypot(h.x - x, h.z - z) < 2.8)) return;
    if (!zone && s.built.some((b) => (b.t === "mine" || b.t === "coop" ? Math.hypot(b.x - x, b.z - z) < 2.6 : b.t === "field" ? Math.hypot(b.x - x, b.z - z) < (["tree", "rock"].includes(t) ? 2.1 : 1.7) : b.t === "garage" ? covers(b, { x, z }, 0.5) : b.t === "carbay" ? hall.covers(b, { x, z }, 0.5) : isBig(b.t) && within2(b, { x, z }, 0.5)))) return;
    reseed(1000 + i * 77);
    add(t, x, z, rot, { id, node: NODES[t], loot: s.rests[id] ? s.rests[id] : t === "crate" ? lootFor(zone === 11 ? LOOT.black : zone > 2 ? LOOT.depot : zone > 1 ? LOOT.army : lockOf(s, 2) ? LOOT.field : LOOT.crate) : t === "cache" ? lootFor({ chip: [1, 1, 1], bolts: [1, 3, 0.8], tape: [1, 2, 0.6], bandage: [1, 2, 0.6] }) : null });
  }
  function scatter(t, n, near, ring = 3, gap = 1.2) {
    for (let i = 0, tries = 0; i < n && tries < n * 30; tries++) {
      const x = rand() * 39 - 19.5, z = rand() * 39 - 19.5;
      if (Math.hypot(x - spots[0][0], z - spots[0][1]) < ring || (near && !near(x, z)) || (!zone && x > 2 && x < 18 && z > -13 && z < -1) || !free(x, z, gap)) continue;
      node(t, x, z);
      i++;
    }
  }
  const foe = (kind, x, z, extra) => spawns.push({ kind, x, z, id: [zone, kind, x, z].join(":"), ...extra });
  // The inner passage of the house has no wall piece of its own.
  const openings = zone ? [] : [{ x: 11, z: -7, along: false }];
  // The pictures of the house, piece by piece: a strong one looks different, see manor.js.
  const shell = [];
  const wall = (x, z, along, type, brick) => {
    const g = houseWall(type, brick);
    g.position.set(x, 0, z);
    if (!along) g.rotation.y = Math.PI / 2;
    root.add(g);
    shell.push({ g, x, z, type });
    if (type === "door" || type === "broken") openings.push({ x, z, along });
    const put2 = (dx, len) => walls.push({ see: type === "window" || type === "broken", ...(along ? { x: x + dx, z, hw: len, hd: 0.15 } : { x, z: z - dx, hw: 0.15, hd: len }) });
    if (type === "door") { put2(-0.82, 0.18); put2(0.82, 0.18); }
    // Wide enough for the ways, which keep to the middle of half metre cells: whoever wants in comes through here too.
    else if (type === "broken") { put2(-0.53, 0.47); holes.push({ t: "breach", hole: x + ":" + z, g, x, z, l: 0, rot: g.rotation.y, r: 0, size: 1, along, brick, part: walls.at(-1) }); }
    else put2(0, 1);
  };
  for (let i = 0; i < 4; i++) tree(i);
  reseed(712 + zone * 627 + (zone ? s.trips * 37 : 0));
  const patches = [];

  const place = zone > 3 || wild ? places.createPlace(zone, { root, walls, openings, mood, state: s, arrive, knocks: (marks) => knockAt(s, zone, boxesIn(marks)) }) : null;
  // The yard of a settlement is wider. It may grow while he looks at it.
  let edge = place?.edge ?? (zone ? EDGE : edgeOf(s, EDGE));
  // Whoever has not been found yet, with those who have smelled him. The empty place stays.
  for (const [p, w] of Object.entries(WAITS)) if (SPOT[p].zone === zone && !wild) {
    const k = s.cast[p];
    // As long as nobody has seen her lamp there is nobody in the shop yet. The combine stands where it has driven, if it ever has.
    const o = add(p, ...(w.moved && k && (!waits(s, k) || open(s, k)) ? w.moved : w.at), { who: k, empty: !waits(s, k) || !there(s, p) || (!!w.lure && !open(s, k) && !calling(s, p)), open: open(s, k) });
    if (w.lure) { Object.assign(o, { hw: 0, hd: 0 }); if (!o.empty) spawns.push(...(o.open ? rear() : mob()).map((q) => ({ ...q, guard: true }))); continue; }
    if (o.empty) continue;
    if (w.hold) { if (waits(s, k)) for (const q of gang(s, open(s, k))) spawns.push({ ...q, x: o.x + q.x, z: o.z + q.z, guard: true }); }
    else if (waits(s, k) && !open(s, k) && calling(s, p)) for (const [kind, x, z] of w.guard) foe(kind, x, z, { guard: true });
  }
  if (place) {
    spots.push(place.start);
    // Those who stood around the shop belong to the crowd before it now.
    spawns.push(...(zone === SPOT.shop.zone && shutIn(s) ? place.spawns.filter((q) => !within(q)) : place.spawns));
    for (const q of place.nodes) node(q.t, q.x, q.z);
    // The box at the path, as long as something lies in it. And what the drawing has put there as a thing of its own.
    if (place.W.gift && (!s.count["open:gift"] || s.gift.some(Boolean))) {
      // Whoever found the pistol at the farm finds nothing more.
      if (s.count["once:gate"] && !s.count["open:gift"]) s.gift.forEach((o, i) => { if (o?.k === "pistol") s.gift[i] = null; });
      add("gift", ...place.W.gift, 0.45, { store: "gift", name: "Ящик у тропы" });
    }
    // Its walls stand already, so it stops nobody itself.
    for (const q of place.W.marks || []) { const o = add(q.t, q.x, q.z, q.door.turn, { body: new T.Group(), ...q }); Object.assign(o, { r: 0, hw: 0, hd: 0 }); delete o.turned; }
    // At the gate of the farm a post points to the wheat.
    if (zone === SPOT.cab.zone) { const [x, z] = [0.05, 21.4]; add("ear", x, z, Math.atan2(z - LANE.z, LANE.from - x), { r: 0.15, leads: "cab" }); }
    // What he came on waits where he came in, with everything that lies in its box.
    const ride = waiting(s);
    if (ride && ride.t !== "truck") add(ride.t, place.start[0] + (place.bike?.[0] ?? 2), place.start[1] + (place.bike?.[1] ?? 0.6), 0.6, { built: ride, store: ride, name: BUILDS[ride.t].name });
  } else if (zone === 0) {
    spots.push([-7.2, 9.4]);
    patches.push([-9, 7, 5.5], [1.5, 0, 3.4], [14, 3, 4], [-15, -8, 3]);
    // The house: a timber room and a tiled brick workshop.
    const wood = floorPiece(8, 8), tiles = floorPiece(6, 6, true);
    wood.position.set(7, 0, -8);
    tiles.position.set(14, 0, -5);
    root.add(wood, tiles);
    shell.push({ g: wood, x: 7, z: -8 }, { g: tiles, x: 14, z: -5 });
    wall(4, -12, true, "wood"); wall(6, -12, true, "window"); wall(8, -12, true, "wood"); wall(10, -12, true, "wood");
    wall(3, -11, false, "wood"); wall(3, -9, false, "window"); wall(3, -7, false, "wood"); wall(3, -5, false, "wood");
    wall(4, -4, true, "wood"); wall(6, -4, true, "door"); wall(8, -4, true, "broken"); wall(10, -4, true, "window");
    wall(11, -11, false, "wood"); wall(11, -9, false, "wood"); wall(11, -5, false, "window");
    wall(12, -8, true, "wood", true); wall(14, -8, true, "window", true); wall(16, -8, true, "wood", true);
    wall(17, -7, false, "wood", true); wall(17, -5, false, "wood", true); wall(17, -3, false, "broken", true);
    add("rug", 6.4, -8.2);
    add("sofa", 4.6, -11.2);
    add("table", 9.3, -6.6);
    add("chair", 8.3, -6.2, 1.8);
    add("chair", 9.9, -7.6, 3.4);
    add("cabinet", 10.2, -11.5, 0, { store: "closet", name: "Шкаф для одежды", fill: s.closet.filter(Boolean).map((o) => o.k) });
    add("stove", 8.3, -11.4);
    add("chest", 3.8, -6.2, Math.PI / 2, { store: "chest", fill: fillOf(s) });
    add("board", 16.2, -7.4, -0.35);
    add("junk", 13, -7);
    add("tire", 15.8, -5.4);
    add("barrel", 12, -3.1);
    // wide: so much room was kept for it when the yard was laid out for the first time. Every tree stays where it was.
    add("truck", -11.2, 5, -0.4, { store: "truck", name: "«Гром»", wide: 2.84826, body: car(shape(s)) });
    add("well", -0.8, -7.8);
    add("fire", 1.4, 0.6);
    add("junk", 8.8, -2.6);
    add("stump", -4.5, 1.6);
    // A guaranteed trail of supplies from the wreck to the house.
    for (const [t, x, z] of [["bush", -3.4, 5.6], ["bush", -1.6, 7.6], ["bush", 1.6, -3.6], ["stick", 1.2, 3.4], ["stick", 4.4, 1.6], ["stick", -3.2, -2.2], ["stick", 9.2, 1.4], ["stick", 0.6, -12.4], ["pebble", 3.4, 3.8], ["pebble", -1.8, 2.8], ["pebble", 6.8, 2.6], ["pebble", -4.6, -5], ["pebble", 12.4, 1], ["grass", 2, -2], ["grass", -2.6, 0.4], ["grass", 5.4, -1.8], ["grass", -5.4, 4.4], ["grass", 11.6, -0.6], ["grass", -4, -9]]) node(t, x, z);
    // Only pines at home. For every other wood he has to go further.
    scatter("tree", 12, (x, z) => Math.hypot(x + 3, z) > 8, 6, 3.1);
    scatter("rock", 8, null, 6, 1.4);
    scatter("stick", 9); scatter("pebble", 9); scatter("grass", 14); scatter("bush", 6);
    if (!s.count["kill"]) foe("walker", -9, 7.4, { sleep: true });
    if (!s.count["kill:home"]) foe("walker", 7.4, -9.2, { guard: true });
  } else {
    spots.push([0, 18]);
    patches.push([0, 4, 19], [0, -10, 16], [13, 8, 9], [-13, 8, 9]);
    for (const [x, z, r] of [[-8, 10, 0], [-8, 3.6, 0], [-12, 8, 0], [8, 10, 0], [12, 4.5, 0], [8, 0, Math.PI / 2], [-13, -5, 0], [13.7, -13.6, 0], [-6, -4.5, Math.PI / 2]]) add("container", x, z, r);
    for (let i = -9; i < 10; i++) if (Math.abs(i) > 1) add("fence", i * 2, -18.5);
    // The booth of the guards: always locked, and sometimes somebody is in it.
    add("booth", ...BOOTH);
    for (const [x, z, r] of [[-3, 13, 0.7], [4, 4, -0.8], [-4, -9, 2.4], [6, -12, 0.75]]) {
      const o = add("lamp", x, z, r), l = new T.PointLight(0xffc27a, 30, 12, 1.7);
      l.position.set(x + Math.sin(r) * 0.95, 4.2, z + Math.cos(r) * 0.95);
      root.add(l);
      o.light = l;
    }
    for (const [x, z] of [[0, -15], [-10.5, 12.5], [15.5, 1], [-16, -9]]) node("cache", x, z, 0);
    for (const [x, z] of [[5.5, 12], [-15, 3], [16.8, -13.2], [2, -2]]) node("crate", x, z, rand());
    add("barrel", 5, 6.5); add("barrel", 5.8, 7); add("tire", -4.6, 7); add("junk", 3, -7); add("pickup", 15, 13, -0.4, { name: "Старый пикап", dead: true, body: chassis("car", { kind: "pickup", hex: 0xa87860, open: true, old: true }, { seed: 91, yard: true }) });
    scatter("tree", 4, (x, z) => Math.abs(x) > 15, 5, 3); scatter("pebble", 7); scatter("grass", 9); scatter("stick", 6); scatter("bush", 3);
    for (const [k, x, z] of [["walker", 0, 7], ["runner", -4.6, 1], ["bloater", 5, 1.8], ["heavy", -15, 9], ["runner", 15, -2], ["walker", 10.5, 7], ["heavy", 3.4, -4.6], ["bloater", -9.5, -9], ["runner", -14, -13]]) foe(k, x, z);
    if (!s.count["kill:boss"]) foe("boss", 0, -11.5, { guard: true });
    // Those who stand around the wreck as long as there is something to be had from it. As long as nobody has asked for it only
    // two of them.
    const near = [["walker", 8.6, 6.3], ["walker", 10.2, 5.4], ["heavy", 9.9, 3.2], ["heavy", 6.6, 5.6], ["runner", 6.8, 2.8], ["runner", 9, 2.4]];
    if (lies(s, "gastank")) for (const [k, x, z] of near.slice(0, s.count["met:mechanic"] || s.folk.mechanic ? 6 : 2)) foe(k, x, z, { guard: true });
  }
  // What he changed at the house comes after the yard is laid out, so every tree stays where it was.
  if (!zone) {
    const n = {};
    for (const o of objects) if (LOOSE[o.t]) o.spot = o.t + ((n[o.t] = (n[o.t] || 0) + 1) > 1 ? n[o.t] : "");
    for (const o of [...objects]) if (s.spots[o.spot]) set(o, ...s.spots[o.spot]);
    // And where he has pushed the car to, or the room where it stands now.
    hall.house(s);
    if (s.spots.truck) set(objects.find((o) => o.t === "truck"), ...s.spots.truck);
    for (const o of holes) { objects.push(o); if (s.mended.includes(o.hole)) mend(o); }
    for (const q of s.ruins) add("rubble", q.x, q.z, q.rot, { ruin: q });
  }
  plan.forEach(grow);
  const yard = zone ? [] : [...plan];
  // Bicycle and motorcycle stand in the garage, wherever that is now.
  if (!zone) park(s);
  if (!zone) for (const b of s.built) if (BUILDS[b.t]) add(b.t, b.x, b.z, b.rot, { built: b, ...(b.loose ? {} : lodge(b.t)), ...(b.t === "field" ? { fill: seen(b) } : {}), ...(isShelf(b) ? { store: "chest", fill: fillOf(s, b) } : { store: b.store ? b : null, name: b.store ? BUILDS[b.t].name : undefined }) });
  if (!zone) for (const [k, h] of Object.entries(s.folk)) {
    // First a tent and a heap of boards, later a house of their own.
    add(s.time - h.t > SETTLE && !h.raw ? "hut" : "camp", h.x, h.z, h.rot, { folk: k, fill: k, guest: guest(s, k) });
    add("friend", ...doorstep(h), h.rot, { folk: k, rig: villager(k), name: nameOf(s, k) });
  }
  // Now and then something with a part for a bicycle rusts away in the grass. It keeps clear of everything, harvested or not.
  const w = zone && s.cycle?.wreck?.zone === zone && s.cycle.wreck, at = w && lair(w, spots[0], free);
  if (at) add("wreck", at.x, at.z, at.rot, { r: 0.7, fill: w, empty: !!w.got, name: WRECK[w.cart] });
  if (zone === 3) { const fill = { got: !lies(s, "gastank") }; add("oldmoto", ...scraps[0], 0.9, { piece: "gastank", fill, empty: fill.got, name: "Разбитый мотоцикл" }); }
  // What the car needs lies there until he has it, and so long somebody stands around it.
  for (const q of HEAPS) if (q.zone === zone && !wild) {
    const fill = { got: !lies(s, q.piece) };
    add(q.t, ...q.at, q.rot, { piece: q.piece, fill, empty: fill.got, name: ITEMS[q.piece].name });
    if (!fill.got) for (const [k, x, z] of q.guard) foe(k, q.at[0] + x, q.at[1] + z, { guard: true });
  }
  plan.length = 0;
  // To the wood and the quarry he walks: what he rides comes along only when he has been further out on the same outing.
  if (zone && !place) { const ride = s.cycle?.out && waiting(s); if (ride && ride.t !== "truck") add(ride.t, spots[0][0] + 1.6, spots[0][1] + 0.4, 0.6, { built: ride, store: ride, name: BUILDS[ride.t].name }); }
  // Doors somebody knocks at from inside, and who or what is behind them.
  const taps = furnish({ s, zone, place, root, objects, spawns, add, start: spots[0], edge });
  const wind = { value: 0 }, land = place ? null : ground(root, zone, mood, patches, wind, edge), thin = mist(place?.root || root, edge, scene.fog?.color || new T.Color(mood.fog), wind);
  // Around a settlement stands a fence. Nobody ever touches it: it stands beyond the line where the map begins.
  let fence = !zone && s.town ? palisade(root, edge) : null;
  const blocked = (x, z, r, skip, l = 0) => objects.some((o) => o.l === l && o !== skip && !((skip === "hero" || skip?.car) && o.t === "gate") && !(skip === "any" && FORT.includes(o.t)) && (o.parts ? o.parts.some((p) => Math.abs(p.x - x) < p.hw + r && Math.abs(p.z - z) < p.hd + r) : o.turned ? leans(o, x, z, r) : o.hw ? Math.abs(o.x - x) < o.hw + r && Math.abs(o.z - z) < o.hd + r : o.r && Math.hypot(o.x - x, o.z - z) < o.r * o.size + r)) || (place ? !!place.hits(x, z, r, skip, l) : walls.some((w) => Math.abs(w.x - x) < w.hw + r && Math.abs(w.z - z) < w.hd + r));

  // What it is that stands there, or nothing: the same question, but he wants to know its name.
  const meets = (x, z, r, skip, l = 0) => objects.find((o) => o.l === l && o !== skip && (o.parts ? o.parts.some((p) => Math.abs(p.x - x) < p.hw + r && Math.abs(p.z - z) < p.hd + r) : o.turned ? leans(o, x, z, r) : o.hw ? Math.abs(o.x - x) < o.hw + r && Math.abs(o.z - z) < o.hd + r : o.r && Math.hypot(o.x - x, o.z - z) < o.r * o.size + r)) || (place ? place.hits(x, z, r, skip, l) : blocked(x, z, r, skip, l) ? { wall: true } : null);
  // The car needs more room than a bicycle: it stands as near to where he came in as it fits, with the way in left free.
  if (zone && waiting(s)?.t === "truck") {
    const q = stall(spots[0], (x, z) => blocked(x, z, 0.12) || Math.max(Math.abs(x), Math.abs(z)) > edge - 0.4);
    add("truck", q.x, q.z, q.rot, { store: "truck", name: "«Гром»", body: car(shape(s)) });
  }

  // Path grid with half-unit cells.
  const wide = () => (place || edge > EDGE ? Math.ceil(edge + 2) : SIZE);
  let half = wide(), N = half * 4;
  const cell = (v) => Math.max(0, Math.min(N - 1, Math.floor((v + half) * 2))), pos = (i) => i / 2 - half + 0.25;
  // Gates are open for the hero only, so there are two grids. A third one, "any", knows none of the walls he put up.
  const bake = (who) => {
    const grid = new Uint8Array(N * N);
    if (place) for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) grid[z * N + x] = blocked(pos(x), pos(z), 0.3, who) ? 1 : 0;
    else for (const o of [...objects, ...walls]) if ((o.hw || o.r) && !(who === "hero" && o.t === "gate") && !(who === "any" && FORT.includes(o.t))) for (const p of o.parts || [o]) stamp(grid, p);
    return grid;
  };
  // Marks the cells where nobody fits beside a thing. The same as asking blocked() for every cell, only much quicker.
  function stamp(grid, o, m = 0.3) {
    const { x, z, r, size = 1, hw, hd } = o;
    const R = hw ? 0 : r * size, w = (hw || R) + m, d = (hw ? hd : R) + m;
    for (let j = cell(z - d); j <= cell(z + d); j++) for (let i = cell(x - w); i <= cell(x + w); i++) {
      const dx = Math.abs(pos(i) - x), dz = Math.abs(pos(j) - z);
      if (o.turned ? leans(o, pos(i), pos(j), m) : R ? Math.hypot(dx, dz) < R + m : dx < w && dz < d) grid[j * N + i] = 1;
    }
  }
  // Numbers every connected area, so nobody searches for a way that is not there.
  function areas(who = "foe") {
    if (grids[who] && rooms[who]?.grid === grids[who]) return rooms[who];
    return (rooms[who] = number((grids[who] ??= bake(who))));
  }
  function number(grid) {
    const id = new Uint16Array(N * N), sizes = [0];
    for (let i = 0; i < N * N; i++) if (!grid[i] && !id[i]) {
      const n = sizes.length, todo = [i];
      id[i] = n;
      sizes[n] = 0;
      while (todo.length) {
        const c = todo.pop(), x = c % N;
        sizes[n]++;
        for (const o of [x && c - 1, x < N - 1 && c + 1, c - N, c + N]) if (o > 0 && o < N * N && !grid[o] && !id[o]) { id[o] = n; todo.push(o); }
      }
    }
    return { grid, id, sizes };
  }
  const around = (o, id) => {
    const x = cell(o.x), z = cell(o.z), own = id[z * N + x], set = new Set(own ? [own] : []);
    if (!own) for (let dz = -1; dz < 2; dz++) for (let dx = -1; dx < 2; dx++) if (id[(z + dz) * N + x + dx]) set.add(id[(z + dz) * N + x + dx]);
    return set;
  };
  function joined(a, b, who = "foe") {
    const { id } = areas(who), A = around(a, id), B = around(b, id);
    return !A.size || !B.size || [...A].some((n) => B.has(n));
  }
  // First barrier on the straight line between two points. Shots pass windows and slits.
  const TALL = ["container", ...Object.keys(CABINS), "truck", "pickup", "ruin", "well", "garage", "carbay", "cab", ...Object.keys(BIG)];
  const AFAR = { t: "storey" };
  function between(a, b, shot) {
    const floor = a.l || 0;
    if (floor !== (b.l || 0)) return AFAR;
    const l = Math.hypot(b.x - a.x, b.z - a.z), n = Math.ceil(l / 0.15), dx = (b.x - a.x) / n, dz = (b.z - a.z) / n;
    const list = objects.filter((o) => (FORT.includes(o.t) && !(shot && o.t !== "wall")) || (TALL.includes(o.t) && !o.manned)).flatMap((o) => o.parts?.filter((p) => p.tall) || o), solid = place ? [] : walls.filter((w) => !(shot && w.see));
    const inside = (o, x, z) => (o.turned ? leans(o, x, z, 0) : o.hw ? Math.abs(o.x - x) < o.hw && Math.abs(o.z - z) < o.hd : Math.hypot(o.x - x, o.z - z) < o.r);
    for (let i = 1; i < n; i++) {
      const x = a.x + dx * i, z = a.z + dz * i, hit = list.find((o) => inside(o, x, z)) || (place ? place.near(x, z, shot, floor) : solid.find((o) => inside(o, x, z)));
      if (hit) return hit;
    }
    return null;
  }
  function path(from, to, limit = 30000, who = "hero") {
    const grid = (grids[who] ??= bake(who));
    const sx = cell(from.x), sz = cell(from.z), ex = cell(to.x), ez = cell(to.z), start = sz * N + sx, end = ez * N + ex;
    if (start === end) return [];
    const g = new Float32Array(N * N).fill(1e9), back = new Int32Array(N * N).fill(-1), seen = new Uint8Array(N * N), heap = [[0, start]];
    const h = (i) => Math.hypot((i % N) - ex, Math.floor(i / N) - ez);
    let best = start, bestH = h(start);
    g[start] = 0;
    while (heap.length && limit > 0) {
      const top = pop(heap)[1];
      // One look at every cell is enough, otherwise a long way around the house uses up the limit.
      if (seen[top]) continue;
      seen[top] = 1;
      limit--;
      if (h(top) < bestH) { best = top; bestH = h(top); }
      if (top === end || bestH < 1.5) break;
      const x = top % N, z = Math.floor(top / N);
      for (let dz = -1; dz < 2; dz++) for (let dx = -1; dx < 2; dx++) {
        const nx = x + dx, nz = z + dz, n = nz * N + nx;
        if ((!dx && !dz) || nx < 0 || nz < 0 || nx >= N || nz >= N || (grid[n] && n !== end)) continue;
        // Whoever stands squeezed against a stone may leave his own cell between two corners, or he would never get away.
        if (dx && dz && !(top === start && grid[start]) && (grid[z * N + nx] || grid[nz * N + x])) continue;
        const cost = g[top] + (dx && dz ? 1.414 : 1);
        if (cost >= g[n]) continue;
        g[n] = cost;
        back[n] = top;
        push(heap, [cost + h(n), n]);
      }
    }
    const way = [];
    for (let i = best; i !== start && i >= 0; i = back[i]) way.unshift({ x: pos(i % N), z: pos(Math.floor(i / N)) });
    return way;
  }
  // In the big places every storey has its own ways, and stairs join them.
  const routes = {}, route = (l) => (routes[l] ??= ways(half, (x, z, r, who) => blocked(x, z, r, who, l), (a, b) => place.parted(a, b, l))), centre = (o) => (place ? route(o.l || 0).spot(o) : { x: pos(cell(o.x)), z: pos(cell(o.z)) });
  place?.onchange((x, z, l) => routes[l]?.forget({ x, z }));
  // The end of a flight of stairs that belongs to a storey, and the other one.
  const ends = (f, l) => { const low = { x: f.x0 - f.dx * 0.35, z: f.z0 - f.dz * 0.35, l: f.a }, top = { x: f.x1 + f.dx * 0.35, z: f.z1 + f.dz * 0.35, l: f.b }; return l === f.a ? [low, top] : [top, low]; };
  // The nearest flight of stairs that leads towards another storey, with its near and its far end.
  function flight(from, to) {
    const l = from.l || 0, next = l + Math.sign((to.l || 0) - l), all = place.stairs.filter((f) => (f.a === l && f.b === next) || (f.b === l && f.a === next)).map((f) => ends(f, l)), cost = ([near, far]) => Math.hypot(near.x - from.x, near.z - from.z) + Math.hypot(far.x - to.x, far.z - to.z);
    return all.sort((a, b) => cost(a) - cost(b))[0] || null;
  }
  const lead = (from, to) => (place && to.l !== undefined && (from.l || 0) !== (to.l || 0) ? { ...(flight(from, to)?.[0] || to), l: from.l || 0, high: 1.5 } : to);
  function wayIn(from, to, who) {
    const l = from.l || 0, stair = place.stairAt(to.x, to.z, l);
    // Somebody is on another storey: to the stairs, and over them.
    if (to.l !== undefined && to.l !== l) {
      const q = flight(from, to), on = place.stairAt(from.x, from.z, l);
      return !q ? [] : on && on.along(q[1].x - (q[1].x - q[0].x) * 0.2, q[1].z - (q[1].z - q[0].z) * 0.2) !== null ? [q[1]] : [...route(l).path(from, q[0], who), ...q];
    }
    // A step onto the stairs means to go all the way.
    if (stair && !place.stairAt(from.x, from.z, l)) { const [near, far] = ends(stair, l); return [...route(l).path(from, near, who), near, far]; }
    return route(l).path(from, to, who);
  }
  // Where the crowd has to go: one map for the storey of the hero and those the stairs lead to. The
  // caller gives it a little time in every frame until it is done.
  let turn = 0;
  function chase(hero, limit = 36) {
    const maps = {}, home = hero.l || 0;
    turn ^= 1;
    function* work() {
      maps[home] = route(home).flow(turn);
      yield* maps[home].spread([{ x: hero.x, z: hero.z, c: 0 }], limit, "foe");
      for (let again = true; again;) {
        again = false;
        const seeds = {};
        for (const f of place.stairs) for (const l of [f.a, f.b]) {
          const other = l === f.a ? f.b : f.a, [far, near] = ends(f, other);
          if (maps[other] || !maps[l]) continue;
          const c = maps[l].cost(near);
          if (c < limit) (seeds[other] ??= []).push({ x: far.x, z: far.z, c: c + f.run });
        }
        for (const [l, list] of Object.entries(seeds)) { maps[l] = route(+l).flow(turn); yield* maps[l].spread(list, limit, "foe"); again = true; }
      }
    }
    const job = work();
    return { maps, work(ms) { for (const end = performance.now() + ms; ;) { if (job.next().done) return true; if (performance.now() > end) return false; } } };
  }
  // The concrete of the garage.
  const slab = (x, z) => { const o = !zone && s.built.length && objects.find((v) => (v.t === "garage" || v.t === "carbay" || isBig(v.t)) && Math.abs(v.x - x) < v.hw && Math.abs(v.z - z) < v.hd); return !!o; };
  // Everything that has wheels, see cars.js: where it stands, what stops others at it, and what lies in its boot.
  const cars = [...(place ? place.cars : []), ...objects.filter((o) => CARS[o.t]).map((o) => ({ name: CARS[o.t], o: {}, x: o.x, z: o.z, rot: o.rot, l: 0, y: 0, thing: o, find: null }))];
  function roll(c, x, z, rot) {
    Object.assign(c, { x, z, rot });
    if (c.solid) place.shift(c.solid, x, z, rot);
    if (c.thing) sized(Object.assign(c.thing, { x, z, rot }));
  }
  const house = zone ? null : dwell(root, shell, holes, objects);
  if (s.home.grade) house?.wear();
  return {
    cars, roll,
    // The ways around a car are looked at again, where it was and where it is.
    parked(...at) { grids = {}; for (const p of at) routes[p.l || 0]?.forget(p, 3.4); },
    house, root, objects, walls, spawns, mood, wind, lodge, blocked, taps, meets, between, joined, openings, outside: () => Math.max(...areas().sizes), set, mend, path: place ? (from, to, limit, who = "hero") => wayIn(from, to, who) : path, lead, chase, ends, centre, add, free, start: spots[0], get edge() { return edge; }, place, get fence() { return fence; },
    // The yard gets a third more room: from now on for everybody, and to be seen as far as step() says. See founding.js.
    widen() {
      const from = edge;
      edge = edgeOf(s, EDGE);
      half = wide();
      N = half * 4;
      grids = {};
      fence ||= palisade(root, edge, 0);
      // u from 0 to 1: the green line and the fog go outwards.
      return (u) => { const e = from + (edge - from) * u; land.rimAt(e); thin.move(e); };
    },
    // At home things come up again while he is there, but not before his eyes.
    sprout() {
      yard.forEach((q, i) => {
        if (!(s.time - s.taken[q.id] >= REGROW) || Math.hypot(q.x - s.x, q.z - s.z) < 14) return;
        delete s.taken[q.id];
        grow(q, i);
        grids = {};
      });
    },
    // How much of the yard would be cut off if this stood there: furniture must not seal a doorway.
    lost(spot, who) {
      const { grid, sizes } = areas(who), g = grid.slice();
      for (const p of spot.parts || [spot]) stamp(g, p);
      return Math.max(...sizes) - Math.max(...number(g).sizes);
    },
    changed() { grids = {}; for (const r of Object.values(routes)) r.forget(); },
    // A new grade swaps the model, everything else stays. was: how full a shelf was before, what is new falls onto it.
    restyle(o, was) {
      // The big storehouse shows and hides what lies in it, and stays what it is.
      if (was !== undefined && o.g.userData.stock) return o.g.userData.stock(o.fill);
      // The same seed grows the same tree.
      if (o.seed) reseed(o.seed);
      const g = place?.model(o.t, o.empty) || (isBig(o.t) && bighouse(o.t, o.built?.grade, o.fill)) || scenery(o.t, o.who ? +!!(o.empty || o.open) : o.fill || o.built?.grade, o.seed);
      g.position.copy(o.g.position);
      g.rotation.copy(o.g.rotation);
      g.scale.copy(o.g.scale);
      o.g.parent.add(g);
      o.g.removeFromParent();
      o.g.traverse((m) => m.isMesh && !m.userData.shared && m.geometry.dispose());
      o.bar = o.flame = null;
      o.g = g;
      // The second bay brings a lift nobody walks through.
      if (o.parts) { sized(o); grids = {}; }
      if (was === undefined) return;
      const i = falling.findIndex((q) => q.o === o), from = Math.min(was, i < 0 ? 4 : falling.splice(i, 1)[0].from);
      if (from < o.fill) falling.push({ o, from, move: tumble(g, things(o.t, from)) });
    },
    // In every frame: true when something came to lie just now.
    settle: (dt) => falling.length > (falling = falling.filter((q) => !q.move(dt))).length,
    remove(o) {
      const i = objects.indexOf(o);
      if (i >= 0) objects.splice(i, 1);
      if (o.r || o.hw) { grids = {}; routes[o.l || 0]?.forget(o); }
    },
    fade(o, on) {
      if (o.faded === on) return;
      o.faded = on;
      o.g.traverse((m) => {
        for (const [solid, clear] of fades) if (m.isMesh && (m.material === solid || m.material === clear)) { m.material = on ? clear : solid; if (solid !== M.atlas) m.castShadow = true; }
      });
    },
    clear() {
      scene.remove(root);
      root.traverse((m) => { if (m.isMesh && !m.userData.shared) m.geometry.dispose(); });
      land?.dispose();
      fence?.dispose();
      thin();
      place?.clear();
    },
    // How high somebody stands.
    floor(x, z, l = 0) { return place ? place.floor(x, z, l) : this.inHouse(x, z) ? 0.07 : slab(x, z) ? 0.05 : 0; },
    // What the feet hear: 0 soil, 1 a floor, 2 stone or asphalt.
    // How a step sounds: 0 soft, 1 wood, 2 stone.
    hard(x, z, l = 0) { return place ? place.hard(x, z, l) : this.inHouse(x, z, l) ? 1 : slab(x, z) ? 2 : 0; },
    inHouse: (x, z, l = 0) => place ? place.inHouse(x, z, l) : !zone && ((x > 3 && x < 11 && z > -12 && z < -4) || (x > 11 && x < 17 && z > -8 && z < -2)),
  };
}
