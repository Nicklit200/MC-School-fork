// A road through the fog, seen through the eyes of the hero. The rules are in roads.js, this is the picture.
import * as T from "three";
import { Batch, U, tileOf } from "./batch.js";
import { infected, pose, item, rand, reseed, dispose, soil } from "./models.js";
import { PROPS, tree, bush } from "./props.js";
import { YARD, fence } from "./outdoor.js";
import { farm } from "./farm.js";
import { RUN } from "./roads.js";

const P = Math.PI, FOG = 0xaebcb4, WARM = new T.Color(0xffc77a), EYE = 1.65;
const pick = (l) => l[Math.floor(rand() * l.length)], wob = (n) => (rand() - 0.5) * n;
const canvas = (w, h, draw) => { const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t; };
const puff = () => canvas(128, 128, (c, n) => { const g = c.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2); g.addColorStop(0, "rgba(255,255,255,1)"); g.addColorStop(0.35, "rgba(255,255,255,.45)"); g.addColorStop(1, "rgba(255,255,255,0)"); c.fillStyle = g; c.fillRect(0, 0, n, n); });

// A small maple leaf, slightly folded along the middle.
function mapleLeaf() {
  const s = new T.Shape(), at = [[0, -0.055], [0.012, -0.03], [0.045, -0.034], [0.036, -0.012], [0.062, 0.006], [0.036, 0.014], [0.03, 0.036], [0.013, 0.026], [0, 0.06], [-0.013, 0.026], [-0.03, 0.036], [-0.036, 0.014], [-0.062, 0.006], [-0.036, -0.012], [-0.045, -0.034], [-0.012, -0.03]];
  at.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)));
  const g = new T.ShapeGeometry(s), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setZ(i, Math.abs(p.getX(i)) * 0.45);
  g.computeVertexNormals();
  return g;
}
// Trees in the distance are only shapes.
function treeline(seedN, high, bare) {
  reseed(seedN);
  return canvas(2048, 512, (c, w, h) => {
    c.fillStyle = "#000";
    c.fillRect(0, 0, w, h);
    c.fillStyle = "#fff";
    for (let i = 0; i < 74; i++) {
      const x = rand() * w, H = h * (high + rand() * 0.34), y = h * 0.93, lean = wob(18);
      c.lineWidth = 4 + rand() * 5; c.strokeStyle = "#fff"; c.lineCap = "round";
      c.beginPath(); c.moveTo(x, y); c.lineTo(x + lean, y - H); c.stroke();
      if (rand() < bare) for (let k = 0; k < 13; k++) { const u = 0.35 + rand() * 0.6, a = wob(2.4), l = H * (0.13 + rand() * 0.2); c.lineWidth = 1 + rand() * 2.2; c.beginPath(); c.moveTo(x + lean * u, y - H * u); c.quadraticCurveTo(x + lean * u + Math.sin(a) * l * 0.6, y - H * u - l * 0.3, x + lean * u + Math.sin(a) * l, y - H * u - l * 0.9); c.stroke(); }
      else for (let k = 0; k < 30; k++) { const u = 0.42 + rand() * 0.62, r = (10 + rand() * 24) * (1.25 - u * 0.6); c.beginPath(); c.ellipse(x + lean * u + wob(H * 0.42 * (1.2 - u)), y - H * u, r, r * 0.8, rand() * 3, 0, 7); c.fill(); }
    }
    // The fog lies on the ground and swallows the trunks.
    const g = c.createLinearGradient(0, h * 0.45, 0, h * 0.95);
    g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(1, "rgba(0,0,0,1)");
    c.fillStyle = g;
    c.fillRect(0, h * 0.45, w, h);
  });
}
// What stands at both ends: from the middle of the road, metres behind the end, width, depth, height of the walls, colour.
// Right is positive for somebody who arrives. The shape in the fog is painted from the same numbers, 40 m before the end.
const ENDS = {
  farm: { wide: 19.5, at: 13.3, list: [[11.2, 13.2, 11.2, 14.4, 5.4, 0x9a5a48]] },
  home: { wide: 37, at: -3.6, list: [[-9, 9.5, 6.6, 7, 3.2, 0x8a7560], [-17, 15, 6.4, 7, 3, 0x7c6a58], [9.6, 14, 6.6, 7, 3.4, 0x85705c]] },
};
const shape = ({ wide, at, list }) => (c, w, h) => {
  const px = (x, y, d) => [((x * 54 / d - at) / wide + 0.5) * w, h - ((2.25 + (y - 1.65) * 54 / d) / wide) * 2 * h], fill = (p) => { c.beginPath(); p.forEach((q) => c.lineTo(...q)); c.fill(); };
  c.fillStyle = "#000"; c.fillRect(0, 0, w, h); c.fillStyle = "#fff";
  for (const [x, z, W, D, H] of list) {
    const side = [[0.5, 0], [0.5, 0.9 * H], [0.577, H * 1.155 - W * 0.166], [0, H * 1.155 + W * 0.166]], line = [...side.map(([u, y]) => [-u * W, y]), ...side.reverse().map(([u, y]) => [u * W, y])], [a, b] = [-1, 1].map((k) => line.map(([u, y]) => px(x + u, y, 40 + z + k * D / 2)));
    fill(a); fill(b); a.forEach((p, i) => i && fill([a[i - 1], p, b[i], b[i - 1]]));
  }
};

// The ground: a wet road with ruts between two fields.
function ground(root, length) {
  const m = new T.MeshStandardMaterial({ map: soil, roughness: 1 }), layers = ["dirt", "gravel", "straw"].map(tileOf);
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { tilesMap: U.tilesMap, air: U.air, warm: { value: WARM } });
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec2 vG;").replace("#include <uv_vertex>", "#include <uv_vertex>\nvG = position.xy;");
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", `#include <common>
      precision highp sampler2DArray; uniform sampler2DArray tilesMap; uniform vec3 air, warm; varying vec2 vG; float wet; vec3 tilt;
      float dots(vec2 p) { p = fract(p * vec2(.1031, .1127)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.y * 17.); }
      float soft(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(dots(i), dots(i + vec2(1, 0)), f.x), mix(dots(i + vec2(0, 1)), dots(i + 1.), f.x), f.y); }
      // Two ruts that wander a little, with clods beside them.
      float dip(vec2 p) { float x = p.x + (soft(vec2(p.y * .21, 3.)) - .5) * .7, r = (abs(x) - 1.02) / .3; return -.1 * exp(-r * r) + .035 * exp(-x * x * 7.) + (soft(p * 2.1) - .5) * .07 + (soft(p * 6.3) - .5) * .028; }
      vec3 tileAt(float i, vec2 p) { return texture(tilesMap, vec3(p, i)).rgb; }`)
      .replace("#include <map_fragment>", `
      float n1 = soft(vG * .8), n2 = soft(vG * 2.7 + 5.), edge = abs(vG.x) + (n1 - .5) * 1.5 + (n2 - .5) * .7, field = smoothstep(3.2, 4.5, edge);
      float h = dip(vG); vec2 e = vec2(.05, 0.);
      tilt = vec3(-(dip(vG + e) - h) / e.x, 1., (dip(vG + e.yx) - h) / e.x) * vec3(1. - field, 1., 1. - field);
      wet = smoothstep(-.05, -.082, h + (soft(vG * vec2(.9, .3) + 9.) - .5) * .085) * (1. - field);
      vec3 mud = tileAt(${layers[0].layer}., vG / 3.1) * vec3(.62, .47, .36), stones = tileAt(${layers[1].layer}., vG / 2.3 + .4) * vec3(.6, .52, .44), dry = tileAt(${layers[2].layer}., vG / 2.2) * vec3(.62, .5, .3), turf = texture2D(map, vG / 6.).rgb * vec3(1.15, 1.05, .62);
      vec3 col = mix(mud, stones, smoothstep(.55, .8, n2) * .6) * (.74 + n1 * .42) * (1. + h * 3.2);
      float mid = exp(-vG.x * vG.x * 5.) * smoothstep(.42, .66, soft(vG * 1.25 + 3.));
      col = mix(col, mix(dry, turf, .45), max(field, mid * .75) * (.8 + .2 * n2));
      diffuseColor.rgb *= mix(col, col * .3, wet);`)
      .replace("#include <normal_fragment_begin>", "#include <normal_fragment_begin>\nnormal = normalize((viewMatrix * vec4(normalize(mix(tilt, vec3(0., 1., 0.), smoothstep(0., .35, wet))), 0.)).xyz);")
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = mix(1., .62, smoothstep(.3, 1., wet));")
      .replace("#include <emissivemap_fragment>", "{ float f = pow(1. - max(0., dot(normal, normalize(vViewPosition))), 2.4); totalEmissiveRadiance += mix(air, warm, .35 * exp(-vG.x * vG.x * .4)) * wet * f * .62; }");
  };
  m.customProgramCacheKey = () => "road";
  const g = new T.Mesh(new T.PlaneGeometry(110, length + 160), m);
  g.rotation.x = -P / 2;
  g.position.z = -length / 2;
  // The shader wants metres along the road, not from the middle of the plane.
  g.geometry.translate(0, 0, 0);
  root.add(g);
}

// Everything that stands beside the road, in metres from the near end. Nothing stands on it.
function scenery(root, length) {
  const b = new Batch(), W = { batch: b, solids: [], post() {} }, ALL = { ...PROPS, ...YARD, ...farm.things };
  const put = (name, x, m, turn = 0, o = {}) => { b.at(x, -m, turn, o.lift || 0, o.k || 1); if (o.shade !== 0 && ALL[name][0]) b.shade(ALL[name][0] * (o.k || 1), ALL[name][1] * (o.k || 1), 0.55); ALL[name][3](b, o, W); };
  reseed(4711);
  // The near end: a sign, a barrier that somebody pushed aside.
  put("barrier", -5.4, 2, 0.5); put("cone", 4.7, 3.2, 0);
  put("tires", 5.4, 4, 0);
  // 35 m: the broken fence. It runs along the left side and gives way.
  fence(W, -4.7, -6, -4.6, -31, "ranch"); fence(W, -4.6, -39, -4.8, -56, "ranch");
  for (let i = 0; i < 5; i++) b.at(-4.7 - rand() * 0.9, -32 - i * 1.5, wob(1.6)).box("wood", pick([0xb89c80, 0xa08870]), 0, 0.03 + i * 0.02, 0, 1.7, 0.05, 0.14, 0, 0, wob(0.2));
  fence(W, 5.1, -84, 5.3, -108, "ranch");
  fence(W, -5.2, -128, -4.7, -149, "ranch"); fence(W, 4.7, -136, 4.7, -149, "ranch");
  // 65 m: hay, some of it far out in the field.
  for (const [x, m, t] of [[6.1, 60, 0.3], [5.7, 66.5, -0.25], [8.8, 63, 1.2], [9.6, 70, 0.4], [6.4, 73, 1.5], [-7.4, 71, 0.8], [7.6, 22, 0.9], [11, 34, 0.2], [-9.5, 48, 1.1], [-10, 112, 0.4], [9.5, 118, 0.9]]) put("roundbale", x, m, t, { k: 1.35 });
  put("bale", 4.9, 57.5, 0.4); put("bale", 5, 69.4, -0.3, { two: true });
  // 95 m: the lonely tree with its branches over the road.
  tree(b, -5.6, -95, { tone: "gold", h: 3.6, r: 2.5, k: 1.15 }); tree(b, -6.6, -12, { tone: "red", h: 3.2, r: 2.1, k: 1 }); tree(b, 7.4, -46, { tone: "gold", k: 1.1, h: 2.8 }); tree(b, -8.6, -63, { kind: "bare", h: 3.4, k: 1.2 }); tree(b, 8.2, -99, { kind: "bare", h: 3, k: 1.3 }); tree(b, 8.8, -14, { kind: "birch", tone: "gold", k: 1.2 }); tree(b, -9, -120, { kind: "birch", tone: "gold", k: 1.2 }); tree(b, 9.6, -82, { tone: "red", k: 1.1 }); tree(b, -9.4, -36, { tone: "gold", k: 1.2 });
  put("stump", -5.4, 88, 0.4);
  // 125 m: the cart.
  put("wagon", 5.5, 125, 0.5, { hay: true }); put("barrow", -5.2, 122, 2.1); put("milkcan", 4.7, 128.6, 0);
  // The gate of the farm, a barn behind it, a lantern on a pole.
  // Wide enough for everybody who runs along the edge.
  b.at(0, -length); for (const s of [-1, 1]) { b.box("wood", 0xc0a080, s * 4.4, 0, 0, 0.3, 4, 0.3).box("rock", 0xc0b8b0, s * 4.4, 0, 0, 0.55, 0.3, 0.55); b.bar("wood", 0xb89878, s * 4.4, 3, 0, s * 3.5, 3.92, 0, 0.15).rod("*metal", 0x5a5450, s * 1.25, 3.95, 0, s * 1.25, 3.5, 0, 0.016, 4); }
  b.box("wood", 0xb89878, 0, 3.9, 0, 9.9, 0.26, 0.3).box("wood", 0xe0c09a, 0, 2.86, 0, 3.1, 0.68, 0.08).sign("farm", 0, 2.92, 0.05, 2.9, 0.57).sign("farm", 0, 2.92, -0.05, 2.9, 0.57, P);
  put("mailbox", 5.3, length - 1.2, 0); put("pumpkins", -5.2, length - 1.6, 0.4);
  // Whoever arrives runs in between real buildings, on both sides.
  for (const e of ["farm", "home"]) for (const [x, z, w, d, h, hex] of ENDS[e].list) {
    if (e === "farm") b.at(x, -(length + z)).box("grain", 0xe8e2d4, 0, 0, d / 2 + 0.02, 3.8, 4, 0.05).box("grain", 0x4a3a30, 0, h - 0.3, d / 2 + 0.02, 1.5, 1.5, 0.05);
    else b.at(-x, z, P).box("!plain", 0xff9a38, -1.5, 1.1, d / 2 + 0.02, 1, 1, 0.05).box("grain", 0x6a5442, 1.2, 0, d / 2 + 0.02, 1, 2.1, 0.05);
    b.box("plank", hex, 0, 0, 0, w, h, d).face("plank", hex, [[-w / 2, h, d / 2], [w / 2, h, d / 2], [0, h * 1.155 + w * 0.15, d / 2]]); for (const s of [-1, 1]) b.box("shingle", 0x7a6a5e, s * w * 0.286, h * 1.155, 0, w * 0.67, 0.18, d + 1, 0, 0, -s * 0.52);
  }
  for (const m of [length + 1, -1]) { b.at(5.4, -m).rod("wood", 0x9a8068, 0, 0, 0, 0, 3.1, 0, 0.06, 7).rod("wood", 0x9a8068, 0, 3, 0, -0.6, 3.05, 0, 0.04, 6); b.frame(-0.58, 2.62, 0, 0, 0, 0, () => ALL.lantern[3](b, {}, W), 1.6); }
  for (const [x, m] of [[-6, 20], [6.6, 29], [-6.4, 43], [6.2, 52], [-6.2, 78], [6.9, 90], [-6.6, 104], [6.4, 110], [-6.2, 134], [7, 140]]) bush(b, x, -m, { tone: pick(["red", "gold", "olive"]), k: 0.9 + rand() * 0.6 });
  // High dry grass along both sides, thinner far from the road.
  b.on({ vary: 0.22 }, () => {
    for (let m = -14; m < length + 16; m += 0.085) {
      const s = rand() < 0.5 ? -1 : 1, x = s * (3.75 + rand() ** 1.7 * 7.5), near = Math.abs(x) < 4.6, k = near ? 0.45 + rand() * 0.3 : 0.75 + rand() * 0.55;
      b.at(x, -m).plant(pick(near ? ["grass", "hay", "meadow"] : ["hay", "wheat", "hay", "grass", "fern"]), pick([0xd8b878, 0xc89a58, 0xe0c890, 0xb88a4c, 0xc8a868, 0xa8925c]), 0, 0, k * 1.25, k, rand() * 3, 2, 0.4);
    }
    for (let i = 0; i < 70; i++) b.at(wob(0.7), -rand() * length).plant("grass", pick([0xb8a868, 0x98965a]), 0, 0, 0.36, 0.2, rand() * 3, 2, 0.15);
  });
  // Leaves on the road, a pile here and there.
  for (let i = 0; i < 230; i++) b.at(wob(9), -rand() * length).mark("maples", pick([0xe09038, 0xc86a30, 0xb84a28, 0xe0b050]), 0, 0, 0.5 + rand() * 0.5, undefined, rand() * 6, 0.95, 0.014 + rand() * 0.01);
  for (const [x, m] of [[-3, 11], [2.8, 47], [-2.7, 93], [-1.4, 97], [2.9, 100], [-3.2, 61]]) b.at(x, -m).mark(rand() < 0.5 ? "leavesA" : "leavesB", 0xffffff, 0, 0, 2.6, 2.2, rand() * 6, 0.95, 0.02);
  const { faces } = b.build(root), parts = [...root.children].filter((o) => o.geometry?.attributes.part);
  for (const o of parts) { o.geometry.computeBoundingSphere(); o.castShadow = o.receiveShadow = false; }
  return { faces, parts };
}

// A gloved hand with a sleeve, looking away from the player. The left one, mirrored it is the right one.
function hand(gun) {
  const b = new Batch(), leather = 0x7a5642, seam = 0x523628, cloth = 0x6a7458;
  b.at(0, 0);
  b.rod("fabric", cloth, 0.03, -0.2, 0.5, 0, -0.015, 0.105, 0.088, 12, 0.066).ring("fabric", 0x565f48, 0, -0.012, 0.1, 0.066, 0.012, 0.35, 0, 0, 14, 6);
  b.rod("plain", leather, 0, -0.012, 0.115, 0, 0.004, 0.03, 0.05, 12, 0.044).box("plain", seam, 0, -0.03, 0.058, 0.098, 0.05, 0.022).ball("*metal", 0xb8a878, -0.034, 0.03, 0.058, 0.009, 0.009, 0.009, 7, 5);
  b.soft("plain", leather, 0, -0.048, -0.03, 0.108, 0.094, 0.098, 0.026);
  for (let i = 0; i < 4; i++) { const x = -0.039 + i * 0.026, k = [0.94, 1, 0.97, 0.88][i]; b.soft("plain", leather, x, 0.006, -0.082, 0.0255, 0.046 * k, 0.052, 0.011, -0.12).soft("plain", leather, x, -0.04, -0.088, 0.0245, 0.05 * k, 0.034, 0.01).box("plain", seam, x, 0.028, -0.052, 0.021, 0.006, 0.03); }
  b.soft("plain", leather, 0.036, -0.052, -0.062, 0.034, 0.036, 0.086, 0.014, 0, 0.62);
  const g = b.mesh(), all = new T.Group();
  all.add(g);
  if (gun) { const i = item(gun).mesh(), a = new T.Group(); i.rotation.x = -P / 2; a.rotation.z = P; a.add(i); a.scale.setScalar(gun === "minigun" ? 0.3 : 0.5); a.position.set(0, gun === "minigun" ? 0.03 : 0.052, -0.05); all.add(a); all.userData.gun = a; }
  all.traverse((o) => { if (o.isMesh) { o.frustumCulled = false; o.castShadow = o.receiveShadow = false; o.renderOrder = 6; } });
  return all;
}

// mild: fewer leaves and rags of fog for a weak device. steady: the camera does not nod with the steps.
export function createFog({ road, back = false, gun = null, quiet = false, mild = false, steady = false }) {
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(65, 1, 0.06, 130), root = new T.Group(), length = road.length, fog = new T.Color(FOG), junk = [];
  U.cuts.value.forEach((v) => v.set(99, 99, 99, 99));
  U.focus.value.forEach((v) => v.set(0, -99, 0, 0));
  U.air.value.set(FOG);
  scene.fog = new T.FogExp2(FOG, 0.052);
  // A road back is the same road, looked at from the other end.
  if (back) { root.rotation.y = P; root.position.z = -length; }
  scene.add(root, cam);
  const sky = new T.HemisphereLight(0xdfe8e4, 0x6a5a48, 1.9), sun = new T.DirectionalLight(0xffd8a0, 2.3);
  sun.position.set(-6, 9, -20);
  scene.add(sky, sun, sun.target);
  ground(root, length);
  const { faces, parts } = scenery(root, length);

  // Sky, distant trees and the light at the end move with the hero.
  const far = new T.Group(), sunAt = new T.Vector3(-0.2, 0.17, -1).normalize();
  scene.add(far);
  const dome = new T.Mesh(new T.SphereGeometry(100, 24, 16), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, depthTest: false, uniforms: { low: { value: fog }, high: { value: new T.Color(0x8fa9a6) }, warm: { value: WARM }, sun: { value: sunAt } },
    vertexShader: "varying vec3 vD; void main() { vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
    fragmentShader: "uniform vec3 low, high, warm, sun; varying vec3 vD; void main() { vec3 d = normalize(vD); float s = max(0., dot(d, sun)); vec3 c = mix(low, high, smoothstep(.02, .75, d.y)); c = mix(c, warm, pow(s, 5.) * .72); c += warm * (pow(s, 500.) * 1.1 + pow(s, 70.) * .55 + pow(s, 14.) * .16); gl_FragColor = vec4(c, 1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}" }));
  dome.renderOrder = -10;
  far.add(dome);
  const layer = (tex, w, h, z, dark, y = 0) => { const m = new T.Mesh(new T.PlaneGeometry(w, h).translate(0, h / 2, 0), new T.MeshBasicMaterial({ alphaMap: tex, transparent: true, depthWrite: false, fog: false, color: fog.clone().lerp(new T.Color(0x48584f), dark) })); m.position.set(0, y, z); m.renderOrder = -9 + (100 + z) / 100; far.add(m); junk.push(tex); return m; };
  const back2 = layer(treeline(5, 0.5, 0.35), 236, 30, -78, 0.13, -1.6), back1 = layer(treeline(9, 0.42, 0.6), 180, 20, -58, 0.24, -1.2);
  const goalTex = canvas(512, 256, shape(ENDS[back ? "home" : "farm"])), goal = layer(goalTex, 26, 13, -54, 0.34, -0.8), soft = puff();
  const glow = (size, hex, k) => { const s = new T.Sprite(new T.SpriteMaterial({ map: soft, color: hex, transparent: true, opacity: k, depthWrite: false, fog: false, blending: T.AdditiveBlending })); s.scale.setScalar(size); s.renderOrder = -7; far.add(s); return s; };
  const lamp = glow(1.5, 0xff9a3c, 1), halo = glow(8, 0xff8a30, 0.5);

  // Rags of fog that drift past, and leaves in the wind.
  const rags = Array.from({ length: mild ? 8 : 16 }, (_, i) => { const s = new T.Sprite(new T.SpriteMaterial({ map: soft, color: FOG, transparent: true, opacity: 0.16, depthWrite: false, fog: false })); s.scale.set(9 + rand() * 7, 2.6 + rand() * 2.4, 1); s.userData = { x: wob(20), z: i * 2.4 + rand() * 2, y: 0.6 + rand() * 1.4, v: 0.3 + rand() * 0.5 }; s.renderOrder = 4; scene.add(s); return s; });
  const N = mild ? 14 : 26, leaf = new T.InstancedMesh(mapleLeaf(), new T.MeshStandardMaterial({ side: T.DoubleSide, roughness: 1 }), N), drift = [], M4 = new T.Matrix4(), Q = new T.Quaternion(), EU = new T.Euler(), V = new T.Vector3(), SIZE = new T.Vector3(), C = new T.Color();
  for (let i = 0; i < N; i++) { drift.push({ x: wob(12), y: rand() * 4, z: rand() * 16, a: rand() * 6, v: 0.5 + rand() * 0.5 }); leaf.setColorAt(i, C.setHex(pick([0xd8942e, 0xc8602a, 0xb8482a, 0xe0b048]))); }
  leaf.frustumCulled = false;
  scene.add(leaf);

  const left = hand(null), right = hand(gun), flash = new T.Sprite(new T.SpriteMaterial({ map: soft, color: 0xffd890, transparent: true, opacity: 0, depthWrite: false, fog: false, blending: T.AdditiveBlending }));
  right.scale.x = -1;
  flash.scale.setScalar(0.5);
  flash.position.set(0.2, -0.15, -0.95);
  flash.renderOrder = 7;
  const blade = hand("knife");
  blade.scale.x = -1;
  blade.visible = false;
  cam.add(left, right, flash, blade);

  // Whoever waits in the fog is there from the start, but nobody sees him.
  const LOOK = { fence: ["citizen", "farmer", "walker"], hay: ["farmer", "farmer", "citizen"], tree: ["farmer", "walker", "citizen"], cart: ["farmer", "citizen", "farmer"] }, bodies = new Map();
  function meet(run) {
    for (const f of run.foes) {
      const n = +f.id.replace(/\D/g, "") - 1, r = infected(LOOK[f.group]?.[n % 3] || "farmer"), mats = [];
      r.g.traverse((o) => { if (o.isMesh) { o.material = o.material.clone(); o.material.transparent = true; o.material.opacity = 0; o.frustumCulled = false; o.castShadow = false; mats.push(o.material); } });
      const spot = new T.Mesh(new T.CircleGeometry(0.5, 18).rotateX(-P / 2), new T.MeshBasicMaterial({ color: 0x1c1612, transparent: true, opacity: 0, depthWrite: false, map: soft }));
      r.g.add(spot);
      spot.position.y = 0.03;
      spot.scale.setScalar(1.7);
      r.g.visible = false;
      scene.add(r.g);
      bodies.set(f.id, { r, mats, spot, seen: 0, phase: rand() * 6, idle: rand() * 20, act: 0, fall: 0, turn: 0, x: f.x });
    }
  }
  let kick = 0, thrust = 0, step = 0, sway = 0, clock = 0, shake = 0;
  // ahead: metres run, x: sideways, from the rules. Draws nothing, only moves things.
  function move(run, dt) {
    clock += dt;
    U.wind.value = clock;
    const { m, x, vx } = run, z = -m, on = run.state === "run" ? 1 : 0;
    step += dt * on * 2.75 * P;
    kick = Math.max(0, kick - dt * 5);
    shake = Math.max(0, shake - dt * 2.6);
    sway += (vx / RUN.strafe - sway) * Math.min(1, dt * 9);
    const bob = Math.abs(Math.sin(step)) * 0.02 * (steady ? 0 : 1);
    cam.position.set(x + Math.sin(clock * 53) * shake * 0.05, EYE + bob + Math.sin(clock * 47) * shake * 0.04, z);
    cam.rotation.set(-0.055 + kick * 0.018, 0, 0);
    U.focus.value[0].set(x, 0, z, 0);
    far.position.set(x * 0.94, 0, z);
    dome.position.set(x * 0.06, EYE, 0);
    // The lights of the place he runs to come closer, everything behind them hardly moves.
    const rest = Math.max(4, length - m), k = Math.min(1, 40 / (rest + 14)), side = back ? -1 : 1, gx = side * (7 - 2 * k) - x * k * 0.7;
    // The shape is as large and in the same place as the real thing as soon as that is near enough. Then it fades.
    const end = ENDS[back ? "home" : "farm"], near = 46 / (rest + 6), size = Math.max(0.55 + 0.6 * k, near);
    goal.position.set(end.at * size - x * near * 1.174 + x * 0.06, 1.65 - 2.25 * size, -54);
    goal.scale.setScalar((size * end.wide) / 26);
    goal.material.opacity = rest < 26 ? Math.max(0, (rest - 12) / 14) : 1;
    goal.material.color.copy(fog).lerp(C.set(0x44524a), 0.36 * Math.max(0, Math.min(1, (rest - 48) / 30)));
    // The light ends in the lantern beside the road.
    const flicker = 0.9 + Math.sin(clock * 9) * 0.04 + Math.sin(clock * 23) * 0.03, t = Math.max(0, Math.min(1, (110 - rest) / 60)), way = length - m, d = Math.min(53, way + 0.8), q = d / (way + 1), p = lamp.position, small = (d / 53) ** 0.7;
    p.set(gx - side * 1.6, 2.6 + k * 2.2, -d);
    p.x += ((side * 4.82 - x) * q + x * 0.06 - p.x) * t;
    p.y += (1.65 + 1.2 * q - p.y) * t;
    halo.position.copy(p);
    lamp.scale.setScalar((0.8 + k * 1.4) * flicker * small); halo.scale.setScalar((5 + k * 8) * flicker * small);
    lamp.material.opacity = Math.min(1, rest / 14); halo.material.opacity = 0.5 * Math.min(1, rest / 14);
    back1.position.x = -x * 0.12; back2.position.x = -x * 0.05;
    sun.position.set(x - 6, 9, z - 20); sun.target.position.set(x, 0, z);
    for (const s of rags) { const u = s.userData; u.x += dt * u.v; const q = (((u.z - m) % 38) + 38) % 38; s.position.set(x + ((((u.x - x) % 24) + 24) % 24) - 12, u.y, z - q - 1.5); s.material.opacity = 0.17 * Math.min(1, q / 5) * Math.min(1, (38 - q) / 8); }
    drift.forEach((l, i) => {
      l.y -= dt * l.v * 0.8; l.x += dt * (0.6 + Math.sin(clock * 0.9 + l.a) * 0.6);
      if (l.y < 0.03) l.y = 4.2;
      const q = (((l.z - m) % 16) + 16) % 16;
      leaf.setMatrixAt(i, M4.compose(V.set(x + ((((l.x - x) % 12) + 12) % 12) - 6, l.y, z - q + 1), Q.setFromEuler(EU.set(clock * 1.7 * l.v + l.a, clock * l.v + l.a, Math.sin(clock + l.a))), SIZE.setScalar(Math.max(0.001, Math.min(1, (q - 2) / 1.5)))));
    });
    leaf.instanceMatrix.needsUpdate = true;
    // Fists go with the steps, the pistol hardly moves.
    const a = Math.sin(step), c = Math.cos(step), wide = Math.min(1, cam.aspect / 1.9);
    left.position.set(-0.3 * wide - 0.02 + c * 0.012 + sway * 0.02, -0.285 + Math.max(0, a) * 0.075 * on - (1 - on) * 0.1, -0.56 - a * 0.1 * on);
    left.rotation.set(0.18 + a * 0.22 * on, -0.42 - sway * 0.08, 0.1);
    if (gun) {
      right.position.set(0.2 * wide + 0.02 + sway * 0.018, -0.235 + Math.abs(a) * 0.008 * on + kick * 0.03, -0.58 + kick * 0.09);
      right.rotation.set(kick * 0.32, 0.02 + sway * 0.05, 0);
      left.position.y -= 0.06;
    } else {
      right.position.set(0.3 * wide + 0.02 + c * 0.012 + sway * 0.02, -0.285 + Math.max(0, -a) * 0.075 * on - (1 - on) * 0.1, -0.56 + a * 0.1 * on);
      right.rotation.set(0.18 - a * 0.22 * on, 0.42 - sway * 0.08, -0.1);
    }
    flash.material.opacity = kick > 0.72 && !quiet ? 1 : 0;
    // The knife is in his hand while he is held, and strikes once.
    thrust = Math.max(0, thrust - dt * 3.2);
    blade.visible = (!!run.held && run.knife > 0) || thrust > 0;
    right.visible = !blade.visible;
    const hit = thrust > 0 ? Math.sin(Math.min(1, (1 - thrust) * 2.2) * P) : 0;
    blade.position.set(0.27 * wide - hit * 0.2, -0.17 + hit * 0.05 + Math.sin(clock * 9) * 0.006, -0.5 - hit * 0.24);
    blade.rotation.set(0.5 - hit * 0.35, 0.35 + hit * 0.2, 0);
    for (const f of run.foes) body(f, run, dt);
  }
  function body(f, run, dt) {
    const o = bodies.get(f.id), g = o.r.g, away = f.z - run.m;
    // Who was stabbed lies where he fell.
    if (o.near && f.state === "down") o.fell ??= [run.x, run.m];
    g.visible = f.state !== "hidden" && (away > -1.2 || o.fell?.[1] > run.m - 2.4 || run.held?.id === f.id) && !(f.state === "past" && away < -1);
    if (!g.visible) return;
    if (!o.seen) o.x = f.x;
    const dx = run.x - f.x, speed = Math.abs(f.x - o.x) / Math.max(dt, 1e-4), down = f.state === "down";
    o.x = f.x;
    o.seen = Math.min(1, Math.max(o.seen, (RUN.appear - away) / (RUN.appear - RUN.clear)));
    for (const m of o.mats) { m.opacity = o.seen; m.transparent = o.seen < 1; m.depthWrite = o.seen > 0.35; }
    o.spot.material.opacity = 0.5 * o.seen * (1 - o.fall * 0.5);
    o.idle += dt;
    o.phase += dt * (speed * 2.6 + 0.9);
    // Turns to the road first, then to the hero.
    const held = run.held?.id === f.id;
    const want = held ? 0 : Math.atan2(dx * (f.state === "grab" ? 1 : 0.6) + (f.state === "seen" ? Math.sign(f.aim - f.x || dx) * 1.4 : 0), Math.max(1.2, away)), turn = Math.atan2(Math.sin(want - o.turn), Math.cos(want - o.turn));
    o.turn += turn * Math.min(1, dt * 6);
    if (down) o.fall = Math.min(1, o.fall + dt * 2.6);
    const lunge = held ? 1 : f.state === "grab" || f.state === "past" ? Math.max(0, Math.min(1, (RUN.grab - away) / 4.2)) : 0;
    pose(o.r, { phase: o.phase, move: down ? 0 : Math.min(1, 0.25 + speed * 0.6), idle: o.idle, undead: true, act: 0 });
    // The arms hang until he has chosen his spot. That is the sign to step aside: from now on he does not follow.
    o.up = held || f.state === "grab" ? Math.min(1, (o.up || 0) + dt * 5) : o.up || 0;
    // Reaching out: both arms to the hero, the body after them.
    const [l, r] = o.r.arms, claw = Math.sin(o.idle * 8) * 0.12 * lunge, near = dx > 0 ? 1 : -1;
    // The arm on the side of the hero reaches further.
    l.up.rotation.set(-0.35 - 1.1 * o.up - 0.62 * lunge - (near > 0 ? 0.16 * lunge : 0) + claw, 0, -0.1 - 0.12 * lunge); l.low.rotation.set(-0.62 + 0.5 * lunge, 0, 0);
    r.up.rotation.set(-0.5 - 1.1 * o.up - 0.5 * lunge - (near < 0 ? 0.16 * lunge : 0) - claw, 0, 0.1 + 0.12 * lunge); r.low.rotation.set(-0.5 + 0.4 * lunge, 0, 0);
    const e = o.fall * o.fall;
    if (lunge) {
      // Eyes and hands stay on the hero although the body leans.
      const a = Math.max(-0.9, Math.min(0.9, Math.atan2(dx, Math.max(0.4, away)) - o.turn)), look = Math.min(1, lunge * 3), h = o.r.head.rotation;
      h.x += (-(0.12 + lunge * 0.3) - o.r.torso.rotation.x - h.x) * look;
      h.y = a * look;
      if (!held) { l.up.rotation.z = -0.1 + lunge * (0.04 + a + (near > 0 ? 0.35 : 0)); r.up.rotation.z = 0.1 + lunge * (a - 0.04 - (near < 0 ? 0.35 : 0)); }
    }
    if (down) for (const [arm, k] of [[l, -1], [r, 1]]) { arm.up.rotation.x *= 1 - e * 0.94; arm.up.rotation.z += k * e * 0.75; arm.low.rotation.x *= 1 - e * 0.8; }
    // In his grip they stand face to face, and he shakes the hero.
    if (held) { shake = Math.max(shake, 0.45); o.near = 1; }
    else if (o.near && !down) o.near = 0;
    if (o.near) { const [ax, am] = o.fell || [run.x, run.m]; g.position.set(ax + Math.sin(clock * 31) * 0.02 * (held ? 1 : 0), 0.12 * e, -am - 0.98 - e * 0.5); g.rotation.set(down ? -1.5 * e : 0.06 + Math.sin(clock * 23) * 0.03, down ? o.turn : 0, 0, "YXZ"); return; }
    // Whoever is run into stays in front of the eyes and is pushed aside, without a jump.
    if (!down) {
      if (!(o.push > 0.4)) o.slip = Math.sign(-dx - run.vx * 0.2) || f.side;
      o.push = (f.hit ? 1 : Math.max(0, Math.min(1, (1.3 - Math.abs(dx)) / 0.5))) * Math.max(0, 1.25 - away);
    }
    g.position.set(f.x + (o.slip || 0) * Math.max(0, (o.push || 0) - 0.4) * 1.6, down ? 0.12 * e : 0, -f.z + lunge * 0.25 - (o.push || 0));
    g.rotation.set(down ? -1.5 * e : 0.12 + lunge * 0.2, o.turn, down ? 0.25 * e * f.side : 0, "YXZ");
  }
  // The zombie under a finger: a box around his body, never narrower than a fingertip.
  const A = new T.Vector3(), B = new T.Vector3();
  function pickAt(px, py, run, w, h) {
    let best = null, bz = 1e9;
    for (const f of run.foes) {
      if (f.state !== "seen" && f.state !== "grab") continue;
      const away = f.z - run.m;
      if (away <= 0.3 || away > RUN.range) continue;
      // The box follows the body that is drawn, whatever it does.
      const r = bodies.get(f.id).r;
      r.g.updateWorldMatrix(true, true);
      A.setFromMatrixPosition(r.head.matrixWorld).y += 0.35;
      A.project(cam); B.setFromMatrixPosition(r.g.matrixWorld).project(cam);
      const top = ((1 - A.y) * h) / 2, foot = ((1 - B.y) * h) / 2, ax = ((A.x + 1) * w) / 2, bx = ((B.x + 1) * w) / 2, half = Math.max(22, (foot - top) * 0.24), tall = Math.max(22, (foot - top) / 2), cy = (top + foot) / 2;
      if (px >= Math.min(ax, bx) - half && px <= Math.max(ax, bx) + half && Math.abs(py - cy) <= tall + 6 && away < bz) { best = f; bz = away; }
    }
    return best;
  }
  return {
    scene, cam, faces, meet, move, pick: pickAt,
    shot() { kick = 1; },
    stab() { thrust = 1; },
    hurt() { shake = 1; },
    // Where a zombie is on the picture, from -1 to 1. Outside of that he needs an arrow.
    side(f) { A.set(f.x, 1.1, -f.z).project(cam); return A.x; },
    size(w, h) { cam.aspect = w / h; cam.updateProjectionMatrix(); },
    clear() { dispose(scene); scene.traverse((o) => { if (o.isInstancedMesh) o.dispose(); }); soft.dispose(); junk.forEach((t) => t.dispose()); },
  };
}
