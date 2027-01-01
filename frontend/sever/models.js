// Procedural models. Static parts are merged per material to keep draw calls low.
import { fabric } from "./fabric.js";
import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import tiles from "./tiles.json";
import { ITEMS, LOOKS, RAGS } from "./data.js";
import { apart, rand, reseed } from "./dice.js";
import { SHELVES, shelf } from "./shelves.js";
import { woodsman } from "./egor.js";
import { boothOf } from "./booth.js";
import { cage } from "./cage.js";
import { shop } from "./shop.js";
import { combine, signpost as ear } from "./cab.js";
import { chainsaw } from "./saw.js";
import { mine } from "./mine.js";
import { garage, overall } from "./garage.js";
import { FACE, fork } from "./galina.js";
import { pot } from "./pot.js";
import { forge, isTitan, thing, vein } from "./titan.js";
import { arm, isArm } from "./gunparts.js";
import { capOn } from "./kits/bags.js";
import { home } from "./homes.js";
import { part, wreck } from "./wreck.js";
import { Batch } from "./batch.js";
import { ICONS as RIDES, STANDS, parked, wrecked } from "./moto.js";
import { UPRIGHT } from "./papers.js";
import { CURIOS, DECOR, clad } from "./curios.js";
import { SMALLPARTS } from "./smallparts.js";
import { brood, known } from "./brood.js";
import { bed, coop, fruit, isFruit } from "./beds.js";
import { car, emblem } from "./car.js";
import { carhall } from "./carhall.js";
import { bicycle } from "./mounts.js";
import { machine } from "./fittings.js";
import { isBig } from "./halls.js";
import { arrived, load as sculpted, person } from "./people3d.js";
import { isTool, tool } from "./heldtools.js";
export { rand, reseed };

const manager = new T.LoadingManager(), loader = new T.TextureLoader(manager);
// Resolves even when a texture fails: the game is playable without it.
const painted = new Promise((done) => (manager.onLoad = done));
export const textures = Promise.all([painted, arrived]);
export function tex(url, then) {
  const m = loader.load(url, then, undefined, then);
  m.colorSpace = T.SRGBColorSpace;
  m.anisotropy = 4;
  return m;
}
// The hero as a real model comes together with the pictures, see people3d.js.
sculpted(manager, tex);
const pick = (a) => a[Math.floor(rand() * a.length)];

function paint(size, draw) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  draw(c.getContext("2d"), size);
  const m = new T.CanvasTexture(c);
  m.colorSpace = T.SRGBColorSpace;
  m.wrapS = m.wrapT = T.RepeatWrapping;
  m.anisotropy = 4;
  return m;
}
function speckle(c, n, count, colors, a, b) {
  for (let i = 0; i < count; i++) {
    c.fillStyle = pick(colors);
    const r = a + rand() * (b - a);
    c.beginPath();
    c.ellipse(rand() * n, rand() * n, r, r * (0.4 + rand()), rand() * 3, 0, 7);
    c.fill();
  }
}
const brickTex = paint(256, (c, n) => {
  c.fillStyle = "#6f6163";
  c.fillRect(0, 0, n, n);
  for (let y = 0; y < 8; y++) for (let x = -1; x < 4; x++) {
    const v = 150 + rand() * 50;
    c.fillStyle = "rgb(" + v + "," + v * 0.8 + "," + v * 0.8 + ")";
    c.fillRect(x * 64 + (y % 2) * 32 + 2, y * 32 + 2, 60, 28);
    c.fillStyle = "#ffffff16";
    c.fillRect(x * 64 + (y % 2) * 32 + 2, y * 32 + 2, 60, 4);
  }
  speckle(c, n, 260, ["#0000000f", "#ffffff0d"], 2, 9);
});
export const tileTex = paint(256, (c, n) => {
  c.fillStyle = "#5c5054";
  c.fillRect(0, 0, n, n);
  for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
    const v = 142 + rand() * 34;
    c.fillStyle = "rgb(" + v + "," + v * 0.88 + "," + v * 0.92 + ")";
    c.fillRect(x * 64 + 2, y * 64 + 2, 60, 60);
  }
  speckle(c, n, 340, ["#0000000d", "#ffffff0b", "#4430200f"], 2, 14);
});
const metalTex = paint(256, (c, n) => {
  c.fillStyle = "#cfd5d8";
  c.fillRect(0, 0, n, n);
  speckle(c, n, 240, ["#ffffff20", "#46586018"], 3, 26);
  speckle(c, n, 90, ["#8f553030", "#6b3a2538", "#a9683a28"], 2, 11);
  speckle(c, n, 420, ["#6b3a2560", "#45302855"], 0.4, 1.8);
});
export const crackTex = paint(384, (c, n) => {
  const pts = Array.from({ length: 58 }, () => [rand() * n, rand() * n, 0.84 + rand() * 0.3]);
  const img = c.createImageData(n, n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    let a = 1e9, b = 1e9, tone = 1;
    for (const p of pts) {
      let dx = Math.abs(p[0] - x), dy = Math.abs(p[1] - y);
      if (dx > n / 2) dx = n - dx;
      if (dy > n / 2) dy = n - dy;
      const d = dx * dx + dy * dy;
      if (d < a) { b = a; a = d; tone = p[2]; } else if (d < b) b = d;
    }
    const gap = Math.min(1, Math.max(0, (Math.sqrt(b) - Math.sqrt(a) - 1.4) / 3.4));
    const v = (0.5 + 0.5 * gap) * (0.6 + tone * 0.4) * (0.9 + rand() * 0.2), i = 4 * (y * n + x);
    img.data[i] = 156 * v;
    img.data[i + 1] = 150 * v;
    img.data[i + 2] = 152 * v;
    img.data[i + 3] = 255;
  }
  c.putImageData(img, 0, 0);
});

const atlas = tex(new URL("./atlas.webp", import.meta.url).href);
export const soil = tex(new URL("./soil.webp", import.meta.url).href);
const spruce = tex(new URL("./branch.webp", import.meta.url).href);
soil.wrapS = soil.wrapT = T.MirroredRepeatWrapping;
// Round leaves for birches and oaks, drawn pale so every tree brings its own tint.
const foliage = paint(256, (c, n) => {
  c.clearRect(0, 0, n, n);
  for (let i = 0; i < 230; i++) {
    const a = rand() * 6.3, r = Math.sqrt(rand()) * n * 0.44, v = 150 + rand() * 105;
    c.fillStyle = "rgb(" + v + "," + v + "," + v * 0.92 + ")";
    c.beginPath();
    c.ellipse(n / 2 + Math.cos(a) * r, n / 2 + Math.sin(a) * r, 7 + rand() * 6, 4 + rand() * 3, rand() * 3.1, 0, 7);
    c.fill();
  }
});
const std = (o) => new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, ...o });
export const M = {
  plain: std({}),
  shiny: std({ roughness: 0.38, metalness: 0.35 }),
  atlas: std({ map: atlas, bumpMap: atlas, bumpScale: 0.2 }),
  brick: std({ map: brickTex }),
  tile: std({ map: tileTex, roughness: 0.75 }),
  metal: std({ map: metalTex, roughness: 0.62, metalness: 0.15 }),
  leaf: std({ map: spruce, side: T.DoubleSide, alphaTest: 0.32, roughness: 0.95 }),
  broad: std({ map: foliage, side: T.DoubleSide, alphaTest: 0.4, roughness: 0.95 }),
  glow: new T.MeshBasicMaterial({ vertexColors: true }),
};
export const leafFade = M.leaf.clone();
export const broadFade = M.broad.clone();
export const barkFade = M.atlas.clone();
Object.assign(barkFade, { transparent: true, opacity: 0.22, depthWrite: false });
export const metalFade = M.metal.clone();
Object.assign(metalFade, { transparent: true, opacity: 0.2, depthWrite: false });
for (const m of [leafFade, broadFade]) Object.assign(m, { transparent: true, opacity: 0.13, alphaTest: 0.05, forceSinglePass: true, depthWrite: false });
const QUAD = { bark: [0, 1, 1.5], rock: [1, 1, 1.35], wood: [0, 0, 1.75], canvas: [1, 0, 1.9] };

export const box = new T.BoxGeometry(), ball = new T.SphereGeometry(0.5, 14, 10), cyl = new T.CylinderGeometry(0.5, 0.5, 1, 12), cone = new T.ConeGeometry(0.5, 1, 9), torus = new T.TorusGeometry(0.5, 0.13, 7, 18);
const trunk = new T.CylinderGeometry(0.24, 0.5, 1, 9);
const twig = new T.PlaneGeometry(1, 1, 2, 3).translate(0, 0.5, 0);
for (let i = 0, p = twig.attributes.position; i < p.count; i++) p.setZ(i, 0.15 * Math.sin(p.getY(i) * 3.14) - 0.48 * p.getX(i) ** 2);
const blade = new T.PlaneGeometry(1, 1, 1, 3).translate(0, 0.5, 0);
for (let i = 0, p = blade.attributes.position; i < p.count; i++) {
  const y = p.getY(i);
  p.setX(i, p.getX(i) * (1 - y * 0.96));
  p.setZ(i, y * y * 0.42);
}
function stoneGeo(n) {
  reseed(n);
  const g = new T.IcosahedronGeometry(0.5, 1), p = g.attributes.position, seen = {};
  for (let i = 0; i < p.count; i++) {
    const key = [p.getX(i), p.getY(i), p.getZ(i)].map((v) => v.toFixed(3)).join();
    const f = (seen[key] ??= 0.8 + rand() * 0.38);
    p.setXYZ(i, p.getX(i) * f, p.getY(i) * f, p.getZ(i) * f);
  }
  g.computeVertexNormals();
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, Math.min(1, Math.max(0, uv.getX(i))), Math.min(1, Math.max(0, uv.getY(i))));
  return g;
}
const stones = [3, 41, 95, 377].map(stoneGeo);
export { stones };
const caps = {};
// Bodies of a crowd are built from coarser pieces: there may be twenty of them in the picture.
let rough = false;
const capsule = (r, l) => (caps[r + "/" + l + rough] ??= rough ? new T.CapsuleGeometry(r, l, 2, 7) : new T.CapsuleGeometry(r, l, 4, 10));

const color = new T.Color(), mat4 = new T.Matrix4(), quat = new T.Quaternion(), euler = new T.Euler();
export class Kit {
  parts = {};
  add(kind, geo, hex, at = [0, 0, 0], size = [1, 1, 1], turn = [0, 0, 0], uv = 1) {
    if (rough) geo = coarse.get(geo) || geo;
    const a = geo.index && !rough ? geo.toNonIndexed() : geo.clone(), quad = QUAD[kind];
    a.applyMatrix4(mat4.compose(new T.Vector3(...at), quat.setFromEuler(euler.set(...turn, "YXZ")), new T.Vector3(...size)));
    color.setHex(hex);
    if (quad) color.multiplyScalar(quad[2]);
    else if (kind === "leaf") color.multiplyScalar(2.1);
    const n = a.attributes.position.count, co = new Float32Array(n * 3), t = a.attributes.uv;
    for (let i = 0; i < n; i++) {
      color.toArray(co, i * 3);
      if (quad) t.setXY(i, 0.012 + quad[0] * 0.5 + t.getX(i) * 0.476, 0.012 + quad[1] * 0.5 + t.getY(i) * 0.476);
      else if (uv !== 1) t.setXY(i, t.getX(i) * (uv[0] || uv), t.getY(i) * (uv[1] || uv));
    }
    a.setAttribute("color", new T.BufferAttribute(co, 3));
    for (const name of Object.keys(a.attributes)) if (!["position", "normal", "uv", "color"].includes(name)) a.deleteAttribute(name);
    (this.parts[quad ? "atlas" : kind] ??= []).push(a);
    return this;
  }
  mesh(parent) {
    const g = new T.Group();
    for (const [kind, list] of Object.entries(this.parts)) {
      const m = new T.Mesh(mergeGeometries(list), M[kind] || fabric(kind));
      list.forEach((o) => o.dispose());
      m.castShadow = kind !== "glow";
      m.receiveShadow = kind !== "glow";
      g.add(m);
    }
    parent?.add(g);
    return g;
  }
}
// What was drawn with a Batch, as everything in the big places is, in the materials of the yard: home does without their
// pictures. Which material, where its picture lies in the atlas, and how much brighter it has to be there.
// ends: up to which corner every thing of the drawing reaches; each mesh remembers the same for its own corners, and frame:
// how much of it is the first one, the shelf itself.
const SURFACE = { wood: ["atlas", 0, 0, 2.1], grain: ["atlas", 0, 0, 3], bark: ["atlas", 0, 1, 1.5], rock: ["atlas", 1, 1, 1.35], canvas: ["atlas", 1, 0, 1.9], metal: ["metal", undefined, 0, 1.5] };
export function unpack(b, ends, seed = 1) {
  const root = new T.Group(), parts = {};
  for (const { solid: q } of b.squares.values()) {
    const { v: n, i: m, idx, uv } = q, own = Int32Array.from({ length: n }, (_, i) => i), at = new Int32Array(n), lo = new Float32Array(n * 2).fill(1e9), hi = new Float32Array(n * 2).fill(-1e9);
    const head = (i) => { while (own[i] !== i) i = own[i]; return i; }, surface = (i) => { const c = q.tint[i * 4 + 3]; return SURFACE[tiles.names[c & 31]] || [c & 32 ? "shiny" : "plain"]; };
    // Corners of one face or one round body belong together: a picture in the atlas cannot be repeated, so the piece as a
    // whole gets a spot of its own on it, on every shelf another one.
    for (let i = 0; i < m; i += 3) for (const j of [1, 2]) own[head(idx[i + j])] = head(idx[i]);
    for (let i = 0; i < n * 2; i++) { const h = head(i >> 1) * 2 + (i & 1); lo[h] = Math.min(lo[h], uv[i]); hi[h] = Math.max(hi[h], uv[i]); }
    for (let i = 0, thing = 0; i < n; i++) {
      const [kind, x, y, light = 1] = surface(i), p = (parts[kind] ??= { pos: [], nor: [], uv: [], color: [], idx: [], ends: [] }), h = head(i);
      while (i >= ends[thing]) thing++;
      at[i] = p.color.length / 3;
      p.ends[thing] = at[i] + 1;
      for (let c = 0; c < 3; c++) { p.pos.push(q.pos[i * 3 + c]); p.nor.push(q.nor[i * 4 + c] / 127); p.color.push((q.tint[i * 4 + c] / 255) ** 2 * light); }
      for (const c of [0, 1]) {
        const v = uv[i * 2 + c], far = hi[h * 2 + c] - lo[h * 2 + c], part = Math.min(0.8, far), k = part * ((v - lo[h * 2 + c]) / (far || 1)) + (1 - part) * ((h * 0.618 + seed * 0.37 + c * 0.5) % 1);
        p.uv.push(x === undefined ? v : 0.012 + (c ? y : x) * 0.5 + 0.476 * (((h >> 3) + (seed >> c)) % 2 ? 1 - k : k));
      }
    }
    for (let i = 0; i < m; i++) { const p = parts[surface(idx[i])[0]]; p.idx.push(at[idx[i]]); if (idx[i] < ends[0]) p.frame = p.idx.length; }
  }
  for (const [kind, p] of Object.entries(parts)) {
    const g = new T.BufferGeometry(), mesh = new T.Mesh(g, M[kind]);
    for (const [name, size] of [["pos", 3], ["nor", 3], ["uv", 2], ["color", 3]]) g.setAttribute({ pos: "position", nor: "normal" }[name] || name, new T.Float32BufferAttribute(p[name], size));
    g.setIndex(p.idx);
    // A thing without corners of this material ends where the one before it did.
    for (let i = 0; i < ends.length; i++) p.ends[i] ??= p.ends[i - 1] || 0;
    Object.assign(g.userData, { ends: p.ends, frame: p.frame || 0 });
    mesh.castShadow = mesh.receiveShadow = true;
    root.add(mesh);
  }
  return root;
}
export const joint = (parent, x = 0, y = 0, z = 0) => {
  const g = new T.Group();
  g.userData.joint = true;
  g.position.set(x, y, z);
  parent.add(g);
  return g;
};
const lathe = (pts, n = rough ? 9 : 14) => new T.LatheGeometry(pts.map(([r, y]) => new T.Vector2(r, y)), n), CHEST = [[0.001, -0.06], [0.17, -0.05], [0.178, 0.06], [0.172, 0.2], [0.2, 0.34], [0.208, 0.43], [0.172, 0.5], [0.08, 0.56], [0.001, 0.57]];
const chestGeo = lathe(CHEST), coarse = new Map([[ball, new T.SphereGeometry(0.5, 9, 7)], [cyl, new T.CylinderGeometry(0.5, 0.5, 1, 8)], [cone, new T.ConeGeometry(0.5, 1, 7)], [torus, new T.TorusGeometry(0.5, 0.13, 5, 11)], [chestGeo, lathe(CHEST, 10)]]);

// The cap he sews at the table, in fewer corners: on his head and among his things.
const cap = (k, ...at) => { for (const [hex, { pos, nor }] of capOn(...at)) { const q = new T.BufferGeometry(); for (const [name, l, n] of [["position", pos, 3], ["normal", nor, 3], ["uv", new Float32Array((pos.length / 3) * 2), 2]]) q.setAttribute(name, new T.BufferAttribute(l, n)); k.add("plain", q, hex); } };
// People face +z. Limbs are joints so that knees and elbows can bend.
export function human(o) {
  const g = new T.Group(), hips = joint(g, 0, 0.92), torso = joint(hips), head = joint(torso, 0, 0.6, 0.015);
  const w = o.wide || (o.female ? 0.9 : 1), skin = o.skin, top = o.top, dark = o.dark ?? 0x24211f;
  new Kit().add("plain", ball, o.pants, [0, -0.02, 0], [0.37 * (o.female ? 1.03 : w), 0.29, 0.27]).mesh(hips);
  const b = new Kit().add("plain", chestGeo, top, [0, 0, 0], [w, 1, 0.66 * (o.wide ? 1.15 : 1)]);
  if (o.jacket) {
    b.add("plain", torus, o.trim, [0, 0.5, 0.01], [0.29, 0.25, 0.55], [Math.PI / 2, 0, 0]);
    b.add("plain", torus, o.trim, [0, -0.03, 0], [0.36 * w, 0.26, 0.5], [Math.PI / 2, 0, 0]);
    b.add("plain", box, dark, [0, 0.22, 0.128], [0.02, 0.44, 0.018], [0.06, 0, 0]);
    for (const i of [-1, 1]) b.add("plain", box, o.trim, [i * 0.09, 0.12, 0.112], [0.09, 0.08, 0.025], [0, i * 0.35, 0]);
  } else b.add("plain", box, dark, [0, -0.035, 0], [0.34 * w, 0.05, 0.235]);
  if (o.vest) {
    b.add("canvas", chestGeo, 0xffffff, [0, 0.03, 0], [1.09 * w, 0.88, 0.8]);
    for (const i of [-1, 0, 1]) b.add("canvas", box, 0xd8dcc8, [i * 0.1, 0.12, 0.155], [0.085, 0.11, 0.045]);
    b.add("shiny", box, 0x7d8688, [0, 0.33, 0.152], [0.2, 0.15, 0.03]);
  }
  if (o.armor) {
    b.add("plain", chestGeo, o.armor, [0, 0.03, 0], [1.12 * w, 0.88, 0.84 * (o.wide ? 1.12 : 1)]);
    for (const i of [-1, 0, 1]) b.add("plain", box, o.pouch ?? dark, [i * 0.1, 0.11, 0.16], [0.085, 0.11, 0.05]);
    for (const i of [-1, 1]) b.add("plain", ball, o.armor, [i * 0.2 * w, 0.44, 0], [0.16, 0.12, 0.2]);
  }
  if (o.apron) b.add("plain", box, o.apron, [0, 0.16, 0.135 * (o.wide ? 1.14 : 1)], [0.3 * w, 0.5, 0.025]).add("plain", box, 0x6a1c16, [0.04, 0.14, 0.15 * (o.wide ? 1.14 : 1)], [0.12, 0.2, 0.02], [0, 0, 0.3]);
  if (o.torn) for (let i = 0; i < 4; i++) b.add("plain", box, i % 2 ? skin : 0x4a1512, [rand() * 0.24 - 0.12, 0.05 + rand() * 0.36, 0.122], [0.07, 0.05 + rand() * 0.06, 0.02], [0, 0, rand()]);
  if (o.hivis) for (const y of [0.12, 0.3]) b.add("glow", chestGeo, 0xd7c85a, [0, y, 0], [1.03 * w, 0.075, 0.71]);
  // On his back: the small one, the big one with its red blanket, the one of the army with its mat. They look like those he has made, see kits/bags.js.
  if (o.pack) {
    const across = [0, 0, Math.PI / 2];
    if (o.pack === 3) {
      b.add("camo", box, 0xffffff, [0, 0.33, -0.23], [0.35, 0.52, 0.22]).add("camo", box, 0xffffff, [0, 0.64, -0.23], [0.39, 0.13, 0.27]).add("camo", box, 0xffffff, [0, 0.27, -0.375], [0.27, 0.3, 0.09]).add("plain", cyl, 0x5a6b5c, [0, 0.03, -0.3], [0.12, 0.46, 0.12], across);
      for (const i of [-1, 1]) b.add("camo", box, 0xffffff, [i * 0.2, 0.25, -0.26], [0.08, 0.27, 0.17]).add("plain", box, 0x2c322a, [i * 0.09, 0.64, -0.23], [0.035, 0.14, 0.28]).add("plain", box, 0x2c322a, [i * 0.09, 0.3, -0.38], [0.035, 0.56, 0.1]).add("shiny", box, 0xb9c3c6, [i * 0.09, 0.13, -0.436], [0.06, 0.05, 0.02]);
    } else if (o.pack === 2) {
      b.add("plain", ball, 0xc6b98c, [0, 0.35, -0.23], [0.42, 0.6, 0.33]).add("plain", ball, 0x64402a, [0, 0.17, -0.23], [0.38, 0.28, 0.31]).add("plain", ball, 0x74774a, [0, 0.29, -0.385], [0.23, 0.28, 0.12]).add("plain", cyl, 0xa03c2e, [0, 0.67, -0.21], [0.155, 0.44, 0.155], across).add("plain", cyl, 0xd9b878, [0, 0.67, -0.21], [0.166, 0.07, 0.166], across);
      for (const i of [-1, 1]) b.add("plain", cyl, 0xeddfbe, [i * 0.225, 0.67, -0.21], [0.156, 0.04, 0.156], across).add("plain", box, 0x8a5230, [i * 0.13, 0.4, -0.35], [0.03, 0.5, 0.05], [-0.1, 0, 0]);
    } else b.add("canvas", ball, 0xffffff, [0, 0.27, -0.21], [0.36, 0.5, 0.26]).add("canvas", box, 0xd9d2b4, [0, 0.16, -0.32], [0.22, 0.17, 0.09]).add("plain", cyl, 0x5b6046, [0, 0.52, -0.2], [0.13, 0.4, 0.13], across);
    for (const i of [-1, 1]) b.add("plain", box, 0x3b2b1d, [i * 0.115, 0.27, 0.11], [0.04, 0.42, 0.045], [0.06, 0, 0]);
  }
  o.more?.(b, "torso", w);
  o.rags?.(b, "torso", w);
  b.mesh(torso);
  // Long coats and gowns hang from the hips.
  if (o.coat) new Kit().add("plain", lathe([[0.17, 0.06], [0.19, -0.1], [0.225, -0.42], [0.235, -0.5], [0.001, -0.48]]), o.coat, [0, 0, 0], [w * 1.02, 1, 0.8]).mesh(hips);
  if (o.apron) new Kit().add("plain", box, o.apron, [0, -0.2, 0.15], [0.3 * w, 0.42, 0.025], [-0.12, 0, 0]).mesh(hips);
  // Head.
  const h = new Kit();
  h.add("plain", cyl, skin, [0, -0.03, -0.01], [0.12, 0.14, 0.12]);
  h.add("plain", ball, skin, [0, 0.14, 0], [0.215, 0.27, 0.245]).add("plain", ball, skin, [0, 0.07, 0.03], [0.165, 0.15, 0.17]);
  h.add("plain", cone, skin, [0, 0.122, 0.128], [0.045, 0.075, 0.05], [0.35, 0, 0]);
  for (const i of [-1, 1]) {
    h.add("plain", ball, skin, [i * 0.108, 0.13, -0.005], [0.03, 0.07, 0.05]);
    if (o.eyes) h.add("glow", ball, o.eyes, [i * 0.045, 0.158, 0.108], [0.034, 0.024, 0.02]);
    else h.add("plain", ball, 0xf0ebe2, [i * 0.045, 0.158, 0.106], [0.036, 0.021, 0.02]).add("plain", ball, 0x1e1712, [i * 0.045, 0.158, 0.113], [0.016, 0.02, 0.012]);
    h.add("plain", box, o.hairColor ?? 0x2a211b, [i * 0.047, 0.187, 0.112], [0.05, 0.011, 0.02], [0, i * 0.25, i * -0.1]);
  }
  h.add("plain", box, o.eyes ? 0x2f0c0a : 0x7c4034, [0, 0.062, 0.108], [o.eyes ? 0.07 : 0.055, o.eyes ? 0.03 : 0.011, 0.02]);
  const c = o.hairColor ?? 0x2a211b, style = o.hair ?? 0;
  // A cap with a visor, as he makes it at the table, and some of his hair below it.
  if (o.peaked) { cap(h); if (style < 5) h.add("plain", ball, c, [0, 0.142, -0.024], [0.226, 0.17, 0.225]); }
  else if (o.cap) h.add("plain", ball, o.cap, [0, 0.2, -0.008], [0.255, 0.23, 0.275]).add("plain", torus, o.capTrim ?? o.cap, [0, 0.185, -0.004], [0.23, 0.25, 0.26], [Math.PI / 2 - 0.1, 0, 0]);
  else if (o.hat) h.add("plain", cyl, o.hat, [0, 0.215, 0], [0.5, 0.02, 0.5]).add("plain", ball, o.hat, [0, 0.235, 0], [0.26, 0.22, 0.27]).add("plain", torus, 0x6a3a28, [0, 0.232, 0], [0.24, 0.24, 0.2], [Math.PI / 2, 0, 0]);
  else if (o.helmet) h.add("shiny", ball, o.helmet, [0, 0.2, -0.005], [0.29, 0.25, 0.32]).add("shiny", cyl, o.helmet, [0, 0.185, 0.05], [0.31, 0.02, 0.36]);
  else if (style === 1) h.add("plain", ball, c, [0, 0.178, -0.017], [0.225, 0.225, 0.245]);
  else if (style === 2) for (let i = 0; i < 7; i++) h.add("plain", box, c, [0, 0.285 - Math.abs(i - 2.4) * 0.018, 0.09 - i * 0.036], [0.035, 0.1, 0.05], [0.3 - i * 0.2, 0, 0]);
  else if (style < 5) {
    h.add("plain", ball, c, [0, 0.188, -0.022], [0.24, 0.235, 0.26]);
    h.add("plain", ball, c, [0.02, 0.265, 0.045], [0.19, 0.08, 0.15], [0.25, 0, -0.15]);
    if (style === 3) h.add("plain", ball, c, [0, 0.2, -0.15], [0.09, 0.09, 0.09]).add("plain", capsule(0.036, 0.16), c, [0, 0.08, -0.175], [1, 1, 1], [0.18, 0, 0]);
    if (style === 4) h.add("plain", ball, c, [0, 0.06, -0.075], [0.25, 0.34, 0.15]);
  }
  if (o.mask) h.add("plain", box, o.mask, [0, 0.065, 0.1], [0.13, 0.075, 0.05]);
  if ((o.cap || o.peaked) && (style === 3 || style === 4)) h.add("plain", ball, c, [0, 0.05, -0.08], [0.22, 0.28, 0.13]);
  if (o.beard === 1) h.add("plain", ball, color.setHex(skin).lerp(new T.Color(c), 0.45).getHex(), [0, 0.058, 0.035], [0.17, 0.13, 0.175]);
  if (o.beard === 2) h.add("plain", ball, c, [0, 0.04, 0.045], [0.18, 0.16, 0.18]);
  if (o.beard > 1) h.add("plain", box, c, [0, 0.084, 0.118], [0.082, 0.02, 0.022]);
  o.more?.(h, "head", w);
  o.rags?.(h, "head", w);
  h.mesh(head);
  const arms = [], legs = [];
  for (const i of [-1, 1]) {
    const up = joint(torso, i * 0.212 * w, 0.435), low = joint(up, 0, -0.27), hand = joint(low, 0, -0.27, 0.01);
    const fat = o.jacket ? 1.18 : o.wide ? 1.25 : 1;
    const u = new Kit().add("plain", capsule(0.062, 0.2), top, [0, -0.13, 0], [fat, 1.12, fat]).add("plain", ball, top, [0, -0.005, 0], [0.135 * fat, 0.15, 0.15 * fat]);
    o.more?.(u, "sleeve", w);
    o.rags?.(u, "sleeve", i);
    u.mesh(up);
    const bare = o.bare || (o.torn && i > 0);
    const l = new Kit().add("plain", capsule(0.05, 0.19), bare ? skin : top, [0, -0.11, 0], [bare ? 0.92 : fat, 1, bare ? 0.92 : fat]);
    if (o.jacket) l.add("plain", cyl, o.trim, [0, -0.22, 0], [0.12, 0.045, 0.12]);
    o.more?.(l, "arm", w);
    o.rags?.(l, "arm", i);
    l.mesh(low);
    new Kit().add("plain", ball, o.gloves ?? skin, [0, -0.02, 0.01], [0.075, 0.115, 0.095]).add("plain", ball, o.gloves ?? skin, [i * -0.03, -0.005, 0.045], [0.032, 0.075, 0.035]).mesh(hand);
    arms.push({ up, low, hand });
    const thigh = joint(hips, i * 0.095 * (o.wide || 1), -0.03), shin = joint(thigh, 0, -0.43);
    const t = new Kit().add("plain", capsule(0.082, 0.3), o.pants, [0, -0.2, 0], [1.12 * (o.wide || 1), 1.06, 1.2]).add("plain", ball, o.pants, [0, -0.42, 0.002], [0.158, 0.17, 0.175]);
    o.rags?.(t, "thigh", i);
    t.mesh(thigh);
    const s = new Kit().add("plain", capsule(0.062, 0.28), o.shorts ? skin : o.pants, [0, -0.17, -0.005], [1.2, 1.1, 1.3]);
    s.add("plain", ball, o.boots, [0, -0.415, 0.05], [0.122, 0.12, 0.27]).add("plain", box, 0x15120f, [0, -0.448, 0.055], [0.11, 0.035, 0.265]);
    if (!o.shorts) s.add("plain", cyl, o.boots, [0, -0.33, 0], [0.145, 0.15, 0.155]);
    if (o.pads) s.add("plain", ball, 0x22262a, [0, -0.02, 0.065], [0.15, 0.17, 0.08]);
    o.rags?.(s, "shin", i);
    s.mesh(shin);
    legs.push({ up: thigh, low: shin });
  }
  const hold = joint(arms[1].hand, 0, -0.03, 0.03);
  return { g, hips, torso, head, arms, legs, hold };
}
export function survivor(s) {
  const l = s.look || { sex: 0, skin: 0, tone: 0, hair: 0, beard: 2 }, gear = s.gear, real = person(gear, l);
  if (real) return real;
  // Without his pictures he is put together from balls and tubes, as everybody else.
  const body = gear.body?.k;
  return human({
    female: !!l.sex, skin: LOOKS.skin[l.skin], hairColor: LOOKS.tone[l.tone], hair: l.hair, beard: l.sex ? 0 : l.beard,
    top: body === "jacket" ? 0x5a6142 : body === "flightjacket" ? 0x6b4126 : body === "vest" ? 0x4a5257 : body === "armor" ? 0x4b5648 : body === "titanarmor" ? 0x252d33 : body === "suit" ? 0x4e5c36 : 0xb9b4a4, trim: body === "flightjacket" ? 0xe4d2a4 : 0x8a7656, jacket: body === "jacket" || body === "flightjacket", vest: body === "vest", armor: body === "armor" ? 0x2e3833 : body === "suit" ? 0x56653a : 0, pouch: 0x4a5444, bare: !body,
    pants: gear.legs?.k === "pads" ? 0x4a5240 : gear.legs ? 0x3d4e63 : 0x7e3b34, pads: gear.legs?.k === "pads", shorts: !gear.legs, boots: gear.feet?.k === "berets" ? 0x23221f : gear.feet ? 0x5e4028 : LOOKS.skin[l.skin],
    peaked: gear.head?.k === "cap", helmet: gear.head?.k === "helmet" ? 0x4d5c46 : gear.head?.k === "visor" ? 0x2c3a46 : 0, more(k, part, w) { if (body === "titanarmor") titanium(k, part, w); if (gear.head?.k === "visor" || body === "suit") clad(gear, { ball, box, cyl, torus })(k, part, w); }, rags: rags(gear, LOOKS.skin[l.skin]), pack: { bigpack: 2, armypack: 3 }[gear.back?.k] ?? (gear.back ? 1 : 0),
  });
}
// What hangs on him by a thread: from a third downwards one sees it on him. Claws have gone through cloth, with a dark edge and what is
// under it, and what is hard has cracks. All of it lies on the round of the body: around it (0 in front, half a turn at the back) and
// up and down. i: on which side the arm or the leg is.
function rags(gear, skin) {
  const torn = (slot) => { const o = gear[slot]; return o?.w < ITEMS[o?.k]?.wear * RAGS ? o.k : ""; }, head = torn("head"), body = torn("body"), legs = torn("legs"), feet = torn("feet");
  if (!head && !body && !legs && !feet) return null;
  const EDGE = 0x14100d, SHIRT = 0xcfc6ae, BLACK = 0x07090a, soft = ["jacket", "flightjacket"].includes(body);
  // A line from point to point, narrow at its ends. on: how wide and how deep the body is there; a head is a ball: cy, b.
  const line = (k, on, pts, wide, hex, out = 0) => {
    const at = ([a, y]) => { const r = on.b ? Math.sqrt(Math.max(0.05, 1 - ((y - on.cy) / on.b) ** 2)) : 1; return [Math.sin(a) * (on.rx * r + out), y, Math.cos(a) * (on.rz * r + out) + (on.cz || 0)]; }, n = pts.length - 1, m = Math.max(1, Math.round(5 / n));
    for (let s = 0; s < n * m; s++) {
      const mix = (u) => { const v = Math.min(n - 1, Math.floor(u)), f = u - v; return pts[v].map((q, c) => q + (pts[v + 1][c] - q) * f); }, a = mix(s / m), b = mix((s + 1) / m), p = at(a), q = at(b), mid = at([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]);
      const lean = Math.atan2(Math.sin((a[0] + b[0]) / 2) / on.rx, Math.cos((a[0] + b[0]) / 2) / on.rz), across = (q[0] - p[0]) * Math.cos(lean) - (q[2] - p[2]) * Math.sin(lean), up = q[1] - p[1], end = 1 - Math.abs(((s + 0.5) / (n * m)) * 2 - 1);
      k.add("plain", box, hex, mid, [wide * (0.35 + 0.65 * Math.min(1, end * 1.8)), Math.hypot(across, up) * 1.18, 0.014], [0, lean, Math.atan2(-across, up)]);
    }
  };
  // So many claws side by side, from here to there, and what looks out between the edges.
  const claw = (k, on, [a, y], [da, dy], n, wide, inside, gap = 0.062) => { for (let j = 0; j < n; j++) { const v = y - (j - (n - 1) / 2) * gap, c = a + (j % 2 ? 0.1 : -0.05), l = j === 1 || n < 3 ? 1 : 0.76; line(k, on, [[c - (da * l) / 2, v - (dy * l) / 2], [c + (da * l) / 2, v + (dy * l) / 2]], wide, EDGE, 0.004); line(k, on, [[c - da * l * 0.33, v - dy * l * 0.33], [c + da * l * 0.33, v + dy * l * 0.33]], wide * 0.46, inside, 0.009); } };
  const crack = (k, on, a, y, h, s = 1) => { line(k, on, [[a, y], [a + 0.16 * s, y - h * 0.3], [a - 0.05 * s, y - h * 0.55], [a + 0.2 * s, y - h]], 0.02, BLACK, 0.004); line(k, on, [[a + 0.14 * s, y - h * 0.3], [a + 0.42 * s, y - h * 0.42]], 0.014, BLACK, 0.004); };
  const P = Math.PI, chest = { rx: { vest: 0.221, armor: 0.227, suit: 0.215, titanarmor: 0.196 }[body] || 0.207, rz: { vest: 0.166, armor: 0.175, suit: 0.196, titanarmor: 0.163 }[body] || 0.139 };
  return (k, part, i) => {
    if (part === "torso" && soft) {
      claw(k, chest, [0.5, 0.27], [1, -0.17], 3, 0.034, SHIRT); claw(k, chest, [P + 0.35, 0.3], [1.05, 0.18], 3, 0.034, SHIRT); claw(k, chest, [-0.95, 0.13], [0.6, 0.12], 2, 0.03, SHIRT);
    } else if (part === "torso" && body) { crack(k, chest, -0.35, 0.42, 0.24); crack(k, chest, 0.5, 0.26, 0.17, -1); crack(k, chest, P - 0.3, 0.4, 0.26); crack(k, chest, P + 0.6, 0.25, 0.16, -1); }
    if (part === "sleeve" && soft) claw(k, { rx: 0.078, rz: 0.078 }, [0.9 * i, -0.13], [1.5, 0.08], 2, 0.03, SHIRT, 0.055);
    if (part === "arm" && soft) claw(k, { rx: 0.063, rz: 0.063 }, [1.1 * i, -0.1], [1.4, -0.06], 1, 0.036, skin);
    if (part === "thigh" && legs) { const on = { rx: 0.095, rz: 0.102 }; claw(k, on, [0.3 * i, -0.2], [1.6, 0.09 * i], i > 0 ? 3 : 2, 0.03, skin, 0.055); claw(k, on, [P - 0.4 * i, -0.24], [1.4, 0.1], 2, 0.03, skin, 0.055); claw(k, { rx: 0.082, rz: 0.091 }, [0, -0.425], [1.5, 0.03 * i], 2, 0.042, skin, 0.05); }
    if (part === "shin" && legs && i < 0) claw(k, { rx: 0.078, rz: 0.084 }, [0.2, -0.17], [1.4, -0.08], 2, 0.028, skin, 0.05);
    // The leather gapes over the toes, and the sole hangs down.
    if (part === "shin" && feet) k.add("plain", box, EDGE, [0, -0.404, 0.168], [0.1, 0.018, 0.05], [0.5, 0, 0.1 * i]).add("plain", box, EDGE, [0.03 * i, -0.36, 0.11], [0.026, 0.016, 0.1], [0.32, 0.3 * i, 0]).add("plain", box, 0x0d0b0a, [0, -0.462, 0.17], [0.112, 0.018, 0.1], [0.42, 0, 0]);
    if (part === "head" && head === "cap") { const on = { rx: 0.1275, rz: 0.1375, cy: 0.2, b: 0.115, cz: -0.008 }; claw(k, on, [0.75, 0.262], [0.7, 0.05], 2, 0.026, 0x3a2a20, 0.036); claw(k, on, [P + 0.3, 0.25], [0.8, -0.05], 2, 0.026, 0x3a2a20, 0.036); }
    else if (part === "head" && head) { const on = { rx: 0.145, rz: 0.16, cy: 0.2, b: 0.125, cz: -0.005 }; crack(k, on, 0.5, 0.305, 0.09); crack(k, on, P + 0.4, 0.3, 0.09, -1); crack(k, on, -1.2, 0.28, 0.07); }
  };
}
// The armour of titanium on whoever wears it: plates over the chest, one below the other, and shells on the shoulders.
function titanium(k, part, w = 1) {
  if (part === "torso") { k.add("shiny", ball, 0x8cc3e2, [0, 0.36, 0.045], [0.37 * w, 0.27, 0.235]).add("shiny", ball, 0x6fa9cc, [0, 0.2, 0.05], [0.32 * w, 0.17, 0.215]).add("shiny", ball, 0x5b93b8, [0, 0.07, 0.045], [0.31 * w, 0.14, 0.21]).add("shiny", ball, 0x6fa9cc, [0, 0.3, -0.05], [0.37 * w, 0.34, 0.2]).add("shiny", torus, 0xbfe4f8, [0, 0.49, 0.005], [0.26, 0.22, 0.6], [Math.PI / 2, 0, 0]).add("shiny", box, 0xe2f4ff, [0, 0.35, 0.163], [0.035, 0.17, 0.012]); for (const i of [-1, 1]) k.add("shiny", ball, 0x8cc3e2, [i * 0.215 * w, 0.44, 0], [0.19, 0.15, 0.2]); }
  if (part === "arm") k.add("shiny", ball, 0x6fa9cc, [0, -0.12, 0.012], [0.115, 0.2, 0.12]);
}
export const FACES = {
  gunsmith: { skin: 0xd39a78, hairColor: 0x8c8a86, hair: 0, beard: 2, top: 0x7a4a34, trim: 0x4a3324, jacket: true, vest: true, pants: 0x4a5058, boots: 0x3a2a20, cap: 0x3f4a44, capTrim: 0x59665c },
  carpenter: { skin: 0xe4b08c, hairColor: 0xb4541c, hair: 0, beard: 2, top: 0xb23a28, pants: 0x46536a, boots: 0x54391f, wide: 1.17, bare: true, more: woodsman },
  mechanic: { skin: 0xd8a184, hairColor: 0x9a968e, hair: 1, beard: 3, top: 0x3c4650, trim: 0x26384f, pants: 0x32507a, boots: 0x2a2624, cap: 0xd8702a, capTrim: 0xb8581c, wide: 1.1, more: overall },
  smelter: { skin: 0xa8714d, hairColor: 0x1d1a18, hair: 5, beard: 3, top: 0x5a5148, trim: 0x2e2a26, vest: true, pants: 0x35383c, boots: 0x26211e },
  farmer: FACE,
};
// A crowd is drawn with one mesh per head instead of fifteen: every corner follows exactly one joint.
const SKIN = std({});
SKIN.onBeforeCompile = (sh) => {
  sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nattribute float glow; varying float vGlow;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvGlow = glow;");
  sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying float vGlow;").replace("#include <emissivemap_fragment>", "totalEmissiveRadiance += vColor * vGlow * 1.4;");
};
// A shadow of their own for everybody with bones: otherwise the renderer looks for another program at every second figure.
const bodies = {}, BONES = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking });
function fuse(rig) {
  const joints = [{ parent: -1, at: [0, 0, 0], o: rig.g }], pos = [], nor = [], col = [], own = [], glow = [], idx = [];
  const walk = (o, j) => {
    for (const c of o.children) {
      if (c.isMesh) {
        const { position: p, normal: n, color: k } = c.geometry.attributes;
        const first = glow.length, order = c.geometry.index?.array || Array.from({ length: p.count }, (_, i) => i);
        for (const i of order) idx.push(first + i);
        pos.push(...p.array); nor.push(...n.array); col.push(...k.array);
        for (let i = 0; i < p.count; i++) { own.push(j, 0, 0, 0); glow.push(c.material === M.glow ? 1 : 0); }
      } else if (c.userData.joint) { joints.push({ parent: j, at: c.position.toArray(), o: c }); walk(c, joints.length - 1); } else walk(c, j);
    }
  };
  walk(rig.g, 0);
  const g = new T.BufferGeometry(), n = glow.length, of = (o) => joints.findIndex((q) => q.o === o), weight = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) weight[i * 4] = 1;
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new T.Float32BufferAttribute(nor, 3));
  g.setAttribute("color", new T.Float32BufferAttribute(col, 3));
  g.setAttribute("skinIndex", new T.Uint8BufferAttribute(own, 4));
  g.setAttribute("skinWeight", new T.BufferAttribute(weight, 4));
  g.setAttribute("glow", new T.Float32BufferAttribute(glow, 1));
  g.setIndex(idx);
  const names = { hips: of(rig.hips), torso: of(rig.torso), head: of(rig.head), hold: of(rig.hold), arms: rig.arms.map((a) => [of(a.up), of(a.low), of(a.hand)]), legs: rig.legs.map((a) => [of(a.up), of(a.low)]), more: Object.entries(rig.more || {}).map(([k, o]) => [k, of(o)]) };
  rig.g.traverse((m) => m.isMesh && m.geometry.dispose());
  return { g, names, joints: joints.map(({ parent, at }) => ({ parent, at })) };
}
function clone({ g, names: q, joints }) {
  const bones = joints.map(({ at }) => { const b = new T.Bone(); b.position.set(...at); return b; });
  joints.forEach(({ parent }, i) => parent >= 0 && bones[parent].add(bones[i]));
  const m = new T.SkinnedMesh(g, SKIN);
  m.castShadow = m.receiveShadow = true;
  m.frustumCulled = false;
  m.userData.shared = true;
  m.customDepthMaterial = BONES;
  bones[0].add(m);
  m.bind(new T.Skeleton(bones, bones.map(() => new T.Matrix4())), new T.Matrix4());
  return { g: bones[0], hips: bones[q.hips], torso: bones[q.torso], head: bones[q.head], hold: bones[q.hold], arms: q.arms.map(([up, low, hand]) => ({ up: bones[up], low: bones[low], hand: bones[hand] })), legs: q.legs.map(([up, low]) => ({ up: bones[up], low: bones[low] })), more: Object.fromEntries(q.more.map(([k, i]) => [k, bones[i]])) };
}
export { fuse, clone };
// From the same coarser pieces as the zombies: whoever is always seen from above needs no more.
export const coarsely = (f) => { rough = true; try { return f(); } finally { rough = false; } };
// v: which of the five of his kind, so that in a crowd no two neighbours wear the same.
export function infected(kind, v = Math.floor(Math.random() * 5)) {
  const key = kind + v;
  if (!bodies[key]) { rough = true; bodies[key] = apart(kind.length * 991 + kind.charCodeAt(0) * 37 + v * 4513, () => fuse(dead(kind, v))); rough = false; }
  return clone(bodies[key]);
}
function dead(kind, v) {
  const skin = pick([0x8b9a78, 0x7e8f7c, 0x9aa083, 0x838b80]);
  const base = { skin, torn: true, eyes: 0xffa04a, dark: 0x1c1816, boots: 0x2a2320, pants: pick([0x39404a, 0x4a4035, 0x32372f]), hair: pick([0, 1, 5, 4]), hairColor: pick([0x2a2320, 0x55504a, 0x4b3524]) };
  if (known(kind)) return brood(kind, v, base);
  if (kind === "runner") return human({ ...base, top: 0x8a4a2a, cap: 0x70391f, eyes: 0xff6a3a, jacket: false });
  if (kind === "heavy") return human({ ...base, top: 0x46525a, wide: 1.32, hair: 1, eyes: 0xffc04a });
  // The dead of the farm, the town and the hospital.
  const lady = v % 2 === 1;
  if (kind === "farmer") return human({ ...base, top: [0xa8483a, 0x6a7a4a, 0x8a6a3a, 0xa8583a, 0x5a6a7a][v], apron: v % 2 ? 0 : 0x3f5a7a, pants: 0x3f5270, hat: v < 3 ? 0xd8b870 : 0, boots: 0x4a3626 });
  if (kind === "citizen") return human({ ...base, female: lady, hair: lady ? [3, 4][v >> 2] ?? 4 : [0, 1, 5][v % 3], jacket: v === 2 || v === 4, trim: 0x3a3c40, top: [0xb8a890, 0x8a3c4c, 0x4a5c74, 0xc88a3c, 0x5c6a58][v], pants: [0x3a4656, 0x2e3036, 0x5a4a3c, 0x3c3a44, 0x46505a][v] });
  if (kind === "sprinter") return human({ ...base, eyes: 0xff5a2a, top: [0xd8542a, 0x3a7a9a, 0xc8b83a, 0x9a3a5a, 0x4a8a4a][v], cap: [0xc84a24, 0x2f6a88, 0xb8a830, 0x8a3050, 0x3f7a40][v], pants: 0x24282e, boots: 0xd8d4c8 });
  if (kind === "cop") return human({ ...base, torn: false, eyes: 0xffb04a, top: 0x34506e, armor: 0x1c242c, pants: 0x202c3a, boots: 0x15171a, ...(v % 2 ? { helmet: 0x24303c } : { cap: 0x1c2834, capTrim: 0x3a4c60 }) });
  if (kind === "brute") return human({ ...base, wide: 1.46, hair: 5, eyes: 0xffc04a, top: [0x7a3a32, 0x54606a, 0x6a5a3a, 0x5a3a44, 0x4a5a4a][v], apron: 0xd0c4b0, pants: 0x34363a });
  if (kind === "patient") return human({ ...base, female: lady, hair: lady ? 4 : [0, 5, 1][v % 3], top: 0x9cc6c2, coat: 0x9cc6c2, shorts: true, pants: 0x9cc6c2, boots: skin, bare: true, eyes: 0xe8f05a });
  if (kind === "medic") return human({ ...base, female: lady, hair: lady ? 3 : 0, top: 0xe4e8e4, coat: 0xe4e8e4, pants: 0x3f7f7c, mask: 0x8ac0c4, boots: 0xe0e0da, eyes: 0xffd04a });
  if (kind === "soldier") return human({ ...base, torn: false, eyes: 0xff7a3a, top: 0x5c6a48, armor: 0x3c4836, pouch: 0x55603f, helmet: 0x4a5a3c, pants: 0x545e42, boots: 0x1c1c18, mask: v % 2 ? 0x2a2e2a : 0 });
  if (kind === "zero") return human({ ...base, skin: 0xb4bca8, wide: 1.5, hair: 5, top: 0xb4bca8, coat: 0x9ab4b0, shorts: true, pants: 0xa0aa98, boots: 0xb4bca8, hivis: true, eyes: 0x7aff5a });
  if (kind === "boss") return human({ ...base, top: 0xb8642a, wide: 1.34, hivis: true, helmet: 0xd99a2c, torn: true, eyes: 0xff3b22, pants: 0x3a3d3c });
  return human({ ...base, top: pick([0x6a4a44, 0x4f5a4c, 0x5a5548, 0x475566, 0x74624c]) });
}
export function beast(kind) {
  const deer = kind === "deer", g = new T.Group(), body = joint(g, 0, deer ? 0.95 : 0.62), black = kind === "hound", fur = deer ? 0x8d5f3c : black ? 0x1b1b20 : 0x5d5f62, pale = deer ? 0xcdb393 : black ? 0x5c3820 : 0x8f8f8c;
  const k = new Kit();
  k.add("plain", ball, fur, [0, 0, 0], deer ? [0.38, 0.45, 1.05] : [0.32, 0.38, 0.95]).add("plain", ball, fur, [0, 0.04, deer ? 0.3 : 0.26], deer ? [0.36, 0.47, 0.5] : [0.36, 0.44, 0.48]);
  k.add("plain", ball, pale, [0, -0.09, 0], deer ? [0.31, 0.34, 0.86] : [0.25, 0.28, 0.75]);
  k.add("plain", deer ? ball : cone, deer ? 0xe8dcc8 : fur, [0, deer ? 0.1 : 0.02, deer ? -0.53 : -0.62], deer ? [0.1, 0.17, 0.1] : [0.15, 0.55, 0.15], [deer ? 0.4 : -2, 0, 0]);
  if (black) k.add("shiny", torus, 0xd8301c, [0, 0.09, 0.42], [0.3, 0.33, 0.5], [0.5, 0, 0]);
  k.mesh(body);
  const head = joint(body, 0, deer ? 0.13 : 0.1, deer ? 0.44 : 0.42), n = new Kit();
  if (deer) n.add("plain", capsule(0.09, 0.4), fur, [0, 0.2, 0.11], [1, 1, 1.15], [0.5, 0, 0]);
  const hy = deer ? 0.47 : 0.12, hz = deer ? 0.28 : 0.13;
  n.add("plain", ball, fur, [0, hy, hz], [0.2, 0.21, 0.27]).add("plain", ball, pale, [0, hy - 0.04, hz + 0.16], [0.11, 0.11, 0.24]).add("plain", ball, 0x15110f, [0, hy - 0.02, hz + 0.27], [0.055, 0.045, 0.04]);
  for (const i of [-1, 1]) {
    n.add("plain", cone, fur, [i * (deer ? 0.13 : 0.07), hy + 0.13, hz - 0.05], [0.08, 0.17, 0.05], [0, 0, i * (deer ? -0.95 : -0.15)]);
    n.add(deer ? "plain" : "glow", ball, deer ? 0x120e0c : 0xffc65a, [i * 0.082, hy + 0.03, hz + 0.075], [0.03, 0.03, 0.03]);
    if (deer) for (const [x, y, z, l, r] of [[0.1, 0.25, -0.03, 0.34, -0.35], [0.19, 0.4, -0.01, 0.2, 0.25], [0.2, 0.42, -0.06, 0.24, -0.85]]) n.add("plain", cyl, 0xb59d79, [i * x, hy + y, hz + z], [0.028, l, 0.028], [0, 0, i * r]);
  }
  n.mesh(head);
  const legs = [];
  for (const z of [0.33, -0.35]) for (const i of [-1, 1]) {
    const up = joint(body, i * 0.12, -0.08, z), low = joint(up, 0, deer ? -0.42 : -0.26), len = deer ? 0.42 : 0.26;
    new Kit().add("plain", capsule(0.055, len * 0.7), fur, [0, -len / 2, 0], [1, 1, 1.35]).mesh(up);
    new Kit().add("plain", capsule(0.03, len * 0.8), fur, [0, -len / 2, 0]).add("plain", ball, 0x1f1915, [0, -len, 0.015], [0.075, 0.07, 0.1]).mesh(low);
    legs.push({ up, low });
  }
  return { g, hips: body, torso: body, head, arms: [], legs, beast: true };
}

// Walk cycle, crouch, swing. act runs 0..1 through one attack.
export function pose(r, { phase = 0, move = 0, crouch = 0, act = 0, left = 0, idle = 0, undead = false, chop = false, aim = 0 }) {
  const s = Math.sin(phase), breath = Math.sin(idle * 1.7) * 0.02;
  if (r.beast) {
    r.legs.forEach((l, i) => {
      const a = Math.sin(phase + (i % 3 ? Math.PI : 0)) * 0.72 * move;
      l.up.rotation.x = a;
      l.low.rotation.x = Math.max(0, -a) * 1.1 + 0.05;
    });
    r.head.rotation.x = move > 0.1 ? 0.1 : 0.35 + Math.sin(idle * 0.6) * 0.45;
    r.hips.position.y = (r.y0 ??= r.hips.position.y) + Math.abs(Math.cos(phase)) * 0.09 * move;
    if (act) r.hips.position.z = Math.sin(act * Math.PI) * 0.4;
    return;
  }
  const swing = 0.62 * move * (1 - crouch * 0.25);
  r.legs.forEach((l, i) => {
    const a = (i ? -s : s) * swing, lift = Math.max(0, (i ? 1 : -1) * Math.cos(phase)) * move;
    l.up.rotation.x = -a - crouch * 0.98 - lift * 0.25;
    l.low.rotation.x = 0.06 + lift * 0.95 + crouch * 1.45;
    l.up.rotation.z = (i ? 1 : -1) * (0.03 + crouch * 0.08);
  });
  r.hips.position.y = 0.92 - crouch * 0.29 + Math.abs(s) * 0.035 * move - 0.02 * move;
  let twist = s * 0.12 * move, lean = 0.05 + 0.09 * move + crouch * 0.55 + breath;
  r.arms.forEach((a, i) => {
    a.up.rotation.set((i ? s : -s) * 0.55 * move + 0.05 - crouch * 0.35, 0, (i ? 1 : -1) * (0.13 + breath));
    a.low.rotation.set(-0.32 - 0.42 * move - crouch * 0.4, 0, 0);
  });
  if (undead) {
    lean += 0.16;
    r.arms[0].up.rotation.set(-1.15 + Math.sin(idle * 2.1) * 0.1, 0, -0.12);
    r.arms[1].up.rotation.set(-1.32 + Math.cos(idle * 1.8) * 0.1, 0, 0.1);
    r.head.rotation.z = Math.sin(idle * 1.3) * 0.16 + 0.1;
  }
  if (act > 0) {
    // Wind up, strike, recover.
    const up = act < 0.38 ? act / 0.38 : act < 0.56 ? 1 - (act - 0.38) / 0.18 * 1.75 : -0.75 * (1 - (act - 0.56) / 0.44);
    const v = up * (undead ? 0.8 : 1);
    r.arms[1].up.rotation.set(-1.25 - v * 1.05, 0, 0.1 - v * 0.2);
    r.arms[1].low.rotation.set(-0.5 - Math.max(0, v) * 0.8, 0, 0);
    if (chop || undead) {
      r.arms[0].up.rotation.set(-1.2 - v * 0.95, 0, 0.32);
      r.arms[0].low.rotation.set(-0.6 - Math.max(0, v) * 0.7, 0, 0);
    }
    twist += v * 0.55;
    lean -= v * 0.2;
  }
  if (left > 0) {
    // The same with his other hand.
    const v = left < 0.38 ? left / 0.38 : left < 0.56 ? 1 - ((left - 0.38) / 0.18) * 1.75 : -0.75 * (1 - (left - 0.56) / 0.44);
    r.arms[0].up.rotation.set(-1.25 - v * 1.05, 0, -0.1 + v * 0.2);
    r.arms[0].low.rotation.set(-0.5 - Math.max(0, v) * 0.8, 0, 0);
    twist -= v * 0.55;
    lean -= v * 0.2;
  }
  if (aim > 0) {
    // Both hands on the gun; the recoil lifts them for a moment.
    const kick = Math.max(0, aim - 1) * 0.35;
    lean *= 0.4;
    twist = 0;
    r.arms[1].up.rotation.set(-1.42 - lean - kick, 0, -0.06);
    r.arms[1].low.rotation.set(-0.08, 0, 0);
    r.arms[0].up.rotation.set(-1.25 - lean - kick, 0, 0.62);
    r.arms[0].low.rotation.set(-0.3, 0, 0);
  }
  r.torso.rotation.set(lean, twist, 0);
  r.head.rotation.x = -lean * 0.55;
}

// The motorcycle and what belongs to it, see moto.js.
const metalwork = (draw, seed) => { const b = new Batch(); b.at(0, 0); draw(b); return unpack(b, [Infinity], seed); };
// Items double as icons and as things in the hero's hand. Handles point up.
const ICONS = { ...RIDES, ...UPRIGHT, ...CURIOS, ...SMALLPARTS };
// What is drawn elsewhere with the tools of this file, and told here once that is there: the parts of the bicycle, see rigicons.js.
export const MORE = {};
// picture: for the windows. Tools and weapons are other models there than those in his hand and in the world, see heldtools.js.
export function item(k, picture = false) {
  if (MORE[k]) return MORE[k]();
  if (!picture && isTool(k)) return tool(k);
  // What can be hung on the car, for its window.
  if (k.startsWith("kit-")) return { mesh: (at) => { const g = new T.Group(), m = emblem(k.slice(4)); m.rotation.y = { ram: -0.9, rack: -0.7, spikes: -1.15, plates: -1.2, turbo: -0.35 }[k.slice(4)]; g.add(m); at?.add(g); return g; } };
  if (ICONS[k]) return { mesh: (at) => { const m = metalwork(ICONS[k][0]), g = new T.Group(); m.rotation.y = ICONS[k][1]; g.add(m); at?.add(g); return g; } };
  // Firearms point up like every handle, the grip goes towards +z. They are the parts from the table in one piece.
  if (isArm(k)) return arm(k);
  if (isTitan(k)) return thing(k);
  if (isFruit(k)) return fruit(k);
  // Stand-ins until these have a picture of their own.
  const like = { titanpick: "pick", sledge: "pick", titan: "lead" }[k];
  if (like) return item(like);
  // The home of one of the people: "hut:carpenter".
  if (k.includes(":")) return { mesh: (at) => { const m = home(...k.split(":")); at?.add(m); return m; } };
  const g = new Kit(), P = Math.PI;
  if (k === "chainsaw") return chainsaw(g, { box, cyl, ball, torus, capsule });
  const handle = (l, r = 0.045) => g.add("wood", cyl, 0xffffff, [0, l / 2 - 0.12, 0], [r * 1.6, l, r * 1.6]);
  if (k === "bat") g.add("wood", lathe([[0.001, -0.12], [0.05, -0.115], [0.05, -0.085], [0.028, -0.07], [0.03, 0.15], [0.058, 0.5], [0.062, 0.72], [0.04, 0.78], [0.001, 0.79]]), 0xffd9a4).add("plain", cyl, 0x40251a, [0, 0.03, 0], [0.066, 0.2, 0.066]);
  if (k === "axe") handle(0.85).add("shiny", box, 0x8f9aa0, [0, 0.64, 0.09], [0.05, 0.15, 0.17]).add("shiny", box, 0xc5ced0, [0, 0.64, 0.2], [0.025, 0.26, 0.09]);
  if (k === "pick") { handle(0.9); for (let i = -3; i <= 3; i++) g.add("shiny", box, 0x7f8a90, [0, 0.72 - i * i * 0.016, i * 0.1], [0.06 - Math.abs(i) * 0.008, 0.08 - Math.abs(i) * 0.012, 0.115], [i * 0.2, 0, 0]); }
  if (k === "knife") g.add("wood", box, 0xd8b48a, [0, 0.02, 0], [0.055, 0.24, 0.075]).add("plain", torus, 0xb39a68, [0, 0.12, 0], [0.075, 0.095, 0.12], [P / 2, 0, 0]).add("shiny", box, 0x9aa6aa, [0, 0.32, 0.005], [0.024, 0.36, 0.09]).add("shiny", box, 0xd4dcde, [0, 0.31, 0.052], [0.012, 0.34, 0.03]).add("shiny", box, 0x9aa6aa, [0, 0.51, 0.02], [0.022, 0.1, 0.07], [0.55, 0, 0]);
  if (k === "spear") { handle(1.7, 0.03); g.add("shiny", cone, 0xc4cbca, [0, 1.68, 0], [0.11, 0.3, 0.05]).add("plain", cyl, 0xb39a68, [0, 1.5, 0], [0.075, 0.12, 0.075]); }
  if (k === "fork") fork(g);
  if (k === "machete") g.add("plain", box, 0x33241b, [0, 0, 0], [0.045, 0.2, 0.06]).add("shiny", box, 0xc2ccd0, [0, 0.36, 0.015], [0.018, 0.54, 0.1]).add("shiny", box, 0xc2ccd0, [0, 0.63, 0.03], [0.018, 0.13, 0.1], [0.5, 0, 0]);
  if (k === "fiber") for (let i = 0; i < 16; i++) g.add("plain", blade, [0xb79a4e, 0x9d8a3f, 0xcdb465][i % 3], [Math.sin(i * 2) * 0.03, 0, Math.cos(i * 2) * 0.03], [0.05, 0.7 + (i % 4) * 0.09, 0.55], [-0.08, i * 2.4, 0]).add("plain", torus, 0x7a6330, [0, 0.12, 0], [0.13, 0.13, 0.18], [P / 2, 0, 0]);
  if (k === "rope") { for (let i = 0; i < 5; i++) g.add("plain", torus, i % 2 ? 0xcaa768 : 0xb08c50, [Math.sin(i * 2) * 0.03, i * 0.06, Math.cos(i * 2) * 0.03], [0.62, 0.62, 0.5], [P / 2, 0, 0]); g.add("plain", cyl, 0xcaa768, [0.32, 0.03, 0.15], [0.07, 0.4, 0.07], [P / 2, 0.6, 0]); }
  if (k === "cloth") for (let i = 0; i < 4; i++) g.add("canvas", box, [0xe9e0c0, 0xffffff, 0xd8d0b0, 0xf4efd8][i], [0, i * 0.08, 0], [0.62 - i * 0.02, 0.07, 0.5], [0, i * 0.09 - 0.1, 0]);
  if (k === "hide") { const s = new T.Shape([[0, 0.44], [0.16, 0.3], [0.38, 0.4], [0.27, 0.12], [0.28, -0.14], [0.4, -0.38], [0.14, -0.3], [0, -0.42], [-0.14, -0.3], [-0.4, -0.38], [-0.28, -0.14], [-0.27, 0.12], [-0.38, 0.4], [-0.16, 0.3]].map((p) => new T.Vector2(...p))); const e = new T.ExtrudeGeometry(s, { depth: 0.03, bevelSize: 0.03, bevelThickness: 0.02, bevelSegments: 2 }); g.add("plain", e, 0x9a673f).add("plain", e, 0xc99f70, [0, 0.01, 0.03], [0.74, 0.74, 1]); }
  if (k === "nails") for (let i = 0; i < 7; i++) { const a = i * 1.3, x = Math.sin(i * 5) * 0.14, z = Math.cos(i * 3) * 0.14; g.add("shiny", cyl, 0xa9b2b6, [x, 0.05 + i * 0.03, z], [0.04, 0.55, 0.04], [P / 2, a, 0]).add("shiny", cyl, 0xc4cccf, [x + Math.sin(a) * 0.28, 0.05 + i * 0.03, z + Math.cos(a) * 0.28], [0.12, 0.025, 0.12], [P / 2, a, 0]); }
  if (k === "bolts") for (const [x, z, a] of [[-0.12, 0.05, 0.5], [0.17, -0.1, 2], [0.05, 0.22, 3.6]]) g.add("shiny", new T.CylinderGeometry(0.13, 0.13, 0.1, 6), 0x8b9499, [x, 0.13, z], [1, 1, 1], [P / 2 - 0.3, a, 0]).add("shiny", cyl, 0xb4bcbf, [x - Math.sin(a) * 0.16, 0.12, z - Math.cos(a) * 0.16], [0.12, 0.28, 0.12], [P / 2 - 0.3, a, 0]);
  if (k === "tape") {
    // A roll of insulating tape around its cardboard core, with the loose end, seen a little from the side.
    const turn = [0.16, 0.66, 0], tilt = new T.Euler(...turn), at = (...p) => new T.Vector3(...p).applyEuler(tilt).toArray();
    const ring = (r, R, d) => { const s = new T.Shape().absarc(0, 0, R, 0, P * 2, false); s.holes.push(new T.Path().absarc(0, 0, r, 0, P * 2, true)); return new T.ExtrudeGeometry(s, { depth: d, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 1, curveSegments: 22 }).translate(0, 0, -d / 2); };
    g.add("shiny", ring(0.19, 0.3, 0.2), 0x2f6fb0, [0, 0, 0], [1, 1, 1], turn).add("plain", ring(0.15, 0.178, 0.22), 0xd0b485, [0, 0, 0], [1, 1, 1], turn).add("shiny", box, 0x4a8fd2, at(0.2, -0.313, 0), [0.44, 0.02, 0.2], turn);
  }
  if (k === "meat" || k === "roast") { const raw = k === "meat"; g.add("plain", ball, raw ? 0xb13233 : 0x7a4320, [0, 0, 0], [0.8, 0.2, 0.55]).add("plain", torus, raw ? 0xeed3bd : 0x5a2e15, [0, 0.01, 0], [0.76, 0.52, 0.55], [P / 2, 0, 0]).add("plain", ball, 0xf0e6d2, [0.16, 0.08, 0.04], [0.16, 0.07, 0.13]); for (let i = 0; i < 3; i++) g.add("plain", box, raw ? 0xe2a294 : 0x3d1e0e, [-0.2 + i * 0.12, 0.1, 0], [0.025, 0.02, 0.3], [0, 0.5, 0]); }
  if (k === "can") g.add("shiny", cyl, 0xb9c0c2, [0, 0.3, 0], [0.42, 0.62, 0.42]).add("plain", cyl, 0xb8512a, [0, 0.3, 0], [0.43, 0.44, 0.43]).add("plain", cyl, 0xe7c16a, [0, 0.3, 0], [0.435, 0.17, 0.435]).add("shiny", torus, 0xd6dbdc, [0, 0.61, 0], [0.37, 0.37, 0.2], [P / 2, 0, 0]);
  if (k === "water") g.add("shiny", lathe([[0.001, 0], [0.15, 0.01], [0.16, 0.12], [0.145, 0.2], [0.16, 0.28], [0.16, 0.5], [0.06, 0.68], [0.055, 0.74], [0.001, 0.75]]), 0x5fb4d6).add("plain", cyl, 0x2b63a8, [0, 0.76, 0], [0.14, 0.08, 0.14]).add("plain", cyl, 0xe4eef2, [0, 0.38, 0], [0.327, 0.17, 0.327]);
  if (k === "cap") cap(g, 1.7, 0, -0.1);
  if (k === "jacket") { g.add("plain", chestGeo, 0x6a7250, [0, 0, 0], [1.25, 1.1, 0.8]).add("plain", torus, 0xb59b72, [0, 0.55, 0.02], [0.32, 0.28, 0.8], [P / 2, 0, 0]).add("plain", box, 0x2a2a20, [0, 0.25, 0.165], [0.025, 0.48, 0.02]); for (const i of [-1, 1]) g.add("plain", capsule(0.085, 0.42), 0x5d6547, [i * 0.32, 0.23, 0], [1, 1, 1], [0, 0, i * 0.3]).add("plain", box, 0x515840, [i * 0.12, 0.13, 0.15], [0.12, 0.11, 0.03]); }
  if (k === "jeans") { g.add("plain", box, 0x4c6382, [0, 0.62, 0], [0.42, 0.2, 0.24]).add("plain", box, 0x4a3120, [0, 0.71, 0], [0.43, 0.05, 0.25]); for (const i of [-1, 1]) g.add("plain", capsule(0.11, 0.5), 0x4c6382, [i * 0.115, 0.28, 0]).add("plain", ball, 0x71869f, [i * 0.115, 0.32, 0.08], [0.13, 0.2, 0.08]); }
  if (k === "boots") for (const i of [-1, 1]) g.add("plain", ball, 0x744d30, [i * 0.17, 0.08, 0.1 + i * 0.05], [0.24, 0.2, 0.56]).add("plain", cyl, 0x744d30, [i * 0.17, 0.25, -0.03 + i * 0.05], [0.22, 0.36, 0.25]).add("plain", box, 0x1f1712, [i * 0.17, 0, 0.08 + i * 0.05], [0.21, 0.06, 0.54]).add("plain", cyl, 0xc4a274, [i * 0.17, 0.42, -0.03 + i * 0.05], [0.24, 0.05, 0.27]);
  if (k === "crate") chestBox(g);
  if (LOGS[k]) for (const [x, y] of [[-0.17, 0], [0.17, 0], [0, 0.29]]) {
    const [bark, cut] = LOGS[k];
    g.add(k === "birchlog" ? "plain" : "bark", cyl, bark, [x, y, 0], [0.32, 0.95, 0.32], [P / 2, 0, 0]);
    for (const e of [-1, 1]) g.add("plain", cyl, cut, [x, y, e * 0.478], [0.27, 0.012, 0.27], [P / 2, 0, 0]).add("plain", cyl, 0x9a744a, [x, y, e * 0.485], [0.1, 0.012, 0.1], [P / 2, 0, 0]);
    if (k === "birchlog") for (let i = 0; i < 9; i++) g.add("plain", box, 0x2a2725, [x + Math.sin(i * 2.4) * 0.155, y + Math.cos(i * 2.4) * 0.155, -0.4 + i * 0.1], [0.1, 0.02, 0.03], [0, 0, -i * 2.4]);
  }
  if (PLANKS[k]) for (let i = 0; i < 3; i++) g.add(k === "birchplank" ? "plain" : "wood", box, PLANKS[k][i], [i === 2 ? 0.02 : i * 0.38 - 0.19, i === 2 ? 0.12 : 0, i * -0.03], [0.34, 0.1, 1.05], [0, i === 2 ? 0.12 : 0, 0]);
  if (ROCKS[k]) for (let i = 0; i < 6; i++) { const a = i * 1.05, r = i ? 0.24 : 0; g.add("rock", stones[i % 4], ROCKS[k][i % 2], [Math.cos(a) * r, i ? 0.12 : 0.26, Math.sin(a) * r], [0.36, 0.3, 0.34], [a, a, 0]); }
  if (k === "plastic") for (let i = 0; i < 4; i++) g.add("shiny", box, [0x3a8fb0, 0xd8dde0, 0xd06a3a, 0x55b0c8][i], [i * 0.05 - 0.07, i * 0.1, i * -0.03], [0.62, 0.07, 0.8], [0, i * 0.3 - 0.4, 0]);
  if (k === "copper" || k === "coal") for (let i = 0; i < 6; i++) { const a = i * 1.05, r = i ? 0.24 : 0; g.add("rock", stones[i % 4], k === "coal" ? 0x2b2c31 : i % 2 ? 0x3f8f78 : 0x9a6a4c, [Math.cos(a) * r, i ? 0.12 : 0.26, Math.sin(a) * r], [0.36, 0.3, 0.34], [a, a, 0]); }
  if (INGOT[k]) for (const [x, y, z] of [[-0.17, 0.08, 0], [0.17, 0.08, 0], [0, 0.23, 0]]) g.add("shiny", bar, INGOT[k], [x, y, z], [0.2, 0.15, 0.62]);
  if (k === "spring") for (let i = 0; i < 8; i++) g.add("shiny", torus, i % 2 ? 0xb9c6cc : 0x8b9aa2, [0, i * 0.085, 0], [0.42, 0.42, 0.42], [P / 2 + 0.12, 0, 0]);
  if (k === "tube") g.add("shiny", cyl, 0x59666e, [0, 0.35, 0], [0.13, 1.05, 0.13]).add("shiny", cyl, 0x0d1012, [0, 0.88, 0], [0.075, 0.02, 0.075]).add("shiny", cyl, 0x7d8b93, [0, -0.1, 0], [0.19, 0.2, 0.19]);
  if (k === "receiver") g.add("shiny", box, 0x6b7880, [0, 0.2, 0], [0.7, 0.24, 0.2]).add("shiny", box, 0x20272b, [0.08, 0.24, 0.1], [0.3, 0.1, 0.02]).add("shiny", box, 0x4d585f, [-0.22, 0.02, 0], [0.18, 0.2, 0.14]).add("shiny", cyl, 0xaeb9be, [0.2, 0.3, 0.15], [0.05, 0.16, 0.05], [P / 2, 0, 0]);
  if (k === "plate") for (let i = 0; i < 3; i++) g.add("metal", box, [0x9fb0b8, 0xb8c6cc, 0x8a9aa2][i], [i * 0.04, i * 0.07, i * -0.03], [0.75, 0.05, 0.6], [0, i * 0.12, 0]);
  // What only the masters of a settlement make.
  if (k === "armorplate") for (let i = 0; i < 2; i++) { g.add("shiny", box, i ? 0x8fb0c8 : 0x5b7488, [i * 0.06, i * 0.15, i * -0.05], [0.8, 0.13, 0.62], [0, i * 0.14, 0]); for (const x of [-0.3, 0.3]) for (const z of [-0.2, 0.2]) if (i) g.add("shiny", ball, 0xe0ebf2, [x + 0.06, 0.225, z - 0.05], [0.09, 0.05, 0.09]); }
  if (k === "beam") { for (const [x, y] of [[-0.17, 0.12], [0.17, 0.12], [0, 0.38]]) g.add("wood", box, y > 0.2 ? 0x9a7048 : 0x86603c, [x, y, 0], [0.3, 0.24, 1.15]); for (const z of [-0.4, 0, 0.4]) g.add("shiny", box, 0x59666e, [0, 0.12, z], [0.68, 0.27, 0.09]).add("shiny", box, 0x59666e, [0, 0.38, z], [0.34, 0.27, 0.09]); }
  if (k === "section") railing(g);
  // Two sheets for the flanks and the grille for a window.
  if (k === "cararmor") { g.add("shiny", box, 0x4d5b64, [-0.04, 0.3, -0.1], [1.1, 0.5, 0.07], [-0.2, 0, 0]).add("shiny", box, 0x7f939d, [0.04, 0.24, 0.06], [1.1, 0.44, 0.07], [-0.2, 0, 0]).add("shiny", box, 0xe0722c, [0.04, 0.24, 0.11], [0.9, 0.09, 0.02], [-0.2, 0, 0]); for (let i = 0; i < 5; i++) g.add("shiny", box, 0xb4bec4, [-0.36 + i * 0.18, 0.66, -0.16], [0.05, 0.42, 0.04], [-0.2, 0, 0]); for (const y of [0.47, 0.86]) g.add("shiny", box, 0xb4bec4, [0, y, -0.12 - (y - 0.47) * 0.2], [0.86, 0.06, 0.05], [-0.2, 0, 0]); for (const x of [-0.42, 0.5]) for (const y of [0.1, 0.38]) g.add("shiny", ball, 0xd8e2e8, [x, y, 0.14 - y * 0.18], [0.08, 0.08, 0.05]); }
  // Blue steel plates over dark cloth, a collar, shoulders like shells.
  if (k === "titanarmor") {
    g.add("plain", chestGeo, 0x252d33, [0, 0, 0], [1.22, 1.08, 0.8]).add("shiny", torus, 0xbfe4f8, [0, 0.57, 0.01], [0.32, 0.27, 0.75], [P / 2, 0, 0]);
    // The breast in two halves with an edge between them, three hoops over the belly.
    for (const i of [-1, 1]) g.add("shiny", box, 0x8cc3e2, [i * 0.1, 0.38, 0.135], [0.2, 0.26, 0.07], [-0.1, i * 0.34, 0]).add("shiny", box, 0xbfe4f8, [i * 0.1, 0.5, 0.115], [0.17, 0.03, 0.08], [-0.1, i * 0.34, 0]);
    for (let j = 0; j < 3; j++) g.add("shiny", box, [0x6fa9cc, 0x5b93b8, 0x6fa9cc][j], [0, 0.2 - j * 0.09, 0.13 - j * 0.004], [0.32 - j * 0.02, 0.08, 0.07]);
    g.add("shiny", box, 0xe2f4ff, [0, 0.38, 0.175], [0.03, 0.26, 0.03]).add("plain", box, 0x14181a, [0, -0.06, 0.02], [0.4, 0.05, 0.28]).add("shiny", box, 0xe0b048, [0, -0.06, 0.165], [0.09, 0.07, 0.02]);
    // Shoulders in two layers.
    for (const i of [-1, 1]) g.add("shiny", box, 0x8cc3e2, [i * 0.27, 0.5, 0], [0.22, 0.06, 0.28], [0, 0, i * -0.4]).add("shiny", box, 0x5b93b8, [i * 0.33, 0.41, 0], [0.18, 0.06, 0.26], [0, 0, i * -0.75]).add("shiny", box, 0xbfe4f8, [i * 0.2, 0.545, 0], [0.05, 0.05, 0.29], [0, 0, i * -0.4]);
  }
  if (k === "powder") g.add("canvas", ball, 0xb99f70, [0, 0.2, 0], [0.5, 0.46, 0.46]).add("canvas", cone, 0xa88c5e, [0, 0.48, 0], [0.26, 0.24, 0.26], [P, 0, 0]).add("plain", torus, 0x4a3020, [0, 0.41, 0], [0.2, 0.2, 0.3], [P / 2, 0, 0]).add("plain", cone, 0x25262a, [0.38, 0.05, 0.12], [0.34, 0.12, 0.3]);
  if (k === "nailbat") { g.add("wood", lathe([[0.001, -0.12], [0.05, -0.115], [0.028, -0.07], [0.03, 0.15], [0.06, 0.5], [0.064, 0.72], [0.001, 0.79]]), 0xe0b27c).add("plain", cyl, 0x40251a, [0, 0.03, 0], [0.066, 0.2, 0.066]); for (let i = 0; i < 12; i++) { const a = i * 2.4; g.add("shiny", cone, 0xd3dade, [Math.cos(a) * 0.085, 0.42 + i * 0.028, Math.sin(a) * 0.085], [0.025, 0.13, 0.025], [Math.sin(a) * P / 2, 0, -Math.cos(a) * P / 2]); } }
  // What the farm, the town and the hospital have to offer.
  const jar = (hex, top) => g.add("shiny", cyl, hex, [0, 0.27, 0], [0.42, 0.5, 0.42]).add("shiny", cyl, top, [0, 0.56, 0], [0.44, 0.1, 0.44]).add("plain", box, 0xf4ead0, [0, 0.27, 0.2], [0.26, 0.24, 0.04]);
  if (k === "stew") g.add("shiny", cyl, 0xb9c0c2, [0, 0.24, 0], [0.56, 0.48, 0.56]).add("plain", cyl, 0x4a6a3f, [0, 0.24, 0], [0.57, 0.36, 0.57]).add("plain", cyl, 0xe8d8a8, [0, 0.24, 0], [0.575, 0.13, 0.575]).add("shiny", torus, 0xd6dbdc, [0, 0.48, 0], [0.5, 0.5, 0.2], [P / 2, 0, 0]);
  if (k === "crackers") g.add("plain", box, 0xd89a3c, [0, 0.36, 0], [0.62, 0.72, 0.24]).add("plain", box, 0xf4e6c0, [0, 0.4, 0.121], [0.46, 0.34, 0.01]).add("plain", box, 0xb8683a, [0, 0.4, 0.13], [0.24, 0.24, 0.02], [0, 0, 0.2]).add("plain", box, 0x9a3c2a, [0, 0.12, 0.121], [0.62, 0.12, 0.01]);
  if (k === "seeds") { const a = [-0.18, 0.35, 0.06]; g.add("plain", box, 0xeadfba, [0, 0.42, 0], [0.56, 0.78, 0.1], a).add("plain", box, 0xc8603c, [-0.03, 0.72, -0.05], [0.57, 0.16, 0.11], a).add("plain", box, 0xfff6dc, [0.02, 0.36, 0.06], [0.42, 0.44, 0.02], a); for (const [x, y, s, hue, t] of [[-0.07, 0.38, 0.2, 0x4f9a34, 0.6], [0.11, 0.42, 0.22, 0x7cc648, -0.6]]) g.add("plain", ball, hue, [x, y, 0.1], [s * 0.62, s * 1.25, 0.05], [-0.18, 0.35, t]); g.add("plain", box, 0x5d8a34, [0.02, 0.24, 0.09], [0.03, 0.18, 0.03], a); for (let i = 0; i < 5; i++) g.add("plain", ball, [0xe8cf8a, 0xd8b860][i % 2], [0.2 + (i % 3) * 0.11, 0.03, 0.24 + ((i * 7) % 4) * 0.06], [0.09, 0.05, 0.06], [0, i, 0]); }
  if (k === "choco") g.add("plain", box, 0x8a2f3c, [0, 0.2, 0], [0.86, 0.1, 0.42], [0.3, 0, 0.12]).add("plain", box, 0xe8c050, [0.2, 0.235, 0.02], [0.3, 0.1, 0.43], [0.3, 0, 0.12]).add("plain", box, 0x4a2418, [-0.5, 0.13, 0], [0.24, 0.07, 0.36], [0.3, 0, 0.12]);
  // From the stove: a bowl or a plate, and what lies on it.
  const bowl = (hex, food, r = 0.42) => g.add("shiny", lathe([[0.001, 0], [r * 0.55, 0.01], [r * 0.95, 0.16], [r * 1.04, 0.27], [r * 0.98, 0.27], [r * 0.86, 0.17], [0.001, 0.12]]), hex).add("plain", cyl, food, [0, 0.215, 0], [r * 1.86, 0.03, r * 1.86]);
  const plate = (hex) => g.add("shiny", cyl, hex, [0, 0.03, 0], [1.02, 0.05, 1.02]).add("shiny", torus, hex, [0, 0.06, 0], [1.02, 1.02, 0.35], [P / 2, 0, 0]);
  if (k === "skewer") { plate(0xe6e2d6); for (const [x, z, r] of [[-0.18, 0, 0.3], [0.16, 0.05, -0.25]]) g.add("plain", ball, 0x7a4320, [x, 0.17, z], [0.42, 0.2, 0.3], [0, r, 0]).add("plain", ball, 0x5a2e15, [x + 0.04, 0.22, z - 0.03], [0.26, 0.12, 0.18], [0, r, 0]); for (let i = 0; i < 9; i++) g.add("plain", ball, i % 3 ? 0xb32222 : 0xd8382c, [Math.cos(i * 2.3) * (0.16 + (i % 4) * 0.07), 0.15 + (i % 2) * 0.12, 0.12 + Math.sin(i * 2.3) * 0.22], [0.09, 0.09, 0.09]); g.add("plain", ball, 0x5f8f45, [0.3, 0.12, -0.2], [0.2, 0.05, 0.1], [0, 0.6, 0]); }
  if (k === "broth") { bowl(0x4a6a7a, 0xb9772e); for (const [x, z, c] of [[-0.14, 0.06, 0x7a4320], [0.12, -0.1, 0x7a4320], [0.05, 0.16, 0xe09a3a], [-0.06, -0.16, 0x6f9a4a]]) g.add("plain", ball, c, [x, 0.235, z], [0.16, 0.08, 0.13]); }
  if (k === "ragout") { bowl(0x8a4a34, 0x8a4a1e); for (let i = 0; i < 8; i++) g.add("plain", box, i % 2 ? 0xe07a22 : 0x6a3818, [Math.cos(i * 2.1) * 0.2, 0.25, Math.sin(i * 2.1) * 0.2], [0.15, 0.12, 0.15], [i, i * 1.3, 0]); g.add("plain", ball, 0x5f8f45, [0, 0.31, 0], [0.12, 0.05, 0.1]); }
  if (k === "porridge") { bowl(0xd8cfb8, 0xf0d27a); g.add("plain", ball, 0xe8a428, [0.02, 0.24, 0], [0.34, 0.05, 0.3]); for (let i = 0; i < 6; i++) g.add("plain", ball, 0xf6e08a, [Math.cos(i * 1.4) * 0.24, 0.24, Math.sin(i * 1.4) * 0.24], [0.09, 0.05, 0.09]); g.add("wood", cyl, 0xb08a5e, [0.34, 0.36, 0.05], [0.05, 0.5, 0.05], [0, 0, -0.9]); }
  if (k === "pie") { plate(0xd6dde0); g.add("plain", cyl, 0xc98a42, [0, 0.14, 0], [0.86, 0.18, 0.86]).add("plain", torus, 0xb0722f, [0, 0.23, 0], [0.84, 0.84, 0.5], [P / 2, 0, 0]).add("plain", cyl, 0xe0a640, [0, 0.225, 0], [0.74, 0.02, 0.74]); for (const r of [0, P / 2]) for (const x of [-0.2, 0, 0.2]) g.add("plain", box, 0xd89a4c, [r ? 0 : x, 0.245, r ? x : 0], [0.07, 0.025, 0.72], [0, r, 0]); }
  if (k === "soup") { bowl(0xe07a22, 0xf0922c, 0.44); g.add("plain", ball, 0xf6ead0, [0.04, 0.235, 0.02], [0.26, 0.03, 0.2]); for (let i = 0; i < 5; i++) g.add("plain", ball, 0x6f8a3a, [Math.cos(i * 1.9) * 0.2, 0.24, Math.sin(i * 1.9) * 0.2], [0.07, 0.03, 0.05], [0, i, 0]); }
  if (k === "jam") jar(0xb02c34, 0xd8c078);
  if (k === "honey") jar(0xe8a428, 0xf0ead8);
  if (k === "apple") for (const [x, y, z, c] of [[-0.2, 0.2, 0, 0xc23a2c], [0.2, 0.2, 0.05, 0xd8932c], [0, 0.42, -0.04, 0xb8302a]]) g.add("plain", ball, c, [x, y, z], [0.4, 0.37, 0.4]).add("plain", cyl, 0x5a3a24, [x, y + 0.2, z], [0.03, 0.1, 0.03]);
  if (k === "corn") for (const [x, r] of [[-0.14, 0.25], [0.16, -0.2]]) g.add("plain", ball, 0xf0c03c, [x, 0.4, 0], [0.24, 0.72, 0.24], [0, 0, r]).add("plain", cone, 0x7a9a44, [x + r * 0.7, 0.12, 0.02], [0.26, 0.4, 0.2], [P, 0, r]);
  if (k === "gourd") { for (let i = 0; i < 7; i++) g.add("plain", ball, i % 2 ? 0xe07a22 : 0xd06a1a, [Math.cos(i * 0.898) * 0.16, 0.26, Math.sin(i * 0.898) * 0.16], [0.42, 0.48, 0.42]); g.add("plain", cyl, 0x6a7a3a, [0.02, 0.54, 0], [0.08, 0.18, 0.08], [0, 0, -0.2]); }
  if (k === "soda") g.add("shiny", lathe([[0.001, 0], [0.13, 0.01], [0.14, 0.42], [0.05, 0.62], [0.05, 0.74], [0.001, 0.75]]), 0xe07a2c).add("plain", cyl, 0xc8342a, [0, 0.76, 0], [0.12, 0.06, 0.12]).add("plain", cyl, 0xfff0d0, [0, 0.26, 0], [0.285, 0.18, 0.285]);
  if (k === "kit") g.add("plain", box, 0xb8342a, [0, 0.26, 0], [0.86, 0.5, 0.34]).add("plain", box, 0xf6f2ea, [0, 0.27, 0.172], [0.32, 0.1, 0.02]).add("plain", box, 0xf6f2ea, [0, 0.27, 0.172], [0.1, 0.32, 0.02]).add("plain", torus, 0x2a2c2e, [0, 0.55, 0], [0.3, 0.24, 0.3]).add("shiny", box, 0xc8ced0, [-0.3, 0.42, 0.175], [0.08, 0.08, 0.02]).add("shiny", box, 0xc8ced0, [0.3, 0.42, 0.175], [0.08, 0.08, 0.02]);
  if (k === "kevlar") { g.add("plain", cyl, 0x4a5644, [0, 0.16, 0], [0.32, 0.9, 0.32], [0, 0, P / 2]).add("plain", cyl, 0x2e362c, [0.452, 0.16, 0], [0.2, 0.01, 0.2], [0, 0, P / 2]).add("plain", box, 0x55624c, [0, 0.02, 0.26], [0.88, 0.03, 0.4]); }
  if (k === "motor") { g.add("shiny", cyl, 0x3f7a9a, [0, 0.28, 0], [0.48, 0.62, 0.48], [0, 0, P / 2]).add("shiny", cyl, 0xc8d0d4, [0.42, 0.28, 0], [0.09, 0.3, 0.09], [0, 0, P / 2]).add("shiny", box, 0x2f3a40, [0, 0.03, 0], [0.5, 0.06, 0.46]).add("shiny", box, 0x2f5a74, [0, 0.55, 0], [0.24, 0.12, 0.2]); for (let i = 0; i < 5; i++) g.add("shiny", torus, 0x2f5a74, [-0.22 + i * 0.1, 0.28, 0], [0.5, 0.5, 0.2], [0, P / 2, 0]); }
  if (k === "battery") { g.add("plain", box, 0x23272b, [0, 0.24, 0], [0.76, 0.46, 0.42]).add("plain", box, 0xc8342a, [0, 0.24, 0.212], [0.6, 0.16, 0.01]).add("plain", box, 0x33393e, [0, 0.49, 0], [0.8, 0.05, 0.46]); for (const [x, c] of [[-0.24, 0xc8342a], [0.24, 0x7a8a94]]) g.add("shiny", cyl, c, [x, 0.55, 0.06], [0.11, 0.09, 0.11]); }
  if (k === "disc") { g.add("shiny", new T.CylinderGeometry(0.44, 0.44, 0.05, 26), 0xaeb8bd, [0, 0.42, 0], [1, 1, 1], [P / 2, 0, 0]).add("plain", new T.CylinderGeometry(0.17, 0.17, 0.06, 18), 0xc8342a, [0, 0.42, 0], [1, 1, 1], [P / 2, 0, 0]).add("plain", cyl, 0x15181a, [0, 0.42, 0.005], [0.09, 0.065, 0.09], [P / 2, 0, 0]); for (let i = 0; i < 14; i++) g.add("shiny", box, 0xd8e0e4, [Math.cos(i * 0.449) * 0.44, 0.42 + Math.sin(i * 0.449) * 0.44, 0], [0.08, 0.06, 0.045], [0, 0, i * 0.449]); }
  if (k === "wheel" || k === "chain") part(g, k, { cyl, box });
  if (k === "crowbar") g.add("shiny", cyl, 0xb83a2c, [0, 0.3, 0], [0.055, 0.84, 0.055]).add("shiny", cyl, 0xb83a2c, [0, 0.75, 0.04], [0.055, 0.14, 0.055], [0.6, 0, 0]).add("shiny", box, 0xc8d0d4, [0, 0.79, 0.12], [0.07, 0.04, 0.13], [0.5, 0, 0]).add("shiny", box, 0xc8d0d4, [0, -0.16, 0.02], [0.075, 0.12, 0.025], [0.25, 0, 0]);
  if (k === "cutter") g.add("shiny", box, 0xe0a030, [0, 0.2, 0.02], [0.24, 0.42, 0.3]).add("plain", box, 0x24282c, [0, -0.06, 0.1], [0.12, 0.26, 0.12], [0.3, 0, 0]).add("plain", torus, 0x24282c, [0, 0.36, -0.2], [0.3, 0.34, 0.3], [0, P / 2, 0]).add("shiny", box, 0x3c464c, [0, 0.5, 0.02], [0.12, 0.24, 0.12]).add("shiny", new T.CylinderGeometry(0.27, 0.27, 0.03, 24), 0xc2ccd2, [0.09, 0.72, 0.04], [1, 1, 1], [0, 0, P / 2]).add("shiny", new T.CylinderGeometry(0.29, 0.29, 0.07, 24, 1, false, 0, P), 0xb83a2c, [0.09, 0.72, 0.04], [1, 1, 1], [0, 0, P / 2]).add("plain", cyl, 0x24282c, [0.11, 0.72, 0.04], [0.12, 0.05, 0.12], [0, 0, P / 2]);
  if (k === "helmet") g.add("plain", new T.SphereGeometry(0.44, 20, 10, 0, P * 2, 0, P * 0.56), 0x55654c, [0, 0.16, 0], [1, 0.94, 1.12]).add("plain", torus, 0x3c4836, [0, 0.1, 0], [0.86, 0.96, 0.3], [P / 2, 0, 0]).add("plain", box, 0x2a2e2a, [0.3, -0.06, 0.1], [0.03, 0.34, 0.05], [0, 0, 0.25]).add("plain", box, 0x2a2e2a, [-0.3, -0.06, 0.1], [0.03, 0.34, 0.05], [0, 0, -0.25]);
  if (k === "armor") { g.add("plain", chestGeo, 0x34403a, [0, 0, 0], [1.6, 1.15, 1]).add("plain", box, 0x4a5648, [0, 0.36, 0.17], [0.36, 0.2, 0.05]); for (const x of [-0.17, 0, 0.17]) g.add("plain", box, 0x55624c, [x, 0.14, 0.18], [0.14, 0.18, 0.08]); for (const x of [-1, 1]) g.add("plain", ball, 0x3c4a42, [x * 0.29, 0.5, 0], [0.24, 0.18, 0.28]); }
  if (k === "pads") { g.add("plain", box, 0x55604a, [0, 0.62, 0], [0.42, 0.2, 0.24]).add("plain", box, 0x2a2a24, [0, 0.71, 0], [0.43, 0.05, 0.25]); for (const i of [-1, 1]) g.add("plain", capsule(0.11, 0.5), 0x55604a, [i * 0.115, 0.28, 0]).add("shiny", ball, 0x1f2326, [i * 0.115, 0.26, 0.09], [0.18, 0.22, 0.12]); }
  if (k === "berets") for (const i of [-1, 1]) g.add("plain", ball, 0x2c2a26, [i * 0.17, 0.08, 0.1 + i * 0.05], [0.24, 0.2, 0.56]).add("plain", cyl, 0x2c2a26, [i * 0.17, 0.32, -0.03 + i * 0.05], [0.23, 0.52, 0.26]).add("plain", box, 0x14130f, [i * 0.17, 0, 0.08 + i * 0.05], [0.21, 0.06, 0.54]).add("plain", box, 0x6a6658, [i * 0.17, 0.32, 0.1 + i * 0.05], [0.05, 0.4, 0.02]);
  if (k === "armypack") g.add("camo", box, 0xffffff, [0, 0.46, 0], [0.82, 1.06, 0.44]).add("camo", ball, 0xffffff, [0, 0.98, 0], [0.84, 0.36, 0.5]).add("camo", box, 0xffffff, [0, 0.3, 0.29], [0.56, 0.46, 0.18]).add("camo", box, 0xffffff, [0, 0.76, 0.27], [0.5, 0.24, 0.12]).add("plain", cyl, 0x5a6b5c, [0, -0.06, 0.06], [0.26, 0.9, 0.26], [0, 0, P / 2]).add("camo", box, 0xffffff, [0.5, 0.36, 0], [0.2, 0.62, 0.36]).add("camo", box, 0xffffff, [-0.5, 0.36, 0], [0.2, 0.62, 0.36]).add("shiny", box, 0x20241f, [0, 0.5, 0.39], [0.12, 0.07, 0.03]).add("plain", box, 0x23281f, [-0.2, 0.62, 0.34], [0.05, 0.62, 0.03]).add("plain", box, 0x23281f, [0.2, 0.62, 0.34], [0.05, 0.62, 0.03]);
  if (k === "bigpack") g.add("plain", ball, 0xc6b98c, [0, 0.42, 0], [0.86, 1.1, 0.6]).add("plain", ball, 0x74774a, [0, 0.24, 0.3], [0.5, 0.36, 0.16]).add("plain", cyl, 0xa03c2e, [0, 0.98, 0.02], [0.24, 0.86, 0.24], [0, 0, P / 2]).add("plain", box, 0x3b2b1d, [-0.2, 0.62, 0.28], [0.05, 0.5, 0.04], [-0.3, 0, 0]).add("plain", box, 0x3b2b1d, [0.2, 0.62, 0.28], [0.05, 0.5, 0.04], [-0.3, 0, 0]).add("plain", box, 0x64402a, [0.44, 0.3, 0], [0.16, 0.4, 0.34]).add("plain", box, 0x64402a, [-0.44, 0.3, 0], [0.16, 0.4, 0.34]);
  // Pictures of what stands at home are taken from the thing itself.
  if (["furnace", "saw", "gunbench", "loop", "gate", "siren", "bike", "moto", "sofa", "table", "chair", "stove", "cabinet", "rug", "board", "junk", "tire", "barrel", "fire", "stump", "camp", "hut"].includes(k)) return { mesh: (at) => { const m = scenery(k); at?.add(m); return m; } };
  if (k === "pot") return { mesh: (at) => { const m = pot(1); m.rotation.set(0.35, -0.95, 0, "XYZ"); at?.add(m); return m; } };
  if (k === "mine") return { mesh: (at) => { const m = mine(); m.rotation.set(0.22, -1.12, 0, "XYZ"); at?.add(m); return m; } };
  if (isBig(k)) return { mesh: (at) => { const m = machine(k, 0, 3); m.rotation.set(0.3, k === "barn" ? -0.62 : -0.5, 0, "XYZ"); at?.add(m); return m; } };
  if (k === "steelfence") return { mesh: (at) => { const m = railing(); at?.add(m); return m; } };
  if (k === "trunk") return { mesh: (at) => { const m = scenery("bike", 1); at?.add(m); return m; } };
  if (k === "garage" || k === "grom" || k === "carbay") return { mesh: (at) => { const m = k === "grom" ? scenery("truck") : k === "garage" ? garage(0) : carhall(true); m.rotation.set(k === "grom" ? 0.44 : 0.34, k === "grom" ? -0.72 : k === "carbay" ? -0.9 : -1.12, 0, "XYZ"); at?.add(m); return m; } };
  // A shelf half full: so one sees at once what it is for.
  if (SHELVES[k]) return { mesh: (at) => { const m = scenery(k, 2, 5); at?.add(m); return m; } };
  return g;
}

function planks(g, w, d, y, tint, n = Math.round(w / 0.4)) {
  for (let i = 0; i < n; i++) {
    const v = 0.82 + rand() * 0.3, c = new T.Color(tint).multiplyScalar(Math.min(1, v)).getHex();
    g.add("wood", box, c, [-w / 2 + (i + 0.5) * (w / n), y, (rand() - 0.5) * 0.03], [w / n - 0.022, 0.08, d - 0.02]);
  }
}
// The wardrobe in the house. With something inside, one door stands open and the clothes can be seen.
const CLOTH = { jacket: 0x6a7250, flightjacket: 0x6b4126, vest: 0x4a5257, armor: 0x34403a, titanarmor: 0x6fa9cc, jeans: 0x4c6382, pads: 0x3f4a44, boots: 0x744d30, berets: 0x2e2a26, cap: 0xb24331, helmet: 0x55654c, visor: 0x2c3a46, suit: 0x56653a, pack: 0x6a6a44, bigpack: 0xc6b98c, armypack: 0x4e6139 };
function closet(g, list) {
  const wood = 0x8a5f3e, dark = 0x3a2a1e, edge = 0x6f4a30, front = 0x9c7048, open = list.length > 0;
  for (const x of [-0.53, 0.53]) g.add("wood", box, wood, [x, 0.98, 0], [0.05, 1.96, 0.56]);
  g.add("wood", box, dark, [0, 0.98, -0.26], [1.06, 1.92, 0.03]).add("wood", box, wood, [0, 0.06, 0], [1.06, 0.12, 0.56]).add("wood", box, edge, [0, 1.99, 0], [1.18, 0.08, 0.64]).add("wood", box, wood, [0, 1.56, -0.02], [1.02, 0.03, 0.48]);
  const door = (x, turn) => {
    const c = Math.cos(turn), n = Math.sin(turn), side = Math.sign(x), at = (d, y, out) => [x * 1.04 - side * d * c + out * n * side, y, 0.29 + d * n + out * c];
    g.add("wood", box, front, at(0.255, 0.98, 0), [0.5, 1.78, 0.035], [0, side * turn, 0]).add("wood", box, 0xae8258, at(0.255, 1.36, 0.02), [0.36, 0.72, 0.02], [0, side * turn, 0]).add("wood", box, 0xae8258, at(0.255, 0.52, 0.02), [0.36, 0.66, 0.02], [0, side * turn, 0]).add("shiny", ball, 0xd8b45a, at(0.45, 0.98, 0.04), [0.055, 0.055, 0.055]);
  };
  door(0.5, 0);
  door(-0.5, open ? 1.9 : 0);
  if (!open) return;
  g.add("shiny", cyl, 0xaab2b5, [0, 1.47, 0], [0.025, 1.02, 0.025], [0, 0, Math.PI / 2]);
  const hung = list.filter((k) => ["jacket", "flightjacket", "vest", "armor", "titanarmor", "suit"].includes(k)), low = list.filter((k) => ["jeans", "pads", "boots", "berets", "pack", "bigpack", "armypack"].includes(k)), high = list.filter((k) => ["cap", "helmet", "visor"].includes(k));
  hung.slice(0, 4).forEach((k, i) => { const x = -0.42 + i * 0.16; g.add("plain", box, CLOTH[k], [x, 1.08, 0.02], [0.11, 0.62, 0.42]).add("plain", box, CLOTH[k], [x, 1.36, 0.02], [0.1, 0.1, 0.3]).add("shiny", torus, 0xaab2b5, [x, 1.45, 0.02], [0.06, 0.08, 0.06]); });
  low.slice(0, 4).forEach((k, i) => { const x = -0.38 + (i % 2) * 0.26, y = 0.19 + Math.floor(i / 2) * 0.16; g.add("plain", box, CLOTH[k], [x, y, 0.06], [0.22, 0.14, 0.34]); });
  high.slice(0, 2).forEach((k, i) => g.add("plain", ball, CLOTH[k], [-0.34 + i * 0.28, 1.66, 0.04], [0.24, 0.2, 0.26]));
}
// The box in the picture of everything he searches.
function chestBox(g) {
  g.add("wood", box, 0x9b9484, [0, 0.27, 0], [1.05, 0.52, 0.66]).add("wood", box, 0xb7ae9a, [0, 0.57, 0], [1.1, 0.12, 0.7]).add("shiny", box, 0xc39c4c, [0, 0.45, 0.35], [0.14, 0.14, 0.05]);
  for (const x of [-0.4, 0.4]) g.add("shiny", box, 0x4d565a, [x, 0.33, 0], [0.09, 0.62, 0.72]);
}
const treeCache = {};
function broadleaf(kind, v) {
  const g = new Kit(), oak = kind === "oak", tall = oak ? 4.5 + v * 0.25 : 5.2 + v * 0.35;
  g.add(oak ? "bark" : "plain", trunk, oak ? 0x9a7860 : 0xe9e4d8, [0, tall * 0.4, 0], [oak ? 0.95 : 0.4, tall * 0.8, oak ? 0.95 : 0.4]);
  if (!oak) for (let j = 0; j < 16; j++) { const a = j * 2.4, y = 0.25 + j * tall * 0.042, r = 0.15 - y * 0.012; g.add("plain", box, 0x2a2725, [Math.sin(a) * r, y, Math.cos(a) * r], [0.17, 0.05 + (j % 3) * 0.025, 0.09], [0, a, 0]); }
  for (let j = 0; j < (oak ? 6 : 4); j++) g.add(oak ? "bark" : "plain", cyl, oak ? 0x8a6a54 : 0xd8d2c4, [Math.sin(j * 2.1) * 0.45, tall * (0.5 + j * 0.05), Math.cos(j * 2.1) * 0.45], [oak ? 0.2 : 0.09, 1.3, oak ? 0.2 : 0.09], [0.8, j * 2.1, 0]);
  const clumps = oak ? 9 : 8, tint = oak ? [0x6f7a34, 0x86803a, 0x5b6a30, 0x9a7a34] : [0xd8a83a, 0xe6bf52, 0xc4922e, 0xb9b048];
  for (let j = 0; j < clumps; j++) {
    const a = j * 2.4, u = j / (clumps - 1), wide = oak ? 1.25 * Math.sin(0.7 + u * 2.1) : 0.75 * Math.sin(0.8 + u * 2), x = Math.sin(a) * wide, z = Math.cos(a) * wide, y = tall * (oak ? 0.55 + u * 0.42 : 0.42 + u * 0.56), size = (oak ? 2 : 1.45) * (0.85 + rand() * 0.3);
    for (let q = 0; q < 6; q++) g.add("broad", card, tint[(j + q) % 4], [x, y, z], [size, size, size], [rand() * 3 - 1.5, rand() * 6.3, rand() * 3]);
  }
  return g.mesh();
}
const card = new T.PlaneGeometry(1, 1);
export function tree(i, kind = "tree") {
  if (kind !== "tree") {
    const key = kind + (i % 3);
    if (!treeCache[key]) {
      reseed(700 + (i % 3) * 17);
      treeCache[key] = broadleaf(kind, i % 3);
      treeCache[key].traverse((o) => (o.userData.shared = true));
    }
    return treeCache[key].clone();
  }
  const v = (i %= 4);
  if (!treeCache[v]) {
    reseed(90 + v * 31);
    const g = new Kit(), tall = 5.7 + v * 0.45, total = 52;
    g.add("bark", trunk, 0xd8926e, [0, tall * 0.46, 0], [0.62, tall * 0.92, 0.62]);
    for (let j = 0; j < 5; j++) g.add("bark", cone, 0xb87a5e, [Math.sin(j * 1.26) * 0.24, 0.1, Math.cos(j * 1.26) * 0.24], [0.26, 0.55, 0.26], [Math.cos(j * 1.26) * 0.7, 0, -Math.sin(j * 1.26) * 0.7]);
    for (let j = 0; j < total; j++) {
      const u = j / total, len = (2.25 - 1.55 * u) * (0.85 + rand() * 0.3), shade = [0x7fa39a, 0x6d938c, 0x94b39c, 0x5f857f][j % 4];
      g.add("leaf", twig, shade, [0, 1.35 + u * (tall - 1.85), 0], [len, len, len], [-(1.98 - u * 0.95) - rand() * 0.18 + 0, j * 2.399 + rand() * 0.3, 0]);
    }
    for (let j = 0; j < 4; j++) g.add("leaf", twig, 0xa6c4a8, [0, tall - 0.75, 0], [0.62, 1.05, 0.8], [-0.35, j * 1.57, 0]);
    treeCache[v] = g.mesh();
    treeCache[v].traverse((o) => (o.userData.shared = true));
  }
  return treeCache[v].clone();
}

const LOGS = { birchlog: [0xe9e4d8, 0xe3c896], oaklog: [0x9a7860, 0xc79a62], maplelog: [0xb4a698, 0xf0d6ac] }, PLANKS = { plank: [0xd9a868, 0xe6ba7c, 0xf0c88c], birchplank: [0xe0d6bc, 0xeae2cc, 0xf6f0de], oakplank: [0x6a4a34, 0x76543c, 0x866248], mapleplank: [0xb8683c, 0xc87a4a, 0xd88e5c] };
const ROCKS = { titan: [0x6f8796, 0x8fc4e0], lead: [0x6f7884, 0x525a66], sulfur: [0xe6c93a, 0xc9a52a] };
const INGOT = { titanbar: 0x9fc6dc, ingot: 0xaab6bd, copperbar: 0xc9703c, steel: 0x5f7f9c };
const bar = new T.CylinderGeometry(0.5, 0.71, 1, 4).rotateY(Math.PI / 4).toNonIndexed();
// Player built barriers: 2 units wide, three grades, solid, with a slit or a door.
function fort(t, grade) {
  const g = new Kit(), H = 1.95, kind = ["wood", "brick", "metal"][grade], tint = [0xe8b78e, 0xd9b8bb, 0x8fa3ad][grade], edge = [0xd89a6c, 0xb99aa0, 0x5f7079][grade];
  const slab = (k, x, y, w, h) => {
    if (grade) return k.add(kind, box, tint, [x, y, 0], [w, h, 0.26], [0, 0, 0], [w / 1.4, h / 1.4]);
    const n = Math.max(1, Math.round(w / 0.27));
    // Upright logs, sharpened when they reach the top.
    for (let i = 0; i < n; i++) k.add("bark", cyl, [0xffc79a, 0xe8ad80, 0xf5bb8e][i % 3], [x - w / 2 + ((i + 0.5) * w) / n, y, 0], [w / n, h, 0.24]);
  };
  for (const x of [-0.94, 0.94]) g.add(kind, box, edge, [x, H / 2, 0], [0.14, H + 0.1, 0.34], [0, 0, 0], 0.4);
  if (t === "wall") slab(g, 0, H / 2, 1.8, H);
  if (t === "loop") {
    slab(g, 0, 0.5, 1.8, 1); slab(g, 0, 1.7, 1.8, 0.5); slab(g, -0.7, 1.22, 0.4, 0.46); slab(g, 0.7, 1.22, 0.4, 0.46);
    g.add(grade ? "metal" : "wood", box, edge, [0, 1.02, 0], [1.1, 0.08, 0.46]).add(grade ? "metal" : "wood", box, edge, [0, 1.45, 0], [1.1, 0.08, 0.4]);
  }
  if (grade === 2 && t !== "gate") for (const x of [-0.8, 0.8]) for (const y of [0.25, 0.8, 1.75]) g.add("shiny", ball, 0xc4d0d6, [x, y, 0.14], [0.09, 0.09, 0.06]);
  if (t === "gate") g.add(kind, box, edge, [0, H + 0.05, 0], [2.02, 0.16, 0.34], [0, 0, 0], 0.4);
  const root = g.mesh();
  if (t === "gate") {
    const leaf = joint(root, -0.86, 0, 0), d = new Kit();
    slab(d, 0.86, 0.5, 1.7, 1);
    slab(d, 0.86, 1.68, 1.7, 0.4);
    for (const x of [0.12, 1.6]) slab(d, x, 1.24, 0.22, 0.5);
    for (const y of [0.45, 1.66]) d.add("shiny", box, 0x3f4a50, [0.86, y, 0], [1.7, 0.1, 0.32]);
    d.mesh(leaf);
    root.userData.leaf = leaf;
  }
  return root;
}
// A fence of steel: a low wall of plates, bars with points over it that one can shoot through.
export function railing(g = new Kit()) {
  for (const x of [-0.93, 0.93]) g.add("metal", box, 0x4d5b64, [x, 1.02, 0], [0.14, 2.04, 0.22], [0, 0, 0], 0.4).add("shiny", ball, 0xc4d0d6, [x, 2.1, 0], [0.2, 0.2, 0.2]);
  g.add("metal", box, 0x7f939d, [0, 0.32, 0], [1.76, 0.6, 0.12], [0, 0, 0], [1.2, 0.5]);
  for (const x of [-0.6, 0, 0.6]) g.add("metal", box, 0x63757f, [x, 0.32, 0.07], [0.08, 0.56, 0.05], [0, 0, 0], 0.3);
  for (const y of [0.68, 1.62]) g.add("shiny", box, 0x5f7079, [0, y, 0], [1.76, 0.09, 0.1]);
  for (let i = 0; i < 9; i++) g.add("shiny", box, i % 2 ? 0x8fa1aa : 0x7b8d96, [-0.72 + i * 0.18, 1.2, 0], [0.045, 1.25, 0.045]).add("shiny", cone, 0xd0dade, [-0.72 + i * 0.18, 1.9, 0], [0.09, 0.2, 0.09]);
  g.add("shiny", box, 0x5f7079, [0, 1.14, 0], [2.0, 0.07, 0.05], [0, 0, 0.5]);
  return g.mesh();
}
// seed: which of the many shelves of its kind it is.
export function scenery(t, grade = 0, seed) {
  if (t === "mine") return mine();
  if (t === "garage") return garage(grade);
  if (t === "pot") return pot(grade);
  if (t === "field") return bed(grade || {});
  if (t === "coop") return coop(grade);
  if (t === "truck") return car();
  if (DECOR[t]) return metalwork(DECOR[t].draw);
  if (t === "carbay") return carhall(!!grade);
  if (isBig(t)) return machine(t, 0, 2);
  if (t === "titan") return vein();
  if (t === "furnace" && grade > 0) return forge();
  if (t === "booth" || t === "wagon" || t === "trailer") return boothOf(t);
  if (t === "moto") return metalwork((b) => parked(b, { kit: grade?.kit || {} }));
  if (t === "oldmoto") return metalwork((b) => wrecked(b, grade || {}));
  // What the car needs, on the two small maps where it lies.
  if (t === "v8stand" || t === "wheelstand") return metalwork((b) => { const q = STANDS[t === "v8stand" ? "v8" : "bigwheel"]; q.around(b); if (!grade?.got) q.part(b); });
  if (t === "cell") return cage(grade);
  if (t === "shop") return shop(grade);
  if (t === "cab") return combine();
  if (t === "ear") return ear();
  if (["wall", "loop", "gate"].includes(t)) return fort(t, grade);
  if (t === "steelfence") return railing();
  if (t === "camp" || t === "hut") return home(t, grade);
  if (SHELVES[t]) { const { b, ends } = shelf(t, grade, seed); return unpack(b, ends, seed); }
  const g = new Kit(), P = Math.PI;
  const rock = (tint, at, size, r = rand() * 6) => g.add("rock", pick(stones), tint, at, size, [0, r, 0]);
  if (t === "rock") { rock(0xc9c3cc, [0, 0.42, 0], [1.5, 1.35, 1.3]); rock(0xb1aeb8, [0.68, 0.22, 0.24], [0.8, 0.7, 0.8]); rock(0xa5a3ab, [-0.55, 0.16, 0.45], [0.66, 0.55, 0.7]); rock(0xd6d0d2, [-0.2, 0.95, -0.1], [0.72, 0.5, 0.66]); }
  if (t === "ore") {
    rock(0x77757e, [0, 0.42, 0], [1.4, 1.25, 1.25]);
    rock(0x66656e, [-0.6, 0.2, 0.25], [0.75, 0.66, 0.8]);
    for (let i = 0; i < 9; i++) { const a = i * 0.7, y = 0.25 + (i % 3) * 0.3; g.add("plain", stones[i % 4], [0xd8682a, 0xa9451f, 0xe28c43][i % 3], [Math.cos(a) * (0.66 - y * 0.24), y, Math.sin(a) * (0.6 - y * 0.2)], [0.27, 0.2, 0.27], [a, a, 0]); }
  }
  if (t === "pebble") { rock(0xe0d2d4, [0, 0.13, 0], [0.46, 0.36, 0.42]); rock(0xc2b6bb, [0.22, 0.07, 0.1], [0.22, 0.18, 0.2]); }
  if (t === "stick") { g.add("bark", cyl, 0xffc6a0, [0, 0.09, 0], [0.13, 1.15, 0.13], [P / 2, 0, 0]).add("bark", cyl, 0xf0b48e, [0.16, 0.12, 0.2], [0.07, 0.5, 0.07], [P / 2, 0.8, 0]).add("wood", cyl, 0xffe0ad, [0, 0.09, 0.58], [0.115, 0.012, 0.115], [P / 2, 0, 0]); }
  if (t === "grass") for (let i = 0; i < 26; i++) g.add("plain", blade, [0xb3933f, 0x8d8238, 0xcfae57, 0x74702f][i % 4], [Math.sin(i * 2.4) * 0.09, 0, Math.cos(i * 2.4) * 0.09], [0.095, 0.62 + rand() * 0.5, 0.75], [-0.12 - rand() * 0.3, i * 2.4, 0]);
  if (t === "bush") {
    for (let i = 0; i < 22; i++) g.add("leaf", twig, [0x9fb27a, 0x7d9a66, 0xb5c08a][i % 3], [0, 0.1, 0], [0.75, 0.95 - (i % 3) * 0.14, 0.75], [-0.35 - (i / 22) * 1.15, i * 2.4, 0]);
    for (let i = 0; i < 15; i++) { const a = i * 2.4, r = 0.2 + (i % 4) * 0.13; g.add("shiny", ball, 0xd8262a, [Math.cos(a) * r, 0.72 - r * 0.5, Math.sin(a) * r], [0.105, 0.105, 0.105]); }
  }
  // An army box with a lantern on it: whoever comes out of the fog sees it at once.
  if (t === "gift") { g.add("shiny", box, 0x5f7050, [0, 0.36, 0], [1.1, 0.62, 0.7]).add("shiny", box, 0x4c5a40, [0, 0.7, 0], [1.16, 0.1, 0.76]).add("plain", box, 0xe8e2cc, [0, 0.4, 0.356], [0.34, 0.09, 0.01]).add("plain", box, 0xe8e2cc, [0, 0.4, 0.356], [0.09, 0.34, 0.01]); for (const x of [-0.4, 0.4]) g.add("shiny", box, 0xc8b070, [x, 0.62, 0.36], [0.1, 0.14, 0.04]).add("wood", box, 0x6a5038, [x, 0.03, 0], [0.12, 0.08, 0.72]); g.add("shiny", cyl, 0x3a3e40, [0.3, 0.79, -0.05], [0.2, 0.06, 0.2]).add("shiny", cyl, 0x3a3e40, [0.3, 1.04, -0.05], [0.16, 0.05, 0.16]).add("glow", cyl, 0xffb45a, [0.3, 0.91, -0.05], [0.13, 0.2, 0.13]); }
  if (t === "crate") { g.add("wood", box, 0xd8c9a8, [0, 0.4, 0], [1.05, 0.78, 0.85]); for (const y of [0.1, 0.7]) g.add("wood", box, 0x8d8068, [0, y, 0], [1.13, 0.13, 0.93]); for (const x of [-0.5, 0.5]) g.add("wood", box, 0x8d8068, [x, 0.4, 0], [0.12, 0.8, 0.94]); }
  if (t === "cache") { g.add("metal", box, 0xc23a28, [0, 0.42, 0], [1.25, 0.76, 0.8]).add("metal", box, 0xd8543c, [0, 0.83, 0], [1.3, 0.1, 0.85]); for (const x of [-0.45, 0.45]) g.add("shiny", box, 0x2b3133, [x, 0.44, 0], [0.1, 0.86, 0.88]); g.add("glow", box, 0xffcf5a, [0, 0.6, 0.41], [0.24, 0.09, 0.03]); }
  if (t === "barrel") g.add("metal", cyl, 0x5f7d86, [0, 0.5, 0], [0.72, 1, 0.72]).add("metal", torus, 0x4c666e, [0, 0.33, 0], [0.72, 0.72, 0.5], [P / 2, 0, 0]).add("metal", torus, 0x4c666e, [0, 0.68, 0], [0.72, 0.72, 0.5], [P / 2, 0, 0]);
  if (t === "fire") {
    g.add("plain", cyl, 0x1c1613, [0, 0.02, 0], [1.3, 0.04, 1.3]);
    for (let i = 0; i < 9; i++) rock(0xaaa6a8, [Math.cos(i * 0.7) * 0.62, 0.13, Math.sin(i * 0.7) * 0.62], [0.42, 0.36, 0.38]);
    for (let i = 0; i < 4; i++) g.add("bark", cyl, 0x8a6650, [0, 0.2 + i * 0.05, 0], [0.13, 0.95, 0.13], [P / 2 - 0.12, i * 0.85, 0]);
  }
  if (t === "well") {
    for (let y = 0; y < 3; y++) for (let i = 0; i < 9; i++) { const a = i * 0.698 + y * 0.35; rock([0xc4bdc2, 0xaaa5ac, 0xd4cccf][(i + y) % 3], [Math.cos(a) * 0.72, 0.16 + y * 0.25, Math.sin(a) * 0.72], [0.55, 0.34, 0.42], -a + P / 2); }
    g.add("shiny", cyl, 0x1b3a46, [0, 0.42, 0], [1.2, 0.03, 1.2]);
    for (const x of [-0.8, 0.8]) g.add("wood", box, 0xa08a68, [x, 1, 0], [0.13, 2, 0.13]);
    g.add("wood", cyl, 0xa08a68, [0, 1.75, 0], [0.12, 1.75, 0.12], [0, 0, P / 2]).add("plain", cyl, 0xb89c66, [0.1, 1.35, 0], [0.03, 0.8, 0.03]).add("metal", cyl, 0x88949a, [0.1, 0.9, 0], [0.3, 0.28, 0.3]);
  }
  if (t === "bench") {
    for (const x of [-0.85, 0.85]) for (const z of [-0.35, 0.35]) g.add("wood", box, 0x9b8767, [x, 0.42, z], [0.14, 0.84, 0.14]);
    g.add("wood", box, 0xe2cfa4, [0, 0.88, 0], [2, 0.13, 0.95]).add("wood", box, 0x9b8767, [0, 0.25, 0], [1.7, 0.07, 0.7]);
    g.add("shiny", box, 0x33535f, [0.6, 1.05, 0.1], [0.24, 0.24, 0.36]).add("shiny", box, 0x9aa5a8, [-0.35, 0.97, 0.1], [0.5, 0.03, 0.1], [0, 0.5, 0]).add("plain", box, 0xc56a2c, [-0.7, 1.05, -0.2], [0.36, 0.2, 0.22]).add("wood", box, 0xc8b48c, [0, 1.35, -0.45], [1.9, 0.75, 0.05]);
    for (let i = 0; i < 4; i++) g.add("shiny", box, 0x889398, [-0.6 + i * 0.36, 1.38, -0.4], [0.05, 0.38 - (i % 2) * 0.12, 0.03], [0, 0, i * 0.2 - 0.3]);
  }
  if (t === "radio") {
    g.add("wood", box, 0xa08d6c, [0, 0.35, 0], [1.3, 0.7, 0.8]).add("canvas", box, 0xf0f0d8, [0, 0.95, 0], [1.05, 0.52, 0.5]).add("glow", box, 0x67e0c8, [-0.2, 1.02, 0.26], [0.46, 0.18, 0.02]);
    for (const x of [0.2, 0.38]) g.add("shiny", cyl, 0x2c3130, [x, 1, 0.27], [0.13, 0.05, 0.13], [P / 2, 0, 0]);
    g.add("shiny", cyl, 0xaeb6b8, [0.45, 2.3, -0.15], [0.05, 2.6, 0.05]);
    for (let i = 0; i < 4; i++) g.add("shiny", cyl, 0xaeb6b8, [0.45, 3.35 - i * 0.3, -0.15], [0.035, 0.6 + i * 0.2, 0.035], [0, 0, P / 2]);
    g.add("glow", ball, 0xff5a3c, [0.45, 3.64, -0.15], [0.1, 0.1, 0.1]);
  }
  if (t === "copper" || t === "coal") {
    const dark = t === "coal";
    rock(dark ? 0x4a4a52 : 0x77757e, [0, 0.4, 0], [1.35, 1.15, 1.2]);
    rock(dark ? 0x3b3b42 : 0x66656e, [0.58, 0.2, 0.25], [0.75, 0.62, 0.8]);
    for (let i = 0; i < 9; i++) { const a = i * 0.7, y = 0.25 + (i % 3) * 0.28; g.add(dark ? "shiny" : "plain", stones[i % 4], dark ? [0x17181c, 0x26272d, 0x0f1013][i % 3] : [0x3fae8c, 0x2f8a78, 0xb8714a][i % 3], [Math.cos(a) * (0.64 - y * 0.24), y, Math.sin(a) * (0.58 - y * 0.2)], [0.29, 0.22, 0.29], [a, a, 0]); }
  }
  if (t === "furnace") {
    for (let y = 0; y < 4; y++) for (let i = 0; i < 8; i++) { const a = i * 0.785 + y * 0.39; if (y === 1 && Math.sin(a) > 0.8) continue; rock([0xb8aeb0, 0xa39a9e, 0xc8bdbd][(i + y) % 3], [Math.cos(a) * (0.62 - y * 0.07), 0.2 + y * 0.32, Math.sin(a) * (0.62 - y * 0.07)], [0.52, 0.42, 0.42], -a + P / 2); }
    g.add("brick", cyl, 0xc0a0a0, [0, 1.75, 0], [0.55, 1.2, 0.55]).add("plain", cyl, 0x171311, [0, 2.36, 0], [0.4, 0.02, 0.4]).add("plain", box, 0x140e0b, [0, 0.52, 0.5], [0.5, 0.46, 0.3]).add("shiny", box, 0x4d565a, [0, 0.8, 0.7], [0.66, 0.09, 0.14]);
  }
  if (t === "saw") {
    for (const x of [-0.8, 0.8]) for (const z of [-0.35, 0.35]) g.add("wood", box, 0x9b8767, [x, 0.4, z], [0.13, 0.8, 0.13], [0, 0, x > 0 ? 0.1 : -0.1]);
    g.add("wood", box, 0xe8cf9c, [0, 0.84, 0], [1.95, 0.12, 0.95]).add("shiny", new T.CylinderGeometry(0.5, 0.5, 0.03, 18), 0xb4bfc4, [0.1, 0.95, 0.05], [0.75, 1, 0.75], [0, 0, P / 2]);
    for (let i = 0; i < 12; i++) g.add("shiny", cone, 0xd3dade, [0.1, 0.95 + Math.sin(i * 0.524) * 0.385, 0.05 + Math.cos(i * 0.524) * 0.385], [0.03, 0.09, 0.07], [P / 2 - i * 0.524, 0, 0]);
    g.add("wood", cyl, 0xc98a58, [-0.45, 1.03, 0.05], [0.26, 0.85, 0.26], [0, 0, P / 2]).add("plain", cyl, 0xf0cf98, [-0.88, 1.03, 0.05], [0.22, 0.012, 0.22], [0, 0, P / 2]);
    for (let i = 0; i < 3; i++) g.add("wood", box, 0xf0cd90, [0.65, 0.93 + i * 0.06, i * 0.03], [0.5, 0.05, 0.6], [0, i * 0.12, 0]);
    g.add("plain", cone, 0xe2c188, [0.15, 0.06, 0.62], [0.7, 0.16, 0.4]);
  }
  if (t === "gunbench") {
    for (const x of [-0.85, 0.85]) for (const z of [-0.35, 0.35]) g.add("metal", box, 0x6d7d86, [x, 0.42, z], [0.12, 0.84, 0.12]);
    g.add("metal", box, 0x93a4ad, [0, 0.88, 0], [2, 0.12, 0.95]).add("wood", box, 0x9b8767, [0, 0.25, 0], [1.7, 0.07, 0.7]).add("metal", box, 0x5b6b74, [0, 1.42, -0.45], [1.95, 0.95, 0.05]);
    g.add("shiny", box, 0x2f5a4a, [0.68, 1.06, 0.12], [0.26, 0.26, 0.34]).add("shiny", cyl, 0xc7d0d4, [0.68, 1.08, 0.36], [0.04, 0.34, 0.04], [0, 0, P / 2]).add("shiny", cyl, 0x59666e, [-0.3, 1, 0.1], [0.06, 0.8, 0.06], [0, 0.3, P / 2]);
    for (let i = 0; i < 5; i++) g.add("shiny", cyl, 0xd2a044, [-0.75 + i * 0.09, 1.02, -0.2], [0.06, 0.18, 0.06]);
    g.add("wood", box, 0x8a6240, [-0.55, 1.45, -0.39], [0.36, 0.11, 0.05], [0, 0, 0.1]).add("shiny", cyl, 0x2b3338, [0, 1.5, -0.39], [0.05, 0.9, 0.05], [0, 0, P / 2 + 0.1]);
  }
  if (t === "gunbench" && grade > 0) {
    // Level two brings a vice, a lamp and a rack, level three a drill press.
    g.add("metal", box, 0x4b5a50, [-0.98, 1.1, 0], [0.06, 1.3, 0.8]).add("shiny", cyl, 0x59666e, [0.2, 1.75, -0.2], [0.04, 0.6, 0.04], [0.9, 0, 0]).add("glow", ball, 0xffe0a0, [0.2, 1.62, 0.02], [0.13, 0.1, 0.13]);
    for (let i = 0; i < 3; i++) g.add("shiny", box, 0x3c464c, [-1.04, 0.9 + i * 0.28, 0], [0.05, 0.07, 0.7]);
    if (grade > 1) g.add("shiny", cyl, 0xc7d0d4, [1.12, 0.9, 0], [0.12, 1.8, 0.12]).add("shiny", box, 0xc23a28, [1.02, 1.7, 0.12], [0.3, 0.34, 0.5]).add("shiny", cone, 0xd3dade, [1.02, 1.42, 0.24], [0.08, 0.3, 0.08], [P, 0, 0]).add("metal", box, 0x6d7d86, [1.05, 1.05, 0.12], [0.44, 0.06, 0.5]);
  }
  if (t === "lead" || t === "sulfur" || t === "titan") {
    const [a, b] = ROCKS[t], bright = t === "lead" ? 0xaab4c0 : t === "titan" ? 0xbfe8ff : 0xffe45a;
    rock(0x77757e, [0, 0.4, 0], [1.35, 1.15, 1.2]); rock(a, [0.5, 0.35, 0.3], [0.75, 0.75, 0.7]); rock(b, [-0.5, 0.25, 0.35], [0.7, 0.6, 0.65]); rock(a, [-0.1, 0.9, -0.05], [0.7, 0.55, 0.65]);
    for (let i = 0; i < 6; i++) g.add("shiny", stones[i % stones.length], bright, [Math.sin(i * 1.9) * 0.55, 0.45 + (i % 3) * 0.28, Math.cos(i * 1.9) * 0.5], [0.2, 0.24, 0.2], [i, i, 0]);
  }
  if (t === "print") {
    g.add("wood", box, 0x9b8767, [0, 0.3, 0], [0.8, 0.6, 0.6]).add("shiny", cyl, 0x2f6fae, [0, 0.72, 0], [0.2, 0.9, 0.2], [0, 0.4, P / 2]).add("plain", box, 0x7fc4ff, [0, 0.62, 0.2], [0.55, 0.02, 0.3], [0.1, 0.3, 0]).add("glow", ball, 0x7fd0ff, [0, 1.15, 0], [0.12, 0.12, 0.12]);
  }
  if (t === "siren") {
    g.add("wood", box, 0xa08d6c, [0, 1.3, 0], [0.16, 2.6, 0.16]).add("metal", box, 0x6d7d86, [0, 0.75, 0.13], [0.34, 0.46, 0.14]).add("glow", ball, 0xff5a3c, [0, 0.85, 0.21], [0.12, 0.12, 0.06]).add("shiny", box, 0xc23a28, [0, 2.6, 0], [0.24, 0.24, 0.24]);
    for (const i of [-1, 1]) g.add("shiny", cone, 0xd8543c, [i * 0.32, 2.6, 0], [0.42, 0.5, 0.42], [0, 0, i * P / 2]).add("plain", cyl, 0x2a1512, [i * 0.575, 2.6, 0], [0.34, 0.01, 0.34], [0, 0, P / 2]);
  }
  if (t === "bike") bicycle({ frame: g, bar: g, fore: g, rear: g, crank: g, stand: g }, +grade || 0);
  if (t === "wreck") wreck(g, grade || {}, { cyl, box, ball, blade }, seed);
  // What zombies leave of a wall: two stumps and a low heap, easy to step over.
  if (t === "rubble") {
    const level = grade.g || 0, far = (i, k) => Math.sin(i * 12.9 + k * 7.3), stub = (x, h, lean) => g.add(["wood", "brick", "metal"][level], box, [0xd89a6c, 0xb99aa0, 0x5f7079][level], [x, h / 2, 0], [0.16, h, 0.3], [lean, 0, x * 0.2], 0.4);
    stub(-0.92, 0.62, 0.12); stub(0.92, 0.4, -0.2);
    for (let i = 0; i < (level ? 4 : 9); i++) g.add("bark", cyl, [0xffc79a, 0xc98f66, 0xf5bb8e][i % 3], [far(i, 1) * 0.6, 0.1 + (i % 3) * 0.09, far(i, 2) * 0.34], [0.17, 0.75 + (i % 4) * 0.18, 0.17], [P / 2 + far(i, 3) * 0.16, far(i, 4) * 3, 0]);
    if (level) for (let i = 0; i < 15; i++) g.add(level > 1 && i % 3 ? "metal" : "brick", box, level > 1 && i % 3 ? 0x8fa3ad : 0xd0b0b4, [far(i, 1) * 0.8, 0.08 + (i % 3) * 0.1, far(i, 2) * 0.42], level > 1 && i % 3 ? [0.5, 0.03, 0.34] : [0.34, 0.16, 0.2], [far(i, 3) * 0.3, far(i, 4) * 3, far(i, 5) * 0.3], 0.3);
    for (let i = 0; i < 7; i++) g.add("wood", cone, 0xffd0a0, [far(i, 6) * 0.75, 0.12 + (i % 2) * 0.16, far(i, 7) * 0.3], [0.09, 0.42, 0.06], [far(i, 8), i, 0.9 + far(i, 9) * 0.5]);
  }
  if (t === "floor") planks(g, 2, 2, 0.03, 0xd8c2a0);
  if (t === "sofa") { g.add("plain", box, 0x4b5148, [0, 0.28, 0], [1.7, 0.4, 0.8]).add("plain", box, 0x434941, [0, 0.62, -0.33], [1.7, 0.7, 0.22]); for (const x of [-0.8, 0.8]) g.add("plain", box, 0x3e443d, [x, 0.45, 0], [0.22, 0.56, 0.84]); for (const x of [-0.36, 0.36]) g.add("plain", box, 0x5b6256, [x, 0.5, 0.05], [0.68, 0.14, 0.62], [0, x * 0.1, 0]); }
  if (t === "table") { g.add("wood", cyl, 0xb08c66, [0, 0.72, 0], [1.35, 0.08, 1.35]).add("wood", cyl, 0x86694c, [0, 0.36, 0], [0.16, 0.7, 0.16]).add("wood", cyl, 0x86694c, [0, 0.04, 0], [0.7, 0.07, 0.7]).add("plain", cyl, 0xd8d8d2, [0.25, 0.78, 0.2], [0.32, 0.03, 0.32]).add("shiny", cyl, 0x7fa1a5, [-0.2, 0.88, -0.1], [0.12, 0.26, 0.12]); }
  if (t === "chair") { g.add("wood", box, 0x96775a, [0, 0.44, 0], [0.46, 0.06, 0.46]).add("wood", box, 0x96775a, [0, 0.8, -0.21], [0.44, 0.42, 0.04]); for (const x of [-0.19, 0.19]) for (const z of [-0.19, 0.19]) g.add("wood", box, 0x7a6048, [x, 0.22, z], [0.055, 0.44, 0.055]); }
  if (t === "cabinet") closet(g, Array.isArray(grade) ? grade : []);
  if (t === "stove") {
    // Enamel, a glowing oven, a pipe up the wall and a pot that never gets cold.
    g.add("metal", box, 0xc9cfc9, [0, 0.46, 0], [0.86, 0.84, 0.68]).add("shiny", box, 0x2a2f31, [0, 0.9, 0], [0.92, 0.05, 0.74]).add("metal", box, 0x3a4043, [0, 0.05, 0], [0.8, 0.1, 0.62]);
    g.add("shiny", box, 0x1b1f20, [0, 0.42, 0.345], [0.62, 0.42, 0.03]).add("glow", box, 0xff9a3c, [0, 0.42, 0.362], [0.46, 0.22, 0.01]).add("shiny", box, 0xb9c0c2, [0, 0.68, 0.38], [0.56, 0.035, 0.035]);
    for (const x of [-0.3, -0.1, 0.1, 0.3]) g.add("plain", cyl, 0x33383a, [x, 0.79, 0.35], [0.075, 0.05, 0.075], [P / 2, 0, 0]);
    g.add("shiny", cyl, 0x15191a, [-0.2, 0.935, -0.08], [0.3, 0.02, 0.3]).add("shiny", cyl, 0x15191a, [0.2, 0.935, 0.1], [0.3, 0.02, 0.3]);
    g.add("metal", cyl, 0x9a4a34, [0.2, 1.05, 0.1], [0.3, 0.22, 0.3]).add("metal", cyl, 0xb35c42, [0.2, 1.17, 0.1], [0.31, 0.03, 0.31]).add("plain", ball, 0x26211e, [0.2, 1.21, 0.1], [0.06, 0.06, 0.06]);
    for (const x of [-1, 1]) g.add("metal", box, 0x9a4a34, [0.2 + x * 0.18, 1.1, 0.1], [0.08, 0.03, 0.06]);
    g.add("shiny", cyl, 0x3b4145, [-0.2, 0.97, -0.08], [0.32, 0.05, 0.32]).add("plain", box, 0x2c2520, [-0.2, 0.98, 0.17], [0.05, 0.03, 0.26]);
    g.add("metal", cyl, 0x5a6266, [-0.3, 1.6, -0.24], [0.15, 1.4, 0.15]).add("metal", cyl, 0x4a5255, [-0.3, 1.02, -0.24], [0.2, 0.06, 0.2]);
  }
  if (t === "rug") g.add("canvas", box, 0xd8745c, [0, 0.085, 0], [2.3, 0.025, 1.5]).add("canvas", box, 0xf0d9b0, [0, 0.095, 0], [1.9, 0.02, 1.1]).add("canvas", box, 0xb95a48, [0, 0.105, 0], [1.6, 0.02, 0.82]);
  if (t === "board") { for (const x of [-0.75, 0.75]) g.add("wood", box, 0xb58a5a, [x, 0.8, 0], [0.1, 1.6, 0.1]); g.add("wood", box, 0xcfa46c, [0, 1.15, 0], [1.6, 0.9, 0.07]).add("plain", box, 0x3666a0, [0, 1.15, 0.04], [1.44, 0.74, 0.02]); for (let i = 0; i < 5; i++) g.add("plain", box, 0xdfe7e6, [-0.5 + (i % 3) * 0.45, 1.3 - (i % 2) * 0.32, 0.056], [0.28, 0.2, 0.01], [0, 0, i * 0.1 - 0.2]); }
  if (t === "junk") { for (let i = 0; i < 6; i++) g.add("wood", box, 0xcf9d6e, [rand() - 0.5, 0.07 + i * 0.05, rand() - 0.5], [0.14, 0.05, 1.2 + rand() * 0.5], [0, rand() * 3, rand() * 0.2]); g.add("metal", torus, 0x474b4c, [0.6, 0.12, 0.4], [0.75, 0.75, 1.3], [P / 2, 0, 0]); }
  if (t === "tire") for (let i = 0; i < 2; i++) g.add("plain", torus, 0x25262a, [i * 0.1, 0.13 + i * 0.22, 0], [0.82, 0.82, 1.2], [P / 2, 0, 0]);
  if (t === "container") { g.add("metal", box, pick([0x9c4a34, 0x43727c, 0x6d7a55]), [0, 1.3, 0], [2.5, 2.6, 5.6], [0, 0, 0], 2); for (let i = 0; i < 13; i++) for (const x of [-1.27, 1.27]) g.add("metal", box, 0x7d6257, [x, 1.3, -2.6 + i * 0.43], [0.07, 2.4, 0.16]); for (const z of [-2.8, 2.8]) for (const x of [-1.2, 1.2]) g.add("metal", box, 0x5a4a44, [x, 1.3, z], [0.16, 2.62, 0.16]); }
  if (t === "ruin") { for (let i = 0; i < 4; i++) g.add("brick", box, 0xc9aeb0, [i - 1.5, 0.35 + [0.5, 0.85, 0.3, 0.1][i], 0], [1, 0.7 + [1, 1.7, 0.6, 0.2][i], 0.34], [0, 0, 0], [1, 1]); for (let i = 0; i < 6; i++) g.add("brick", box, 0xb99a9c, [rand() * 4 - 2, 0.1, 0.4 + rand() * 0.9], [0.4, 0.2, 0.25], [rand(), rand() * 3, 0], 0.3); }
  if (t === "lamp") g.add("metal", cyl, 0x59666a, [0, 2.4, 0], [0.13, 4.8, 0.13]).add("metal", box, 0x59666a, [0, 4.7, 0.5], [0.1, 0.1, 1.1]).add("glow", box, 0xffe7ae, [0, 4.6, 0.95], [0.3, 0.08, 0.5]);
  if (t === "fence") { for (const x of [-1, 1]) g.add("metal", cyl, 0x76838a, [x, 0.9, 0], [0.08, 1.8, 0.08]); for (let i = 0; i < 7; i++) g.add("metal", box, 0x8b979c, [0, 0.25 + i * 0.24, 0], [2, 0.022, 0.022]); for (let i = 0; i < 9; i++) g.add("metal", box, 0x8b979c, [-0.9 + i * 0.225, 0.9, 0], [0.02, 1.7, 0.02]); }
  if (t === "sign") g.add("wood", box, 0xab8a62, [0, 0.8, 0], [0.12, 1.6, 0.12]).add("wood", box, 0xe2bc84, [0.12, 1.35, 0.07], [1.2, 0.36, 0.06], [0, 0, 0.06]);
  if (t === "stump") g.add("bark", cyl, 0xe0a080, [0, 0.14, 0], [0.62, 0.3, 0.62]).add("wood", cyl, 0xffdca8, [0, 0.3, 0], [0.56, 0.02, 0.56]);
  return g.mesh();
}
// Wall along x, 2 units wide, centred.
export function wallPiece(g, type, brick) {
  const H = 1.95, kind = brick ? "brick" : "wood", tint = brick ? 0xd9b8bb : 0xe8b78e, back = brick ? 0xb39aa2 : 0xa98f78;
  const slab = (x, y, w, h) => {
    if (brick) return g.add("brick", box, tint, [x, y, 0], [w, h, 0.26], [0, 0, 0], [w / 1.4, h / 1.4]);
    const n = Math.max(1, Math.round(h / 0.32));
    for (let i = 0; i < n; i++) g.add("wood", box, new T.Color(tint).multiplyScalar(0.84 + rand() * 0.16).getHex(), [x, y - h / 2 + (i + 0.5) * (h / n), 0.04], [w, h / n - 0.018, 0.12]).add("wood", box, back, [x, y - h / 2 + (i + 0.5) * (h / n), -0.05], [w, h / n - 0.018, 0.07]);
  };
  const post = (x) => g.add(kind, box, brick ? 0xc9a3aa : 0xd89a6c, [x, H / 2, 0], [0.16, H, 0.27], [0, 0, 0], 0.4);
  const top = (x, w) => g.add("wood", box, 0xf8c490, [x, H + 0.03, 0], [w, 0.09, 0.3]);
  if (type === "wood") { slab(0, H / 2, 2, H); post(-0.96); post(0.96); top(0, 2.06); }
  if (type === "window") { slab(0, 0.4, 2, 0.8); slab(0, 1.78, 2, 0.34); slab(-0.8, 1.2, 0.4, 0.8); slab(0.8, 1.2, 0.4, 0.8); post(-0.96); post(0.96); top(0, 2.06); g.add("wood", box, 0xffcf98, [0, 0.82, 0], [1.3, 0.07, 0.34]).add("wood", box, 0xd89a6c, [0, 1.2, 0.02], [0.06, 0.8, 0.08], [0, 0, 0.3]); }
  if (type === "door") { post(-0.96); post(-0.62); post(0.62); post(0.96); slab(-0.8, H / 2, 0.3, H); slab(0.8, H / 2, 0.3, H); top(0, 2.06); g.add("wood", box, 0xa77c58, [-0.6, 0.95, 0.6], [0.07, 1.85, 1.15], [0, -0.35, 0]); }
  if (type === "broken") {
    post(-0.96);
    if (brick) for (let i = 0; i < 4; i++) { const h = [1.5, 1.05, 0.7, 0.35][i]; slab(-0.75 + i * 0.5, h / 2, 0.5, h); }
    else for (let i = 0; i < 13; i++) { const h = 0.35 + rand() * 0.55 + Math.max(0, (4 - i) * 0.2), x = -0.88 + i * 0.147; g.add("wood", box, new T.Color(0xffb27c).multiplyScalar(0.8 + rand() * 0.2).getHex(), [x, h / 2, rand() * 0.08], [0.12, h, 0.09], [rand() * 0.3 - 0.1, 0, rand() * 0.4 - 0.2]).add("wood", cone, 0xffd0a0, [x + rand() * 0.06, h + 0.08, 0.04], [0.11, 0.3, 0.07], [0, 0, rand() * 0.5 - 0.25]); }
  }
  return g;
}
export const houseWall = (type, brick) => wallPiece(new Kit(), type, brick).mesh();
export function floorPiece(w, d, tile) {
  const g = new Kit();
  if (tile) g.add("tile", box, 0xc9b3b9, [0, 0.02, 0], [w, 0.1, d], [0, 0, 0], [w / 2.4, d / 2.4]);
  else {
    // Long boards, staggered like a real floor.
    const n = Math.round(d / 0.36);
    for (let i = 0; i < n; i++) for (let x = -w / 2 - (i % 3) * 0.6; x < w / 2; x += 2) {
      const a = Math.max(-w / 2, x), b = Math.min(w / 2, x + 2);
      if (b - a > 0.05) g.add("wood", box, new T.Color(0xb9a999).multiplyScalar(0.72 + rand() * 0.28).getHex(), [(a + b) / 2, 0.03, -d / 2 + (i + 0.5) * (d / n)], [b - a - 0.025, 0.08, d / n - 0.022]);
    }
  }
  return g.mesh();
}
export function dispose(o) {
  o.traverse((m) => { if (m.isSkinnedMesh) m.skeleton.dispose(); if (m.isMesh && !m.userData.shared) m.geometry.dispose(); });
}
