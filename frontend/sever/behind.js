// The ride from outside: he sees himself on his bicycle or his motorcycle, from behind and a little from above. How he treads and leans into the bend,
// looks over his shoulder, shoots, binds his arm, and how he goes down with it and gets up again. The rules: chase.js and roads.js, the bodies of the
// others: chaseview.js, the camera: follow.js, what flies up from under his wheels: spray.js, the road around it: fog.js.
import * as T from "three";
import { createFollow } from "./follow.js";
import { reveal } from "./gearup.js";
import { hold } from "./grasp.js";
import { dispose, item } from "./models.js";
import { mount, moves, sit } from "./mounts.js";
import { jolt } from "./people3d.js";
import { createBits, createPuffs } from "./spray.js";

const P = Math.PI, { sin, cos, abs, min, max, sign, atan2, hypot, random } = Math, clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v), mix = (a, b, t) => a + (b - a) * t, ease = (t) => { const v = clamp(t); return v * v * (3 - 2 * v); };
// How far it leans over in the sharpest bend, and when somebody has pulled it nearly to the ground, in radians.
const BEND = { bike: 0.4, moto: 0.52 }, LEANS = 0.74;
const A = new T.Vector3(), B = new T.Vector3(), DOWN = new T.Vector3(0, -1, 0), FAR = new T.Vector3();

// The light of the motorcycle: it lies on the way before it, narrow at the lamp, wide and pale where it ends. strong: that of the searchlight.
function ray(strong) {
  const pts = [], uv = [], idx = [], ROWS = 9, COLS = 4, [near, wide, long] = strong ? [0.5, 6.4, 34] : [0.3, 3.4, 17], g = new T.BufferGeometry();
  for (let i = 0; i <= ROWS; i++) for (let j = 0; j <= COLS; j++) { const v = (i / ROWS) ** 1.5, u = (j / COLS) * 2 - 1; pts.push(u * (near + (wide - near) * v), 0, v * long); uv.push(u, v); if (i && j) { const k = i * (COLS + 1) + j; idx.push(k - COLS - 2, k - 1, k, k - COLS - 2, k, k - COLS - 1); } }
  g.setAttribute("position", new T.Float32BufferAttribute(pts, 3)); g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  const m = new T.Mesh(g, new T.ShaderMaterial({
    transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { glow: { value: 1 }, hue: { value: new T.Color(0xffdfa4) } },
    vertexShader: "varying vec2 vU; void main() { vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
    fragmentShader: "uniform float glow; uniform vec3 hue; varying vec2 vU; void main() { float e = 1. - vU.x * vU.x; gl_FragColor = vec4(hue * glow * e * e * pow(1. - vU.y, 1.5) * smoothstep(0., .05, vU.y), 1.); }",
  }));
  m.renderOrder = 2; m.frustumCulled = false;
  return m;
}

// figure: makes the hero in his own clothes, with his weapons on him. grade: the box of the bicycle, kit: what hangs on the motorcycle, gun: what he shoots
// with, soft: the picture of a puff. dirt: the colour of the way, wet: how deep its ruts are.
export function createBehind({ scene, soft, by, figure, grade = 0, kit = {}, gun = null, dirt = 0x9a8468, wet = 1, steady = false, mild = false }) {
  const moto = by === "moto", eye = createFollow(by, steady), all = new T.Group(), m = mount(moto ? "moto" : "bike", grade, kit), r = figure(), bits = createBits(scene), puffs = createPuffs(scene, soft, mild ? 40 : 72);
  if (m.stand) m.stand.visible = false;
  r.fists?.(true, true);
  r.g.rotation.order = "YXZ";
  all.add(m.g, r.g);
  all.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = false; o.frustumCulled = false; } });
  all.rotation.order = "YXZ";
  scene.add(all);
  // The shadow below both of them.
  const shade = new T.Mesh(new T.PlaneGeometry(1, 1).rotateX(-P / 2), new T.MeshBasicMaterial({ color: 0x0c0a08, transparent: true, opacity: 0.62, depthWrite: false, map: soft }));
  shade.renderOrder = 1;
  scene.add(shade);
  // With the searchlight the light is wide and goes far, and at the lamp itself there is a star.
  const light = moto ? ray(!!kit.lamp) : null, star = light && new T.Sprite(new T.SpriteMaterial({ map: soft, color: 0xffe6b8, transparent: true, opacity: 0.9, depthWrite: false, fog: false, blending: T.AdditiveBlending }));
  if (light) { light.position.set(0, 0.06, m.lamp[2] + 0.2); star.position.fromArray(m.lamp); star.scale.setScalar(kit.lamp ? 0.8 : 0.45); all.add(light); m.g.add(star); }
  // What he shoots with lies in his right hand as soon as there is somebody to shoot at.
  const fist = new T.Group(), muzzle = new T.Object3D(), flash = new T.Sprite(new T.SpriteMaterial({ map: soft, color: 0xffd890, transparent: true, opacity: 0, depthWrite: false, fog: false, blending: T.AdditiveBlending }));
  fist.position.set(0, -0.03, 0.03); fist.visible = false;
  r.arms[0].hand.add(fist);
  if (gun) { const q = item(gun).mesh(fist); q.rotation.x = P; muzzle.position.set(0, -new T.Box3().setFromObject(q, true).max.y, 0.02); fist.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = false; }); }
  fist.add(muzzle);
  flash.scale.setScalar(0.9); flash.visible = false; flash.renderOrder = 7;
  scene.add(flash);

  // What is behind his seat: the edge of the box, or of the blanket on the bags. And where somebody would sit there.
  const RACK = moto ? [0.36, 0.95, -0.7] : grade ? [0.36, 1.42, -0.52] : [0.28, 1.18, -0.5], SEAT = moto ? [1, -0.72] : [1.2, -0.7];
  let far = 0, pedal = 0, turn = 0, lean = 0, swing = 0, yaw = 0, look = 0, fear = 0, haste = 0, aim = 0, mark = null, kick = 0, drawn = null, revs = 0, dust = 0, hop = 0, high = false, peek = 0;
  // Who is the one he looks at? Whoever has got hold of him, then whoever runs beside him, then the nearest of those who come from behind, and at that one only now and then.
  function watch(run, dt) {
    const c = run.chase;
    let best = null, least = 9, to = 0;
    if (c) for (const f of run.near) {
      if (f.state === "down" || f.state === "past") continue;
      const d = f.do === "hang" ? 0 : f.do === "reach" ? 1 : f === c.turn ? 2 : f.do === "chase" ? 3 + hypot(f.x - run.x, f.z - run.m) * 0.5 : 99;
      if (d < least) { least = d; best = f; }
    }
    peek = best ? (peek + dt) % 2.3 : 0;
    if (best && (least < 2 || peek < 0.75)) to = clamp(atan2(best.x - run.x, best.z - run.m + (best.do === "hang" ? 0.5 : 0)), -1.9, 1.9);
    look += (to - look) * min(1, dt * 9);
    return best;
  }
  // ---------- on it ----------
  function ride(run, dt, clock) {
    const { feel, chase: c } = run, on = run.state === "run" ? 1 : 0, pace = run.pace ?? 1, v = feel.speed * pace * on, way = clamp(run.vx / feel.strafe, -1.2, 1.2), hang = c ? c.hang[-1] || c.hang[1] : null, two = c && c.hang[-1] && c.hang[1], tilt = c?.tilt || 0, hot = run.trim?.boost > 0;
    watch(run, dt);
    // Whoever hangs there tears at it: it wobbles, the more the longer he pulls, and with one on every side it is thrown to and fro.
    const tug = hang || c?.seat ? 1 : 0, wild = tug * (two ? 0.1 : 0.025 + 0.085 * abs(tilt)), wob = (sin(clock * 7.1) + 0.5 * sin(clock * 11.3 + 1)) * wild;
    // It has weight: it comes over a little late, and a little too far.
    const h = min(dt, 0.05);
    swing += ((way * BEND[by] + tilt * LEANS + wob - lean) * 95 - swing * 13) * h;
    lean += swing * h;
    yaw = mix(yaw, way * 0.3, min(1, dt * 9));
    turn = mix(turn, -way * 0.3 + wob * 1.6, min(1, dt * 11));
    let n = 0;
    if (c) for (const f of run.near) if (["come", "chase", "reach", "hang", "ride"].includes(f.do) && f.state !== "down") n++;
    fear += (min(1, n / 3) - fear) * min(1, dt * 2.5);
    // With them behind him he stands on the pedals.
    haste += ((m.crank && n && !run.cure && !hang && pace > 0.7 ? 1 : 0) - haste) * min(1, dt * 3);
    far += v * dt; pedal += v * dt * 0.62;
    const tread = m.crank ? sin(pedal) : 0, rough = (sin(far * 1.7) * 0.5 + sin(far * 3.1 + 1) * 0.5) * 0.014 * pace + (moto ? sin(clock * 190) * 0.0025 : 0);
    hop = max(0, hop - dt / (high ? 0.5 : 0.55));
    const air = hop > 0 && !high ? sin((1 - hop) * P) * 0.34 : 0, dive = hop > 0 ? (high ? sin((1 - hop) * P) * 0.3 : -cos((1 - hop) * P) * 0.26 * sin((1 - hop) * P) ** 0.5) : 0;
    all.rotation.set(0, P - yaw, 0);
    m.g.position.y = rough + air; m.g.rotation.set(dive, 0, lean - haste * tread * 0.09);
    r.g.position.set(0, rough * 0.6 + air * 1.15, m.seat[2]); r.g.rotation.set(dive * 0.5, 0, lean);
    moves(m, far, turn, pedal);
    const s = hang && !two ? sign(hang.side) : 0, twist = -s * (0.22 + 0.25 * abs(tilt));
    sit(r, m, 1, pedal, { hurry: 0.55 + 0.35 * fear + (hot ? 0.9 : 0), look: clamp(-look, -1.25, 1.25), sway: m.crank ? tread * (0.5 + haste * 0.8) : 0, stand: haste, tip: -tilt * 0.34 + way * (moto ? 0.16 : 0.05), twist: twist - clamp(look, -0.6, 0.6) * 0.4, free: aim > 0.3 ? 0 : -1 });
    if (r.load) jolt(r, m.crank ? pedal : far * 1.1, pace * 0.8);
    // An engine turns faster with every gear, and drops back when he shifts up.
    const gear = pace < 0.34 ? 0 : pace < 0.68 ? 1 : 2;
    if (moto) revs += ((run.off ? 0.12 : [0.35 + pace * 1.7, 0.3 + (pace - 0.34) * 1.6, 0.45 + (pace - 0.68) * 0.9][gear]) - revs) * min(1, dt * 7);
    return v;
  }
  // His right arm goes out to whoever he aims at, straight, and the gun lies along it.
  function shoots(run, dt) {
    const busy = run.cure || run.off || run.state !== "run", want = gun && mark && !busy ? 1 : 0;
    kick = max(0, kick - dt * 5);
    aim += (want - aim) * min(1, dt * (want ? 13 : 7));
    if (aim < 0.01) aim = 0;
    const now = aim > 0.4 ? gun : "";
    if (now !== drawn) { drawn = now; fist.visible = !!now; reveal(r, now, false); }
    if (!aim) return;
    all.updateMatrixWorld(true);
    const arm = r.arms[0], at = mark || null;
    arm.up.getWorldPosition(A);
    if (at) FAR.set(at.x, 1.25 + kick * hypot(at.x - run.x, at.z - run.m) * 0.16, -at.z);
    B.copy(FAR).sub(A).normalize().multiplyScalar(0.58).add(A);
    hold(arm, B, DOWN, aim);
    arm.hand.rotation.set(arm.hand.rotation.x * (1 - aim), arm.hand.rotation.y * (1 - aim), arm.hand.rotation.z * (1 - aim));
  }
  // Dust behind the wheel, water and mud out of the ruts.
  function throws(run, dt, v) {
    const z = -run.m, side = sign(run.vx) || 1;
    if (v < 1) return;
    dust -= dt * (v / 11);
    const rut = abs(abs(run.x) - 1.02) < 0.42 && wet > 0.3;
    if (dust > 0) return;
    dust = rut ? 0.045 : moto ? 0.06 : 0.1;
    const bx = run.x - sin(yaw) * 0.5, bz = z + 0.72;
    if (rut && random() < wet) {
      for (let i = 0; i < 3; i++) { const q = random() < 0.5 ? -1 : 1; puffs.add(bx + q * 0.08, 0.06, bz - random() * 0.9, q * (0.8 + random() * 1.4), 1.3 + random() * 1.5, -v * (0.45 + random() * 0.3), 0.07 + random() * 0.07, 0.25, random() < 0.4 ? 0xdfe3dc : 0x8d8878, 0.85, 0.42, 7.5); }
      puffs.add(bx, 0.16, bz, (random() - 0.5) * 0.8, 0.5, -v * 0.3, 0.4, 1.6, 0xcfd0c6, 0.3, 0.45);
    } else {
      const hard = abs(run.vx) / run.feel.strafe;
      puffs.add(bx - side * 0.1, 0.1, bz + random() * 0.3, -side * hard * 1.6 + (random() - 0.5) * 0.5, 0.35 + random() * 0.4, -v * 0.24, 0.34, 1.5 + hard, dirt, 0.2 + 0.22 * hard, 0.75);
    }
  }
  return {
    all, m, r, bits, puffs,
    get lean() { return lean; }, get yaw() { return yaw; }, get revs() { return revs; },
    // Where something of him is in the world: his shoulder, his backpack or what is behind his seat, each on the side s, his chest, or the place behind him.
    spot(k, s, o) {
      if (k === "shoulder") { r.arms[s > 0 ? 0 : 1].up.getWorldPosition(o); o.y += 0.05; return o; }
      if (k === "pack") return o.set(-s * 0.14, 0.36, -0.2).applyMatrix4(r.torso.matrixWorld);
      if (k === "chest") return o.set(0, 0.3, 0.05).applyMatrix4(r.torso.matrixWorld);
      return (k === "rack" ? o.set(-s * RACK[0], RACK[1], RACK[2]) : o.set(0, SEAT[0], SEAT[1])).applyMatrix4(m.g.matrixWorld);
    },
    // Somebody tears at it.
    jerk() { swing += (random() < 0.5 ? -1 : 1) * 2.2; },
    // f: whoever he could hit right now, or nobody.
    aim(f) { mark = f; },
    // A shot goes off. Where its flash and its streak begin.
    shot(f, out) { kick = 1; mark = f; aim = max(aim, 0.75); all.updateMatrixWorld(true); return muzzle.getWorldPosition(out); },
    disarm() { gun = null; },
    // He has run into something: over a low thing he hops, a high one stops him.
    trip(tall) { hop = 1; high = tall; for (let i = 0; i < 5; i++) puffs.add(all.position.x + (random() - 0.5), 0.15, all.position.z - 0.4, (random() - 0.5) * 2, 0.8 + random(), -3, 0.5, 2, dirt, 0.5, 0.8); },
    move(run, dt, cam, z, clock, shake) {
      const { x } = run, v = ride(run, dt, clock), way = clamp(run.vx / run.feel.strafe, -1, 1);
      all.position.set(x, 0, z);
      shoots(run, dt);
      throws(run, dt, v);
      shade.position.set(x + sin(lean) * 0.55, 0.035, z + 0.05); shade.rotation.y = -yaw; shade.scale.set(1.9 + abs(lean) * 1.2, 1, moto ? 4.2 : 3.7);
      if (light) { light.rotation.y = turn * 0.7; light.material.uniforms.glow.value = (kit.lamp ? 0.85 : 0.5) + sin(clock * 27) * 0.02; }
      puffs.move(dt); bits.move(dt);
      eye.move(cam, { x, z, sway: way, shake, rush: run.trim?.boost > 0 ? 1 : 0, lean }, dt, clock);
      // Whoever holds on to him wants to know where he is.
      all.updateMatrixWorld(true);
      flash.visible = kick > 0.72;
      if (flash.visible) flash.position.setFromMatrixPosition(muzzle.matrixWorld);
    },
    size(h) { puffs.size(h); },
    clear() { bits.clear(); puffs.clear(); dispose(all); shade.geometry.dispose(); shade.material.dispose(); flash.material.dispose(); light?.material.dispose(); star?.material.dispose(); },
  };
}
