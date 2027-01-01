// A road through the fog, seen through the eyes of the hero. The rules are in roads.js, this is the picture.
import * as T from "three";
import { Batch, U, tileOf } from "./batch.js";
import { item, rand, reseed, dispose, soil } from "./models.js";
import { RUN, feelOf } from "./roads.js";
import { createMob } from "./mob.js";
import { handlebar } from "./handlebar.js";
import { cockpit } from "./cockpit.js";
import { FRONT, createOutcar } from "./outcar.js";
import { VIEW } from "./follow.js";
import { createFogpack } from "./fogpack.js";
import { kit } from "./roadside/kit.js";
import { ENDS, raise, shape } from "./roadside/ends.js";
import { SIDES } from "./roadside/index.js";
import { poolAt, tarmac } from "./highway.js";
import { edges, turf } from "./roadside/wide.js";
import { rock, things } from "./roadside/things.js";
import { LIGHT, SOFT } from "./ramming.js";
import { createRide } from "./chaseview.js";
import { createGrasp } from "./grasp.js";
import { createBehind } from "./behind.js";

const P = Math.PI, { sin } = Math, AIR = 0xaebcb4, WARM = new T.Color(0xffc77a), EYE = 1.65;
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
// The same for pines: tall and pointed, close together.
function pineline(seedN, high) {
  reseed(seedN);
  return canvas(2048, 512, (c, w, h) => {
    c.fillStyle = "#000"; c.fillRect(0, 0, w, h); c.fillStyle = "#fff";
    for (let i = 0; i < 128; i++) {
      const x = rand() * w, H = h * (high + rand() * 0.42), y = h * 0.96, r = H * (0.15 + rand() * 0.05), n = 7;
      c.fillRect(x - 2, y - H, 4, H);
      for (let k = 0; k < n; k++) { const u = 0.12 + (k / n) * 0.82, q = r * (1.08 - u), b = y - H * u; c.beginPath(); c.moveTo(x - q, b + wob(6)); c.lineTo(x - q * 0.5, b - H * 0.02); c.lineTo(x, b - H * 0.2); c.lineTo(x + q * 0.5, b - H * 0.02); c.lineTo(x + q, b + wob(6)); c.lineTo(x, b - H * 0.045); c.fill(); }
    }
    const g = c.createLinearGradient(0, h * 0.4, 0, h * 0.96);
    g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(1, "rgba(0,0,0,1)");
    c.fillStyle = g;
    c.fillRect(0, h * 0.4, w, h);
  });
}
// A road may paint its own horizon with these: white is what stands there, and the fog swallows the lower part.
const paint = {
  row: (seedN, draw) => {
    reseed(seedN);
    return canvas(2048, 512, (c, w, h) => { c.fillStyle = "#000"; c.fillRect(0, 0, w, h); c.fillStyle = c.strokeStyle = "#fff"; draw(c, w, h); const g = c.createLinearGradient(0, h * 0.42, 0, h * 0.96); g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(1, "rgba(0,0,0,1)"); c.fillStyle = g; c.fillRect(0, h * 0.42, w, h); });
  },
  trees: treeline, pines: pineline, rand, wob, pick,
};
// What stands at the horizon: a texture for the far and one for the near row.
const SKY = { trees: () => [treeline(5, 0.5, 0.35), treeline(9, 0.42, 0.6)], pines: () => [pineline(5, 0.42), pineline(9, 0.34)] };

// The ground: a wet road with ruts between two fields. Each layer is a tile and how much of its red, green and blue stays.
// ruts: how deep the wheels have dug in, middle: how much grass grows between them, edge: where the field begins.
const GROUND = { lane: ["dirt", [0.62, 0.47, 0.36]], stones: ["gravel", [0.6, 0.52, 0.44]], field: ["straw", [0.62, 0.5, 0.3]], turf: [1.15, 1.05, 0.62], ruts: 1, middle: 1, edge: 3.2, mix: 0.45 };
const f = (v) => v.toFixed(3), v3 = (l) => "vec3(" + l.map(f).join(", ") + ")";
function ground(root, length, look = {}) {
  const g0 = { ...GROUND, ...look }, tar = g0.tar ? tarmac(g0) : null, m = new T.MeshStandardMaterial({ map: soil, roughness: 1 }), layers = [g0.lane, g0.stones, g0.field].map(([name]) => tileOf(name));
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { tilesMap: U.tilesMap, air: U.air, warm: { value: WARM } });
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec2 vG;").replace("#include <uv_vertex>", "#include <uv_vertex>\nvG = position.xy;");
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", `#include <common>
      precision highp sampler2DArray; uniform sampler2DArray tilesMap; uniform vec3 air, warm; varying vec2 vG; float wet; vec3 tilt;
      float dots(vec2 p) { p = fract(p * vec2(.1031, .1127)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.y * 17.); }
      float soft(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(dots(i), dots(i + vec2(1, 0)), f.x), mix(dots(i + vec2(0, 1)), dots(i + 1.), f.x), f.y); }
      // Two ruts that wander a little, with clods beside them.
      float dip(vec2 p) { float x = p.x + (soft(vec2(p.y * .21, 3.)) - .5) * .7, r = (abs(x) - 1.02) / .3; return ${f(g0.ruts)} * (-.1 * exp(-r * r) + .035 * exp(-x * x * 7.)) + (soft(p * 2.1) - .5) * .07 + (soft(p * 6.3) - .5) * .028; }
      vec3 tileAt(float i, vec2 p) { return texture(tilesMap, vec3(p, i)).rgb; }${tar ? tar.head : ""}`)
      .replace("#include <map_fragment>", `
      float n1 = soft(vG * .8), n2 = soft(vG * 2.7 + 5.), edge = abs(vG.x) + (n1 - .5) * 1.5 + (n2 - .5) * .7, field = smoothstep(${f(g0.edge)}, ${f(g0.edge + 1.3)}, edge);
      float h = dip(vG); vec2 e = vec2(.05, 0.);
      tilt = vec3(-(dip(vG + e) - h) / e.x, 1., (dip(vG + e.yx) - h) / e.x) * vec3(1. - field, 1., 1. - field);
      wet = smoothstep(-.05, -.082, h + (soft(vG * vec2(.9, .3) + 9.) - .5) * .085) * (1. - field);
      vec3 mud = tileAt(${layers[0].layer}., vG / 3.1) * ${v3(g0.lane[1])}, stones = tileAt(${layers[1].layer}., vG / 2.3 + .4) * ${v3(g0.stones[1])}, dry = tileAt(${layers[2].layer}., vG / 2.2) * ${v3(g0.field[1])}, turf = texture2D(map, vG / 6.).rgb * ${v3(g0.turf)};
      vec3 col = mix(mud, stones, smoothstep(.55, .8, n2) * .6) * (.74 + n1 * .42) * (1. + h * 3.2);
      float mid = exp(-vG.x * vG.x * 5.) * smoothstep(.42, .66, soft(vG * 1.25 + 3.)) * ${f(g0.middle)};
      col = mix(col, mix(dry, turf, ${f(g0.mix)}), max(field, mid * .75) * (.8 + .2 * n2));${tar ? tar.paint : ""}
      diffuseColor.rgb *= mix(col, col * .3, wet);`)
      .replace("#include <normal_fragment_begin>", "#include <normal_fragment_begin>\nnormal = normalize((viewMatrix * vec4(normalize(mix(tilt, vec3(0., 1., 0.), smoothstep(0., .35, wet))), 0.)).xyz);")
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = mix(1., .62, smoothstep(.3, 1., wet));")
      .replace("#include <emissivemap_fragment>", "{ float f = pow(1. - max(0., dot(normal, normalize(vViewPosition))), 2.4); totalEmissiveRadiance += mix(air, warm, .35 * exp(-vG.x * vG.x * .4)) * wet * f * .62; }");
  };
  m.customProgramCacheKey = () => "road" + JSON.stringify(g0);
  const g = new T.Mesh(new T.PlaneGeometry(320, length + 320), m);
  g.rotation.x = -P / 2;
  g.position.z = -length / 2;
  // The shader wants metres along the road, not from the middle of the plane.
  g.geometry.translate(0, 0, 0);
  root.add(g);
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
// How far he sees at all, and how near the end is when its shape in the fog is as large as the real thing.
const SAME = 41;
// So many seconds he looks back at the car when he has left it, and then he has turned round.
const GLANCE = [1.45, 2];
// So far behind him is who sees him from outside when he sits in the car.
const SEEN = VIEW.grom.back + FRONT;
// by: what he rides, see feelOf(). hung: what hangs on his motorcycle. car: how «Гром» looks and what hangs on it, { look, kit }, when it is that. play: for what can be
// heard inside of it. steel: which knife he has. ridden: how it feels when he rides and they are after him, see chase.js: the way is narrower then, and chaseview.js draws them.
export function createFog({ road, by = "", back = false, gun = null, quiet = false, mild = false, steady = false, car = null, hung = null, ridden = null, steel = "knife", figure = null, grade = 0, play = () => {} }) {
  if (ridden) road = { ...road, side: ridden.side + 1.5 };
  let feel = ridden || feelOf(road, by, car?.kit || hung), BLIND = feel.car ? feel.appear * 1.42 - SEEN : feel.appear * (ridden ? 1.5 : 2.1), dash = null;
  const side = SIDES[road.id], FOG = side.air ?? AIR, thick = 1.27 / feel.appear, rides = feel !== RUN, engine = !!feel.engine;
  // From a motorcycle he sees the place he is heading for from further away as well.
  let near41 = engine ? Math.min(66, feel.appear * 0.98) : SAME;
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(feel.car ? 66 : engine ? 73 : rides ? 69 : 65, 1, 0.06, 150), root = new T.Group(), length = road.length, fog = new T.Color(FOG), junk = [];
  U.cuts.value.forEach((v) => v.set(99, 99, 99, 99));
  U.focus.value.forEach((v) => v.set(0, -99, 0, 0));
  U.air.value.set(FOG);
  scene.fog = new T.FogExp2(FOG, thick);
  // A road back is the same road, looked at from the other end.
  if (back) { root.rotation.y = P; root.position.z = -length; }
  scene.add(root, cam);
  const sky = new T.HemisphereLight(0xdfe8e4, 0x6a5a48, 1.9), sun = new T.DirectionalLight(0xffd8a0, 2.3);
  sun.position.set(-6, 9, -20);
  scene.add(sky, sun, sun.target);
  ground(root, length, side.ground);
  // Everything beside the road, and what stands at both ends of it.
  const tools = kit(road, root), goalAt = ENDS[back ? road.from : road.to];
  // The place he runs to comes first and on its own. For what stands behind the end of the road the shape in the fog
  // is there, until both are of one size.
  // Whoever sees himself from behind has a camera over his shoulder: what comes before it gets a hole, see HOLES in batch.js and follow.js.
  tools.b.tall = rides;
  const ends = [() => raise(tools, road.to, true), () => raise(tools, road.from, false)], soil = root.children.length;
  ends[back ? 1 : 0]();
  let faces = tools.build();
  const goals = new Set(root.children.slice(soil));
  ends[back ? 0 : 1]();
  side.build(tools);
  tools.rock = (...a) => rock(tools.b, a[0], 0, 0, ...a.slice(1));
  edges(tools);
  faces += tools.build();
  // Everything else is lost in the fog when it is far away, but would still be drawn as a flat shape before the sky.
  root.updateMatrixWorld(true);
  const sights = [];
  root.traverse((o) => { if (o.isMesh) { const edge = new T.Box3().setFromObject(o).max.z; sights.push({ o, edge, goal: (goals.has(o) || o.material.blending === T.AdditiveBlending) && edge < 1 - length }); } });
  // Trunk and crown of a tree are two meshes: what stands on one piece of ground comes into sight together.
  const nearest = new Map();
  for (const { o, edge } of sights) { const k = o.userData.square; if (k) nearest.set(k, Math.max(nearest.get(k) ?? -1e9, edge)); }
  for (const v of sights) v.edge = nearest.get(v.o.userData.square) ?? v.edge;

  // Sky, distant trees and the light at the end move with the hero.
  const far = new T.Group(), sunAt = new T.Vector3(-0.2, 0.17, -1).normalize();
  scene.add(far);
  const dome = new T.Mesh(new T.SphereGeometry(100, 24, 16), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, depthTest: false, uniforms: { low: { value: fog }, high: { value: new T.Color(0x8fa9a6) }, warm: { value: WARM }, sun: { value: sunAt } },
    vertexShader: "varying vec3 vD; void main() { vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
    fragmentShader: "uniform vec3 low, high, warm, sun; varying vec3 vD; void main() { vec3 d = normalize(vD); float s = max(0., dot(d, sun)); vec3 c = mix(low, high, smoothstep(.02, .75, d.y)); c = mix(c, warm, pow(s, 5.) * .72); c += warm * (pow(s, 500.) * 1.1 + pow(s, 70.) * .55 + pow(s, 14.) * .16); gl_FragColor = vec4(c, 1.);\n#include <tonemapping_fragment>\n" + (rides ? "gl_FragColor.rgb = mix(low, gl_FragColor.rgb, smoothstep(0., .13, d.y));\n" : "") + "#include <colorspace_fragment>\n}" }));
  dome.renderOrder = -10;
  far.add(dome);
  const layer = (tex, w, h, z, dark, y = 0) => { const m = new T.Mesh(new T.PlaneGeometry(w, h).translate(0, h / 2, 0), new T.MeshBasicMaterial({ alphaMap: tex, transparent: true, depthWrite: false, fog: false, color: fog.clone().lerp(new T.Color(0x48584f), dark) })); m.position.set(0, y, z); m.renderOrder = -9 + (100 + z) / 100; far.add(m); junk.push(tex); return m; };
  const [row2, row1] = typeof side.sky === "function" ? side.sky(paint, back) : SKY[side.sky](), back2 = layer(row2, 236, 30, -78, 0.13, -1.6), back1 = layer(row1, 180, 20, -58, 0.24, -1.2);
  const fine = goalAt.wide > 40 ? 2 : 1, goalTex = canvas(512 * fine, 256 * fine, shape(goalAt)), goal = layer(goalTex, 26, 13, -54, 0.34, -0.8), soft = puff();
  // Things that stand in full fog are not tone mapped. The shape has to match them, or the building jumps when it comes out.
  goal.material.toneMapped = false;
  const glow = (size, hex, k) => { const s = new T.Sprite(new T.SpriteMaterial({ map: soft, color: hex, transparent: true, opacity: k, depthWrite: false, fog: false, blending: T.AdditiveBlending })); s.scale.setScalar(size); s.renderOrder = -7; far.add(s); return s; };
  const lamp = glow(1.5, 0xff9a3c, 1), halo = glow(8, 0xff8a30, 0.5);

  // Rags of fog that drift past, and leaves in the wind.
  const rags = Array.from({ length: mild || ridden ? 8 : 16 }, (_, i) => { const s = new T.Sprite(new T.SpriteMaterial({ map: soft, color: FOG, transparent: true, opacity: 0.16, depthWrite: false, fog: false })); s.scale.set(9 + rand() * 7, 2.6 + rand() * 2.4, 1); s.userData = { x: wob(20), z: i * 2.4 + rand() * 2, y: 0.6 + rand() * 1.4, v: 0.3 + rand() * 0.5 }; s.renderOrder = 4; scene.add(s); return s; });
  const N = mild ? 14 : 26, leaf = new T.InstancedMesh(mapleLeaf(), new T.MeshStandardMaterial({ side: T.DoubleSide, roughness: 1 }), N), drift = [], M4 = new T.Matrix4(), Q = new T.Quaternion(), EU = new T.Euler(), V = new T.Vector3(), SIZE = new T.Vector3(), C = new T.Color();
  for (let i = 0; i < N; i++) { drift.push({ x: wob(12), y: rand() * 4, z: rand() * 16, a: rand() * 6, v: 0.5 + rand() * 0.5 }); leaf.setColorAt(i, C.setHex(pick(side.drift || [0xd8942e, 0xc8602a, 0xb8482a, 0xe0b048]))); }
  leaf.frustumCulled = false;
  scene.add(leaf);

  const left = hand(null), right = hand(gun), flash = new T.Sprite(new T.SpriteMaterial({ map: soft, color: 0xffd890, transparent: true, opacity: 0, depthWrite: false, fog: false, blending: T.AdditiveBlending }));
  right.scale.x = -1;
  flash.scale.setScalar(0.5);
  flash.position.set(0.2, -0.15, -0.95);
  flash.renderOrder = 7;
  // The way of a bullet, and the dust where one goes into the ground.
  const streak = new T.Mesh(new T.BoxGeometry(0.022, 0.022, 1), new T.MeshBasicMaterial({ color: 0xffe6ae, transparent: true, opacity: 0, depthWrite: false, fog: false })), dust = Array.from({ length: 4 }, (_, i) => { const s = new T.Sprite(new T.SpriteMaterial({ map: soft, color: i % 2 ? 0xa8977a : 0xdccfb2, transparent: true, opacity: 0, depthWrite: false })); s.renderOrder = 3; scene.add(s); return s; });
  let trail = 0, cloud = 0;
  streak.renderOrder = 5;
  scene.add(streak);
  // From the muzzle to where it goes.
  function fly() { streak.position.copy(A).lerp(END, 0.5); streak.scale.z = A.distanceTo(END); streak.lookAt(END); }
  function bullet(f, hit, run) {
    // A miss goes past him, on the side of the gun, and into the road behind.
    if (out?.shot) out.shot(f, A, hit); else A.set(cam.position.x + 0.17, EYE - 0.17, -run.m - 0.95);
    if (hit) B.set(f.x, 1.2, -f.z); else B.set(f.x + (A.x < f.x ? -0.9 : 0.9), 0.05, -f.z - 2.6);
    END.copy(B);
    fly();
    trail = 1;
    if (hit) return;
    cloud = 1;
    dust.forEach((s, i) => { s.userData = { x: B.x + (i - 1.5) * 0.13, z: B.z, up: 0.5 + i * 0.22, side: (i - 1.5) * 0.35, big: 1 }; s.material.color.setHex(i % 2 ? 0xa8977a : 0xdccfb2); });
  }
  const blade = hand(steel);
  blade.scale.x = -1;
  blade.visible = false;
  cam.add(left, right, flash, blade);
  // What he winds around his arm while he runs: one turn beside the other on the sleeve, and the roll in his other hand.
  const linen = new T.MeshStandardMaterial({ color: 0xefe7d6, roughness: 0.95 }), shade = new T.MeshStandardMaterial({ color: 0xd9ceb6, roughness: 0.95 }), turns = Array.from({ length: 7 }, (_, i) => { const t = new T.Mesh(new T.CylinderGeometry(0.0815 + i * 0.0018, 0.078 + i * 0.0018, 0.038, 20, 1, true), i % 2 ? shade : linen); t.rotation.set(P / 2, 0, i % 2 ? 0.05 : -0.05); t.position.set(0, -0.014 - i * 0.0004, 0.125 + i * 0.0235); return t; });
  const roll2 = new T.Mesh(new T.CylinderGeometry(0.034, 0.034, 0.062, 16), linen), strip = new T.Mesh(new T.PlaneGeometry(0.034, 1), linen);
  linen.side = shade.side = T.DoubleSide;
  for (const t of [...turns, roll2, strip]) { t.visible = false; t.frustumCulled = false; t.renderOrder = 6; left.add(t); }
  let tend = 0;
  // On a bicycle both hands lie on the bar, unless one of them holds a gun.
  const bike = !rides || feel.car ? null : engine ? cockpit(soft, hung || {}) : handlebar();
  if (bike?.beam) scene.add(bike.beam, bike.pool);
  if (bike) { bike.all.position.set(0, -0.3, -0.62); bike.all.scale.setScalar(1.12); cam.add(bike.all); }
  // Whoever has got him holds him like this.
  const grasp = createGrasp(cam, steady), ride = ridden ? createRide({ scene, cam, feel, soft, bike, grasp, steady, mild, play }) : null;

  let out = rides && figure && !feel.car ? createBehind({ scene, by: engine ? "moto" : "bike", figure, grade, kit: hung || {}, steady }) : null;
  // In the car he sees himself as well, and the car around him.
  if (feel.car) { const { tar = 0, edge = 3.2 } = side.ground || {}; out = dash = createOutcar({ figure, gun, look: car?.look, kit: car?.kit, play, steady, mild, tar: !!tar, edge: tar || edge, wet: (x, m) => (back ? poolAt(-x, length / 2 - m) : poolAt(x, m - length / 2)) }); scene.add(dash.all); }
  // The grass he runs through, and everybody who comes out of the fog.
  const lawn = turf(road, { mild, back, tar: side.ground?.tar || 0, deep: Math.min(64, feel.appear * 1.4) });
  scene.add(lawn.mesh);
  let mob = null;
  // The run is known: what lies in the field is built, and the bodies wait behind the fog.
  function meet(run) {
    const field = new T.Group();
    scene.add(field);
    // What a car can throw aside is drawn piece by piece, so that it can fly: seen from its own middle.
    const loose = feel.car ? run.things.filter((o) => LIGHT.includes(o.k)) : [];
    things(tools, run.things.filter((o) => !loose.includes(o)));
    faces += tools.build(field);
    loose.forEach((o, i) => { const g = new T.Group(), inner = new T.Group(); things(tools, [o], 77 + i * 13); faces += tools.build(inner); inner.position.set(-o.x, 0, o.z); g.position.set(o.x, 0, -o.z); g.add(inner); field.add(g); o.body = g; });
    field.updateMatrixWorld(true);
    for (const o of field.children) sights.push({ o, edge: new T.Box3().setFromObject(o).max.z, goal: false });
    mob = createMob(scene, { kinds: run.kinds, fast: run.fast, wild: run.wild, most: (feel.bodies || feel.most) + 3, soft, far: dash ? feel.appear * 1.3 - SEEN : feel.appear * 1.36, brute: engine ? 1.34 : ride ? 1.2 : 0, sign: !(car?.kit || hung)?.ram, own: ride?.own, need: ride?.need(run), grasp, seen: feel.car ? SEEN + 1.5 : 0, board: dash?.board });
    mob.size(tall);
    ride?.meet(run, mob, [root.children[0], dome, ...field.children]);
  }
  const lean = engine ? 0.2 : rides ? 0.13 : 0;
  // Steam that stands before his eyes when it boils over: behind it one picture becomes the other.
  const veil = new T.Sprite(new T.SpriteMaterial({ map: canvas(64, 64, (c, n) => { const g = c.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2); g.addColorStop(0, "#fff"); g.addColorStop(0.55, "#fff"); g.addColorStop(1, "#fff0"); c.fillStyle = g; c.fillRect(0, 0, n, n); }), color: 0xf2f5f3, transparent: true, opacity: 0, depthWrite: false, depthTest: false, fog: false }));
  junk.push(veil.material.map);
  veil.scale.setScalar(7);
  veil.position.z = -1.2;
  veil.renderOrder = 20;
  veil.visible = false;
  cam.add(veil);
  let mist = 0, wreck = null, back8 = 9;
  let kick = 0, thrust = 0, step = 0, sway = 0, clock = 0, shake = 0, jolt = 0, hop = 0, roll = 0, tall = 390, down = 0, bump = 0, fallen = 0, flat = 0, revs = 0, dead = null;
  // What was hit and flies: straw and boards go to pieces, a wreck turns over and lies there.
  const thrown = [];
  function smash(o, side, power = 1) {
    if (!o?.body) return;
    dash?.fly(o.k, o.x, -o.z, SOFT.includes(o.k) ? 20 : 8, power);
    if (SOFT.includes(o.k)) return void (o.body.visible = false, o.body.removeFromParent());
    thrown.push({ g: o.body, vx: side * (5 + Math.random() * 3), vy: 4.5 + Math.random() * 2, vz: -(17 + Math.random() * 5) * power, a: side * -3.4, b: (Math.random() - 0.5) * 4, t: 0 });
  }
  function flying(dt) {
    for (let i = thrown.length; i--; ) { const q = thrown[i], p = q.g.position; q.t += dt; q.vy -= 13 * dt; p.x += q.vx * dt; p.y += q.vy * dt; p.z += q.vz * dt; q.g.rotation.z += q.a * dt; q.g.rotation.y += q.b * dt; if (p.y < 0) { p.y = 0; q.vy *= -0.3; q.vx *= 0.6; q.vz *= 0.55; q.a *= 0.4; q.b *= 0.5; } if (q.t > 2.5) thrown.splice(i, 1); }
  }
  // ahead: metres run, x: sideways, from the rules. Draws nothing, only moves things.
  function move(run, dt) {
    clock += dt;
    U.wind.value = clock;
    if (thrown.length) flying(dt);
    const { m, x, vx } = run, z = -m, on = run.state === "run" ? 1 : 0;
    step += dt * on * 2.75 * P * (run.slow > 0 ? 0.6 : 0.45 + 0.55 * (run.gait ?? 1));
    tend += ((run.cure ? 1 : 0) - tend) * Math.min(1, dt * 8);
    if (tend < 0.004) tend = 0;
    kick = Math.max(0, kick - dt * 5);
    shake = Math.max(0, shake - dt * 2.6);
    sway += (vx / feel.strafe - sway) * Math.min(1, dt * 9);
    // On wheels he leans into it when he swerves, on foot the horizon stays level. His head goes down when he stumbles.
    roll += ((steady ? 0 : -vx / feel.strafe) * lean - roll) * Math.min(1, dt * 7);
    jolt = Math.max(0, jolt - dt * 1.9);
    bump = Math.max(0, bump - dt * 3.4);
    const bob = engine ? (Math.sin(m * 0.83) * 0.014 + Math.sin(m * 2.1) * 0.007) * (steady ? 0.3 : 1) - 0.1 + Math.sin(bump * P) * 0.05 : Math.abs(Math.sin(step)) * 0.035 * (steady ? 0.3 : 1), trip = Math.sin(Math.min(1, (1 - jolt) * 1.25) * P) * (jolt > 0 ? 1 : 0);
    if (dash) { dash.move(run, dt, cam); mist = dash.fog; } else {
    cam.position.set(x + Math.sin(clock * 53) * shake * 0.05, EYE + bob + Math.sin(clock * 47) * shake * 0.04 + trip * (hop ? 0.28 : -0.22), z);
    cam.rotation.set(-0.055 - tend * 0.05 + kick * 0.018 - trip * (hop ? 0.1 : 0.17) - Math.sin(bump * P) * 0.035, 0, roll + trip * 0.05 * (hop ? 1 : -1), "YXZ");
      mist = Math.max(0, mist - dt * (wreck ? 1.5 : 0.9));
      // He runs already, his head is still turned back: there it stands in its steam. Then he looks where he goes.
      if (back8 < GLANCE[1]) { back8 += dt; const u = 1 - Math.min(1, Math.max(0, (back8 - GLANCE[0]) / (GLANCE[1] - GLANCE[0]))), e = u * u * (3 - 2 * u); cam.rotation.y = P * 0.97 * e; cam.rotation.x -= 0.05 * e; cam.position.x += 0.35 * e; }
    }
    if (wreck) { wreck.stands(dt); if (z - wreck.body.parent.position.z < -60) { scene.remove(wreck.all); wreck.clear(); dispose(wreck.all); wreck = null; } }
    veil.visible = mist > 0.01;
    veil.material.opacity = Math.min(1, mist * 1.5);
    // Thrown off: over the handlebar into the grass, he looks at the sky, and gets up again.
    if (run.off && !(ride && run.off.tip)) {
      const t = run.off.t, ease = (v) => { v = Math.max(0, Math.min(1, v)); return v * v * (3 - 2 * v); }, goal = ease(t / 0.42) * (1 - ease((t - 1.25) / 0.75)), lies = (flat += (goal - flat) * Math.min(1, dt * 16)), way = down < 0 ? -1 : 1, spin = Math.sin(Math.min(1, t / 0.6) * P);
      cam.position.y += (0.34 - EYE) * lies + spin * 0.3;
      cam.position.x += way * lies * 0.5;
      cam.rotation.set(cam.rotation.x + lies * 0.5 - spin * 0.75, way * lies * -0.3, roll + way * (lies * 0.95 + spin * 0.25), "YXZ");
      fallen = lies;
    } else { fallen = Math.max(0, fallen - dt * 4); flat = 0; }
    // He is dead: he goes down on his side into the grass, looks up once more, and does not get up again.
    if (dead) {
      const u = Math.min(1, (dead.t += dt) / 0.9), lies = u * u * (3 - 2 * u);
      cam.position.y += (0.32 - cam.position.y) * lies;
      cam.position.x += dead.side * lies * 0.5;
      cam.rotation.set(cam.rotation.x + lies * 0.36, dead.side * lies * -0.35, cam.rotation.z + dead.side * lies * (steady ? 0.5 : 1.05), "YXZ");
      fallen = Math.max(fallen, lies);
    }
    // Grass grows from where the picture begins, and no longer where his wheels are. He sees the edge of the world from higher up.
    const near = out ? cam.position.z - 1.8 - z : 0, eye = out ? cam.position.y : EYE, lag = out ? cam.position.z - z : 0;
    lawn.move(x, z, m, near);
    if (!out) U.focus.value[0].set(x, 0, z, 0);
    for (const v of sights) v.o.visible = v.goal ? length - m < near41 : z - v.edge < BLIND;
    if (out) far.position.set(cam.position.x * 0.94, 0, cam.position.z); else far.position.set(x * 0.94, 0, z);
    dome.position.set(x * 0.06, eye, 0);
    // The lights of the place he runs to come closer, everything behind them hardly moves.
    const rest = Math.max(4, length - m), k = Math.min(1, 40 / (rest + 14)), side = back ? -1 : 1, gx = side * (7 - 2 * k) - x * k * 0.7;
    // The shape is as large and in the same place as the real thing as soon as that is near enough. Then it fades.
    const end = goalAt, big = 46 / (rest + 6 + lag), size = feel.engine ? big * (1 + 0.27 * Math.max(0, Math.min(1, (rest - near41) / 60))) : Math.max(0.55 + 0.6 * k, big);
    goal.position.set(end.at * size - x * big * 1.174 + x * 0.06, eye - 2.25 * size - ((eye - 1.65) * 54) / (rest + 6 + lag), -54);
    goal.scale.setScalar((size * end.wide) / 26);
    // Most shapes fade behind the real thing. A wide front is simply replaced by it.
    goal.visible = !(end.swap && rest < near41);
    goal.material.opacity = rest < 26 ? Math.max(0, (rest - 12) / 14) : 1;
    goal.material.color.copy(fog).lerp(C.set(0x44524a), 0.36 * Math.max(0, Math.min(1, (rest - near41 - 7) / 30)));
    // The light ends in the lantern beside the road.
    const flicker = 0.9 + Math.sin(clock * 9) * 0.04 + Math.sin(clock * 23) * 0.03, t = Math.max(0, Math.min(1, (110 - rest) / 60)), way = length - m + lag, d = Math.min(53, way + 0.8), q = d / (way + 1), p = lamp.position, small = (d / 53) ** 0.7;
    p.set(gx - side * 1.6, 2.6 + k * 2.2, -d);
    p.x += ((side * 4.82 - x) * q + x * 0.06 - p.x) * t;
    p.y += (eye + (2.85 - eye) * q - p.y) * t;
    halo.position.copy(p);
    lamp.scale.setScalar((0.8 + k * 1.4) * flicker * small); halo.scale.setScalar((5 + k * 8) * flicker * small);
    lamp.material.opacity = Math.min(1, rest / 14); halo.material.opacity = 0.5 * Math.min(1, rest / 14);
    back1.position.set(-x * 0.12, (eye - EYE) * 0.6 - 1.2, -58); back2.position.set(-x * 0.05, (eye - EYE) * 0.6 - 1.6, -78);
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
    if (bike) {
      const w = bike.all.position, wob = jolt * (hop ? 0.5 : 1) + shake * 0.35 + bump * 0.3;
      // An engine turns faster with every gear, and drops back when he shifts up.
      const pace = engine ? (run.off ? 0 : run.pace * on) : 0, gear = pace < 0.34 ? 0 : pace < 0.68 ? 1 : 2;
      if (engine) revs += ((run.off ? 0.12 : [0.35 + pace * 1.7, 0.3 + (pace - 0.34) * 1.6, 0.45 + (pace - 0.68) * 0.9][gear]) - revs) * Math.min(1, dt * 7);
      const swing = bike.move(sway, wob, m, clock, pace, revs, run.trim?.boost > 0) ?? bike.all.rotation.y;
      // With fire behind him the world comes faster.
      if (engine && !ride) { const fov = 73 + (bike.burn || 0) * (steady ? 4 : 10); if (Math.abs(cam.fov - fov) > 0.05) { cam.fov = fov; cam.updateProjectionMatrix(); } }
      if (run.trim?.boost > 0) shake = Math.max(shake, steady ? 0 : 0.12);
      w.y = -0.3 + Math.sin(clock * 31) * 0.0025 * on - trip * 0.02 - fallen * 0.75;
      if (engine) { const q = Math.sin(clock * 0.7) * 0.01; bike.beam.position.set(x + swing * -0.2, 0.98, z - 1.1); bike.beam.rotation.set(-0.045 + q - Math.sin(bump * P) * 0.05, swing * 0.8 - sway * 0.05, 0); bike.pool.position.set(x - swing * 12, 0.05, z - 15.5); bike.pool.rotation.y = swing * 0.8; bike.beam.visible = bike.pool.visible = fallen < 0.5; }
      // The hands follow the grips.
      const a = swing, tilt = bike.all.rotation.z, reach = bike.reach || 0.36;
      left.position.set(-reach * Math.cos(a), w.y + 0.028 - Math.sin(tilt) * reach, w.z + 0.1 + Math.sin(a) * reach);
      left.rotation.set(-0.12, -0.3 + a, 0.16 + tilt);
      if (!gun) { right.position.set(reach * Math.cos(a), w.y + 0.028 + Math.sin(tilt) * reach, w.z + 0.1 - Math.sin(a) * reach); right.rotation.set(-0.12, 0.3 + a, -0.16 + tilt); }
    }
    flash.material.opacity = kick > 0.72 && !quiet && !out ? 1 : 0;
    // He binds his arm: it comes up across the picture, the gun is down, and the other hand goes round and round with the roll.
    if (tend && !bike && !dash) {
      const u = run.cure ? Math.min(1, run.cure.t / run.cure.long) : 1, n = u * turns.length, w = clock * 7.6, z = 0.125 + Math.min(6, n) * 0.0235, mix = (a, b) => a + (b - a) * tend, r = 0.15;
      left.position.set(mix(left.position.x, -0.13 * wide + sway * 0.02), mix(left.position.y, -0.2 + Math.sin(step) * 0.008), mix(left.position.z, -0.5));
      left.rotation.set(mix(left.rotation.x, 0.42), mix(left.rotation.y, -1.02), mix(left.rotation.z, 0.12));
      turns.forEach((t, i) => { t.visible = !!run.cure && n > i; t.scale.setScalar(Math.min(1, 0.7 + (n - i) * 0.6)); });
      roll2.visible = strip.visible = !!run.cure;
      roll2.position.set(Math.cos(w) * r, -0.014 + Math.sin(w) * r, z);
      roll2.rotation.set(P / 2, 0, w);
      strip.position.set(Math.cos(w - 0.35) * r * 0.76, -0.014 + Math.sin(w - 0.35) * r * 0.76, z);
      strip.rotation.set(0, 0, w + 0.55); strip.scale.set(1, r * 1.05, 1);
      left.updateMatrix();
      const at = V.copy(roll2.position).applyMatrix4(left.matrix);
      if (right.userData.gun) right.userData.gun.visible = false;
      right.position.set(mix(right.position.x, at.x + 0.05), mix(right.position.y - (1 - tend) * 0.25, at.y - 0.02), mix(right.position.z, at.z + 0.07));
      right.rotation.set(mix(right.rotation.x, 0.3), mix(right.rotation.y, 0.95), mix(right.rotation.z, -0.35));
    } else if (roll2.visible || turns[0].visible) for (const t of [...turns, roll2, strip]) t.visible = false;
    if (!tend && gun && right.userData.gun) right.userData.gun.visible = true;
    trail = Math.max(0, trail - dt * 11);
    streak.material.opacity = trail * (quiet ? 0.35 : 0.9);
    streak.visible = trail > 0;
    if (out?.muzzle && trail > 0) { out.muzzle(A, END); fly(); }
    cloud = Math.max(0, cloud - dt * 1.7);
    for (const s of dust) { const u = s.userData, t = 1 - cloud; s.visible = cloud > 0; if (s.visible) { s.position.set(u.x + u.side * t, 0.15 + u.up * t * (1.7 - t), u.z); s.scale.setScalar((0.65 + t * 1.5) * (u.big || 1)); s.material.opacity = 0.95 * cloud; } }
    // The knife is in his hand while he is held, and strikes once.
    thrust = Math.max(0, thrust - dt * 3.2);
    blade.visible = (!!run.held && run.knife > 0) || thrust > 0;
    right.visible = !blade.visible && fallen < 0.4 && !dash && back8 >= GLANCE[1];
    left.visible = fallen < 0.4 && !dash && back8 >= GLANCE[1];
    const hit = thrust > 0 ? Math.sin(Math.min(1, (1 - thrust) * 2.2) * P) : 0;
    blade.position.set(0.27 * wide - hit * 0.2, -0.17 + hit * 0.05 + Math.sin(clock * 9) * 0.006, -0.5 - hit * 0.24);
    blade.rotation.set(0.5 - hit * 0.35, 0.35 + hit * 0.2, 0);
    if (ride && !dead) fallen = Math.max(fallen, ride.move(run, dt, clock, { left, right }));
    // They pull him towards them, and his own hands are nowhere to be seen.
    const pull = grasp.move(dt, clock);
    cam.position.y -= grasp.low;
    if (pull) {
      const near = grasp.near, way = 0.5 + 0.5 * near, j = steady ? 0.2 : 1;
      cam.rotation.x += pull * (0.02 + near * 0.05 + (run.off ? (run.off.tip ? 0.09 : 0.24) : 0)) + sin(clock * 41) * 0.007 * pull * j; cam.rotation.z += pull * (way * 0.06 + sin(clock * 29) * 0.012) * j;
      cam.position.z -= pull * way * 0.06; cam.position.y -= pull * way * 0.03;
      left.visible = false;
      if (grasp.dead) blade.visible = right.visible = false;
    }
    if (out && !dash) { out.move(run, dt, cam, z, clock, shake); if (bike) bike.all.visible = false; left.visible = right.visible = false; far.position.set(cam.position.x * 0.94, 0, cam.position.z); }
    mob?.move(run, dt, clock);
    lost?.move(run, dt, { left, right, busy: !!dash || !!dead || !!run.held || fallen > 0.4 });
  }
  const A = new T.Vector3(), B = new T.Vector3(), END = new T.Vector3();
  let lost = null;
  return {
    scene, cam, faces, meet, move, ride,
    // run and f: the one he aimed at. The last shot of a gun is the end of it.
    shot(run, f, hit) { kick = 1; bullet(f, hit, run); },
    disarm() { gun = null; right.userData.gun.visible = false; out?.disarm?.(); },
    // Whom he could hit right now, or nobody.
    aim(f) { out?.aim?.(f); },
    // Somebody bursts over there: a cloud, and a wave over the ground.
    blast(f) {
      mob.burst(f);
      cloud = 1;
      dust.forEach((s, i) => { s.userData = { x: f.x + (i - 1.5) * 0.8, z: -f.z + 0.6, up: 1.1 + (i % 2) * 1.3, side: (i - 1.5) * 1.5, big: 2 }; s.material.color.setHex(i % 2 ? 0xe0941c : 0xffc84a); });
      shake = Math.max(shake, 0.5);
    },
    // Where the head of a zombie is on the screen.
    spot(f, w, h) { if (!mob.head(f, A)) A.set(f.x, 1.7, -f.z); A.y += 0.3; A.project(cam); return [((A.x + 1) * w) / 2, ((1 - A.y) * h) / 2]; },
    stab() { thrust = 1; grasp.free(); },
    hurt() { shake = 1; },
    // Somebody has got him, side: on which one he came. end: nothing can be done any more, and after CUT seconds the picture is cut off.
    seize(f, side, end = false) { shake = 1; grasp.seize(side, end, !!f && !ride && (f.do === "crawl" || f.do === "lie")); },
    release() { grasp.free(); },
    get gone() { return grasp.dead; },
    // The car, as long as he sits in it, see outcar.js.
    get dash() { return dash; }, smash,
    // Those who jump on to it, see boardview.js.
    get board() { return dash?.board; },
    // It has broken down, and he is out of it: nothing but the road, his feet, and what he has in his hands. It stands there, and he looks back at it once.
    alight() {
      wreck = dash;
      wreck.leave();
      out = dash = null;
      U.focus.value.forEach((v) => v.set(0, -99, 0, 0));
      back8 = steady ? 9 : 0;
      feel = RUN;
      BLIND = feel.appear * 2.1;
      near41 = SAME;
      scene.fog.density = 1.27 / feel.appear;
      cam.fov = 65;
      cam.updateProjectionMatrix();
      mob.reach(feel.appear * 1.36);
      mist = 1.6;
      step = 0;
    },
    // Somebody small flies aside, or a big one throws him. side: where that one is.
    ram(big) { bump = big ? 1.5 : 1; shake = Math.max(shake, big ? 0.8 : 0.45); },
    thrown(side) { down = -side || 1; shake = 1; },
    // The last of all pictures. side: where the one was who has got him, he falls to the other one.
    die(side) { dead = { t: 0, side: -side || 1 }; shake = 1; },
    get revs() { return revs; },
    // The backpack he has lost stands beside this road, see fogpack.js. at: run.pack, kind: which one it is.
    stray(at, kind) { lost = createFogpack({ scene, cam, at, kind, low: mild, steady }); },
    get pack() { return lost; },
    // He has run into something: over a low thing he hops, a high one stops him.
    trip(high) { jolt = 1; hop = high ? 0 : 1; if (high) shake = Math.max(shake, 0.7); },
    get drawn() { return mob?.drawn || 0; },
    // Everybody is drawn once behind the curtain, so that nobody costs a picture when he comes out of the fog, and so is the first shot, the first dust, the knife.
    warm(R) { mob.show(true); const back = out?.show?.(); R.render(scene, cam); ride?.mirror(R); mob.show(false); back?.(); },
    // Where a zombie is on the picture, from -1 to 1. Outside of that he needs an arrow.
    side(f) { A.set(f.x, 1.1, -f.z).project(cam); return A.x; },
    size(w, h) { tall = h * (globalThis.devicePixelRatio || 1); cam.aspect = w / h; cam.updateProjectionMatrix(); mob?.size(tall); },
    clear() { ride?.clear(); lost?.clear(); bike?.drop?.(); dash?.clear(); wreck?.clear(); mob?.clear(); lawn.mesh.geometry.dispose(); dispose(scene); scene.traverse((o) => { if (o.isInstancedMesh) o.dispose(); }); soft.dispose(); junk.forEach((t) => t.dispose()); U.focus.value.forEach((v) => v.set(0, -99, 0, 0)); U.slim.value = 1; },
  };
}
