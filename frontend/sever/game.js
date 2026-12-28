import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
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
const soil = tex(new URL('./soil.webp', import.meta.url).href),
  atlas = tex(new URL('./atlas.webp', import.meta.url).href),
  spruce = tex(new URL('./branch.webp', import.meta.url).href);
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
  if (t === "scrap" || t === "cache") {
    b(t === "cache" ? 0xb03724 : 0x526561, 0, 0.43, 0, 1.38, 0.86, 0.92);
    for (let x of [-0.51, 0.51]) b(0x273335, x, 0.44, 0, 0.115, 0.9, 0.95);
    b(0xf4ba50, 0, 0.5, 0.471, 0.28, 0.19, 0.04);
    b(0x9ca698, 0, 0.88, 0, 1.41, 0.08, 0.96);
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
    scrap: "Металл",
    cache: "Детали",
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
const inv = s.inv,
  level = () => 1 + Math.floor(s.xp / 60),
  max = () => 90 + 10 * level(),
  has = (t) => s.built.some((o) => o.t === t),
  dist = (a, b = s) => Math.hypot(a.x - b.x, a.z - b.z);
function save() {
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
    for (let i = 0; i < n * 4; i++) {
      let { g, body, legs, arms } = person(true);
      world.add(g);
      let a = i * 2.4,
        r = i === 0 ? 5.8 : 8 + rand() * 11;
      foes.push({
        g,
        body,
        legs,
        arms,
        t: "bad",
        x: Math.sin(a) * r,
        z: -Math.cos(a) * r,
        hp: 25 + 10 * n,
        wait: 0,
      });
    }
  }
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
function refresh() {
  tool.visible = !!(inv.axe || inv.spear);
  tool.scale.z = inv.spear ? 1.8 : 1;
  blade.scale.y = inv.spear ? 0.12 : 0.43;
  $("stats").innerHTML =
    '<div class="row"><b>УР. ' +
    level() +
    "</b><span>♥ " +
    Math.ceil(s.hp) +
    " / " +
    max() +
    '</span></div><div class="bar"><i style="width:' +
    (100 * s.hp) / max() +
    '%"></i></div><small>Опыт　' +
    (s.xp % 60) +
    ' / 60</small><div class="bar"><i id="xp" style="width:' +
    (100 * (s.xp % 60)) / 60 +
    '%"></i></div>';
  $("quest").innerHTML =
    "<b>СЕВЕРНЫЙ РУБЕЖ</b><br>" +
    (!inv.axe
      ? "Создайте топор · 3 дерева, 2 камня"
      : !has("bench")
        ? "Постройте верстак в лагере"
        : !inv.spear
          ? "Изготовьте копьё"
          : !has("radio")
            ? "Соберите радиостанцию · " + Math.min(3, inv.cache) + "/3 детали"
            : "Связь восстановлена ✓");
  $("heal").innerHTML = icon("heal") + inv.med;
}
const recipes = {
  axe: [{ tree: 3, stone: 2 }, "Удваивает добычу дерева и камня"],
  spear: [{ tree: 4, stone: 3 }, "Дальний удар · 24 урона"],
  med: [{ berry: 3 }, "Восстанавливает 45 здоровья"],
  armor: [{ scrap: 6, tree: 3 }, "Снижает урон вдвое · нужен верстак"],
  floor: [{ tree: 2 }, "Деревянный пол"],
  wall: [{ tree: 3 }, "Перегородка · R для поворота"],
  bench: [{ tree: 6, stone: 4 }, "Открывает броню и радиостанцию"],
  radio: [
    { scrap: 8, cache: 3, tree: 5 },
    "Нужен верстак · детали в красных ящиках депо",
  ],
};
const cost = (t) => Object.entries(recipes[t][0]),
  price = (t) =>
    cost(t)
      .map(([k, v]) => names[k] + " " + inv[k] + "/" + v)
      .join(" · ");
function pay(t) {
  for (let [k, v] of cost(t)) inv[k] -= v;
  gain(10);
  refresh();
  save();
}
function close() {
  $("overlay").hidden = true;
  auto = false;
}
function menu(title, desc, items) {
  placing = null;
  dock();
  auto = false;
  goal = target = null;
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
function book(build = false) {
  if (build && s.zone) return msg("Строительство доступно в лагере");
  menu(
    build ? "Строительство" : "Мастерская",
    build
      ? "Выберите постройку и нажмите на свободное место в лагере."
      : "Снаряжение надевается автоматически.",
    (build
      ? ["floor", "wall", "bench", "radio"]
      : ["axe", "spear", "med", "armor"]
    ).map((t) => {
      let done =
        t !== "med" && (inv[t] || (["bench", "radio"].includes(t) && has(t)));
      return [
        names[t],
        recipes[t][1] + "<br>" + price(t),
        done ? "✓" : build ? "Выбрать" : "Создать",
        () => {
          if (done) return;
          if (["armor", "radio"].includes(t) && !has("bench"))
            return msg("Сначала постройте верстак");
          if (cost(t).some(([k, v]) => inv[k] < v))
            return msg("Не хватает ресурсов");
          if (build) {
            close();
            placing = t;
            rotation = 0;
            dock();
            return;
          }
          inv[t] = (inv[t] || 0) + 1;
          pay(t);
          book();
          msg("Создано · " + names[t]);
        },
      ];
    }),
  );
}
function heal() {
  if (s.hp >= max()) return msg("Здоровье полное");
  if (!inv.med) return msg("Для аптечки нужны 3 ягоды");
  inv.med--;
  s.hp = Math.min(max(), s.hp + 45);
  refresh();
  save();
}
function bag() {
  menu(
    "Рюкзак",
    "Побеждено заражённых · " +
      s.kills +
      "<br>Снаряжение · " +
      (["axe", "spear", "armor"]
        .filter((k) => inv[k])
        .map((k) => names[k])
        .join(", ") || "кулаки"),
    [
      [
        "Запасы",
        ["tree", "stone", "berry", "scrap", "cache"]
          .map((k) => names[k] + " × " + inv[k])
          .join("<br>"),
        "Крафт",
        () => book(),
      ],
      [
        "Ягоды × " + inv.berry,
        "+10 здоровья",
        "Съесть",
        () => {
          if (inv.berry && s.hp < max()) {
            inv.berry--;
            s.hp = Math.min(max(), s.hp + 10);
            refresh();
            save();
            bag();
          }
        },
      ],
      [
        "Аптечка × " + inv.med,
        "+45 здоровья",
        "Лечиться",
        () => {
          heal();
          bag();
        },
      ],
    ],
  );
}
function travel(i) {
  if (i === s.zone) return close();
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
function map() {
  menu(
    "Карта района",
    "Переход бесплатный. При возвращении ресурсы и противники обновляются. Постройки сохраняются.",
    zones.map((z, i) => [
      z,
      [
        "Безопасно · база и костёр",
        "Легко · древесина, ягоды",
        "Средне · камень, металл",
        "Опасно · металл, детали",
      ][i],
      s.zone === i ? "Вы здесь" : "Перейти",
      () => travel(i),
    ]),
  );
}
function help() {
  menu(
    "Как играть",
    "Двигайтесь джойстиком, клавишами WASD или нажатием на землю. Нажмите на ресурс, чтобы подойти и собрать его. Удерживайте золотую кнопку или пробел для боя и сбора.<br><br>B — стройка, C — крафт, I — рюкзак, M — карта, H — аптечка. Esc — закрыть. У костра можно бесплатно вылечиться.<br><br>При гибели вы вернётесь домой и потеряете половину обычных материалов. Снаряжение и детали останутся.<br><br>" +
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
  if (k === "Space") e.preventDefault();
  if (e.repeat) return;
  if (k === "Escape") {
    close();
    placing = null;
    dock();
    return;
  }
  if (!$("overlay").hidden) return;
  if (placing) {
    if (k === "KeyR") rotation += Math.PI / 2;
    return;
  }
  ({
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
    if (
      Math.max(Math.abs(x), Math.abs(z)) > 20 ||
      dist({ x, z }) < 1.15 ||
      objects.some(
        (o) =>
          dist(o, { x, z }) < 1.95 && !(o.t === "floor" && placing !== "floor"),
      )
    )
      return msg("Место занято");
    s.built.push({ t: placing, x, z, rot: rotation });
    add(placing, x, z, rotation);
    let t = placing;
    placing = null;
    dock();
    pay(t);
    msg(
      t === "radio"
        ? "Сигнал отправлен! Связь восстановлена."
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
    ? inv.spear
      ? 2.85
      : 1.75
    : o.t === "tent"
      ? 2.65
      : 2.55;
}
let swing = 0;
function action(o = nearest()) {
  if (cd > 0 || placing) return;
  if (!o) {
    msg("Подойдите ближе к цели");
    return;
  }
  cd = 0.42;
  swing = 0.3;
  hero.g.rotation.y = Math.atan2(o.x - s.x, o.z - s.z);
  if (o.t === "bad") {
    o.hp -= inv.spear ? 24 : inv.axe ? 15 : 9;
    o.g.scale.y = 0.74;
    if (o.hp > 0) return;
    foes.splice(foes.indexOf(o), 1);
    world.remove(o.g);
    s.kills++;
    inv.scrap++;
    gain(14);
    msg("Заражённый повержен · +1 металл");
  } else if (o.id !== undefined) {
    let t = o.t,
      v =
        t === "cache"
          ? 1
          : t === "scrap"
            ? 2
            : t === "berry"
              ? 2
              : inv.axe
                ? 4
                : 2;
    inv[t] += v;
    s.taken.push(o.id);
    objects.splice(objects.indexOf(o), 1);
    world.remove(o.g);
    o.g.children.forEach((m) => {
      m.geometry.dispose();
      if (![mat, cloth, leaf].includes(m.material)) m.material.dispose();
    });
    msg(names[t] + " +" + v);
    gain(5);
  } else if (o.t === "fire") {
    s.hp = max();
    msg("Вы согрелись · здоровье восстановлено");
  } else if (o.t === "tent") bag();
  else if (o.t === "bench") book();
  else map();
  if (o === target) goal = target = null;
  refresh();
  save();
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
  if (x || z) goal = target = null;
  if (goal) {
    if (target && dist(target) <= reach(target)) {
      action(target);
      if (target?.t !== "bad") goal = target = null;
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
  for (let f of foes) {
    let d = dist(f);
    f.wait -= dt;
    f.g.scale.y = Math.min(1, f.g.scale.y + dt * 2);
    let moving = d < 7.6 && d > 1.17;
    if (d < 7.6) {
      f.g.rotation.y = Math.atan2(s.x - f.x, s.z - f.z);
      if (moving) {
        f.x += ((s.x - f.x) / d) * dt * (1.15 + 0.27 * s.zone);
        f.z += ((s.z - f.z) / d) * dt * (1.15 + 0.27 * s.zone);
      } else if (f.wait <= 0) {
        s.hp -= inv.armor ? 5 : 10;
        f.wait = 1.2;
        hurt = 0.22;
        refresh();
        if (s.hp <= 0) {
          for (let k of ["tree", "stone", "scrap", "berry"])
            inv[k] = Math.floor(inv[k] / 2);
          s.hp = max();
          travel(0);
          msg("Вы погибли · потеряна половина материалов");
          return;
        }
      }
    }
    walk(f, moving);
    f.g.position.set(f.x, 0, f.z);
  }
  let o = nearest();
  if ((auto || keys.has("Space") || keys.has("KeyE")) && o && cd <= 0)
    action(o);
  let label =
    o?.t === "bad"
      ? "Удар"
      : o?.id !== undefined
        ? "Собрать"
        : o
          ? "Открыть"
          : "Действие";
  if (old !== label) {
    old = label;
    $("act").innerHTML = icon(label === "Удар" ? "hit" : "hand") + label;
  }
  preview.visible = !!placing;
  $("hud").style.boxShadow = hurt > 0 ? "inset 0 0 80px #ff392f99" : "";
  if (clock > hudtime) {
    hudtime = clock + 0.09;
    radar();
    $("tip").textContent = placing
      ? names[placing] + " · укажите место"
      : o
        ? names[o.t] +
          (o.hp ? "  ♥ " + o.hp : o.t === "fire" ? " · отдохнуть" : "") +
          "  [E]"
        : Math.max(Math.abs(s.x), Math.abs(s.z)) > 19
          ? "Карта района · M"
          : "";
  }
  for (let o of objects)
    if (o.t === "tree")
      o.g.children.at(-1).material.opacity =
        Math.abs(s.x - o.x) < 1.36 && o.z > s.z && o.z - s.z < 4 ? 0.27 : 1;
  cam.position.set(s.x, 18, s.z + 14);
  cam.lookAt(s.x, 0, s.z);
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
            scrap: "#72c5ce",
          }[o.t] || "#eeb45b";
    c.beginPath();
    c.arc(
      150 + o.x * 6.8,
      150 + o.z * 6.8,
      o === s ? 9 : o.t === "bad" ? 6 : 4,
      0,
      7,
    );
    c.fill();
  }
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
