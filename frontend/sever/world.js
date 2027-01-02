// Lays out each place: ground, scenery, resources and who waits there.
import * as T from "three";
import { lockOf } from "./roads.js";
import { ITEMS, LOOT, NODES, REGROW, FORT, BUILDS, SPOT, isTree } from "./data.js";
import { fortHp, put } from "./inventory.js";
import { isShelf } from "./stock.js";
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
import { BOXES as OWNERS, PLACES } from "./boxes.js";
import { strongbox } from "./boxlook.js";
import { corners, haul } from "./haul.js";
import { mist } from "./mist.js";
import { solidsOf } from "./storeplan.js";
import { createMannequin } from "./mannequin.js";
import { createStoreroom } from "./storeroom.js";
import { blade as leaf, nearby } from "./lawn.js";
import { sparely } from "./spare.js";
import { createHerd } from "./herd.js";
import { seatsOf } from "./seats.js";
import { SEATS as BENCHES, SIT } from "./pot.js";
import { villager } from "./homes.js";
import { deskOf, inYard, park, partsOf, berthOf } from "./bay.js";
import { resting } from "./mounts.js";
import * as hall from "./carbay.js";
import { PLAN as BIG, deskOf as deskIn, isBig, partsOf as wallsOf } from "./halls.js";
import { machine } from "./fittings.js";
import { pumped } from "./manor.js";
import { leaves, wane } from "./estateground.js";
import { fence as palings, homeOf, stageOf, stoveAt } from "./estate.js";
import { MEASURES, chassis } from "./chassis.js";
import { seen } from "./field.js";
import { ARRIVE, AT as PLACED, CLEAR, FIRE, LAWN, LINE, PINES, STONES, TRAIL, WAKE, WELL, WRECK as CRASH, inside as within3 } from "./plot.js";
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
export const prepare = async (zone, sharp) => { if (zone > 3 || !zone || isWild(zone)) await places.prepare(sharp); };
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
const RADIUS = { gnome: 0.24, flamingo: 0.24, owl: 0.28, tree: 0.36, birch: 0.3, oak: 0.5, maple: 0.4, fruit: 0.3, saw: 0.7, bike: 0.35, moto: 0.55, oldmoto: 0.8, v8stand: 0.7, wheelstand: 0.75, rock: 0.85, ore: 0.8, copper: 0.78, coal: 0.78, lead: 0.78, sulfur: 0.78, titan: 0.78, print: 0.3, friend: 0.3, furnace: 0.75, gunbench: 0.7, fire: 0.6, well: 0.95, bench: 0.7, chest: 0.45, box: 0.45, smallbox: 0.35, crate: 0.5, cache: 0.55, barrel: 0.36, table: 0.65, chair: 0.25, stove: 0.42, board: 0.5, lamp: 0.15, tire: 0.4, sign: 0.15, gift: 0.5 };
const BOXES = { cab: [3.5, 1.4], cell: [2.7, 1.25], ...Object.fromEntries(Object.entries(CABINS).map(([t, q]) => [t, [q.hw, q.hd]])), mine: [1.4, 1.95], hut: [1.4, 1.2], camp: [1.4, 1.2], sofa: [0.85, 0.42], container: [1.3, 2.85], ruin: [2, 0.3], truck: [0.98, 2.5], pickup: [0.9, 2.15], wardrobe: [0.88, 0.36], wall: [1, 0.15], loop: [1, 0.15], gate: [1, 0.15], steelfence: [1, 0.15], fence: [1, 0.1], ...Object.fromEntries(Object.entries(BIG).map(([t, p]) => [t, p.half])),
  // What is longer than deep, so that it matters which way it is turned.
  garage: [2.3, 1.8], coop: [1.6, 1.3], moto: [0.46, 1.12], pot: [1.6, 0.8], bench: [1, 0.39], loom: [0.95, 0.72], gunbench: [1, 0.5], saw: [1, 0.5], box: [0.55, 0.36], chest: [0.55, 0.36], smallbox: [0.39, 0.25], stove: [0.46, 0.37], board: [0.8, 0.12], bike: [0.3, 1] };
// What he works at in the weaving room: the loom, the sewing machine, the great table.
const LOOMS = [[0.95, 0.72], [0.63, 0.34], [1.1, 0.58]];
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
  const own = o.built?.mod === "fence" && LINE[o.built.i], b = own ? [own.half, 0.18] : o.t === "loom" ? LOOMS[o.built?.grade || 0] : BOXES[o.t], c = Math.abs(Math.cos(o.rot)), n = Math.abs(Math.sin(o.rot));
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
  // The furnace with its bellows and its tongs: as much as one sees of it.
  if (o.t === "furnace" && o.x !== undefined) { const big = (o.built?.grade || 0) > 0, q = inYard(o, { x: -0.15, z: 0.06, hw: big ? 1.28 : 1.1, hd: big ? 0.84 : 0.74 }); Object.assign(o, { parts: [q], desk: q }); }
  if (o.t === "carbay" && o.x !== undefined) Object.assign(o, { parts: hall.partsOf(o), desk: hall.deskOf(o), high: 3.4 });
  if (isBig(o.t) && o.x !== undefined) Object.assign(o, { parts: wallsOf(o), desk: deskIn(o), high: 4.2 });
  return o;
}
// These are part of the picture of the house.
const DRAWN = ["bench", "loom", "gunbench", "saw", "furnace", "garage", "carbay"];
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
  const blade = leaf(), grassMat = new T.MeshStandardMaterial({ side: T.DoubleSide, roughness: 1 });
  // Every blade leans its own way and stays like that: the air is calm.
  grassMat.onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\ntransformed.x += position.y * position.y * .16 * sin(instanceMatrix[3].x * .5 + instanceMatrix[3].z * .3);"); };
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
  root.add(nearby(turf));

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
// Everything that stands out there is drawn with as few corners as the camera above it needs, also what is put there later: see spare.js.
export const createWorld = (...a) => sparely(() => laid(...a));
function laid(scene, s, arrive) {
  // Whoever comes into a wood that nobody has drawn yet starts where one comes in.
  if (wake(s)) arrive = true;
  const zone = s.zone, wild = isWild(zone), mood = wild ? moodOf(s) : MOODS[zone], root = new T.Group(), objects = [], walls = [], spawns = [], spots = [];
  scene.add(root);
  let next = 0, grids = {}, rooms = {};
  const plan = [];
  let kept = null;
  const { glade, yard: ring } = (!wild && Object.entries(WAITS).find(([p]) => SPOT[p].zone === zone)?.[1]) || {};
  // In the depot a wrecked motorcycle lies between the containers and an engine stands on its pallet, in the quarry four wheels
  // lie beside the old pickup. So nothing grows there.
  const scraps = [...(zone === 3 ? [[8.3, 4.4]] : []), ...HEAPS.filter((q) => q.zone === zone && !wild).map((q) => q.at)];
  const free = (x, z, d) => !(wild && place.hits(x, z, d)) && !scraps.some((q) => Math.hypot(q[0] - x, q[1] - z) < d + 1.2) && !(d > 1.25 && [glade, ring].some((q) => q && Math.hypot(q[0] - x, q[1] - z) < q[2] + d * 0.3)) && !(kept && Math.hypot(kept[0] - x, kept[1] - z) < d + RADIUS.print) && !plan.some((o) => Math.hypot(o.x - x, o.z - z) < d + (RADIUS[o.t] || 0)) && !objects.some((o) => Math.hypot(o.x - x, o.z - z) < d + (o.wide || o.r || (o.hw ? Math.max(o.hw, o.hd) : 0))) && !walls.some((w) => Math.abs(w.x - x) < w.hw + d && Math.abs(w.z - z) < w.hd + d);
  const add = (...a) => sparely(() => stand(...a));
  function stand(t, x, z, rot = 0, extra = {}) {
    const g = extra.rig ? extra.rig.g : extra.mould !== undefined ? cast(t, extra.mould, () => place.model(t) || (isTree(t) ? tree(extra.mould, t) : scenery(t, 0, extra.seed))) : extra.body || place?.model(t, extra.empty) || (isTree(t) ? tree(Math.floor(rand() * 4), t) : scenery(t, extra.who ? +!!(extra.empty || extra.open) : extra.ruin || extra.fill || (extra.built?.kit ? extra.built : extra.built?.grade), extra.seed)), size = isTree(t) ? 0.86 + rand() * 0.3 : ["rock", "ore", "copper", "coal", "lead", "sulfur"].includes(t) ? 0.9 + rand() * 0.3 : 1;
    g.scale.setScalar(size);
    g.rotation.y = rot;
    g.position.set(x, extra.lift || 0, z);
    (zone && place?.root || root).add(g);
    const o = sized({ t, g, x, z, l: 0, rot, r: RADIUS[t] || 0, size, ...extra });
    objects.push(o);
    return o;
  }
  // Whether it stands in the garage: then it goes wherever that goes, and on the lift it stands higher.
  // The bicycle leans against its wall there, see lean.js. Both of them stand on the floor of that place and not in it.
  const lodge = (t) => { const q = berthOf(s, t); return q ? { housed: true, lift: q.y + (place?.floor(q.x, q.z, 0) || 0), ...(q.leans ? { leans: q.leans, body: resting(s.built.find((b) => b.t === t)?.grade || 0, q.x - q.leans.face) } : {}) } : {}; };
  // What of the estate has a look of its own: the gates, the big machines, the shelves, the beds and the hens. All the rest is
  // drawn with the house, and here is only where it can be used.
  const looks = (b) => (b.mod === "fence" ? { r: 0, body: b.t === "gate" ? leaves(LINE[b.i], b.grade + 1) : new T.Group() } : isShelf(b) ? { body: new T.Group(), hid: true } : isBig(b.t) ? { body: machine(b.t, b.grade) } : DRAWN.includes(b.t) ? { body: Object.assign(new T.Group(), { userData: { lights() {} } }) } : {});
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
    // Nothing grows into the car.
    if (!zone && objects.some((o) => o.turned && leans(o, x, z, 0.6))) return;
    if (place && t !== "crate") { reseed(1000 + i * 77); return void add(t, x, z, rot, { id, node: NODES[t], seed: 1000 + i * 77, ...(wild ? { mould: i } : {}) }); }
    reseed(1000 + i * 77);
    // Out there every box is somebody's: it looks like it, bears his name, and holds what he had. Its front can be seen from here.
    const box = dealt.get(i);
    if (box?.kind) return void add(t, x, z, 0.62 + (rot % 1.3) - 0.65, { id, loot: s.rests[id] || box.list, box: box.kind, name: OWNERS[box.kind].name, gift: box.gift, body: strongbox(box.kind) });
    add(t, x, z, rot, { id, node: NODES[t], loot: s.rests[id] ? s.rests[id] : box ? box.list : t === "crate" ? lootFor(lockOf(s, 2) ? LOOT.field : LOOT.crate) : null });
  }
  function scatter(t, n, near, ring = 3, gap = 1.2) {
    for (let i = 0, tries = 0; i < n && tries < n * 30; tries++) {
      const x = rand() * 39 - 19.5, z = rand() * 39 - 19.5;
      if (Math.hypot(x - spots[0][0], z - spots[0][1]) < ring || (near && !near(x, z)) || (!zone && CLEAR.some((q) => within3(x, z, q, 0.6))) || !free(x, z, gap)) continue;
      node(t, x, z);
      i++;
    }
  }
  const foe = (kind, x, z, extra) => spawns.push({ kind, x, z, id: [zone, kind, x, z].join(":"), ...extra });
  const openings = [];
  for (let i = 0; i < 4; i++) tree(i);
  reseed(712 + zone * 627 + (zone ? s.trips * 37 : 0));
  const patches = [];

  const place = zone > 3 || !zone || wild ? places.createPlace(zone, { root, walls, openings, mood, state: s, arrive, knocks: (marks) => knockAt(s, zone, boxesIn(marks)) }) : null;
  // The yard of a settlement is wider. It may grow while he looks at it.
  const edge = place?.edge ?? EDGE;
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
  if (!zone) {
    spots.push([...ARRIVE]);
    // What he can use at home. Where it stands is told by the plan of the house, see plot.js; all the rest is drawn with it.
    add("stove", ...stoveAt(s.estate));
    // The storehouse is drawn by storeroom.js: here is what stops him there, and what his hand means before every part of it.
    for (const q of solidsOf(s.estate?.store)) Object.assign(add(q.main ? "chest" : "stand", q.x, q.z, 0, { store: "chest", tab: q.tab, name: q.name, sign: q.sign, body: new T.Group() }), { hw: q.hw, hd: q.hd, r: 0 });
    add("sofa", ...PLACED.sofa);
    place.W.seats.push(...seatsOf("sofa", ...PLACED.sofa, { w: 1.7 }));
    // It stands in the corner, its legs reach to the walls.
    Object.assign(add("board", ...PLACED.board, { body: new T.Group(), r: 0 }), { hw: 0.36, hd: 0.34 });
    add("truck", ...CRASH, { store: "truck", name: "«Гром»", wide: 2.84826, body: car(shape(s)) });
    // With a strong house he has a pump of his own.
    add("well", ...WELL, 0, s.home?.grade ? { fresh: true, body: pumped() } : {});
    add("fire", ...FIRE, 0);
    // A trail of supplies from the wreck to the door, and what grows around the yard.
    for (const [t, x, z] of stageOf(s.estate) > 1 ? LAWN : TRAIL) node(t, x, z);
    for (const [x, z] of PINES) node("tree", x, z);
    for (const [x, z] of STONES) node("rock", x, z);
    scatter("stick", 12); scatter("pebble", 11); scatter("grass", 16); scatter("bush", 7);
    if (!s.count["kill"]) foe("walker", WAKE[0] + 1.9, WAKE[1] - 2.6, { sleep: true });
    if (!s.count["kill:home"]) foe("walker", 3.4, -8.6, { guard: true });
  } else if (place) {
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
    if (zone === SPOT.cab.zone) { const [x, z] = [0.25, 21.3]; add("ear", x, z, Math.atan2(z - LANE.z, LANE.from - x), { r: 0.15, leads: "cab" }); }
    // What he came on waits where he came in, with everything that lies in its box.
    const ride = waiting(s);
    if (ride && ride.t !== "truck") add(ride.t, place.start[0] + (place.bike?.[0] ?? 2), place.start[1] + (place.bike?.[1] ?? 0.6), 0.6, { built: ride, store: ride, name: BUILDS[ride.t].name });
  } else {
    spots.push([0, 18]);
    patches.push([0, 4, 19], [0, -10, 16], [13, 8, 9], [-13, 8, 9]);
    for (const [x, z, r] of [[-8, 10, 0], [-8, 3.32, 0], [-12, 8, 0], [8, 10, 0], [12, 5.13, 0], [8, 0, Math.PI / 2], [-13, -5.28, 0], [13.35, -13.6, 0], [-6, -4.5, Math.PI / 2]]) add("container", x, z, r);
    for (let i = -9; i < 10; i++) if (Math.abs(i) > 1) add("fence", i * 2, -18.5);
    // The booth of the guards: always locked, and sometimes somebody is in it.
    add("booth", ...BOOTH);
    for (const [x, z, r] of [[-3, 13, 0.7], [4, 4, -0.8], [-4, -9, 2.4], [6, -12, 0.75]]) {
      const o = add("lamp", x, z, r), l = new T.PointLight(0xffc27a, 30, 12, 1.7);
      l.position.set(x + Math.sin(r) * 0.95, 4.2, z + Math.cos(r) * 0.95);
      root.add(l);
      o.light = l;
    }
    for (const [x, z] of [[0, -15], [-10.85, 12.5], [15.5, 1], [-16, -9]]) node("cache", x, z, 0);
    for (const [x, z] of [[5.2, 12], [-15, 3], [16.8, -13.2], [2, -2]]) node("crate", x, z, rand());
    add("barrel", 4.75, 6.5); add("barrel", 5.37, 6.92); add("tire", -4.6, 7); add("junk", 3, -7); add("pickup", 15, 13, -0.4, { name: "Старый пикап", dead: true, body: chassis("car", { kind: "pickup", hex: 0xa87860, open: true, old: true }, { seed: 91, yard: true }) });
    scatter("tree", 4, (x, z) => Math.abs(x) > 15, 5, 3); scatter("pebble", 7); scatter("grass", 9); scatter("stick", 6); scatter("bush", 3);
    for (const [k, x, z] of [["walker", 0, 7], ["runner", -4.6, 1], ["bloater", 5, 1.8], ["heavy", -15, 9], ["runner", 15, -2], ["walker", 10.5, 7], ["heavy", 3.4, -4.6], ["bloater", -9.5, -9], ["runner", -14, -13]]) foe(k, x, z);
    if (!s.count["kill:boss"]) foe("boss", 0, -11.5, { guard: true });
    // Those who stand around the wreck as long as there is something to be had from it. As long as nobody has asked for it only
    // two of them.
    const near = [["walker", 8.6, 6.3], ["walker", 10.2, 5.4], ["heavy", 9.9, 3.2], ["heavy", 6.6, 5.6], ["runner", 6.8, 2.8], ["runner", 9, 2.4]];
    if (lies(s, "gastank")) for (const [k, x, z] of near.slice(0, s.count["met:mechanic"] || s.folk.mechanic ? 6 : 2)) foe(k, x, z, { guard: true });
  }
  if (!zone) {
    // Where he has pushed the car to, or the room where it stands now.
    hall.house(s);
    if (s.spots.truck) set(objects.find((o) => o.t === "truck"), ...s.spots.truck);
    for (const q of s.ruins) add("rubble", q.x, q.z, q.rot, { ruin: q });
  }
  // In the big places boxes stand about outside as well, other ones every time. Some of them stand right at a wall: it is enough that they fit.
  if (PLACES[zone]?.n) for (const [x, z] of corners(s, zone, (x, z) => free(x, z, 0.5) && !place.hits(x, z, 0.5) && (arrive || Math.hypot(x - s.x, z - s.z) > 0.7))) node("crate", x, z);
  // What lies in all of them is worked out at once, see haul.js: by the number of the box in the plan.
  const dealt = new Map(), which = (t) => plan.flatMap((q, i) => (q.t === t ? [i] : []));
  let odd = new Set(place?.deal?.held.keys());
  if (zone) { const at = which("crate"), red = which("cache"), all = haul(s, zone, at.length, red.length, place?.deal); at.forEach((i, k) => dealt.set(i, all.boxes[k])); red.forEach((i, k) => dealt.set(i, { list: all.reds[k] })); odd = all.odd; }
  plan.forEach(grow);
  const yard = zone ? [] : [...plan];
  // Bicycle and motorcycle stand in the garage, wherever that is now.
  if (!zone) park(s);
  if (!zone) for (const b of s.built) if (BUILDS[b.t]) add(b.t, b.x, b.z, b.rot, { built: b, ...looks(b), ...(b.loose ? {} : lodge(b.t)), ...(b.t === "field" ? { fill: seen(b) } : {}), store: b.store ? b : null, name: b.store ? BUILDS[b.t].name : undefined });
  if (!zone) for (const o of objects) if (o.hid && isShelf(o.built)) { o.r = 0; delete o.hw; delete o.hd; delete o.parts; delete o.desk; }
  // At the common table he can sit down as well as they do, see pot.js.
  for (const o of zone ? [] : objects) if (o.t === "pot") { const c = Math.cos(o.rot), n = Math.sin(o.rot); place.W.seats.push(...BENCHES.map((q, i) => ({ t: "seat", kind: "pot", i, l: 0, x: o.x + q.x * c + q.z * n, z: o.z + q.z * c - q.x * n, y: SIT, dir: o.rot + q.face, top: 0.735, edge: 0.38 }))); }
  const store = zone ? null : createStoreroom({ s, W: place?.W, root, level: s.estate?.store || 0 }), dummy = zone ? null : createMannequin({ s, W: place?.W, root, level: s.estate?.tailor || 0 });
  if (!zone) for (const k of Object.keys(s.folk)) {
    // Everybody has a chamber in his own wing, or a sleeping bag by the fire. It is drawn with the house: here is only its place.
    const home = homeOf(s, k), [x, z, rot] = home.spot;
    add("room", x, z, rot, { folk: k, fill: k, guest: guest(s, k), home, body: new T.Group() });
    add("friend", x, z, rot, { folk: k, rig: villager(k), name: nameOf(s, k) });
  }
  // Old bicycles rust away in the grass, far from each other. They keep clear of everything, harvested or not.
  const lying = [];
  if (zone) (s.cycle?.wrecks || []).filter((w) => w.zone === zone).forEach((w, i) => {
    const at = lair(w, spots[0], (x, z, d) => free(x, z, d) && lying.every((q) => Math.hypot(q.x - x, q.z - z) > 9), i);
    if (at) { lying.push(at); add("wreck", at.x, at.z, at.rot, { r: 0.7, fill: w, empty: !!w.got && !w.wait, name: WRECK, seed: 1 + (w.seed % 1e6) }); }
  });
  // The fire in a camp he comes upon is a real one, see eventprops.js. camp: nobody keeps it burning there, sits: on that side he sits at it.
  const coals = wild && place.W.hearth;
  if (coals) add("fire", coals.x, coals.z, coals.rot, { r: 0.5, lift: coals.y, body: coals.g, camp: true, sits: coals.sits, lamp: coals.lamp, flame: coals.flame });
  if (zone === 3) { const fill = { got: !lies(s, "gastank") }; add("oldmoto", ...scraps[0], 0.9, { piece: "gastank", fill, empty: fill.got, name: "Разбитый мотоцикл" }); }
  // What the car needs lies there until he has it, and so long somebody stands around it.
  for (const q of HEAPS) if (q.zone === zone && !wild) {
    const fill = { got: !lies(s, q.piece) };
    add(q.t, ...q.at, q.rot, { piece: q.piece, fill, empty: fill.got, name: ITEMS[q.piece].name });
    if (!fill.got) for (const [k, x, z] of q.guard) foe(k, q.at[0] + x, q.at[1] + z, { guard: true });
  }
  plan.length = 0;
  // What he has come on waits where one comes in. Before he has a bicycle he walks to the wood and to the quarry.
  if (zone && !place) { const ride = s.cycle?.out && waiting(s); if (ride && ride.t !== "truck") add(ride.t, spots[0][0] + 1.6, spots[0][1] + 0.4, 0.6, { built: ride, store: ride, name: BUILDS[ride.t].name }); }
  // Doors somebody knocks at from inside, and who or what is behind them.
  const taps = furnish({ s, zone, place, root, objects, spawns, add, start: spots[0], edge, odd });
  const wind = { value: 0 }, land = place ? null : ground(root, zone, mood, patches, wind, edge), thin = mist(place?.root || root, edge, scene.fog?.color || new T.Color(mood.fog), wind);
  // The flags of a settlement wait until it is one.
  if (!zone) for (const m of place.W.groups.get("town") || []) m.visible = !!s.town;
  // How whole the fence is one sees by its height.
  const wear = (now) => { if (!zone) for (const b of palings(s)) wane(place.W, b.i, b.hp / fortHp(b, s), now); };
  if (!zone) { for (const q of s.ruins) wane(place.W, q.i, 0, true); wear(true); }
  const blocked = (x, z, r, skip, l = 0) => objects.some((o) => o.l === l && o !== skip && !((skip === "hero" || skip?.car || (skip === "dead" && o.ajar)) && o.t === "gate") && !(skip === "any" && FORT.includes(o.t)) && (o.parts ? o.parts.some((p) => Math.abs(p.x - x) < p.hw + r && Math.abs(p.z - z) < p.hd + r) : o.turned ? leans(o, x, z, r) : o.hw ? Math.abs(o.x - x) < o.hw + r && Math.abs(o.z - z) < o.hd + r : o.r && Math.hypot(o.x - x, o.z - z) < o.r * o.size + r)) || (place ? !!place.hits(x, z, r, skip, l) : walls.some((w) => Math.abs(w.x - x) < w.hw + r && Math.abs(w.z - z) < w.hd + r));

  // What it is that stands there, or nothing: the same question, but he wants to know its name.
  const meets = (x, z, r, skip, l = 0) => objects.find((o) => o.l === l && o !== skip && (o.parts ? o.parts.some((p) => Math.abs(p.x - x) < p.hw + r && Math.abs(p.z - z) < p.hd + r) : o.turned ? leans(o, x, z, r) : o.hw ? Math.abs(o.x - x) < o.hw + r && Math.abs(o.z - z) < o.hd + r : o.r && Math.hypot(o.x - x, o.z - z) < o.r * o.size + r)) || (place ? place.hits(x, z, r, skip, l) : blocked(x, z, r, skip, l) ? { wall: true } : null);
  // The car needs more room than a bicycle: it stands as near to where he came in as it fits, with the way in left free.
  if (zone && waiting(s)?.t === "truck") {
    const q = stall(spots[0], (x, z) => blocked(x, z, 0.12) || Math.max(Math.abs(x), Math.abs(z)) > edge - 0.4);
    add("truck", q.x, q.z, q.rot, { store: "truck", name: "«Гром»", body: car(shape(s)) });
  }

  // Path grid with half-unit cells.
  const wide = () => (place ? Math.ceil(edge + 2) : SIZE);
  const half = wide(), N = half * 4;
  const cell = (v) => Math.max(0, Math.min(N - 1, Math.floor((v + half) * 2))), pos = (i) => i / 2 - half + 0.25;
  // Gates are open for the hero only, so there are two grids. A third one, "any", knows none of the walls he put up, and for the dead at his
  // house, see siegers.js, a door there is a wall as long as nobody stands in it.
  // "wary" is the hero when he walks by himself: over the border he gets no further than rim() lets him, see game.js.
  const beyond = (x, z) => Math.max(Math.abs(x), Math.abs(z)) > edge + 1.15;
  const bake = (who) => {
    const grid = place ? firm(who).slice() : new Uint8Array(N * N);
    if (who === "wary") for (let i = 0; i < N * N; i++) if (beyond(pos(i % N), pos(Math.floor(i / N)))) grid[i] = 1;
    for (const o of place ? objects.filter((v) => !v.l) : [...objects, ...walls]) if ((o.hw || o.r) && !((who === "hero" || who === "wary" || (who === "dead" && o.ajar)) && o.t === "gate") && !(who === "any" && FORT.includes(o.t))) for (const p of o.parts || [o]) stamp(grid, p);
    if (who === "dead") for (const d of place?.doors || []) if (d.barred && !d.l) { const along = Math.abs(Math.cos(d.turn)) > 0.5; stamp(grid, { x: d.x, z: d.z, hw: along ? d.w / 2 : 0.09, hd: along ? 0.09 : d.w / 2 }); }
    return grid;
  };
  // Of a place the walls and everything that is drawn with it: asked cell by cell, that takes its time, so it is kept until a door
  // or a car there has changed. What comes and goes, trees, boxes, the pieces of his fence, is stamped into a copy of it.
  let solid = {};
  function firm(who) {
    const k = ["hero", "wary"].includes(who) ? "hero" : "foe", now = (place.doors || []).map((d) => (d.free ? 1 : 0) + (d.lock ? 2 : 0)).join("");
    if (solid[k]?.now !== now) {
      const grid = new Uint8Array(N * N);
      for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) if (place.hits(pos(x), pos(z), 0.3, k)) grid[z * N + x] = 1;
      solid[k] = { now, grid };
    }
    return solid[k].grid;
  }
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
    const list = objects.filter((o) => (FORT.includes(o.t) && !o.ajar && !(shot && o.t !== "wall")) || (TALL.includes(o.t) && !o.manned)).flatMap((o) => o.parts?.filter((p) => p.tall) || o), solid = place ? [] : walls.filter((w) => !(shot && w.see));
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
  // So far around a thing the ways have to be looked at again when it comes or goes: a piece of the fence is long.
  const reachOf = (o) => Math.max(o.r || 0, o.hw || 0, o.hd || 0) + 1.2;
  // dread: what he keeps away from besides when he walks by himself, the mines of the bunker for example, see game.js.
  let dread = null;
  const shy = (x, z, r, l) => blocked(x, z, r, "hero", l) || (!l && beyond(x, z)) || !!dread?.(x, z, r, l);
  const routes = {}, route = (l) => (routes[l] ??= ways(half, (x, z, r, who) => (who === "wary" ? shy(x, z, r, l) : blocked(x, z, r, who, l)), (a, b) => place.parted(a, b, l))), centre = (o) => (place ? route(o.l || 0).spot(o) : { x: pos(cell(o.x)), z: pos(cell(o.z)) });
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
  // Everything that has wheels, see cars.js: where it stands, what stops others at it, and what lies in its boot.
  const cars = [...(place ? place.cars : []), ...objects.filter((o) => CARS[o.t]).map((o) => ({ name: CARS[o.t], o: {}, x: o.x, z: o.z, rot: o.rot, l: 0, y: 0, thing: o, find: null }))];
  function roll(c, x, z, rot) {
    Object.assign(c, { x, z, rot });
    if (c.solid) place.shift(c.solid, x, z, rot);
    if (c.thing) sized(Object.assign(c.thing, { x, z, rot }));
  }
  // What stands still is drawn together. Whoever walks about, and a gate, are never still for long.
  const herd = scene.isScene ? createHerd(scene, objects) : null;
  if (herd) scene.onBeforeRender = (r, q, cam) => herd.step(cam);
  return {
    herd,
    cars, roll, set dread(f) { dread = f; },
    // The ways around a car are looked at again, where it was and where it is.
    parked(...at) { grids = {}; solid = {}; for (const p of at) routes[p.l || 0]?.forget(p, 3.4); },
    root, objects, walls, spawns, odd, mood, wind, lodge, blocked, taps, meets, between, joined, openings, outside: () => Math.max(...areas().sizes), set, path: place ? (from, to, limit, who = "hero") => wayIn(from, to, who) : path, lead, chase, ends, centre, add, free, start: spots[0], edge, place, wear,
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
    // A piece of the fence stands again.
    post(b) { const o = add(b.t, b.x, b.z, b.rot, { built: b, ...looks(b) }); grids = {}; routes[0]?.forget(o, reachOf(o)); return o; },
    // The cells nobody fits in, for the tests: the same as asking blocked() for every one of them.
    grid: (who) => ({ cells: bake(who), N, at: pos }),
    changed() { grids = {}; solid = {}; for (const r of Object.values(routes)) r.forget(); },
    // A door of his house, or a gate, holds the dead back or lets them in. Only their own ways have to be looked at again.
    latch(o, shut) {
      if (o.t === "gate" ? !!o.ajar === !shut : !!o.barred === shut) return;
      if (o.t === "gate") o.ajar = !shut; else o.barred = shut;
      delete grids.dead;
      routes[0]?.forget(o, (o.w || Math.max(o.hw || 0, o.hd || 0) * 2) / 2 + 1.2);
    },
    // The bicycle against this wall, or free on its two legs: another picture each.
    lean(o, wall) { o.leans = wall || undefined; if (!wall) o.housed = false; this.restyle(o); },
    // A new grade swaps the model, everything else stays.
    restyle(o) {
      // The same seed grows the same tree.
      if (o.seed) reseed(o.seed);
      const g = (o.leans && sparely(() => resting(o.built?.grade || 0, o.x - o.leans.face))) || place?.model(o.t, o.empty) || (DRAWN.includes(o.t) && new T.Group()) || scenery(o.t, o.who ? +!!(o.empty || o.open) : o.fill || (o.built?.kit ? o.built : o.built?.grade), o.seed);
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
    },
    store, dummy,
    // In every frame: true when something came to lie just now.
    settle: (dt) => { const turned = dummy?.step(dt); return !!store?.step(dt) || !!turned; },
    remove(o) {
      const i = objects.indexOf(o);
      if (i >= 0) objects.splice(i, 1);
      if (o.r || o.hw) { grids = {}; routes[o.l || 0]?.forget(o, reachOf(o)); }
    },
    fade(o, on) {
      if (o.faded === on) return;
      o.faded = on;
      o.g.traverse((m) => {
        for (const [solid, clear] of fades) if (m.isMesh && (m.material === solid || m.material === clear)) { m.material = on ? clear : solid; if (solid !== M.atlas) m.castShadow = true; }
      });
    },
    clear() {
      if (herd) { herd.clear(); scene.onBeforeRender = () => {}; }
      scene.remove(root);
      root.traverse((m) => { if (m.isMesh && !m.userData.shared) m.geometry.dispose(); });
      land?.dispose();
      thin();
      store?.clear();
      dummy?.clear();
      place?.clear();
    },
    // How high somebody stands.
    floor(x, z, l = 0) { return place ? place.floor(x, z, l) : 0; },
    // What the feet hear: 0 soil, 1 a floor, 2 stone or asphalt.
    // How a step sounds: 0 soft, 1 wood, 2 stone.
    hard(x, z, l = 0) { return place ? place.hard(x, z, l) : 0; },
    inHouse: (x, z, l = 0) => place ? place.inHouse(x, z, l) : false,
  };
}
