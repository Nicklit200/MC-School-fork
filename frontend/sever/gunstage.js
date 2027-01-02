// The dark stage on which he improves a gun: nothing is there but the weapon in the middle, in the light of a picture of something precious. A long
// lamp over it runs along its steel when it turns, a cold one behind it draws its edge, a little haze and dust hang in the air, and far behind it
// lies his workshop, out of focus. Here is also his eye: it turns, comes closer, glides to a place of the gun and back. What he does with the gun
// is in gunshop.js. One unit is a hundred points of the glass, so the stage is the same for the pistol and for the minigun.
import * as T from "three";
import { motes } from "./worksite.js";

const P = Math.PI, { sin, cos, tan, max, min, abs, exp, hypot, round } = Math, V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const clamp = (v, a = 0, b = 1) => max(a, min(b, v)), soft = (u) => u * u * (3 - 2 * u), rnd = (a, b) => a + Math.random() * (b - a);
// The picture in points, as everywhere at his work: so high it always is, and so wide at least.
export const HIGH = 373, WIDE = 734, UNIT = 100;
// The sides of it belong to other things: his guns at the left, the bars at the right. TOP, LOW: so much above and below the gun.
export const FREE = { left: 76, right: 168, top: 40, low: 16 };
const FOV = 24, LEAN = 1.32;
// How it hangs as long as nobody touches it: from the side, and one sees a little of its back. So large it may be then.
export const REST = { yaw: -0.13, roll: 0.07, wide: 468, high: 226 };

// ---------- what steel sees when it looks around ----------
// Lamps in a dark room: [where, how wide, how high, colour, how bright, how soft its border is].
const LAMPS = [
  // The long one over it, the large soft one of the photographer, and the dark hall behind him, which is never quite black.
  [[0, 4.4, 2.3], 11, 0.5, 0xfff3e0, 21, 0.4],
  [[-4.6, 3.1, 4.4], 3.2, 1.9, 0xffe6c8, 4.6, 0.8],
  [[0.6, -0.2, 7], 15, 7, 0xa4b6b4, 0.34, 1],
  // Two upright ones at its ends, for whoever turns it, and the cold light behind it.
  [[-7, 0.6, 1.9], 0.55, 5, 0xd8ecf0, 6, 0.6],
  [[7, 0.6, 1.4], 0.5, 5, 0xffe2c0, 6, 0.6],
  [[-5, 1.6, -5], 2.2, 4, 0x8fd2e6, 7, 0.7],
  [[5.4, 1.2, -5], 1.6, 4.4, 0x9fe6de, 8, 0.7],
  [[0, 3.1, -5.6], 10, 0.7, 0xc4e8ff, 6, 0.6],
  // The floor gives back a little of it, warm.
  [[0, -5, 1.6], 10, 5, 0x6a5038, 0.5, 1],
];
function around(w = 256, h = 128) {
  const data = new Uint16Array(w * h * 4), half = T.DataUtils.toHalfFloat, one = half(1), hue = new T.Color(), d = V(), q = V();
  const all = LAMPS.map(([at, wide, high, hex, k, edge]) => { const p = V(...at), n = p.clone().normalize(), side = V(0, 1, 0).cross(n); if (side.lengthSq() < 0.01) side.set(1, 0, 0); side.normalize(); hue.setHex(hex); return { p, side, up: n.clone().cross(side), far: p.lengthSq(), wide: wide / 2, high: high / 2, edge, rgb: [hue.r * k, hue.g * k, hue.b * k] }; });
  for (let j = 0, i = 0; j < h; j++) for (let x = 0; x < w; x++, i += 4) {
    const v = ((j + 0.5) / h - 0.5) * P, u = ((x + 0.5) / w - 0.5) * 2 * P, rgb = [0.012, 0.018, 0.018];
    d.set(cos(v) * cos(u), sin(v), cos(v) * sin(u));
    for (const l of all) {
      const into = d.dot(l.p);
      if (into <= 0) continue;
      q.copy(d).multiplyScalar(l.far / into).sub(l.p);
      const a = (1 - abs(q.dot(l.side)) / l.wide) / l.edge, b = (1 - abs(q.dot(l.up)) / l.high) / l.edge;
      if (a <= 0 || b <= 0) continue;
      const k = soft(min(1, a)) * soft(min(1, b));
      for (let c = 0; c < 3; c++) rgb[c] += l.rgb[c] * k;
    }
    data[i] = half(rgb[0]); data[i + 1] = half(rgb[1]); data[i + 2] = half(rgb[2]); data[i + 3] = one;
  }
  return Object.assign(new T.DataTexture(data, w, h, T.RGBAFormat, T.HalfFloatType, T.EquirectangularReflectionMapping), { minFilter: T.LinearFilter, magFilter: T.LinearFilter, needsUpdate: true });
}
// Made once, small, and kept: the next time the stage is there at once. A renderer made of paper has none.
let room = null;
export function studio(R) {
  if (room || !R.getRenderTarget) return room;
  const t = around(), gen = new T.PMREMGenerator(R);
  room = gen.fromEquirectangular(t).texture;
  gen.dispose();
  t.dispose();
  return room;
}

// ---------- what lies behind it ----------
const canvas = (w, h, draw) => { const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"), w, h); return c; };
const picture = (c) => { const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t; };
const ball = (x, a, b, r, stops) => { const g = x.createRadialGradient(a, b, 0, a, b, r); for (const [at, hue] of stops) g.addColorStop(at, hue); x.fillStyle = g; x.fillRect(a - r, b - r, r * 2, r * 2); };
// His workshop far out of focus: a wall with tools, shelves, a window, a lamp. Drawn small and washed out until nothing of it has an edge any more, and
// over it the round spots that lights become in a lens.
function far() {
  const w = 192, h = 108, c = canvas(w, h, (x) => {
    x.fillStyle = "#0a1110"; x.fillRect(0, 0, w, h);
    ball(x, 88, 46, 92, [[0, "#26332f"], [0.5, "#17211f"], [1, "rgba(10,17,16,0)"]]);
    // Boards of the wall, a beam, the bench below.
    for (let i = 0; i < 12; i++) { x.fillStyle = i % 2 ? "rgba(255,240,214,.022)" : "rgba(0,0,0,.14)"; x.fillRect(i * 16, 0, 8, h); }
    x.fillStyle = "rgba(4,7,7,.72)"; x.fillRect(0, 84, w, 24); x.fillRect(0, 9, w, 5);
    // What hangs and stands there.
    for (const [a, b, q, l, hue] of [[22, 26, 5, 30, "#0a0f0e"], [31, 24, 3, 24, "#4a3a28"], [40, 28, 9, 9, "#0b100f"], [43, 36, 3, 20, "#3b3022"], [128, 22, 4, 34, "#090d0d"], [137, 26, 12, 5, "#3c4746"], [141, 30, 4, 22, "#0a0f0f"], [156, 24, 3, 30, "#54422c"], [8, 62, 40, 3, "#3b3022"], [120, 62, 56, 3, "#3b3022"], [12, 51, 8, 11, "#4b4133"], [24, 54, 6, 8, "#28413c"], [34, 50, 10, 12, "#34291d"], [126, 52, 9, 10, "#2b3a36"], [140, 49, 7, 13, "#4a3a28"], [152, 54, 14, 8, "#232b2a"]]) { x.fillStyle = hue; x.fillRect(a, b, q, l); }
    ball(x, 166, 34, 30, [[0, "rgba(132,176,184,.5)"], [0.5, "rgba(96,140,150,.24)"], [1, "rgba(80,120,130,0)"]]);
    ball(x, 46, 16, 40, [[0, "rgba(255,186,104,.5)"], [0.3, "rgba(226,140,66,.22)"], [1, "rgba(200,120,50,0)"]]);
  }), x = c.getContext("2d"), img = x.getImageData(0, 0, w, h), d = img.data;
  // Washed out to all sides, twice. Every row is a sum that moves along it.
  const wash = (n, len, step, skip, r) => { for (let i = 0; i < n; i++) for (let q = 0; q < 3; q++) { const from = i * skip + q, line = new Float32Array(len); for (let j = 0; j < len; j++) line[j] = d[from + j * step]; let sum = 0; for (let j = -r; j <= r; j++) sum += line[clamp(j, 0, len - 1)]; for (let j = 0; j < len; j++) { d[from + j * step] = sum / (2 * r + 1); sum += line[min(len - 1, j + r + 1)] - line[max(0, j - r)]; } } };
  for (let i = 0; i < 2; i++) { wash(h, w, 4, w * 4, 4); wash(w, h, w * 4, 4, 4); }
  x.putImageData(img, 0, 0);
  for (const [a, b, r, hue, k] of [[46, 15, 8.5, "255,204,132", 0.3], [60, 21, 5, "255,176,96", 0.13], [30, 30, 4, "255,190,120", 0.09], [165, 32, 7.5, "170,216,224", 0.14], [150, 44, 4.5, "150,206,210", 0.09], [176, 52, 5.5, "160,214,214", 0.08], [112, 24, 3.6, "255,210,150", 0.07], [88, 70, 4.4, "255,186,110", 0.05]]) ball(x, a, b, r, [[0, "rgba(" + hue + "," + k * 0.72 + ")"], [0.72, "rgba(" + hue + "," + k + ")"], [0.88, "rgba(" + hue + "," + k * 0.9 + ")"], [1, "rgba(" + hue + ",0)"]]);
  return picture(c);
}
// Haze: a few soft clouds that melt into each other.
const fumes = () => picture(canvas(128, 128, (x, w) => { for (let i = 0; i < 46; i++) { const a = rnd(0, 6.3), r = Math.sqrt(Math.random()) * 34; ball(x, w / 2 + cos(a) * r, w / 2 + sin(a) * r, rnd(12, 28), [[0, "rgba(255,255,255,.1)"], [1, "rgba(255,255,255,0)"]]); } }));
// The light of the lamp in the haze: bright above, gone below, soft at its sides.
const shaft = () => picture(canvas(64, 64, (x, w, h) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const u = (i / (w - 1)) * 2 - 1, v = j / (h - 1), wide = 0.3 + v * 0.64, k = soft(clamp((1 - abs(u) / wide) * 1.5)) * (1 - v) ** 1.5 * soft(min(1, v * 9)); x.fillStyle = "rgba(255,255,255," + (0.85 * k).toFixed(3) + ")"; x.fillRect(i, j, 1, 1); } }));
const pool = () => picture(canvas(64, 64, (x) => ball(x, 32, 32, 32, [[0, "rgba(255,255,255,1)"], [0.35, "rgba(255,255,255,.42)"], [0.7, "rgba(255,255,255,.08)"], [1, "rgba(255,255,255,0)"]])));

// What of his eye glides together, and how the gun swings back from a throw: [how far, how fast, how stiff, how soon it is quiet].
const TURN = ["yaw", "roll", "zoom"], AIM = ["ax", "ay", "az"], MID = ["mx", "my", "mz"], SWING = [["back", "vb", 300, 21], ["rise", "vr", 210, 17], ["tip", "vt", 260, 20]];
// It starts softly and comes to rest softly, and may be sent somewhere else on its way: o[k] goes to where it shall be, w: how fast.
export function glide(o, k, to, w, dt) {
  const s = (o.speed ??= {}), d = o[k] - to, v = s[k] || 0, a = v + w * d, e = exp(-w * dt);
  o[k] = to + (d + a * dt) * e;
  s[k] = (v - w * a * dt) * e;
}

// g: { R, scene: the yard, mild }. air(R): another surrounding for the steel, if somebody has made one for his metals.
export function createStage(g, air = null) {
  const { R } = g, scene = new T.Scene(), cam = new T.PerspectiveCamera(FOV, 2, 0.4, 40), junk = [], keep = (v) => (junk.push(v), v);

  // ---------- light ----------
  // The same kinds of light as in the yard, and as many of them: with others the renderer would have to build all its programs anew.
  const key = new T.DirectionalLight(0xfff0dc, 1), sky = new T.HemisphereLight(0xbfd2d8, 0x3a2c20, 0.3);
  let many = 0;
  g.scene?.traverseVisible((o) => { if (o.isPointLight) many++; });
  const lamps = Array.from({ length: max(2, many) }, () => { const l = new T.PointLight(0xffffff, 0, 6, 1.6); scene.add(l); return l; });
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.bias = -0.0004; key.shadow.normalBias = 0.012;
  Object.assign(key.shadow.camera, { left: -3.6, right: 3.6, top: 2.4, bottom: -2.4, near: 2, far: 13 });
  key.position.set(-3.1, 5.4, 4.3);
  scene.fog = new T.Fog(0, 60, 90);
  scene.environment = air?.(R) || studio(R);
  scene.add(key, key.target, sky);
  // near: a lamp at the place he looks at. gleam: one that runs along the steel once. level: how bright everything is, and how bright it shall be.
  // light: how bright the lamp, the air, the room that steel reflects and the lamp at a place are, and how much of them stays when everything steps back.
  const [near, gleam] = lamps, level = { all: 0, dark: 0, goal: 1, step: 0 }, light = { key: 2.2, sky: 0.55, room: 1.15, near: 7.5, stay: 0.5 };
  // The darker a gun is painted the more light it gets, as a photographer would do it. gain: so many times as much.
  const open = { gain: 1, goal: 1 };
  let run = 0, blaze = 0;

  // ---------- behind it and around it ----------
  const flat = (map, hue, opacity, more) => keep(new T.MeshBasicMaterial({ map: keep(map), color: hue, transparent: true, opacity, depthWrite: false, fog: false, toneMapped: false, dithering: true, ...more })), glows = { blending: T.AdditiveBlending };
  const sheet = (w, h, mat, x, y, z, order) => { const m = new T.Mesh(keep(new T.PlaneGeometry(w, h)), mat); m.position.set(x, y, z); m.renderOrder = order; m.frustumCulled = false; scene.add(m); return m; };
  const wall = sheet(22, 12.4, flat(far(), 0xffffff, 1, { transparent: false }), 0, 0.2, -7, -10), smoke = fumes();
  const beam = sheet(5.4, 7.4, flat(shaft(), 0xffdcb0, 0.15, glows), -1.5, 1.25, -1.9, -8);
  beam.rotation.z = 0.5;
  const haze = [sheet(9, 6, flat(smoke, 0x9fb8b4, 0.1, glows), 0.8, -0.5, -3.2, -9), sheet(7, 4.4, flat(smoke, 0xb9a88e, 0.05, glows), -1.4, -0.6, 1.5, 20)];
  const floor = sheet(8.6, 1.15, flat(pool(), 0xaac4be, 0.09, glows), 0, -1.72, -1, -7);
  // Dust that always hangs there, and what flies when something clicks in or goes off. Steam and the smoke of a shot are the other kind.
  const sparkle = motes(150, true), cloud = motes(36, false), air0 = Array.from({ length: 54 }, () => sparkle.add({ x: rnd(-3.8, 3.8), y: rnd(-1.9, 1.9), z: rnd(-2.4, 1.6), vx: rnd(-0.03, 0.05), vy: rnd(-0.02, 0.03), life: 1e9, s: rnd(0.006, 0.02), r: 1, g: 0.93, b: 0.8, a: rnd(0.05, 0.26) }));
  for (const q of sparkle.all.slice(54)) q.life = 0;
  scene.add(sparkle.m, cloud.m);

  // ---------- the gun ----------
  // sit turns with his finger around the middle of the gun, hold is thrown by a shot or a click, and in gun it lies as it is drawn: [across, along, down].
  const sit = new T.Group(), hold = new T.Group(), gun = new T.Group(), right = V(1, 0, 0), up = V(0, 1, 0), back = V(0, 0, 1);
  const base = new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(back.clone().negate(), right, up.clone().negate())), q1 = new T.Quaternion(), v = V(), v2 = V(), ray = new T.Raycaster(), plane = new T.Plane();
  scene.add(sit);
  sit.add(hold);
  hold.add(gun);
  // Thrown: along its barrel, up with its mouth, over on its side. It always swings back.
  const jolt = { back: 0, rise: 0, tip: 0, vb: 0, vr: 0, vt: 0 };
  let quake = 0;

  // ---------- his eye ----------
  // f: how much it looks at a place of the gun (aim) instead of at its middle (mid). near: his two fingers. All of it in the gun's own measure.
  const eye = { yaw: REST.yaw - 0.9, roll: 0.3, zoom: 0.9, f: 0, ax: 0, ay: 0, az: 0, mx: 0, my: 0, mz: 0, near: 1, px: 0, py: 0, size: 1, w: 0, p: 0 };
  // rest: how this one hangs as long as nobody touches it.
  let rest = REST, to = { yaw: REST.yaw, roll: REST.roll, zoom: 1, at: null, pace: 4 }, mid = [0, 0, 0], size = 1, scale = 1, W = 1, H = 1, f = 1, box = { l: 0, t: 0, w: WIDE, h: HIGH }, cx = 0, cy = 0, far0 = 8, clock = 0, held = false;
  const turnTo = (yaw) => yaw + round((eye.yaw - yaw) / (2 * P)) * 2 * P;
  // It glides there by itself. at: a place of the gun, [across, along, down]. lift: so many points higher on the glass than the middle.
  function look({ yaw = rest.yaw, roll = rest.roll, zoom = 1, at = null, lift = 0 } = {}, pace = 13) {
    to = { yaw: turnTo(yaw), roll, zoom, at, lift, pace };
    eye.w = eye.p = 0;
    if (at && eye.f < 0.06) { [eye.ax, eye.ay, eye.az] = at; for (const k of AIM) if (eye.speed) eye.speed[k] = 0; }
  }
  // at: the middle around which it turns, in its own measure, [across, along, down]. points: for one of its units. now: without gliding there.
  function frame(at, points, now = false) {
    mid = at;
    size = points / UNIT;
    if (now) { scale = size; [eye.mx, eye.my, eye.mz] = mid; eye.size = 1; eye.speed = {}; }
  }
  // How a gun hangs from now on, and how that turns it: whoever wants to know what one sees of it asks with that.
  const hang = (h) => { rest = { yaw: REST.yaw, roll: REST.roll, ...h }; return new T.Quaternion().setFromAxisAngle(right, rest.roll).multiply(q1.setFromAxisAngle(up, rest.yaw)).multiply(base); };
  function fit() {
    const css = getComputedStyle(document.documentElement), pad = (name) => parseFloat(css.getPropertyValue(name)) || 0;
    W = innerWidth; H = innerHeight;
    const l = pad("--sl"), r = W - pad("--sr"), t = pad("--st"), b = H - pad("--sb") * 0.6;
    f = min((b - t) / HIGH, (r - l) / WIDE) || 1;
    box = { l, t, w: (r - l) / f, h: (b - t) / f };
    cx = l + ((FREE.left + box.w - FREE.right) / 2) * f;
    cy = t + ((FREE.top + box.h - FREE.low) / 2 - 6) * f;
    R.setPixelRatio(min(g.mild?.() ? 1.25 : 2.25, window.devicePixelRatio || 1));
    R.setSize(W, H);
    cam.aspect = W / H;
    cam.setViewOffset(W, H, W / 2 - cx, H / 2 - cy, W, H);
    far0 = H / f / UNIT / (2 * tan((FOV * P) / 360));
    // Points of light are as large as the glass wants them.
    const dot = (H * (R.getPixelRatio?.() || 1)) / (2 * tan((FOV * P) / 360));
    for (const m of [sparkle.m, cloud.m]) m.material.uniforms.high.value = dot * 2;
    place();
  }
  // Where his eye stands just now.
  function place() {
    sit.quaternion.setFromAxisAngle(right, eye.roll).multiply(q1.setFromAxisAngle(up, eye.yaw)).multiply(base);
    hold.position.set(0, -jolt.back, 0);
    hold.rotation.set(-jolt.rise, jolt.tip, 0);
    gun.scale.setScalar(scale);
    gun.position.set(-eye.mx, -eye.my, -eye.mz).multiplyScalar(scale);
    sit.updateMatrixWorld(true);
    v.set(eye.ax - eye.mx, eye.ay - eye.my, eye.az - eye.mz).multiplyScalar(scale * eye.f).applyQuaternion(sit.quaternion);
    const zoom = eye.zoom * eye.size * eye.near, d = far0 / zoom;
    // Never through the muzzle that looks at him.
    const reach = scale * abs(sin(eye.yaw)) * 0.62 * (1 - eye.f);
    cam.position.set(v.x - eye.px, v.y - eye.py - ((to.lift || 0) * eye.f) / UNIT / zoom, v.z + max(d, reach + 1.2));
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
  }

  return {
    R, scene, cam, sit, hold, gun, lamps, sparkle, cloud, eye, light, right, up, back,
    get f() { return f; }, get box() { return box; }, get W() { return W; }, get H() { return H; }, get scale() { return scale; }, get middle() { return [cx, cy]; }, get size() { return W + "x" + H; },
    // A point of the safe glass, in points, as one of the glass.
    spot(x, y, out = [0, 0]) { out[0] = box.l + x * f; out[1] = box.t + y * f; return out; },
    fit, look, frame, hang, get rest() { return rest; },
    // His finger has it: dx, dy on the glass, in so many seconds.
    turn(dx, dy, sec) {
      const a = (dx / f) * 0.0098, b = (dy / f) * 0.0098;
      eye.yaw += a; eye.roll = clamp(eye.roll + b, -LEAN, LEAN);
      eye.w = clamp(eye.w * 0.5 + (a / sec) * 0.5, -8, 8); eye.p = clamp(eye.p * 0.5 + (b / sec) * 0.5, -6, 6);
      held = true; to.loose = true;
    },
    // Two fingers: so many times closer, and along with them.
    pinch(k, dx, dy) { const z = eye.near; eye.near = clamp(z * k, 0.8, 3.2); const s = 1 / (UNIT * f * eye.zoom * eye.size * eye.near); eye.px = clamp(eye.px + dx * s, -2.2, 2.2); eye.py = clamp(eye.py - dy * s, -1.2, 1.2); held = true; to.loose = true; },
    grab() { eye.w = eye.p = 0; held = true; to.loose = true; },
    let(still = false) { held = false; if (still) eye.w = eye.p = 0; },
    spin(w) { eye.w = w; held = false; to.loose = true; },
    get loose() { return !!to.loose; },
    // dark: how far everything steps back around the place he looks at.
    mood(all, dark = 0) { level.goal = all; level.step = dark; },
    // lum: how bright the gun is painted, from 0 to 1. now: at once.
    expose(lum, now = false) { open.goal = clamp((0.28 / max(0.004, lum)) ** 0.48, 0.9, 2.2); if (now) open.gain = open.goal; },
    // The lamp runs along the gun once.
    gleam(sec = 0.75) { run = sec; gleam.userData.all = sec; },
    // A flash at this point of the world: it lights the gun and the haze for a blink.
    blaze(p, k) { near.userData.at = p.clone(); blaze = k; },
    kick(b, r = 0, t = 0) { jolt.vb += b; jolt.vr += r; jolt.vt += t; },
    shake(k) { if (!g.s?.steady) quake = max(quake, k); },
    punch(k) { if (!g.s?.steady) (eye.speed ??= {}).zoom = (eye.speed.zoom || 0) + k; },
    // A point of the world on the glass, and a point of the glass in the plane that goes through p and looks at him.
    glass(p, out = [0, 0]) { v2.copy(p).project(cam); out[0] = ((v2.x + 1) * W) / 2; out[1] = ((1 - v2.y) * H) / 2; return out; },
    ray(x, y) { ray.setFromCamera({ x: (x / W) * 2 - 1, y: 1 - (y / H) * 2 }, cam); return ray; },
    under(x, y, p, out = V()) { plane.setFromNormalAndCoplanarPoint(back, p); this.ray(x, y); return ray.ray.intersectPlane(plane, out) || out.copy(p); },
    sparks(p, n, { far = 0.7, hue = [1, 0.5, 0.12], size: big = 0.05, fall = 2.6, way = null } = {}) { for (let i = 0; i < n; i++) { const a = rnd(0, 2 * P), r = rnd(0.25, 1) * far; sparkle.add({ x: p.x, y: p.y, z: p.z + 0.03, vx: cos(a) * r + (way?.x || 0), vy: sin(a) * r + 0.2 * far + (way?.y || 0), vz: rnd(0, 0.5) * far + (way?.z || 0), life: rnd(0.16, 0.5), s: rnd(0.4, 1) * big, r: hue[0], g: hue[1], b: hue[2], a: 1, fall, drag: 1.6 }); } },
    puff(p, n, { way = null, big = 0.1, grow = 0.5, a = 0.16, life = 1, hue = 0.78 } = {}) { for (let i = 0; i < n; i++) cloud.add({ x: p.x + rnd(-0.02, 0.02), y: p.y + rnd(-0.02, 0.02), z: p.z, vx: (way?.x || 0) * rnd(0.4, 1) + rnd(-0.1, 0.1), vy: (way?.y || 0) * rnd(0.4, 1) + rnd(0.02, 0.2), vz: (way?.z || 0) * rnd(0.4, 1), life: rnd(0.6, 1) * life, s: big * rnd(0.7, 1.2), grow, a: a * rnd(0.6, 1), r: hue, g: hue, b: hue * 0.98, drag: 2.2, fall: -0.1 }); },
    // One step of the clock. calm: how much it breathes by itself.
    step(dt, calm = 1) {
      clock += dt;
      if (!to.loose) {
        for (const k of TURN) glide(eye, k, to[k], to.pace, dt);
        glide(eye, "near", 1, to.pace, dt); glide(eye, "px", 0, to.pace, dt); glide(eye, "py", 0, to.pace, dt);
      } else {
        if (!held) { eye.yaw += eye.w * dt; eye.roll = clamp(eye.roll + eye.p * dt, -LEAN, LEAN); eye.w *= exp(-dt * 2.1); eye.p *= exp(-dt * 3.2); }
        glide(eye, "zoom", to.zoom, 13, dt);
      }
      glide(eye, "f", to.at ? 1 : 0, to.pace, dt);
      for (let i = 0; i < 3; i++) { if (to.at) glide(eye, AIM[i], to.at[i], to.pace, dt); glide(eye, MID[i], mid[i], 6, dt); }
      glide(eye, "size", size / scale, 6, dt);
      const little = min(dt, 0.033);
      for (const [a, b, k, d] of SWING) { jolt[b] += (-k * jolt[a] - d * jolt[b]) * little; jolt[a] += jolt[b] * little; }
      // It is alive, but hardly: it breathes.
      const { yaw, roll } = eye;
      eye.yaw += 0.022 * calm * sin(clock * 0.55); eye.roll += 0.012 * calm * sin(clock * 0.8 + 1);
      place();
      eye.yaw = yaw; eye.roll = roll;
      sit.position.y = 0.012 * calm * sin(clock * 1.1);
      // ---------- light ----------
      level.all += (level.goal - level.all) * (1 - exp(-dt * 4.5)); level.dark += (level.step - level.dark) * (1 - exp(-dt * 9));
      open.gain += (open.goal - open.gain) * (1 - exp(-dt * 5));
      const k = level.all * open.gain, all = level.all, d = 1 - (1 - light.stay) * level.dark;
      key.intensity = light.key * k * d; sky.intensity = light.sky * k * d;
      if ("environmentIntensity" in scene) scene.environmentIntensity = light.room * k * d;
      wall.material.color.setScalar((0.3 + 0.7 * all) * (1 - 0.66 * level.dark));
      beam.material.opacity = 0.15 * all * (1 - 0.5 * level.dark) * (1 + 0.07 * sin(clock * 0.7));
      floor.material.opacity = 0.09 * all * (1 - 0.7 * level.dark);
      haze[0].position.x = 0.8 + 0.5 * sin(clock * 0.06); haze[0].rotation.z = clock * 0.012; haze[1].position.x = -1.4 + 0.6 * sin(clock * 0.05 + 2); haze[1].rotation.z = -clock * 0.016;
      // The lamp at the place, or the flash of a shot.
      blaze = max(0, blaze - dt * 16 * max(1, blaze));
      if (blaze > 0.02) { near.position.copy(near.userData.at); near.color.setHex(0xffc27a); near.intensity = 9 * blaze; near.distance = 7; }
      else { near.color.setHex(0xfff2e2); near.distance = 4; near.intensity = light.near * level.dark * all * Math.sqrt(open.gain); v.set(eye.ax - eye.mx, eye.ay - eye.my, eye.az - eye.mz).multiplyScalar(scale).applyQuaternion(sit.quaternion); near.position.set(v.x - 0.3, v.y + 0.5, v.z + 1.5); }
      haze[0].material.opacity = 0.1 * all + 0.16 * blaze; haze[1].material.opacity = 0.05 * all * (1 - level.dark) + 0.05 * blaze;
      if (run > 0) { run = max(0, run - dt); const u = 1 - run / gleam.userData.all; gleam.intensity = 3 * sin(u * P) * k; gleam.position.set(-3.2 + 6.4 * soft(u), 0.7, 1.1); } else gleam.intensity = 0;
      // Dust comes in again at the other side.
      for (const q of air0) { if (q.x > 4) q.x = -4; else if (q.x < -4) q.x = 4; if (q.y > 2.1) q.y = -2.1; else if (q.y < -2.1) q.y = 2.1; }
      sparkle.step(dt); cloud.step(dt);
      quake = max(0, quake - dt * 5.5);
    },
    paint() {
      const k = quake * quake * 0.05, x = rnd(-k, k), y = rnd(-k, k);
      cam.position.x += x; cam.position.y += y;
      cam.updateMatrixWorld();
      R.setClearColor(0x070b0b, 1);
      R.render(scene, cam);
      cam.position.x -= x; cam.position.y -= y;
      cam.updateMatrixWorld();
    },
    dispose() {
      sparkle.dispose(); cloud.dispose();
      scene.traverse((m) => { if (m.isMesh) m.geometry.dispose(); });
      for (const j of junk) j.dispose();
      key.dispose(); for (const l of lamps) l.dispose();
    },
    // How far it is from his eye to the middle of the stage, for whoever draws in its measure.
    far: () => hypot(cam.position.x, cam.position.y, cam.position.z),
  };
}
