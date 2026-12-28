import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import {
  upgrade,
  chapters,
  enemies,
  syncSlots,
  damage,
  hits,
  tools,
  durability,
  recipes,
  yields,
} from "./survival.js";
import { createPanel } from "./panel.js";
const $ = (id) => document.getElementById(id),
  R = new T.WebGLRenderer({ antialias: true }),
  scene = new T.Scene(),
  cam = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 120);
document.body.prepend(R.domElement);
R.shadowMap.enabled = true;
R.shadowMap.type = T.PCFSoftShadowMap;
const sun = new T.DirectionalLight(0xffdfae, 2.48);
sun.position.set(-14, 21, 10);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, {
  left: -32,
  right: 32,
  top: 32,
  bottom: -32,
  far: 85,
});
sun.shadow.normalBias = 0.025;
scene.add(sun, new T.HemisphereLight(0xe0edff, 0x938577, 1.42));
let scale;
function resize() {
  let w = innerWidth,
    h = innerHeight;
  scale = Math.max(w / 32, h / 20, Math.min(w / 14, h / 12));
  Object.assign(cam, {
    left: -w / scale / 2,
    right: w / scale / 2,
    top: h / scale / 2,
    bottom: -h / scale / 2,
  });
  cam.updateProjectionMatrix();
  R.setPixelRatio(Math.min(1.7, devicePixelRatio));
  R.setSize(w, h);
}
resize();
window.onresize = resize;
let seed = 17;
function rand() {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
}
const group = (parent, x = 0, y = 0, z = 0) => {
  let g = new T.Group();
  parent.add(g);
  g.position.set(x, y, z);
  return g;
};
const boxG = new T.BoxGeometry().toNonIndexed(),
  rockG = new T.DodecahedronGeometry(0.5, 1),
  coneG = new T.ConeGeometry(0.5, 1, 8).toNonIndexed(),
  mats = {},
  mat = new T.MeshStandardMaterial({ vertexColors: true, flatShading: true });
function shape(g, c, x, y, z, w, h, d, geo = boxG) {
  let o = new T.Mesh(
    geo,
    (mats[c] ??= new T.MeshStandardMaterial({ color: c, flatShading: true })),
  );
  o.position.set(x, y, z);
  o.scale.set(w, h, d);
  o.castShadow = o.receiveShadow = true;
  g.add(o);
  return o;
}

const loader = new T.TextureLoader();
function tex(src) {
  let m = loader.load(src);
  m.colorSpace = T.SRGBColorSpace;
  m.anisotropy = 4;
  return m;
}
const soil = tex(new URL("./soil.webp", import.meta.url).href),
  atlas = tex(new URL("./atlas.webp", import.meta.url).href),
  spruce = tex(new URL("./branch.webp", import.meta.url).href);
soil.wrapS = soil.wrapT = T.MirroredRepeatWrapping;
soil.repeat.set(10, 10);
const cloth = new T.MeshStandardMaterial({
  map: atlas,
  vertexColors: true,
  bumpMap: atlas,
  bumpScale: 0.026,
  roughness: 0.93,
});
const leaf = new T.MeshStandardMaterial({
  map: spruce,
  vertexColors: true,
  side: T.DoubleSide,
  alphaTest: 0.32,
  roughness: 0.96,
});
const twig = new T.PlaneGeometry(1, 1, 2, 3)
    .translate(0, 0.5, 0)
    .toNonIndexed(),
  logG = new T.CylinderGeometry(0.28, 0.5, 1, 10).toNonIndexed(),
  roundG = new T.SphereGeometry(0.5, 12, 9).toNonIndexed();
for (let i = 0; i < twig.attributes.position.count; i++) {
  let p = twig.attributes.position;
  p.setZ(i, 0.15 * Math.sin(p.getY(i) * 3.14) - 0.48 * p.getX(i) ** 2);
}
function bake(g) {
  g.updateWorldMatrix(true, true);
  let inv = g.matrixWorld.clone().invert(),
    arr = [[], [], []];
  g.traverse((o) => {
    if (!o.isMesh) return;
    let a = o.geometry
        .clone()
        .applyMatrix4(new T.Matrix4().multiplyMatrices(inv, o.matrixWorld)),
      n = a.attributes.position.count,
      co = new Float32Array(n * 3),
      color = o.material.color.clone(),
      c = color.getHex(),
      index = 0;
    let q =
      o.geometry === logG
        ? 0
        : [0x727d80, 0xa0aaa4, 0x626e73, 0x858f91, 0x656361].includes(c)
          ? 1
          : [0x875032, 0xc68749, 0xae7143, 0x594434, 0x49392f].includes(c)
            ? 2
            : [0xd0a04d, 0x887044].includes(c)
              ? 3
              : -1;
    if (o.geometry === twig) index = 2;
    else if (q !== -1) {
      index = 1;
      color.setHex(
        q === 3 ? 0xffdc9e : q === 1 ? 0xcad3dc : q === 2 ? 0xeed4b4 : 0xffffff,
      );
      let uv = a.attributes.uv;
      for (let i = 0; i < n; i++)
        uv.setXY(
          i,
          0.012 + (q % 2) * 0.5 + uv.getX(i) * 0.476,
          0.012 + (q < 2 ? 0.5 : 0) + uv.getY(i) * 0.476,
        );
    }
    for (let j = 0; j < n; j++) color.toArray(co, j * 3);
    a.setAttribute("color", new T.BufferAttribute(co, 3));
    arr[index].push(a);
  });
  g.clear();
  arr.forEach((list, i) => {
    if (!list.length) return;
    let mesh = new T.Mesh(mergeGeometries(list), [mat, cloth, leaf][i]);
    g.add(mesh);
    mesh.castShadow = mesh.receiveShadow = true;
  });
  return g;
}
function person(bad) {
  let g = group(scene),
    body = group(g),
    legs = [],
    arms = [];
  for (let i of [-1, 1]) {
    let l = group(g, i * 0.14, 0.83);
    legs.push(l);
    shape(l, bad ? 0x483638 : 0x384343, 0, -0.2, 0, 0.265, 0.55, 0.31, roundG);
    shape(l, 0x303935, 0, -0.52, 0, 0.225, 0.54, 0.265, roundG);
    shape(l, 0x262524, 0, -0.69, 0.048, 0.25, 0.28, 0.435, roundG);
    shape(l, 0x24231f, 0, -0.79, 0.05, 0.235, 0.072, 0.38);
    shape(l, 0x565746, i * 0.108, -0.26, 0, 0.09, 0.19, 0.22);
    let a = group(body, i * 0.327, 1.35);
    arms.push(a);
    shape(
      a,
      bad ? 0x713832 : 0xbc5c22,
      0,
      -0.145,
      0,
      0.245,
      0.425,
      0.29,
      roundG,
    );
    shape(
      a,
      bad ? 0x869471 : 0x804222,
      0,
      -0.405,
      0.058,
      0.19,
      0.355,
      0.235,
      roundG,
    ).rotation.x = -0.35;
    shape(
      a,
      bad ? 0x88936b : 0x292824,
      0,
      -0.57,
      0.14,
      0.175,
      0.21,
      0.21,
      roundG,
    );
    if (bad) a.rotation.x = -1.35;
  }

  shape(
    body,
    bad ? 0x744141 : 0xbd622b,
    0,
    1.113,
    0,
    0.635,
    0.86,
    0.46,
    roundG,
  );
  shape(body, 0x352c2a, 0, 0.873, 0, 0.57, 0.11, 0.44);
  shape(
    body,
    bad ? 0x97ac7d : 0xcc9166,
    0,
    1.65,
    0.02,
    0.395,
    0.49,
    0.43,
    roundG,
  );
  shape(body, 0x263336, 0, 1.575, 0.15, 0.34, 0.23, 0.22, roundG);
  if (!bad) {
    for (let i of [-1, 1]) {
      shape(
        body,
        0x151a19,
        i * 0.082,
        1.697,
        0.222,
        0.049,
        0.022,
        0.037,
        roundG,
      );
      shape(
        body,
        0x232c2e,
        i * 0.21,
        1.658,
        0.008,
        0.074,
        0.164,
        0.152,
        roundG,
      );
    }
    shape(body, 0x434a46, 0, 1.835, 0.185, 0.17, 0.097, 0.075);
    shape(body, 0xf6c781, 0, 1.835, 0.23, 0.104, 0.058, 0.03);
    shape(body, 0x2b3536, 0, 1.787, 0, 0.475, 0.335, 0.51, roundG);
    shape(body, 0x424a43, 0, 1.745, 0.165, 0.45, 0.07, 0.37, roundG);
    shape(body, 0x494e35, 0, 1.16, -0.25, 0.573, 0.72, 0.345, roundG);
    shape(body, 0x646446, 0, 1.1, -0.401, 0.41, 0.32, 0.12);
    shape(body, 0x333632, 0, 1.41, -0.321, 0.67, 0.193, 0.21, roundG);
    for (let i of [-1, 1]) {
      shape(body, 0x2b332d, i * 0.175, 1.21, 0.016, 0.072, 0.556, 0.47);
      shape(body, 0x333528, i * 0.16, 1.14, -0.459, 0.049, 0.4, 0.045);
      shape(body, 0xaca181, i * 0.16, 1.13, -0.49, 0.067, 0.067, 0.02);
    }
    shape(body, 0xd58432, 0, 1.42, 0, 0.526, 0.18, 0.51, roundG);
  } else
    for (let i of [-1, 1])
      shape(body, 0xff582b, i * 0.1, 1.68, 0.22, 0.07, 0.055, 0.05);
  return { g, body, legs, arms };
}
let hero = person(false),
  world,
  flame,
  light = new T.PointLight(0xff8024, 8, 5);
scene.add(light);
const wood = 0x875032,
  iron = 0x3b4949,
  plank = 0xc68749;
function model(g, t) {
  let b = (...a) => shape(g, ...a);
  if (t === "tree") {
    b(wood, 0, 1.9, 0, 0.46, 3.8, 0.46, logG);
    for (let i = 0; i < 5; i++) {
      let top = b(0xacc5a4, 0, 3.62, 0, 0.54, 1.04, 0.7, twig);
      top.rotation.order = "YXZ";
      top.rotation.y = i * 1.257;
      top.rotation.x = -0.44;
    }
    let total = g.parent === world ? 33 : 10;
    for (let i = 0; i < total; i++) {
      let u = i / total,
        angle = i * 2.399 + Math.sin(i) * 0.32,
        len = (1.74 - 1.09 * u) * (0.9 + 0.15 * Math.sin(i * 9)),
        o = b(
          [0x92b5a8, 0x819d89, 0xb4c6a9, 0x6d958d][i % 4],
          0,
          1.08 + u * 3.1,
          0,
          len * 0.96,
          len,
          len,
          twig,
        );
      o.rotation.order = "YXZ";
      o.rotation.y = angle;
      o.rotation.x = -1.99 + u * 0.9 + 0.17 * Math.sin(i * 3.7);
    }
  }
  if (t === "stone")
    for (let i = 0; i < 4; i++)
      b(
        [0x727d80, 0xa0aaa4, 0x626e73, 0x858f91][i],
        rand() - 0.5,
        0.24,
        rand() - 0.5,
        1.2,
        1.45 - i * 0.29,
        1.16,
        rockG,
      ).rotation.y = i;
  if (t === "berry") {
    for (let i = 0; i < 20; i++) {
      let o = b(0xb4bf70, 0, 0.13, 0, 0.77, 0.94, 0.71, twig);
      o.rotation.order = "YXZ";
      o.rotation.y = i * 2.4;
      o.rotation.x = -0.65 - i * 0.048;
    }
    for (let i = 0; i < 7; i++) {
      let x = rand() * 1.25 - 0.62,
        z = rand() - 0.5;
      b(0x567235, x, 0.22, z, 0.56, 0.58, 0.53, rockG);
      b(0xdb3428, x, 0.67, z, 0.14, 0.13, 0.14, rockG);
    }
  }
  if (t === "scrap") {
    b(0x44484d, -0.07, 0.39, 0, 1.54, 1.12, 1.29, rockG).rotation.y = 0.42;
    b(0x535658, -0.44, 0.23, -0.22, 0.84, 0.67, 0.81, rockG).rotation.z = 0.24;
    b(0x333a3e, 0.52, 0.15, 0.26, 0.63, 0.46, 0.74, rockG).rotation.y = 0.61;
    for (let i = 0; i < 6; i++) {
      const x = -0.48 + i * 0.17;
      const y = 0.66 + Math.sin(i * 0.68) * 0.22;
      const z = 0.26 + Math.cos(i * 0.72) * 0.13;
      b(
        i % 2 ? 0xb96832 : 0x9c492c,
        x,
        y,
        z,
        0.3,
        0.16,
        0.28,
        rockG,
      ).rotation.y = i * 0.73;
      if (i % 2)
        b(0xcfb59b, x + 0.025, y + 0.06, z + 0.06, 0.11, 0.065, 0.1, rockG);
    }
  }
  if (t === "cache") {
    b(0xb03724, 0, 0.43, 0, 1.38, 0.86, 0.92);
    for (let x of [-0.51, 0.51]) b(0x273335, x, 0.44, 0, 0.115, 0.9, 0.95);
    b(0xf4ba50, 0, 0.5, 0.471, 0.28, 0.19, 0.04);
    b(0x9ca698, 0, 0.88, 0, 1.41, 0.08, 0.96);
    for (let x of [-0.51, 0.51]) b(0xde9b37, x, 0.77, 0.497, 0.13, 0.2, 0.075);
  }
  if (t === "tent") {
    for (let side of [-1, 1]) {
      for (let end of [-1, 1]) {
        let rope = b(
          0xb49968,
          side * 1.53,
          0.61,
          end * 2.12,
          0.025,
          1.85,
          0.025,
        );
        rope.rotation.z = side * 0.79;
        rope.rotation.x = -end * 0.38;
        b(iron, side * 2.16, 0.135, end * 2.35, 0.065, 0.37, 0.065);
      }
      for (let j = -1; j < 2; j++)
        b(0x484234, side * 0.85, 1.05, j * 1.8, 0.156, 2.71, 0.056).rotation.z =
          side * 0.67;
    }
    for (let i of [-1, 1]) {
      b(0xd0a04d, i * 0.81, 1.03, 0, 0.14, 2.68, 3.8).rotation.z = i * 0.67;
      b(wood, 0, 1, i * 1.93, 0.11, 2.1, 0.11);
    }
    b(wood, 0, 2.07, 0, 0.14, 0.14, 4.2);
    b(0x49392f, 0, 0.09, 0, 3.25, 0.16, 3.7);
    b(0x887044, 0, 0.22, 0.5, 1.1, 0.21, 2.4);
  }
  if (t === "fire") {
    b(0x27201b, 0, 0.015, 0, 1.65, 0.093, 1.65, rockG);
    for (let i = 0; i < 9; i++)
      b(
        0x656361,
        Math.cos(i * 0.7) * 0.78,
        0.13,
        Math.sin(i * 0.7) * 0.78,
        0.52,
        0.45,
        0.5,
        rockG,
      );
    for (let i = 0; i < 4; i++)
      b(wood, 0, 0.24 + i * 0.08, 0, 1.35, 0.17, 0.19).rotation.y = i * 1.83;
  }
  if (t === "bench") {
    for (let x of [-0.8, 0.8])
      for (let z of [-0.4, 0.4]) b(wood, x, 0.52, z, 0.17, 1, 0.17);
    b(plank, 0, 1, 0, 2.1, 0.2, 1.2);
    b(iron, 0.54, 1.26, 0, 0.57, 0.32, 0.52);
    b(wood, -0.43, 1.17, 0, 0.14, 0.1, 0.79);
  }
  if (t === "wall") {
    for (let i = -2; i <= 2; i++)
      b(i % 2 ? wood : plank, i * 0.4, 0.83, 0, 0.38, 1.7, 0.3);
    b(0x594434, 0, 1, 0.16, 2, 0.2, 0.1);
  }
  if (t === "floor")
    for (let i = -2; i <= 2; i++)
      b(i % 2 ? plank : 0xae7143, i * 0.4, 0.055, 0, 0.382, 0.11, 1.97);
  if (t === "radio") {
    b(iron, 0, 0.65, 0, 1.6, 1.3, 1.1);
    b(0x6aede2, 0, 0.8, 0.56, 1, 0.4, 0.05);
    b(iron, 0, 2, 0, 0.1, 3.9, 0.1);
    for (let i = 0; i < 4; i++)
      b(0xcccabb, 0, 3.6 - i * 0.38, 0, 1.1 + i * 0.36, 0.08, 0.09);
  }
  if (t === "ruin") {
    for (let i of [-1, 1]) b(0x665c52, i * 1.35, 1.4, 0, 0.35, 2.8, 0.35);
    for (let i = 0; i < 5; i++)
      b(
        i % 2 ? 0x93492d : 0x793e30,
        0,
        2.7,
        i * 0.4 - 1,
        3.7,
        0.16,
        0.39,
      ).rotation.z = 0.09;
    b(0x646e6a, 0, 0.6, -0.3, 3, 1.2, 0.25);
  }
}
const zones = ["Тихая бухта", "Сосновый бор", "Старый карьер", "Грузовое депо"],
  names = {
    tree: "Дерево",
    stone: "Камень",
    berry: "Ягоды",
    scrap: "Железо",
    pick: "Кирка",
    cache: "Плата",
    floor: "Настил",
    bench: "Верстак",
    wall: "Стена",
    radio: "Радиостанция",
    axe: "Топор",
    spear: "Копьё",
    armor: "Бронежилет",
    med: "Аптечка",
    fire: "Костёр",
    tent: "Палатка",
    bad: "Заражённый",
  };
let key = "mindcrafti.sever.v1",
  s = {
    zone: 0,
    x: 0,
    z: 0,
    xp: 0,
    hp: 100,
    inv: { tree: 0, stone: 0, berry: 0, scrap: 0, cache: 0, med: 1 },
    built: [],
    taken: [],
    trips: 0,
    kills: 0,
  },
  saved = true;
try {
  Object.assign(s, JSON.parse(localStorage.getItem(key)) || {});
} catch {
  saved = false;
}
upgrade(s);
const inv = s.inv,
  level = () => 1 + Math.floor(s.xp / 60),
  max = () => 90 + 10 * level(),
  has = (t) => s.built.some((o) => o.t === t),
  dist = (a, b = s) => Math.hypot(a.x - b.x, a.z - b.z);
function save() {
  syncSlots(s);
  try {
    localStorage.setItem(key, JSON.stringify(s));
  } catch {
    saved = false;
  }
}

let glowCanvas = document.createElement("canvas");
glowCanvas.width = glowCanvas.height = 128;
let ctx = glowCanvas.getContext("2d"),
  grad = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
grad.addColorStop(0, "#fffacf");
grad.addColorStop(0.24, "#ffb64599");
grad.addColorStop(0.55, "#ff770035");
grad.addColorStop(1, "#ff790000");
ctx.fillStyle = grad;
ctx.fillRect(0, 0, 128, 128);
let glow = new T.Sprite(
  new T.SpriteMaterial({
    map: new T.CanvasTexture(glowCanvas),
    blending: T.AdditiveBlending,
    depthWrite: false,
  }),
);
scene.add(glow);
glow.position.set(-1.6, 1.05, -1.69);
glow.scale.setScalar(3.2);
let objects = [],
  foes = [],
  target,
  goal,
  placing,
  rotation = 0,
  clock = 0,
  cd = 0,
  hurt = 0,
  auto = false;
function add(t, x, z, rot = 0) {
  let g = group(world, x, 0, z);
  model(g, t);
  g.rotation.y = rot;
  if (t === "tree") g.scale.setScalar(0.78 + rand() * 0.45);
  bake(g);
  if (t === "tree") {
    let m = g.children.at(-1);
    m.material = leaf.clone();
    m.material.transparent = true;
    m.material.alphaTest = 0.09;
    m.material.forceSinglePass = true;
  }
  objects.push({
    g,
    t,
    x,
    z,
    r:
      {
        tree: 0.46,
        stone: 0.66,
        wall: 0.52,
        bench: 0.75,
        radio: 0.7,
        tent: 1.35,
        ruin: 1,
        fire: 0.56,
        scrap: 0.52,
        cache: 0.52,
      }[t] || 0,
  });
}
function load() {
  if (world) {
    $("markers").replaceChildren();
    cd = 0;
    swing = 0;
    world.traverse((o) => {
      if (
        o.geometry?.attributes.color ||
        o.geometry?.type === "PlaneGeometry"
      ) {
        o.geometry.dispose();
        if (![mat, cloth, leaf].includes(o.material)) o.material.dispose();
      }
    });
    scene.remove(world);
  }
  mining = null;
  world = group(scene);
  objects = [];
  foes = [];
  goal = target = null;
  placing = null;
  auto = false;
  let n = s.zone;
  seed = 712 + n * 627 + (n ? s.trips * 37 : 0);

  let ground = new T.Mesh(
    new T.PlaneGeometry(110, 110),
    new T.MeshStandardMaterial({
      map: soil,
      color: [0xe3e6dc, 0xaecfbc, 0xe5ccab, 0xb7bdc2][n],
      roughness: 1,
      bumpMap: soil,
      bumpScale: 0.018,
    }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.01;
  ground.receiveShadow = true;
  world.add(ground);
  let decor = group(world);
  for (let i = 0; i < 1650; i++) {
    let x = rand() * 54 - 27,
      z = rand() * 54 - 27,
      w = rand();
    if (i < 1100) {
      for (let k = -2; k <= 2; k++)
        shape(
          decor,
          [0xa69855, 0x778242, 0x61693a][i % 3],
          x + k * 0.059,
          0.082,
          z + Math.sin(k) * 0.06,
          0.046,
          0.16 + w * 0.24,
          0.039,
          coneG,
        ).rotation.z = -k * 0.37;
    } else
      shape(
        decor,
        i % 3 ? 0xb7aa83 : 0xde8f37,
        x,
        0.03,
        z,
        0.06 + w * 0.22,
        0.12,
        0.19,
        rockG,
      );
  }
  for (let i = -21; i <= 21; i += 2)
    for (let k of [-1, 1])
      for (let f of [0, 1]) {
        let x = f ? i : k * 21,
          z = f ? k * 21 : i;
        shape(decor, 0xf4cf81, x, 0.04, z, f ? 1 : 0.1, 0.08, f ? 0.1 : 1);
        let g = group(decor, x + (f ? 0 : k * 3), 0, z + (f ? k * 3 : 0));
        model(g, "tree");
      }
  bake(decor);
  if (!n) {
    add("tent", -4, -3, 0.43);
    add("fire", -1.6, -2);
    flame = group(world, -1.6, 0.33, -2);
    for (let i = 0; i < 6; i++)
      shape(
        flame,
        i % 2 ? 0xffba24 : 0xff6216,
        Math.cos(i) * 0.27,
        0.39,
        Math.sin(i) * 0.27,
        0.47,
        0.8 + rand() * 0.6,
        0.5,
        coneG,
      );
    flame.children.forEach((o, i) => {
      o.material = new T.MeshBasicMaterial({
        color: i % 2 ? 0xffea83 : 0xff7817,
        transparent: true,
        opacity: 0.83,
      });
      o.rotation.z = Math.sin(i) * 0.32;
    });
    light.position.set(-1.6, 1.3, -2);
  }
  glow.visible = light.visible = !n;
  let list = n
    ? []
    : [
        ["tree", 2.2, -1],
        ["tree", -4, 2.4],
        ["berry", 1, 3],
        ["stone", 3.6, 1.65],
        ["tree", 5, -5],
        ["tree", -7, -3],
        ["stone", -0.2, -5],
      ];
  for (let i = 0; i < 120; i++) {
    let x = rand() * 40 - 20,
      z = rand() * 40 - 20;
    if (
      Math.hypot(x, z) < (n ? 3 : 6) ||
      list.some(([, a, b]) => Math.hypot(x - a, z - b) < 2.35)
    )
      continue;
    let t = ["ttttssb", "tttttbsmm", "sssssmtmb", "mmmsmtb"][n];
    list.push([
      { t: "tree", s: "stone", b: "berry", m: "scrap" }[
        t[Math.floor(rand() * t.length)]
      ],
      x,
      z,
    ]);
  }
  if (n === 3)
    list.unshift(["cache", 0, -5], ["cache", 8, 7], ["cache", -8, -9]);
  list.forEach(([t, x, z], i) => {
    if (
      !s.taken.includes(i) &&
      !(!n && s.built.some((o) => dist(o, { x, z }) < 1.95))
    ) {
      add(t, x, z);
      objects.at(-1).id = i;
    }
  });
  if (!n) s.built.forEach((o) => add(o.t, o.x, o.z, o.rot));
  else {
    if (n > 1) for (let x of [-10, 6, 14]) add("ruin", x, -3);
    for (let i = 0; i < 5 + n * 2; i++) {
      const angle = i * 2.4,
        r = i === 0 ? 5.8 : 8 + rand() * 11;
      const kind =
        n >= 2 && i % 4 === 2 ? "heavy" : i % 3 === 1 ? "runner" : "walker";
      spawn(kind, Math.sin(angle) * r, -Math.cos(angle) * r, i);
    }
    if (n === 3 && !s.story.boss) spawn("boss", 0, -9, 99);
  }
  if (!n && s.wave) spawnWave();
  $("waypoint").hidden = true;
  $("zone").textContent = zones[n];
  $("mapname").textContent = "Карта  ·  M";
  refresh();
  save();
}
let timer;
function msg(t) {
  $("toast").textContent = t;
  clearTimeout(timer);
  timer = setTimeout(() => ($("toast").textContent = ""), 2400);
}
function gain(v) {
  let l = level();
  s.xp += v;
  if (level() > l) {
    s.hp = max();
    msg("Уровень " + level() + "  ·  +10 здоровья");
  }
}
const icons = {
  axe: "M4 21L17 4M12 5Q17 5 21 10L16 15L11 9Z",
  pick: "M4 21L17 4M6 4Q16 3 21 16Q15 9 6 4Z",
  bag: "M5 10Q5 5 12 5T19 10V21H5Z M9 5V2H15V5 M8 18V13H16V18Z",
  craft: "M3 19L16 6M13 3L21 11M4 5L8 4L20 18L17 21L4 8Z",
  build: "M2 11L12 3L22 11M5 10V21H19V10M10 21V14H14V21",
  hand: "M3 12L9 18L21 5",
  hit: "M4 20L9 15M4 12L12 20M8 14L18 3L21 3L21 7L10 17",
  heal: "M9 3H15V9H21V15H15V21H9V15H3V9H9Z",
};
const icon = (k) =>
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="' +
  icons[k] +
  '"/></svg>';
const tool = group(hero.arms[1], 0, -0.52, 0.04);
shape(tool, wood, 0, 0, 0.32, 0.07, 0.07, 1.1);
const blade = shape(tool, 0xb7c7c9, 0, 0, 0.8, 0.12, 0.43, 0.23);
const pointHead = shape(tool, 0xd5d3c9, 0, 0, 0.94, 0.15, 0.3, 0.15, coneG);
pointHead.rotation.x = Math.PI / 2;
const pickHead = group(tool, 0, 0, 0.76);
for (let i = -2; i <= 2; i++)
  shape(
    pickHead,
    iron,
    0,
    i * 0.17,
    -i * i * 0.031,
    0.11,
    0.21,
    0.16 - 0.037 * Math.abs(i),
  ).rotation.x = -i * 0.29;
const chest = group(hero.body);
shape(chest, 0x40513b, 0, 1.19, 0.03, 0.64, 0.61, 0.48, roundG);
for (let i = -1; i <= 1; i++)
  shape(chest, 0x5b674d, i * 0.16, 1.08, 0.24, 0.145, 0.19, 0.1);
function held(k) {
  tool.visible = !!k;
  tool.scale.z = k === "spear" ? 1.8 : 1;
  blade.visible = k === "axe";
  pointHead.visible = k === "spear";
  pickHead.visible = k === "pick";
  chest.visible = s.vest;
}

// Render the equipped 3D survivor on the existing WebGL context once per loadout.
const portraitCanvas = document.createElement("canvas");
let lastKit;
function portrait(host) {
  const kit = [s.hand, s.vest, innerWidth, innerHeight].join("|");
  if (lastKit !== kit) {
    held(s.hand);
    const showroom = new T.Scene(),
      copy = hero.g.clone(),
      lamp = new T.DirectionalLight(0xffdfb8, 2.4);
    lamp.position.set(3, 5, 4);
    copy.position.set(0, 0, 0);
    copy.rotation.set(0, -0.36, 0);
    copy.children[0].position.y = 0;
    for (const limb of [
      ...copy.children.slice(1),
      ...copy.children[0].children.slice(0, 2),
    ])
      limb.rotation.x = 0;
    const c = new T.OrthographicCamera(
      (-innerWidth / innerHeight) * 1.22,
      (innerWidth / innerHeight) * 1.22,
      1.22,
      -1.22,
      0.1,
      20,
    );
    c.position.set(0, 1.7, 5);
    c.lookAt(0, 1, 0);
    showroom.add(copy, lamp, new T.HemisphereLight(0xe4f6ff, 0xaec8d4, 1.9));
    const clear = R.getClearColor(new T.Color());
    R.setClearColor(0x1e3334, 1);
    R.render(showroom, c);
    const h = R.domElement.height;
    portraitCanvas.height = h;
    portraitCanvas.width = h * 0.88;
    portraitCanvas
      .getContext("2d")
      .drawImage(
        R.domElement,
        -(R.domElement.width - portraitCanvas.width) / 2,
        0,
      );
    R.setClearColor(clear, 1);
    R.render(scene, cam);
    lastKit = kit;
  }
  host.append(portraitCanvas);
}
function refresh() {
  held(s.hand);
  $("stats").innerHTML =
    '<div class="row"><b>УР. ' +
    level() +
    "</b><span>♥ " +
    Math.max(0, Math.ceil(s.hp)) +
    " / " +
    max() +
    '</span></div><div class="bar"><i style="width:' +
    (100 * Math.max(0, s.hp)) / max() +
    '%"></i></div><small>Опыт　' +
    (s.xp % 60) +
    ' / 60</small><div class="bar"><i id="xp" style="width:' +
    (100 * (s.xp % 60)) / 60 +
    '%"></i></div>';
  const all = chapters(s);
  const at = all.findIndex((ch) => ch.tasks.some((t) => !t.done));
  const task = all[at]?.tasks.find((t) => !t.done);
  $("quest").innerHTML =
    "<b>" +
    (at < 0
      ? "СИГНАЛ ПРИНЯТ"
      : at + 1 + " / 5　" + all[at].title.toUpperCase()) +
    "　›</b><span>" +
    (task?.hint || "Свободная игра") +
    "</span>";
  $("heal").innerHTML = icon("heal") + inv.med;
}
const cost = (t) => Object.entries(recipes[t][0]);
function pay(t) {
  for (const [k, n] of cost(t)) inv[k] -= n;
  gain(10);
  refresh();
  save();
}
function pause() {
  placing = null;
  mining = null;
  dock();
  auto = false;
  goal = target = null;
  keys.clear();
}
function close() {
  $("overlay").hidden = true;
  $("panel").classList.remove("console");
  $("panel").onclick = null;
  auto = false;
  keys.clear();
}
function craft(t) {
  const build = ["bench", "radio", "floor", "wall"].includes(t);
  if (!["med", "wall", "floor"].includes(t) && (inv[t] || has(t))) return false;
  if (["armor", "radio"].includes(t) && !has("bench"))
    return msg("Сначала постройте верстак");
  const missing = cost(t).filter(([k, n]) => n > inv[k]);
  if (missing.length)
    return msg(
      "Нужно ещё · " +
        missing.map(([k, n]) => names[k] + " × " + (n - inv[k])).join(", "),
    );
  if (build) {
    if (s.zone || s.wave) return msg("Стройка доступна в спокойном лагере");
    close();
    placing = t;
    rotation = 0;
    dock();
    return false;
  }
  inv[t]++;
  if (durability[t]) s.wear[t] = durability[t];
  if (t === "pick") s.story.pick = true;
  if (t === "spear" || (!s.hand && damage[t])) s.hand = t;
  if (t === "armor") s.vest = true;
  pay(t);
  msg("Создано · " + names[t]);
  return true;
}
const openPanel = createPanel({
  s,
  names,
  zones,
  has,
  level,
  max,
  save,
  refresh,
  close,
  pause,
  craft,
  travel,
  portrait,
  heal,
});
const bag = () => openPanel("bag"),
  book = (build = false) => openPanel(build ? "build" : "craft"),
  map = () => openPanel("map"),
  journal = () => openPanel("journal");
$("quest").onclick = journal;
function tent() {
  if (!inv.axe) {
    inv.axe = 1;
    s.wear.axe = durability.axe;
    s.hand ||= "axe";
    refresh();
    save();
    msg("В палатке найден запасной топор");
  } else bag();
}
function menu(title, desc, items) {
  pause();
  $("panel").onclick = null;
  $("panel").classList.remove("console");
  $("overlay").hidden = false;
  $("panel").innerHTML =
    '<div class="row"><h2>' +
    title +
    "</h2><button>✕</button></div><p>" +
    desc +
    "</p>";
  $("panel").querySelector("button").onclick = close;
  for (let [name, info, label, fn] of items) {
    let b = document.createElement("button");
    b.className = "item";
    b.innerHTML =
      "<span>" +
      name +
      "<small>" +
      info +
      "</small></span><b>" +
      label +
      "</b>";
    b.onclick = fn;
    $("panel").append(b);
  }
  $("panel").scrollTop = 0;
}
function heal() {
  if (s.hp >= max()) return msg("Здоровье полное");
  if (!inv.med) return msg("Для аптечки нужны 3 ягоды");
  inv.med--;
  s.hp = Math.min(max(), s.hp + 45);
  refresh();
  save();
}
function travel(i) {
  if (s.wave) return msg("Сначала отбейте атаку");
  if (i === s.zone) return close();
  enterZone(i);
}
function enterZone(i) {
  s.dead = [];
  s.zone = i;
  s.x = s.z = 0;
  if (!i) {
    while (s.built.some((o) => o.t !== "floor" && dist(o) < 1.17) && s.x < 20)
      s.x++;
  }
  s.trips++;
  s.taken = [];
  close();
  load();
  msg(zones[i]);
}
function help() {
  menu(
    "Как играть",
    "Нажмите на дерево, валун или жилу, чтобы подойти и добыть ресурс. Топор и кирка берутся из рюкзака автоматически. Сломался топор? Подойдите к палатке и нажмите на неё.<br><br>Золотая метка указывает на цель текущего задания. Нажмите на задание, чтобы открыть журнал. В рюкзаке предметы можно перетаскивать или переносить кнопкой.<br><br>Движение — джойстик, WASD или нажатие на землю. Удерживайте золотую кнопку, E или пробел для атаки. У костра можно бесплатно вылечиться.<br><br>J — задания, I — рюкзак, C — крафт, B — стройка, M — карта, H — аптечка, Esc — закрыть.<br><br>После гибели вы вернётесь в лагерь. Сохраните снаряжение и платы, но потеряете половину материалов.<br><br>" +
      (saved
        ? "Прогресс сохраняется в этом браузере."
        : "Хранилище браузера недоступно."),
    [["Продолжить", "", "→", close]],
  );
}
function dock() {
  let d = $("dock");
  d.innerHTML = "";
  for (let [k, t, f] of placing
    ? [
        ["build", "Повернуть", () => (rotation += Math.PI / 2)],
        [
          "hand",
          "Отмена",
          () => {
            placing = null;
            dock();
          },
        ],
      ]
    : [
        ["bag", "Рюкзак", bag],
        ["craft", "Крафт", () => book()],
        ["build", "Стройка", () => book(true)],
      ]) {
    let b = document.createElement("button");
    b.innerHTML = icon(k) + t;
    b.onclick = f;
    d.append(b);
  }
}
$("map").onclick = map;
$("help").onclick = help;
$("heal").onclick = heal;
$("overlay").onclick = (e) => {
  if (e.target === $("overlay")) close();
};

const keys = new Set(),
  stick = $("stick"),
  nub = $("nub");
let joy = { x: 0, z: 0 },
  finger;
function drag(e) {
  if (e.pointerId !== finger) return;
  let r = stick.getBoundingClientRect(),
    x = e.clientX - r.left - r.width / 2,
    z = e.clientY - r.top - r.height / 2,
    l = Math.max(32, Math.hypot(x, z));
  joy = { x: x / l, z: z / l };
  nub.style.transform = "translate(" + joy.x * 32 + "px," + joy.z * 32 + "px)";
}
stick.onpointerdown = (e) => {
  finger = e.pointerId;
  stick.setPointerCapture(finger);
  drag(e);
};
stick.onpointermove = drag;
stick.onlostpointercapture = () => {
  finger = null;
  joy = { x: 0, z: 0 };
  nub.style.transform = "";
};
$("act").onpointerdown = (e) => {
  e.currentTarget.setPointerCapture(e.pointerId);
  auto = true;
  action();
};
$("act").onlostpointercapture = () => (auto = false);
window.onkeydown = (e) => {
  let k = e.code;
  keys.add(k);
  if (innerWidth <= innerHeight) return;
  if (k === "Space" && $("overlay").hidden) e.preventDefault();
  if (e.repeat) return;
  if (k === "Escape") {
    close();
    placing = null;
    dock();
    return;
  }
  if (!$("overlay").hidden) {
    if ($("panel").classList.contains("console")) {
      const tab = {
        KeyJ: "journal",
        KeyI: "bag",
        KeyB: "build",
        KeyC: "craft",
        KeyM: "map",
      }[k];
      if (tab) {
        const b = $("panel").querySelector('[data-do="tab-' + tab + '"]');
        if (b.classList.contains("active")) close();
        else b.click();
      }
    }
    return;
  }
  if (placing) {
    if (k === "KeyR") rotation += Math.PI / 2;
    return;
  }
  ({
    KeyJ: journal,
    KeyM: map,
    KeyI: bag,
    KeyB: () => book(true),
    KeyC: () => book(),
    KeyH: heal,
    Space: action,
    KeyE: action,
  })[k]?.();
};
window.onkeyup = (e) => keys.delete(e.code);
window.onblur = () => {
  keys.clear();
  auto = false;
  save();
};
window.onpagehide = save;
export { save };
const ray = new T.Raycaster(),
  plane = new T.Plane(new T.Vector3(0, 1, 0), 0),
  point = new T.Vector3();
let preview = shape(scene, 0x88ffb2, 0, 0, 0, 2, 0.15, 2);
preview.material = preview.material.clone();
preview.material.transparent = true;
preview.material.opacity = 0.65;
preview.visible = false;
preview.castShadow = false;
function canPlace({ x, z }) {
  return (
    Math.max(Math.abs(x), Math.abs(z)) <= 20 &&
    dist({ x, z }) >= 1.15 &&
    !objects.some(
      (o) =>
        dist(o, { x, z }) < 1.95 && !(o.t === "floor" && placing !== "floor"),
    )
  );
}
function project(e) {
  ray.setFromCamera(
    {
      x: (e.clientX / innerWidth) * 2 - 1,
      y: 1 - (e.clientY / innerHeight) * 2,
    },
    cam,
  );
  ray.ray.intersectPlane(plane, point);
  preview.position.set(Math.round(point.x), 0.25, Math.round(point.z));
  preview.scale.z = placing === "wall" ? 0.34 : 2;
  preview.rotation.y = rotation;
}
R.domElement.onpointermove = project;
R.domElement.onpointerdown = (e) => {
  project(e);
  if (placing) {
    let { x, z } = preview.position;
    if (!canPlace(preview.position))
      return msg("Место занято · выберите свободный участок");
    s.built.push({ t: placing, x, z, rot: rotation });
    add(placing, x, z, rotation);
    let t = placing;
    placing = null;
    dock();
    pay(t);
    msg(
      t === "radio"
        ? "Радиостанция готова · подойдите для связи"
        : "Построено · " + names[t],
    );
    return;
  }
  let hits = ray.intersectObjects(
      [...objects, ...foes].filter((o) => names[o.t]).map((o) => o.g),
      true,
    ),
    obj = hits[0]?.object;
  while (obj && obj.parent !== world) obj = obj.parent;
  mining = null;
  target = [...objects, ...foes].find(
    (o) => o.g === obj && names[o.t] && !["wall", "floor"].includes(o.t),
  );
  goal = target || { x: point.x, z: point.z };
};
function nearest() {
  let list = [...foes, ...objects].filter(
    (o) =>
      names[o.t] && !["wall", "floor"].includes(o.t) && dist(o) <= reach(o),
  );
  return list.sort(
    (a, b) => (b.t === "bad") - (a.t === "bad") || dist(a) - dist(b),
  )[0];
}
function reach(o) {
  return o.t === "bad"
    ? s.hand === "spear"
      ? 2.85
      : 1.75
    : o.t === "tent"
      ? 2.65
      : 2.55;
}
let swing = 0,
  mining = null;
function spawn(kind, x, z, id) {
  if (s.dead.includes(id)) return;
  const f = person(true),
    spec = enemies[kind];
  world.add(f.g);
  if (kind === "runner") {
    shape(f.body, 0xd78b28, 0, 1.31, 0, 0.65, 0.24, 0.49, roundG);
    f.body.rotation.x = 0.25;
  } else if (kind === "heavy" || kind === "boss") {
    const tint = kind === "boss" ? 0xc87e2f : 0x475358;
    shape(f.body, tint, 0, 1.24, 0, 0.86, 0.6, 0.58, roundG);
    for (const sign of [-1, 1]) {
      shape(f.body, 0x293535, sign * 0.39, 1.38, 0, 0.33, 0.31, 0.57, roundG);
      shape(f.body, 0xf5c465, sign * 0.21, 1.25, 0.25, 0.055, 0.36, 0.05);
    }
    if (kind === "boss") {
      shape(f.body, 0xe68c23, 0, 1.86, 0, 0.54, 0.26, 0.5, roundG);
      shape(f.body, 0x593e27, 0, 1.79, 0.11, 0.58, 0.065, 0.55);
    }
  }
  // Merge static parts within each moving limb to keep mobile draw calls low.
  const torso = group(f.body);
  for (const part of [...f.body.children]) if (part.isMesh) torso.add(part);
  [torso, ...f.legs, ...f.arms].forEach(bake);
  f.g.scale.setScalar(spec.size);
  f.g.position.set(x, 0, z);
  const marker = document.createElement("div");
  marker.className = "enemy " + kind;
  marker.innerHTML = "<span>" + spec.name + "</span><i></i>";
  $("markers").append(marker);
  foes.push({
    ...f,
    kind,
    spec,
    id,
    marker,
    t: "bad",
    x,
    z,
    hp: spec.hp,
    wait: 0.6,
  });
}
function spawnWave() {
  const wave =
    s.wave === 1
      ? ["walker", "runner", "walker", "walker"]
      : ["runner", "heavy", "walker", "runner", "heavy"];
  wave.forEach((kind, i) => {
    const a = (2 * Math.PI * i) / wave.length + s.wave * 0.75;
    spawn(kind, Math.cos(a) * (9 + i), Math.sin(a) * (9 + i), 100 * s.wave + i);
  });
}
function radio() {
  if (s.story.won) return journal();
  if (s.wave) return msg("Сигнал передаётся · защитите лагерь");
  if (
    chapters(s)
      .slice(0, 4)
      .some((ch) => ch.tasks.some((t) => !t.done))
  )
    return journal();
  menu(
    "Последний сеанс",
    "Передадим координаты на береговую станцию. К сигналу сбегутся две волны зомби. До конца боя костёр и переходы будут недоступны.",
    [
      [
        "Начать передачу",
        "Проверьте оружие и запас аптечек",
        "В эфир",
        () => {
          close();
          s.wave = 1;
          s.dead = [];
          spawnWave();
          refresh();
          save();
          msg("Оборона лагеря · волна 1 / 2");
        },
      ],
      ["Подготовиться", "Вернуться в лагерь", "Позже", close],
    ],
  );
}
function victory() {
  s.story.won = true;
  s.wave = 0;
  s.dead = [];
  gain(100);
  refresh();
  save();
  menu(
    "Сигнал принят",
    "«Тихая бухта, слышим вас! Идём к берегу». Катер нашёл лагерь по сигналу. Выжившие в безопасности.<br><br>Все пять глав пройдены. Убито зомби · " +
      s.kills +
      ". Награда · 100 опыта.",
    [
      [
        "Свободная игра",
        "Сохраните лагерь и продолжайте вылазки",
        "Играть",
        close,
      ],
    ],
  );
}
const screenPoint = new T.Vector3();
function placeMarker(el, o, height) {
  screenPoint.set(o.x, height, o.z).project(cam);
  el.style.left = (screenPoint.x + 1) * 50 + "%";
  el.style.top = (1 - screenPoint.y) * 50 + "%";
}
function feedback(o, text, style = "") {
  const el = document.createElement("span");
  el.textContent = text;
  el.className = "float " + style;
  $("markers").append(el);
  placeMarker(el, o, o.spec ? o.spec.size * 2.35 : 1.55);
  setTimeout(() => el.remove(), 850);
}
function removeObject(o) {
  world.remove(o.g);
  o.g.traverse((m) => {
    if (!m.isMesh) return;
    if (m.geometry.attributes.color) m.geometry.dispose();
    if (![mat, cloth, leaf].includes(m.material)) m.material.dispose();
  });
}
function strike(f) {
  const n = damage[s.hand] || 9;
  f.hp -= n;
  f.g.scale.y = f.spec.size * 0.81;
  f.marker.lastChild.style.width = Math.max(0, (100 * f.hp) / f.spec.hp) + "%";
  if (f.hp > 0) {
    feedback(f, "−" + n, "hit");
    return;
  }
  foes.splice(foes.indexOf(f), 1);
  f.marker.remove();
  removeObject(f);
  s.dead.push(f.id);
  s.kills++;
  if (s.zone === 1) s.story.forest++;
  gain(f.spec.xp);
  if (f.kind === "boss") {
    s.story.boss = true;
    inv.med += 2;
    msg("Смотритель повержен · +2 аптечки");
  } else if (s.kills % 4 === 0) {
    inv.med++;
    msg("У зомби найдена аптечка");
  }
  feedback(f, "+" + f.spec.xp + " опыта");
  if (s.wave && !foes.length) {
    if (s.wave === 2) return victory();
    s.wave++;
    s.dead = [];
    spawnWave();
    msg("Вторая волна · держитесь!");
  }
}
function harvest(o) {
  const k = tools[o.t];
  if (k && !inv[k]) {
    auto = false;
    goal = target = null;
    return msg(
      k === "axe"
        ? "Нужен топор · запасной в палатке"
        : "Нужна кирка · крафт из 4 брёвен",
    );
  }
  if (k) {
    held(k);
    o.left = (o.left ?? hits[o.t]) - 1;
    if (o.left > 0) {
      mining = o;
      feedback(o, names[k] + " · " + (hits[o.t] - o.left) + " / " + hits[o.t]);
      return;
    }
  }
  const n = yields[o.t];
  inv[o.t] += n;
  if (o.t === "scrap" && s.zone === 2) s.story.ore += n;
  s.taken.push(o.id);
  objects.splice(objects.indexOf(o), 1);
  removeObject(o);
  feedback(o, "+" + n + " " + names[o.t]);
  gain(5);
  if (k && --s.wear[k] === 0) {
    inv[k] = 0;
    if (s.hand === k) s.hand = inv.spear ? "spear" : null;
    msg(
      k === "axe"
        ? "Топор сломан · возьмите другой в палатке"
        : "Кирка сломана · сделайте новую",
    );
  }
}
function action(o = nearest()) {
  if (cd > 0 || placing || !$("overlay").hidden) return;
  if (!o) return msg("Подойдите ближе к цели");
  if (s.wave && o.t !== "bad") {
    goal = target = null;
    return msg("Оборона · подождите, пока зомби подойдёт");
  }
  cd = 0.42;
  swing = 0.3;
  mining = null;
  hero.g.rotation.y = Math.atan2(o.x - s.x, o.z - s.z);
  if (o.t === "bad") {
    held(s.hand);
    strike(o);
    if (o.hp > 0) return;
  } else if (o.id !== undefined) {
    harvest(o);
    if (mining) return;
  } else if (o.t === "fire") {
    s.hp = max();
    msg("Вы согрелись · здоровье восстановлено");
  } else if (o.t === "tent") tent();
  else if (o.t === "bench") book();
  else if (o.t === "radio") radio();
  if (o === target) goal = target = null;
  refresh();
  save();
}
function enemyTurn(f, dt) {
  const spec = f.spec,
    d = dist(f);
  f.wait -= dt;
  f.g.scale.y = Math.min(spec.size, f.g.scale.y + dt * 2);
  const alert = s.wave || d < spec.range;
  const moving = alert && d > 1.15 * spec.size;
  if (alert) {
    f.g.rotation.y = Math.atan2(s.x - f.x, s.z - f.z);
    if (moving) {
      const step = spec.speed * dt,
        dx = (s.x - f.x) / d,
        dz = (s.z - f.z) / d;
      let nx = f.x + dx * step,
        nz = f.z + dz * step;
      // Slide around barricades. A horde can break through a sealed perimeter.
      const wall = objects.find(
        (o) =>
          o.t === "wall" &&
          dist(o, { x: nx, z: nz }) < 1.12 &&
          dist(o, f) > dist(o, { x: nx, z: nz }),
      );
      if (wall) {
        f.blocked = (f.blocked || 0) + dt;
        if (f.blocked < 1.2) {
          nx = f.x - dz * step;
          nz = f.z + dx * step;
        }
      } else f.blocked = 0;
      f.x = nx;
      f.z = nz;
    } else if (f.wait <= 0) {
      const n = Math.ceil(spec.hit * (s.vest ? 0.5 : 1));
      s.hp -= n;
      f.wait = spec.delay;
      hurt = 0.22;
      feedback(s, "−" + n, "hurt");
      if (s.hp <= 0) {
        for (const k of ["tree", "stone", "scrap", "berry"])
          inv[k] = Math.floor(inv[k] / 2);
        s.hp = max();
        s.wave = 0;
        enterZone(0);
        dock();
        msg("Вы погибли · потеряна половина материалов");
        return true;
      }
      refresh();
    }
  }
  walk(f, moving);
  f.arms[0].rotation.x =
    -1.24 +
    0.12 * Math.sin(clock * 6 + f.id) -
    (f.wait > spec.delay - 0.25 ? 0.62 : 0);
  f.arms[1].rotation.x = -1.34 - 0.1 * Math.sin(clock * 6 + f.id);
  f.g.position.set(f.x, 0, f.z);
  f.marker.hidden = d > 9.6;
  if (!f.marker.hidden) placeMarker(f.marker, f, spec.size * 2.16);
  return false;
}
function walk(p, moving) {
  let a = moving ? Math.sin(clock * 12) * 0.57 : 0;
  p.legs[0].rotation.x = a;
  p.legs[1].rotation.x = -a;
  p.body.position.y = Math.abs(a) * 0.11;
  if (p === hero) {
    p.arms[0].rotation.x = -a;
    p.arms[1].rotation.x = swing > 0 ? -Math.sin(swing * 10) * 2.1 : a;
  }
}
let old = "",
  hudtime = 0;
function update(dt) {
  clock += dt;
  cd -= dt;
  swing -= dt;
  hurt -= dt;
  if (!s.zone) {
    light.intensity = 15 + Math.sin(clock * 17);
    flame.scale.y = 1 + 0.14 * Math.sin(clock * 13);
    flame.rotation.y = clock;
    glow.material.opacity = 0.86 + 0.14 * Math.sin(clock * 10);
    flame.children.forEach((v, i) => {
      v.scale.y = 0.74 + 0.39 * Math.sin(i + clock * 9);
      v.scale.x = 0.32 + 0.14 * Math.cos(clock * 7 + i);
    });
  }
  let x =
      joy.x +
      (keys.has("KeyD") || keys.has("ArrowRight")) -
      (keys.has("KeyA") || keys.has("ArrowLeft")),
    z =
      joy.z +
      (keys.has("KeyS") || keys.has("ArrowDown")) -
      (keys.has("KeyW") || keys.has("ArrowUp"));
  if (x || z) {
    goal = target = mining = null;
  }
  if (swing <= 0) held(s.hand);
  if (mining && cd <= 0) {
    const node = mining;
    mining = null;
    if (dist(node) <= reach(node))
      action(nearest()?.t === "bad" ? nearest() : node);
  }
  if (goal) {
    if (target && dist(target) <= reach(target)) {
      if (cd <= 0) {
        action(target);
        if (target?.t !== "bad") goal = target = null;
      }
    } else if (dist(goal) < 0.15) goal = target = null;
    else {
      x = goal.x - s.x;
      z = goal.z - s.z;
    }
  }
  let l = Math.hypot(x, z),
    speed = (dt * 5.25) / Math.max(0.15, l);
  if (l) {
    hero.g.rotation.y = Math.atan2(x, z);
    for (let k of ["x", "z"]) {
      let next = { x: s.x, z: s.z };
      next[k] += speed * (k === "x" ? x : z);
      if (
        Math.abs(next[k]) < 21 &&
        !objects.some(
          (o) =>
            o.r &&
            (o.t === "wall"
              ? Math.abs(o.x - next.x) <
                  (Math.abs(Math.cos(o.g.rotation.y)) > 0.5 ? 1.22 : 0.39) &&
                Math.abs(o.z - next.z) <
                  (Math.abs(Math.cos(o.g.rotation.y)) > 0.5 ? 0.39 : 1.22)
              : dist(o, next) < o.r + 0.31 && dist(o, next) < dist(o)),
        )
      )
        s[k] = next[k];
    }
  }
  hero.g.position.set(s.x, 0, s.z);
  walk(hero, l > 0);
  cam.position.set(s.x, 18, s.z + 14);
  cam.lookAt(s.x, 0, s.z);
  cam.updateMatrixWorld();
  for (let f of foes) if (enemyTurn(f, dt)) return;
  let o = nearest();
  if (
    (auto || keys.has("Space") || keys.has("KeyE")) &&
    o &&
    cd <= 0 &&
    (o.t === "bad" ||
      (!s.wave && o.id !== undefined && (!tools[o.t] || inv[tools[o.t]])))
  )
    action(o);
  let label =
    s.wave || o?.t === "bad"
      ? "Удар"
      : o?.t === "tree"
        ? "Рубить"
        : tools[o?.t]
          ? "Добыть"
          : o?.t === "fire"
            ? "Отдых"
            : o?.t === "radio"
              ? "Связь"
              : o?.id !== undefined
                ? "Собрать"
                : o
                  ? "Открыть"
                  : "Действие";
  if (old !== label) {
    old = label;
    $("act").innerHTML =
      icon(label === "Удар" ? "hit" : tools[o?.t] || "hand") + label;
  }
  preview.visible = !!placing;
  if (placing) {
    preview.material.color.setHex(
      canPlace(preview.position) ? 0x88ffb2 : 0xff554b,
    );
    preview.rotation.y = rotation;
    preview.scale.z = placing === "wall" ? 0.34 : 2;
  }
  $("hud").style.boxShadow = hurt > 0 ? "inset 0 0 80px #ff392f99" : "";
  if (clock > hudtime) {
    hudtime = clock + 0.09;
    radar();
    $("tip").textContent = placing
      ? names[placing] + " · укажите место"
      : s.wave && o?.t !== "bad"
        ? "Осталось зомби · " + foes.length
        : o
          ? (o.spec
              ? o.spec.name + " · ♥ " + o.hp
              : tools[o.t]
                ? names[o.t] +
                  " · " +
                  (inv[tools[o.t]]
                    ? names[tools[o.t]] +
                      " " +
                      s.wear[tools[o.t]] +
                      "/" +
                      durability[tools[o.t]]
                    : o.t === "tree"
                      ? "нужен топор"
                      : "нужна кирка")
                : names[o.t] + (o.t === "fire" ? " · отдохнуть" : "")) + "  [E]"
          : Math.max(Math.abs(s.x), Math.abs(s.z)) > 19
            ? "Карта района · M"
            : "";
  }
  for (let o of objects)
    if (o.t === "tree")
      o.g.children.at(-1).material.opacity =
        Math.abs(s.x - o.x) < 1.36 && o.z > s.z && o.z - s.z < 4 ? 0.27 : 1;
}
// Guide the next task without moving the survivor or revealing future chapters.
function objective() {
  const q = s.story;
  const resource = (t) => objects.filter((o) => o.t === t);
  const closest = (list) =>
    list.reduce((best, o) => (!best || dist(o) < dist(best) ? o : best), null);
  if (q.won || placing) return;
  if (s.wave) return closest(foes);
  let t;
  if (!inv.axe && !s.zone) t = "tent";
  else if (!q.pick || (!inv.pick && q.ore < 6))
    t = inv.tree < 4 ? "tree" : null;
  else if (!inv.spear)
    t = inv.stone < 3 ? "stone" : inv.tree < 4 ? "tree" : null;
  else if (q.forest < 3) return s.zone === 1 ? closest(foes) : null;
  else if (q.ore < 6) return s.zone === 2 ? closest(resource("scrap")) : null;
  else if (!has("bench"))
    t = inv.tree < 6 ? "tree" : inv.stone < 4 ? "stone" : null;
  else if (!q.boss)
    return s.zone === 3 ? foes.find((f) => f.kind === "boss") : null;
  else if (!has("radio"))
    t =
      inv.cache < 3
        ? "cache"
        : inv.scrap < 8
          ? "scrap"
          : inv.tree < 5
            ? "tree"
            : null;
  else t = "radio";
  return t ? closest(resource(t)) : null;
}
function showObjective(c) {
  const next = objective(),
    el = $("waypoint");
  el.hidden = !next;
  if (!next) return;
  c.beginPath();
  c.arc(
    150 + next.x * 6.8,
    150 + next.z * 6.8,
    15 + 2 * Math.sin(clock * 4),
    0,
    Math.PI * 2,
  );
  c.lineWidth = 5;
  c.strokeStyle = "#ffcf60";
  c.stroke();
  const x = next.x,
    z = next.z;
  const h = next.spec
    ? next.spec.size * 2.2 + 0.9
    : next.t === "tree"
      ? 2.45
      : next.t === "tent"
        ? 2.75
        : 1.55;
  placeMarker(el, { x, z }, h + Math.sin(clock * 3) * 0.065);
}
function radar() {
  let c = $("radar").getContext("2d");
  c.fillStyle = "#243b36";
  c.fillRect(0, 0, 300, 300);
  c.fillStyle = "#ffffff0f";
  for (let i = 0; i < 300; i += 30) {
    c.fillRect(i, 0, 1, 300);
    c.fillRect(0, i, 300, 1);
  }
  for (let o of [...objects, ...foes, s]) {
    c.fillStyle =
      o === s
        ? "#fff"
        : {
            tree: "#659975",
            stone: "#b0b8b2",
            berry: "#e2a35a",
            bad: "#ff5f52",
            cache: "#ffe368",
            scrap: "#ff914c",
            radio: "#8affee",
          }[o.t] || "#eeb45b";
    c.beginPath();
    c.arc(
      150 + o.x * 6.8,
      150 + o.z * 6.8,
      o === s
        ? 9
        : o.kind === "boss"
          ? 11
          : o.t === "bad"
            ? 6
            : o.t === "cache"
              ? 8
              : 4,
      0,
      7,
    );
    c.fill();
  }
  showObjective(c);
}
load();
dock();
let last = performance.now();
function loop(now) {
  let dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!document.hidden && innerWidth > innerHeight && $("overlay").hidden) {
    update(dt);
    R.render(scene, cam);
  }
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
setInterval(save, 3000);

$("full").onclick = async () => {
  if (document.fullscreenElement) {
    await document.exitFullscreen();
    return;
  }
  try {
    await document.documentElement.requestFullscreen();
  } catch {
    msg("Полный экран недоступен в этом браузере");
    return;
  }
  try {
    await screen.orientation.lock("landscape");
  } catch {}
};
