// The ride as he sees it: how they stand in the fog, turn round, run beside him, hang on his handlebar and fly off it, his own elbow, the mirror in
// which he sees them coming, and how the whole picture leans over until it lies there. What happens is said by chase.js, here it only gets a body.
// fog.js makes the road around it, mob.js lends the bodies.
import * as T from "three";
import { Batch } from "./batch.js";
import { stance } from "./brood.js";
import { HOLD, LEAP } from "./chase.js";
import { beast, infected } from "./models.js";

const P = Math.PI, { sin, cos, abs, min, max, sign, atan2, acos, hypot, exp, random } = Math, clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v), mix = (a, b, t) => a + (b - a) * t, ease = (t) => { const v = clamp(t); return v * v * (3 - 2 * v); };
const EYE = 1.65, SIDES = [-1, 1];
// Only the mirror sees what is behind him: it has a layer of its own, and whoever is there costs the large picture nothing.
const BEHIND = 2, FRONT = 1, BACK = 1 << BEHIND;
// How far the picture leans over when the bicycle lies on its side, in radians.
const LEANS = 0.66;
const A = new T.Vector3(), B = new T.Vector3(), C = new T.Vector3(), D = new T.Vector3(), Q = new T.Quaternion(), M = new T.Matrix4(), N = new T.Matrix4(), EU = new T.Euler(), HUE = new T.Color(), ONE = new T.Vector3(1, 1, 1);

// ---------- how they hold themselves ----------
// The ten joints that count: body, head, and both halves of arms and legs. What a pose wants is written down here, and the body follows softly.
const TORSO = 0, HEAD = 1, UP0 = 2, LOW0 = 3, UP1 = 4, LOW1 = 5, THIGH0 = 6, SHIN0 = 7, THIGH1 = 8, SHIN1 = 9, want = new Float32Array(30);
const J = (i, x, y = 0, z = 0) => { want[i * 3] = x; want[i * 3 + 1] = y; want[i * 3 + 2] = z; };
const jointsOf = (r) => [r.torso, r.head, r.arms[0].up, r.arms[0].low, r.arms[1].up, r.arms[1].low, r.legs[0].up, r.legs[0].low, r.legs[1].up, r.legs[1].low];
function follow(b, k) { b.j ||= jointsOf(b.r); b.j.forEach((o, i) => { const q = o.rotation, n = i * 3; o.rotation.set(q.x + (want[n] - q.x) * k, q.y + (want[n + 1] - q.y) * k, q.z + (want[n + 2] - q.z) * k); }); }
// A hand that holds something: shoulder and elbow follow from where it is. at: in the world, out: to which side the elbow points, in the same.
function hold(arm, at, out, k) {
  const { up, low, hand } = arm, body = up.parent, l1 = abs(low.position.y) || 0.27, l2 = (abs(hand.position.y) || 0.27) + 0.045;
  N.copy(body.matrixWorld).invert();
  A.copy(at).applyMatrix4(N).sub(up.position);
  const far = clamp(A.length(), 0.14, l1 + l2 - 0.004), a = acos(clamp((l1 * l1 + far * far - l2 * l2) / (2 * l1 * far), -1, 1)), e = P - acos(clamp((l1 * l1 + l2 * l2 - far * far) / (2 * l1 * l2), -1, 1));
  A.normalize();
  B.copy(out).transformDirection(N).addScaledVector(A, -B.dot(A)).normalize();
  // C: where the upper arm points, D: to which side the lower one bends.
  C.copy(A).multiplyScalar(cos(a)).addScaledVector(B, sin(a)).normalize();
  D.copy(A).addScaledVector(C, -A.dot(C)).normalize();
  C.negate();
  M.makeBasis(B.crossVectors(C, D).normalize(), C, D);
  up.quaternion.slerp(Q.setFromRotationMatrix(M), k);
  low.rotation.set(low.rotation.x + (-e - low.rotation.x) * k, 0, 0);
}

// ---------- his own arm ----------
// Where fist and elbow are, as he sees them, for the left arm: at the grip, drawn back, and out. Mirrored it is the right one.
const SHOULDER = [-0.25, -0.44, 0.14], REST = [[-0.4, -0.27, -0.52], [-0.3, -0.64, -0.1]], DRAW = [[-0.13, -0.3, -0.42], [-0.3, -0.42, -0.34]], OUT = [[-0.2, -0.2, -0.5], [-0.63, -0.02, -0.74]], WIDE = [[-0.22, -0.24, -0.48], [-0.78, -0.16, -0.62]];
function sleeve() {
  const b = new Batch(), cloth = 0x6a7458;
  b.at(0, 0);
  // From the elbow to the shoulder, one metre long: it is drawn out to what it has to be. A patch of leather where it hurts.
  b.rod("fabric", cloth, 0, 0, 0, 0, 0, 1, 0.07, 12, 0.092).ball("plain", 0x6a452f, 0, 0, 0.004, 0.083, 0.083, 0.066, 12, 8).rod("plain", 0x523628, 0, 0, 0.05, 0, 0, 0.066, 0.078, 12, 0.079);
  return b.mesh();
}

// ---------- what flies about ----------
// Teeth, drops, splinters and sparks: small boxes, all in one draw call, and none as long as nothing happens.
function createBits(scene, most = 54) {
  const m = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), new T.MeshBasicMaterial({ toneMapped: false }), most), list = [];
  m.frustumCulled = false; m.count = 0; m.visible = false; m.layers.enable(BEHIND);
  m.setColorAt(0, HUE.setHex(0xffffff));
  scene.add(m);
  return {
    add(x, y, z, vx, vy, vz, size, hex, long = 0.8, thin = 1) { if (list.length >= most) list.shift(); list.push({ x, y, z, vx, vy, vz, size, hex, t: 0, long, thin, a: random() * 6, v: 6 + random() * 9 }); },
    move(dt) {
      let n = 0;
      for (let i = list.length; i--; ) { const p = list[i]; if ((p.t += dt) > p.long) { list.splice(i, 1); continue; } p.vy -= 9.5 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.y < 0.03) { p.y = 0.03; p.vy *= -0.3; p.vx *= 0.5; p.vz *= 0.5; } }
      for (const p of list) { const s = p.size * min(1, (p.long - p.t) * 5); m.setMatrixAt(n, M.compose(A.set(p.x, p.y, p.z), Q.setFromEuler(EU.set(p.a + p.t * p.v, p.a * 2 + p.t * p.v * 0.7, 0)), B.set(s, s * p.thin, s))); m.setColorAt(n++, HUE.setHex(p.hex)); }
      m.count = n; m.visible = n > 0;
      if (n) m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true;
    },
    clear() { m.dispose(); },
  };
}

// ---------- what there is to see between two of them ----------
// Crows that sit on the way and fly up before his wheel, over his head and past his ears.
function createCrows(scene, n = 13) {
  const g = new T.BufferGeometry(), p = [], i = [];
  // A body like a small boat and two wings that are bent in the middle.
  for (const v of [[0, 0.02, -0.17], [0.045, 0.03, 0], [0, -0.03, 0.02], [-0.045, 0.03, 0], [0, 0.02, 0.2], [0.26, 0.1, 0.02], [0.24, 0.1, 0.12], [0.55, 0, 0.1], [-0.26, 0.1, 0.02], [-0.24, 0.1, 0.12], [-0.55, 0, 0.1]]) p.push(...v);
  i.push(0, 1, 2, 0, 2, 3, 4, 2, 1, 4, 3, 2, 0, 3, 1, 4, 1, 3, 1, 5, 6, 1, 6, 4, 5, 7, 6, 3, 9, 8, 3, 4, 9, 8, 9, 10);
  g.setAttribute("position", new T.Float32BufferAttribute(p, 3)); g.setIndex(i); g.computeVertexNormals();
  const m = new T.InstancedMesh(g, new T.MeshStandardMaterial({ color: 0x191b1e, roughness: 0.8, side: T.DoubleSide }), n), birds = Array.from({ length: n }, () => ({}));
  m.frustumCulled = false; m.visible = false;
  scene.add(m);
  let at = null, t = -1;
  return {
    // x and z of the world, and to which side they fly.
    sit(x, z, side) { at = { x, z, side }; t = -1; m.visible = true; birds.forEach((q) => Object.assign(q, { x: x + (random() - 0.5) * 4.4, z: z - random() * 7, v: -3 + random() * 7, out: side * (random() * 5 - 1.2), up: 1.9 + random() * 2.2, lag: random() * 0.5, a: random() * 6 })); },
    fly() { if (at && t < 0) { t = 0; return true; } return false; },
    get near() { return at; },
    move(dt, clock) {
      if (!at) return;
      if (t >= 0) t += dt;
      birds.forEach((q, k) => { const u = max(0, t - q.lag), on = u > 0, flap = on ? sin(clock * 21 + q.a) : -0.9, pick = on ? 0 : 0.35 * max(0, sin(clock * 2.3 + q.a * 3)); m.setMatrixAt(k, M.compose(A.set(q.x + q.out * u, 0.22 + q.up * u * (1 - 0.06 * u), q.z - q.v * u), Q.setFromEuler(EU.set(on ? 0.25 : pick, on ? atan2(-q.out, q.v || 0.1) : q.a, 0)), B.set(on ? 1.35 : 0.5, on ? flap * 1.5 : 1.1, 1.35))); });
      m.instanceMatrix.needsUpdate = true;
      if (t > 4.5) { at = null; m.visible = false; }
    },
    clear() { m.dispose(); },
  };
}

// ---------- wind ----------
// Thin streaks that fly past at the edges of the picture, the faster he is and the more of them are after him. In front of his eyes, so never in the middle.
function createWind(cam, n = 16) {
  const m = new T.InstancedMesh(new T.BoxGeometry(0.006, 0.006, 1), new T.MeshBasicMaterial({ color: 0xf3f6f2, transparent: true, opacity: 0, depthWrite: false, fog: false }), n), list = Array.from({ length: n }, (_, i) => ({ a: (i % 2 ? 0 : P) + (random() - 0.5) * 1.5, r: 1 + random() * 0.9, z: -random() * 9, v: 0.8 + random() * 0.6 }));
  m.frustumCulled = false; m.renderOrder = 5; m.visible = false;
  cam.add(m);
  return {
    move(dt, much, speed) {
      m.material.opacity = much * 0.34;
      m.visible = much > 0.03;
      if (!m.visible) return;
      list.forEach((q, i) => { q.z += speed * q.v * dt; if (q.z > 0) { q.z = -8 - random() * 3; q.a = (random() < 0.5 ? 0 : P) + (random() - 0.5) * 1.5; q.r = 1 + random() * 0.9; } m.setMatrixAt(i, M.compose(A.set(cos(q.a) * q.r * 1.5, sin(q.a) * q.r, q.z), Q.identity(), B.set(1, 1, 0.5 + speed * 0.07))); });
      m.instanceMatrix.needsUpdate = true;
    },
    clear() { m.dispose(); },
  };
}
// A sign over what he can press them against while somebody hangs on that side.
function createSign(scene) {
  const c = document.createElement("canvas"), x = c.getContext("2d");
  c.width = c.height = 64;
  x.lineCap = x.lineJoin = "round";
  for (const [w, hex] of [[20, "#2a1602"], [11, "#ffcf4a"]]) { x.lineWidth = w; x.strokeStyle = hex; for (const y of [12, 32]) { x.beginPath(); x.moveTo(14, y); x.lineTo(32, y + 16); x.lineTo(50, y); x.stroke(); } }
  const t = new T.CanvasTexture(c), s = new T.Sprite(new T.SpriteMaterial({ map: t, transparent: true, depthWrite: false, depthTest: false, fog: false, toneMapped: false }));
  t.colorSpace = T.SRGBColorSpace;
  s.visible = false; s.renderOrder = 6;
  scene.add(s);
  return {
    // Over the next high thing on that side that he can still reach.
    move(run, side, now) {
      const o = side && run.things.find((q) => q.high && !q.bumped && q.z > run.m + 1.5 && q.z < run.m + 34 && (q.x - run.x) * side > 0);
      s.visible = !!o;
      if (!o) return;
      const d = o.z - run.m, k = max(0.55, d * 0.05);
      s.position.set(o.x - sign(o.x) * 0.2, min(3, o.high) + k * (0.75 + 0.16 * sin(now * 9)), -o.z);
      s.scale.set(k, k, 1);
    },
    clear() { t.dispose(); s.material.dispose(); },
  };
}

// ---------- the mirror ----------
// Round, on a thin stalk. A second small camera looks back through it, at every other picture at most and only while there is something to see.
function createMirror(scene, glass, mild, fov = 54) {
  const size = 176, rt = new T.WebGLRenderTarget(size, size, { depthBuffer: true, samples: 0 }), eye = new T.PerspectiveCamera(fov, 1, 0.12, 60), disc = new T.CircleGeometry(glass.r, 30), uv = disc.attributes.uv;
  // Left is left in a mirror.
  for (let i = 0; i < uv.count; i++) uv.setX(i, 1 - uv.getX(i));
  const m = new T.Mesh(disc, new T.MeshBasicMaterial({ map: rt.texture, fog: false })), rim = new T.Mesh(new T.TorusGeometry(glass.r * 1.01, glass.r * 0.06, 8, 32), new T.MeshStandardMaterial({ color: 0xaab2b2, roughness: 0.4, metalness: 0.3 }));
  eye.layers.set(BEHIND);
  for (const o of [m, rim]) { o.position.set(glass.x, glass.y, glass.z); o.rotation.set(glass.lean || 0, glass.turn || 0, 0); o.frustumCulled = false; o.renderOrder = 7; glass.at.add(o); }
  let n = 0, aim = 0.07;
  return {
    mesh: m,
    // busy: somebody is there. At rest it keeps its last picture: an empty road in the fog looks the same for a long time.
    draw(R, scene, busy, gleam, fogHue) {
      if (!R.setRenderTarget || !R.getRenderTarget) return false;
      if (n++ > 1 && n % (busy ? (mild ? 3 : 2) : 24)) return false;
      const old = R.getRenderTarget(), was = gleam?.uniforms.size.value;
      m.getWorldPosition(A);
      eye.position.set(A.x, max(0.5, A.y + 0.05), A.z);
      // It looks back past his shoulder, a little downwards, and lies over with him.
      // Whoever sits right behind him fills it.
      aim += ((this.near ? 0.3 : 0.07) - aim) * 0.3;
      eye.rotation.set(-0.07, P - aim * sign(glass.x), this.roll || 0, "YXZ");
      if (gleam) gleam.uniforms.size.value = size * 2.2;
      R.setClearColor(fogHue, 1);
      R.setRenderTarget(rt);
      R.clear?.();
      R.render(scene, eye);
      R.setRenderTarget(old);
      if (gleam) gleam.uniforms.size.value = was;
      return true;
    },
    clear() { rt.dispose(); disc.dispose(); m.material.dispose(); rim.geometry.dispose(); rim.material.dispose(); },
  };
}

// ---------- all of it ----------
// hand: makes one of his hands, see fog.js. bike: what he sits on, handlebar.js or cockpit.js: glass says where its mirror is.
export function createRide({ scene, cam, feel, soft, hand, bike, gun = null, steady = false, mild = false, play = () => {} }) {
  const engine = !!feel.engine, bits = createBits(scene), mirror = createMirror(scene, bike.glass, mild), crows = createCrows(scene, mild ? 8 : 13), wind = createWind(cam, mild ? 9 : 16), post = createSign(scene);
  let mob = null, lastM = 0, lean = 0, hit = 0, hitAt = 1, jerk = 0, fear = 0, down = null, looks = false, clock = 0, watcher = null, wolves = null, rush = 0, pedal = 0;
  // His arms with the elbow: they are only there for a blow.
  const arms = Object.fromEntries(SIDES.map((s) => {
    const fist = hand(s > 0 ? gun : null), upper = sleeve(), all = new T.Group();
    if (s > 0) fist.scale.x = -1;
    all.add(fist, upper);
    all.traverse((o) => { if (o.isMesh) { o.frustumCulled = false; o.castShadow = o.receiveShadow = false; o.renderOrder = 6; } });
    all.visible = false;
    cam.add(all);
    return [s, { all, fist, upper, t: 9, long: 0.34, kind: "" }];
  }));
  const H = new T.Vector3(), E = new T.Vector3(), S = new T.Vector3(), key = (out, a, b, t, s) => out.set(mix(a[0], b[0], t) * -s, mix(a[1], b[1], t), mix(a[2], b[2], t));
  // k: 0 the fist, 1 the elbow. Drawn back, out, and home again: a blow into the air goes farther and takes longer to come back.
  function swing(s, dt) {
    const a = arms[s];
    a.t += dt;
    const on = a.t < a.long;
    a.all.visible = on && !down;
    if (!on) return false;
    const aim = a.kind === "early" ? WIDE : OUT, t0 = 0.035, t1 = 0.085, t2 = a.kind === "early" ? 0.14 : 0.16;
    for (const [v, k] of [[H, 0], [E, 1]]) { if (a.t < t0) key(v, REST[k], DRAW[k], ease(a.t / t0), s); else if (a.t < t1) key(v, DRAW[k], aim[k], ((a.t - t0) / (t1 - t0)) ** 1.6, s); else if (a.t < t2) key(v, aim[k], aim[k], 0, s); else key(v, aim[k], REST[k], ease((a.t - t2) / (a.long - t2)), s); }
    S.set(SHOULDER[0] * -s, SHOULDER[1], SHOULDER[2]);
    place(a.fist, H, E, s > 0 ? -1 : 1, H.distanceTo(E) / 0.5);
    place(a.upper, E, S, 1, E.distanceTo(S));
    return true;
  }
  // Its own z axis points from one place to the other, as long as the way between them.
  function place(o, from, to, flip, long) { o.position.copy(from); M.lookAt(to, from, C.set(0, 1, 0.2)); o.quaternion.setFromRotationMatrix(M); o.scale.set(flip, 1, long); }

  // ---------- the bodies ----------
  // Where something is that leans over with him. x, y, z: beside him, above the ground, before him.
  const beside = (out, run, x, y, z) => out.set(run.x + x * cos(lean) + y * sin(lean), y * cos(lean) - x * sin(lean), -run.m - z);
  const grips = { "-1": new T.Vector3(), 1: new T.Vector3() }, away = new T.Vector3();
  function put(b, run, dt, now) {
    const f = b.f, { r } = b, g = r.g, c = run.chase, dz = f.z - run.m, dx = run.x - f.x, did = f.do, n = f.n;
    layer(b, dz);
    // Whoever is dead falls as everybody does in the fog, only who was torn off at something has a picture of his own.
    if (f.state === "down" && did !== "smash") return false;
    b.idle += dt;
    // He lies there, and this one is over him.
    if (did === "pin" || run.held?.id === f.id || run.taken === f.id) { over(b, run, dt, now); return true; }
    const v = hypot(f.vx, f.vz), t = f.t, [L, R] = r.arms, near = f.side;
    let yaw = b.yaw, turn = 8, k = min(1, dt * 14), x = f.x, y = 0, z = -f.z, pitch = 0, roll = 0;
    r.hips.position.y = 0.92;
    if (f.look === "leaper" && b.look === "leaper" && ["perch", "aim", "pounce", "sprawl", "stand"].includes(did)) {
      const u = did === "aim" ? min(1, t / LEAP.sign) : did === "pounce" ? min(1, t / LEAP.air) : 0.5;
      b.yaw += clamp(atan2(sin(atan2(dx, max(0.5, dz)) - b.yaw), cos(atan2(dx, max(0.5, dz)) - b.yaw)), -dt * 9, dt * 9);
      stance("leaper", r, { do: { aim: "coil", pounce: "leap", sprawl: "lie" }[did] || "", u, idle: b.idle, phase: b.phase, move: 0 });
      g.position.set(x, did === "pounce" ? 1.25 * sin(P * min(1, u * 0.92)) : 0, z);
      g.rotation.set(did === "pounce" ? -0.25 : 0, b.yaw, 0);
      return true;
    }
    if (did === "stand" || did === "halt") {
      // Nobody has woken them yet: heads and arms hang down, and they sway a little, each in his own time.
      const s1 = sin(b.idle * 0.9 + f.turn), s2 = sin(b.idle * 0.53 + f.turn * 2), q = f.slow ? 0.4 : 1;
      yaw = did === "halt" ? P : P + ((f.turn % 2) - 1) * (f.deaf ? 1.5 : 0.8);
      turn = 3;
      J(TORSO, 0.24 + s2 * 0.05, s2 * 0.14, s1 * 0.085); J(HEAD, 0.36 + s1 * 0.1 * q, s2 * 0.3, 0.12 + s1 * 0.1);
      J(UP0, -0.16 + s1 * 0.1, 0, -0.1); J(LOW0, -0.22); J(UP1, -0.1 - s1 * 0.1, 0, 0.1); J(LOW1, -0.34);
      J(THIGH0, -0.06, 0, -0.06); J(SHIN0, 0.12); J(THIGH1, 0.1, 0, 0.07); J(SHIN1, 0.16);
      k = min(1, dt * 5);
    } else if (did === "turn") {
      // First the head comes round, then the rest of him, and he cries out with his head thrown back.
      const u = t / 0.45, a = atan2(dx, max(0.5, dz)), d = atan2(sin(a - b.yaw), cos(a - b.yaw)), cry = ease(clamp((u - 0.35) * 3));
      yaw = u < 0.25 ? b.yaw : a; turn = 11;
      J(TORSO, 0.16 - cry * 0.3, d * 0.3, 0); J(HEAD, 0.1 - cry * 0.55, clamp(d * 0.8, -1.25, 1.25), 0.12 * sin(now * 31) * cry);
      J(UP0, -0.3 - cry * 0.5, 0, -0.2 - cry * 0.75); J(LOW0, -0.7); J(UP1, -0.3 - cry * 0.6, 0, 0.2 + cry * 0.7); J(LOW1, -0.9);
      J(THIGH0, -0.3 * cry, 0, -0.1); J(SHIN0, 0.5 * cry); J(THIGH1, 0.25 * cry, 0, 0.1); J(SHIN1, 0.2);
      k = min(1, dt * 13);
    } else if (did === "snatch") {
      const a = atan2(dx, max(0.4, dz)), w = sin(b.idle * 9) * 0.1;
      yaw = a; turn = 7;
      J(TORSO, 0.42, 0, 0); J(HEAD, -0.3, 0, 0.15); J(UP0, -1.6 + w, 0, -0.06); J(LOW0, -0.16); J(UP1, -1.5 - w, 0, 0.06); J(LOW1, -0.12);
      J(THIGH0, -0.35, 0, -0.05); J(SHIN0, 0.4); J(THIGH1, 0.35, 0, 0.06); J(SHIN1, 0.3);
    } else if (did === "fly" || did === "smash") {
      tumbling(b, run, dt, did, t, now);
      return true;
    } else if (did === "spent") {
      // Hands on his knees, and he looks after him.
      const h = sin(b.idle * 5.5) * 0.05;
      yaw = P; turn = 5; k = min(1, dt * 6);
      J(TORSO, 0.95 + h, 0, 0); J(HEAD, -0.55 - h, 0, 0); J(UP0, -0.95, 0, 0.1); J(LOW0, -0.1); J(UP1, -0.95, 0, -0.1); J(LOW1, -0.1);
      J(THIGH0, -0.5, 0, -0.1); J(SHIN0, 0.55); J(THIGH1, -0.45, 0, 0.1); J(SHIN1, 0.5);
      y = -0.05;
    } else {
      // ---------- they run ----------
      b.phase += dt * (5.5 + min(11.5, v * 0.8));
      const s = sin(b.phase), q = cos(b.phase), long = min(1.15, 0.5 + v * 0.05), style = n % 3, fast = clamp(v / 12), bodyLean = 0.3 + 0.28 * fast;
      yaw = v > 0.6 ? atan2(f.vx, -f.vz) : atan2(dx, dz);
      turn = 9;
      r.hips.position.y = 0.9 + abs(s) * 0.09;
      J(THIGH0, -s * long - max(0, q) * 0.3, 0, -0.05); J(SHIN0, 0.1 + max(0, -q) * 1.6);
      J(THIGH1, s * long - max(0, -q) * 0.3, 0, 0.05); J(SHIN1, 0.1 + max(0, q) * 1.6);
      const to = atan2(dx, dz), see = clamp(atan2(sin(to - b.yaw), cos(to - b.yaw)), -1.1, 1.1);
      J(TORSO, bodyLean, s * 0.26, s * 0.05); J(HEAD, -bodyLean * 0.75 + sin(b.phase * 2) * 0.05, see, 0.1 * sin(b.idle * 3 + n));
      // Each of them runs in his own way: with fists, with stretched out claws, or with arms that fly behind him.
      if (style === 0) { J(UP0, -0.45 + s * 1.1, 0, -0.2); J(LOW0, -1.35); J(UP1, -0.45 - s * 1.1, 0, 0.2); J(LOW1, -1.35); }
      else if (style === 1) { J(UP0, -1.75 + s * 0.28, 0, -0.14); J(LOW0, -0.3 - q * 0.2); J(UP1, -1.6 - s * 0.28, 0, 0.14); J(LOW1, -0.3 + q * 0.2); }
      else { J(UP0, 0.95 + s * 0.16, 0, -0.42); J(LOW0, -0.12 - abs(q) * 0.3); J(UP1, 0.95 - s * 0.16, 0, 0.42); J(LOW1, -0.12 - abs(q) * 0.3); }
      k = min(1, dt * 22);
      if (did === "stumble") { J(TORSO, 1.15, 0, s * 0.3); J(UP0, -2.2, 0, -0.3); J(UP1, -2, 0, 0.3); J(HEAD, -0.7); y = -0.12; }
      if (did === "reach") {
        // Nearer and nearer: first one hand, then his face.
        const u = clamp(1 - f.rest / f.ring), lay = ease(u * 1.15);
        roll = near * 0.16 * lay; pitch = -0.06 * lay;
        yaw = P + near * (0.1 + 1.25 * lay);
        J(TORSO, 0.3 - 0.1 * lay, near * 0.55 * lay, near * -0.12 * lay); J(HEAD, -0.24, near * (0.5 + 0.35 * lay), near * 0.14);
        // The one behind is raised to strike, the other one goes for the handlebar.
        const far = near > 0 ? UP1 : UP0, farLow = far + 1, here = near > 0 ? UP0 : UP1;
        J(far, -2.5 + sin(now * 13) * 0.12, 0, (near > 0 ? 1 : -1) * 0.35); J(farLow, -0.9);
        J(here, -1.5 * lay - 0.3, 0, 0); J(here + 1, -0.3);
      } else if (did === "hang") {
        // He hangs on it with both hands, his face beside the shoulder, and his feet look for the ground.
        const w = 0.5 + 0.5 * sin(b.idle * 5.2), pull = ease(t * 4) * (0.06 + abs(c.tilt) * 0.16), kickOut = b.ouch || 0;
        b.ouch = max(0, kickOut - dt * 4.2);
        // On his left the mirror is in the way: there he hangs a little farther out.
        beside(A, run, near * ((near < 0 ? 1.13 : 0.93) + pull + kickOut * 0.2), (near < 0 ? 0.08 : 0.02) - w * 0.05 - pull * 0.5, 0.98 - kickOut * 0.12);
        x = A.x; y = A.y; z = A.z;
        yaw = -near * (0.66 - kickOut * 0.3); turn = 12; pitch = 0.1; roll = near * (0.1 + pull);
        J(TORSO, 0.14 + w * 0.08 - kickOut * 0.35, near * 0.1, near * -0.1); J(HEAD, -0.26 + sin(b.idle * 11) * 0.06 - kickOut * 0.5, near * (-0.06 + kickOut * 0.9), near * (0.12 - kickOut * 0.3) + sin(b.idle * 7) * 0.05);
        J(THIGH0, 0.5 + s * 0.6, 0, -0.1); J(SHIN0, 0.5 + max(0, q) * 0.7); J(THIGH1, 0.5 - s * 0.6, 0, 0.1); J(SHIN1, 0.5 + max(0, -q) * 0.7);
        b.phase -= dt * 5;
      } else if (did === "ride") {
        // On the seat behind him, both claws on his shoulders.
        beside(A, run, sin(b.idle * 6) * 0.05, 0.16, -0.52);
        x = A.x; y = A.y; z = A.z; yaw = P; turn = 20; pitch = 0; roll = sin(b.idle * 7) * 0.07;
        J(TORSO, 0.16, 0, 0); J(HEAD, -0.1 + abs(sin(b.idle * 8)) * 0.3, sin(b.idle * 4) * 0.3, 0);
        J(THIGH0, -1.2, 0, -0.5); J(SHIN0, 1.3); J(THIGH1, -1.2, 0, 0.5); J(SHIN1, 1.3);
      }
    }
    b.yaw += atan2(sin(yaw - b.yaw), cos(yaw - b.yaw)) * min(1, dt * turn);
    follow(b, k);
    b.x = f.x;
    g.position.set(x, y, z);
    g.rotation.set(pitch, b.yaw, roll);
    // Whoever holds on to him leans over with him, whichever way he looks.
    if (did === "hang" || did === "ride") g.quaternion.premultiply(Q.setFromAxisAngle(A.set(0, 0, 1), -lean));
    if (did === "hang" || did === "ride" || (did === "reach" && f.rest < f.ring * 0.55)) {
      g.updateMatrixWorld(true);
      const u = did === "reach" ? ease(1 - f.rest / (f.ring * 0.55)) : 1;
      if (did === "ride") { const roof = beside(D.clone(), run, 0.34, 1.5, 0.36), left = beside(D.clone(), run, -0.34, 1.5, 0.36); away.set(0, 1, 0); hold(L, near0(L, R, left, roof, true), away, 0.6); hold(R, near0(L, R, left, roof, false), away, 0.6); }
      else {
        // The bar and the grip: one claw on each.
        // Both claws on the bar, one beside the stem and one before his own fist, where he can see them.
        const mine = near > 0 ? L : R, other = near > 0 ? R : L;
        if (did === "hang") { hold(mine, E.set(near * 0.25, 0.035, -0.02).applyMatrix4(bike.all.matrixWorld), away.set(near, 0.7, 0), 0.7); hold(other, E.set(near * 0.45, 0.03, 0.02).applyMatrix4(bike.all.matrixWorld), away.set(near, 0.5, 0), 0.7); }
        else hold(mine, grips[near], away.set(near, 0.5, 0), u * 0.6);
      }
    }
    return true;
  }
  // On his knees before the face of whoever lies there, wherever that one looks: bent down to him, both claws at his shoulders.
  const ahead = new T.Vector3(), HOLDS = [[-0.24, -0.24, -0.42], [0.24, -0.24, -0.42]];
  function over(b, run, dt, now) {
    const { r } = b, g = r.g, [L, R] = r.arms, u = (b.upon = min(1, (b.upon || 0) + dt * 5)), e = ease(u), big = b.look === "heavy" ? 1.22 : 1, w = sin(now * 23) * 0.03;
    cam.updateMatrixWorld(true);
    ahead.set(0, 0, -1).applyQuaternion(cam.quaternion); ahead.y = 0; ahead.normalize();
    // From where he was to where he wants to be.
    const x = cam.position.x + ahead.x * 0.98 * big, z = cam.position.z + ahead.z * 0.98 * big;
    g.position.set(mix(g.position.x, x, 0.25 + 0.75 * e), 0, mix(g.position.z, z, 0.25 + 0.75 * e));
    b.yaw = atan2(-ahead.x, -ahead.z);
    g.rotation.set(0, b.yaw, w);
    r.hips.position.y = mix(0.92, 0.52, e);
    J(TORSO, 0.98 + w, 0, 0.06); J(HEAD, -0.98 + sin(now * 17) * 0.07, 0, 0.16 + w * 2);
    J(UP0, -1.7, 0, -0.2); J(LOW0, -0.3); J(UP1, -1.7, 0, 0.2); J(LOW1, -0.3);
    J(THIGH0, -1.25, 0, -0.26); J(SHIN0, 1.95); J(THIGH1, -0.35, 0, 0.26); J(SHIN1, 1.72);
    follow(b, 0.3 + 0.7 * e);
    g.updateMatrixWorld(true);
    for (const [arm, at] of [[L, 1], [R, 0]]) hold(arm, E.set(...HOLDS[at]).applyMatrix4(cam.matrixWorld), away.set(0, -1, 0), 0.5 + 0.5 * e);
  }
  // Each claw takes the shoulder on its own side, whichever way he sits.
  const near0 = (L, R, left, right, first) => { L.up.getWorldPosition(C); const l = C.x; R.up.getWorldPosition(C); return (first ? l < C.x : l >= C.x) ? left : right; };
  // Thrown off: his face gives way, he turns over in the air and rolls away. Or something stood in his way.
  function tumbling(b, run, dt, did, t, now) {
    const f = b.f, { r } = b, g = r.g, s = f.flung, h = f.hard || 1, loose = exp(-t * 1.6), w = now * 17 + f.n;
    if (did === "smash") {
      // Flat against it with all four limbs, for a moment. Then he slides down.
      const fall = ease((t - 0.45) / 0.5);
      J(TORSO, -0.1); J(HEAD, 0.2, 1.1 * s, 0); J(UP0, -0.4, 0, -1.9 + fall * 1.2); J(LOW0, -0.2, 0, 0); J(UP1, -0.4, 0, 1.9 - fall * 1.2); J(LOW1, -0.2); J(THIGH0, 0, 0, -0.55); J(SHIN0, 0.1); J(THIGH1, 0, 0, 0.55); J(SHIN1, 0.1);
      b.yaw = P;
      follow(b, 0.7);
      g.position.set(f.x, 0.35 * (1 - fall) + 0.1, -f.z + 0.35 + fall * 0.5);
      g.rotation.set(0.06 - fall * 1.5, b.yaw, 0);
      return;
    }
    if (t < HOLD) {
      // The blow has just landed: his head flies back, the rest of him does not know it yet.
      const u = ease((t - 0.045) / 0.06);
      b.x0 ??= 0;
      J(TORSO, 0.2 - u * 0.5, s * (0.5 - u * 0.9), -s * 0.35 * u); J(HEAD, -0.2 - u * 0.6, s * (0.85 - u * 1.9), -s * 0.6 * u); J(UP0, -1.7, 0, -0.5 - u * 0.5); J(LOW0, -0.5); J(UP1, -1.7, 0, 0.5 + u * 0.5); J(LOW1, -0.5);
      J(THIGH0, -0.5, 0, -0.1); J(SHIN0, 0.9); J(THIGH1, 0.4, 0, 0.1); J(SHIN1, 0.5);
      follow(b, u > 0 ? 0.75 : 0.3);
      g.position.set(f.x + s * u * 0.08, u * 0.06, -f.z); g.rotation.set(-0.22 * u, b.yaw, -s * 0.2 * u);
      return;
    }
    t -= HOLD;
    { J(TORSO, sin(w * 0.5) * 0.4 * loose, 0, sin(w * 0.4) * 0.3 * loose); J(HEAD, sin(w * 0.6) * 0.5 * loose, sin(w * 0.37) * 0.6 * loose, 0); J(UP0, -1.4 + sin(w * 0.7) * 1.3 * loose, 0, -0.9); J(LOW0, -0.5); J(UP1, -1.4 + cos(w * 0.7) * 1.3 * loose, 0, 0.9); J(LOW1, -0.5); }
    J(THIGH0, sin(w * 0.55) * 1.1 * loose, 0, -0.25); J(SHIN0, 0.5 + 0.6 * loose); J(THIGH1, -sin(w * 0.55) * 1.1 * loose, 0, 0.25); J(SHIN1, 0.4 + 0.6 * loose);
    follow(b, 0.55);
    // He turns around his middle, not around his feet. It ends with him on his back.
    const turns = (h > 1.1 ? 2 : 1) * 2 * P + P / 2, a = -turns * (1 - exp(-t * 2.3)), up = 0.95 + (2.7 * h * t - 7.4 * t * t), high = max(0.17 + 0.3 * abs(cos(a)) * loose, up);
    b.yaw += s * 1.6 * loose * dt;
    EU.set(a, b.yaw, s * 0.5 * loose, "YXZ");
    A.set(0, -0.92, 0).applyEuler(EU);
    g.position.set(f.x + A.x, high + A.y, -f.z + A.z);
    g.rotation.copy(EU);
  }
  // In front of him they are in the large picture, behind him only in the mirror. Whoever lies on the ground looks back at all of them.
  function layer(b, dz) { const q = looks || b.f.do === "pin" ? FRONT | BACK : dz > 1.6 ? FRONT : dz < -0.5 ? BACK : FRONT | BACK; if (b.mask === q) return; b.mask = q; for (const o of b.parts) o.layers.mask = q; }
  // In the fog everything gets pale, but they stay dark shapes in it for longer: whoever looks ahead sees in time that somebody stands there.
  const darker = new Map(), dark = (m) => {
    if (!darker.has(m)) {
      const q = m.clone(), old = m.onBeforeCompile, name = m.customProgramCacheKey?.() || "";
      q.onBeforeCompile = (sh, R) => { old?.call(m, sh, R); sh.fragmentShader = sh.fragmentShader.replace("#include <fog_fragment>", `{ float thick = 1. - exp(-fogDensity * fogDensity * vFogDepth * vFogDepth); gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor * mix(.3, 1., smoothstep(${(feel.appear * 0.72).toFixed(1)}, ${(feel.appear * 1.3).toFixed(1)}, vFogDepth)), thick); }`); };
      q.customProgramCacheKey = () => name + "dark" + feel.appear;
      darker.set(m, q);
    }
    return darker.get(m);
  };
  const own = {
    dark,
    shown: (f, far0, far) => f.state !== "hidden" && far0 < far && far0 > -28,
    // Their eyes light up when they have noticed him.
    gleam: (f) => (f.state === "down" || f.state === "past" ? 0 : f.do === "stand" || f.do === "perch" ? 0 : f.do === "turn" ? clamp(f.t * 6) * 1.4 : 1.25),
    put,
  };

  // ---------- he lies there ----------
  // It lies on its side and slides, the world turns around him, and he looks back at whoever comes running.
  function lying(run, dt) {
    const off = run.off?.tip ? run.off : null;
    if (off && !down) down = { side: off.side, t: 0, up: 0, yaw: 0 };
    if (!down) return 0;
    down.t += dt;
    if (!off && run.state === "run") down.up += dt / 0.5;
    if (down.up >= 1) { down = null; looks = false; return 0; }
    const s = down.side, t = down.t, back = 1 - ease(down.up), fell = ease(t / 0.36), spun = ease((t - 0.1) / 0.85), w = fell * back;
    const shakeIt = t < 0.5 ? (random() - 0.5) * 0.05 * (1 - t * 2) : 0;
    cam.position.y = mix(cam.position.y, 0.42 + 0.14 * spun + sin(clock * 2.6) * 0.012, w) + shakeIt;
    cam.position.x += s * 0.55 * w;
    down.yaw = -s * 2.72 * spun * back;
    // First all the way over, then he props himself up on his elbow: the horizon is nearly level again.
    cam.rotation.set(mix(cam.rotation.x, 0.02 + 0.05 * spun, w), down.yaw, mix(cam.rotation.z, -s * mix(1.25, 0.3, spun), w) + shakeIt, "YXZ");
    looks = abs(down.yaw) > 1.2;
    return w;
  }

  return {
    own, arms,
    get looks() { return looks; },
    // How many of each kind can be there at once: as many bodies are made.
    need(run) {
      const all = {}, far = feel.appear * 1.36 + 34;
      for (const f of run.foes) { const l = (all[f.look] ||= { z: [], n: 0 }); l.z.push(f.z); while (f.z - l.z[0] > far) l.z.shift(); l.n = max(l.n, l.z.length); }
      return Object.fromEntries(Object.entries(all).map(([k, l]) => [k, l.n]));
    },
    meet(run, m, root) { mob = m; for (const o of [mob.spark, mob.shade]) o.layers.enable(BEHIND); scene.traverse((o) => o.isLight && o.layers.enable(BEHIND)); root.forEach((o) => o?.layers.enable(BEHIND)); },
    // hands: his left and right one on the grips. Returns how far he lies on the ground, from 0 to 1.
    move(run, dt, now, hands) {
      clock = now;
      const c = run.chase, v = run.pace, on = run.state === "run" ? 1 : 0, hang = c.hang[-1] || c.hang[1];
      let n = 0;
      for (const f of run.near) if (["come", "chase", "reach", "hang", "ride"].includes(f.do) && f.state !== "down") n++;
      fear += (min(1, n / 3) - fear) * min(1, dt * 2.5);
      lean += (c.tilt * LEANS * (steady ? 0.7 : 1) - lean) * min(1, dt * 10);
      jerk = max(0, jerk - dt * 3.2);
      hit = max(0, hit - dt * 5.5);
      // The whole of it leans over around the line where the wheels touch the ground.
      const shiver = hang ? sin(now * 23) * 0.012 * (0.4 + abs(c.tilt)) : 0, k = lean + shiver;
      cam.position.x += sin(k) * EYE;
      cam.position.y -= (1 - cos(k)) * EYE;
      // He rocks as he pedals, the harder the more of them are after him.
      pedal += dt * on * (engine ? 0 : 5.6 * v);
      const rock = engine || steady ? 0 : sin(pedal) * (0.007 + 0.011 * fear);
      cam.position.x += rock * 1.6;
      cam.rotation.set(cam.rotation.x - hit * 0.02 + sin(now * 41) * jerk * 0.012, cam.rotation.y + hitAt * hit * 0.055, cam.rotation.z - k + rock + hitAt * hit * 0.045 + sin(now * 37) * jerk * 0.02, "YXZ");
      // As long as nobody is there he looks far ahead. When they come everything gets wider and faster.
      rush += ((n || hang ? 1 : 0) - rush) * min(1, dt * 1.6);
      const fov = (engine ? 68 : 64) + rush * (steady ? 3 : 8) + (bike.burn || 0) * (steady ? 4 : 10);
      if (abs(cam.fov - fov) > 0.05) { cam.fov = fov; cam.updateProjectionMatrix(); }
      wind.move(dt, run.off ? 0 : clamp((0.25 + 0.55 * rush) * v - 0.1 + (bike.burn || 0) * 0.6), feel.speed * v);
      post.move(run, hang && !(c.hang[-1] && c.hang[1]) && hang.t > 0.25 ? hang.side : 0, now);
      for (const s of SIDES) { const busy = swing(s, dt), h = s < 0 ? hands.left : hands.right; if (busy) h.visible = false; }
      const fallen = lying(run, dt);
      cam.updateMatrixWorld(true);
      for (const s of SIDES) grips[s].set(s * (bike.reach || 0.36) * 1.02, 0.012, 0.055).applyMatrix4(bike.all.matrixWorld);
      // Towards the end sparks come from the pedal that scrapes along the ground.
      if (hang && abs(c.tilt) > 0.68 && random() < dt * 70) { const s = sign(c.tilt); beside(A, run, s * 0.75, 0.04, 1.5 + random() * 0.5); for (let i = 0; i < 2; i++) bits.add(A.x, max(0.05, A.y), A.z, s * (0.6 + random() * 1.6), 1.4 + random() * 2.2, -(7 + random() * 6) * v, 0.022, random() < 0.5 ? 0xffd27a : 0xff8a2a, 0.3 + random() * 0.25, 2.6); }
      bits.move(dt);
      sights(run, dt, now);
      mirror.roll = k; mirror.near = !!c.seat;
      return fallen;
    },
    // Before the large picture: what is behind him, small and round.
    mirror(R) {
      if (!mob || looks || down) return false;
      let busy = false;
      for (const b of mob.bodies) if (b.f && b.f.z - lastM < 1 && b.f.z - lastM > -26) { busy = true; break; }
      return mirror.draw(R, scene, busy, mob.gleam, scene.fog.color);
    },
    // ---------- what happens ----------
    // kind: "elbow", "early", "pound": his arm flies out on that side. f: whom it meets.
    blow(s, kind, f, strong = false) {
      const a = arms[s];
      Object.assign(a, { t: 0, kind, long: kind === "early" ? 0.45 : kind === "pound" ? 0.27 : 0.36 });
      if (kind === "early") return;
      hit = strong ? 1.3 : kind === "pound" ? 0.6 : 1; hitAt = -s;
      if (f?.body) f.body.ouch = 1;
      cam.updateMatrixWorld(true);
      A.set(s * 0.68, -0.04, -0.92).applyMatrix4(cam.matrixWorld);
      const v = feel.speed * 0.8, m = mild ? 0.6 : 1;
      // A tooth or two, and what else comes out of such a mouth.
      for (let i = 0; i < (strong ? 3 : kind === "pound" ? 1 : 2); i++) bits.add(A.x, A.y, A.z, s * (1 + random() * 2.5), 1.4 + random() * 2, -v - random() * 3, 0.013, 0xf6efdc, 0.9, 1.5);
      for (let i = 0; i < (strong ? 11 : 6) * m; i++) bits.add(A.x + (random() - 0.5) * 0.1, A.y + (random() - 0.5) * 0.1, A.z, s * (0.4 + random() * 3.4), random() * 2.6 - 0.3, -v * (0.8 + random() * 0.5), 0.006 + random() * 0.009, random() < 0.6 ? 0x5c1a14 : 0x7a2a1c, 0.5 + random() * 0.3);
    },
    // One has got hold of it: the handlebar jerks, he is shaken.
    grip() { jerk = 1; },
    // Torn off at something high: boards, rust or needles fly.
    wreck(f, o) {
      jerk = 1;
      const hex = { tree: [0x4a5a34, 0x6a4a30], bale: [0xd8b868, 0xb8944a], crates: [0xa88050, 0x7a5a38], rock: [0x8a8478, 0x6a645a], drum: [0x9a5a34, 0x5a5550], pole: [0x7a5c40, 0x5a4430] }[o.k] || [0x8a8f92, 0xa86a40];
      for (let i = 0; i < 22; i++) bits.add(f.x + (random() - 0.5) * 0.8, 0.5 + random() * 1.3, -f.z, (random() - 0.5) * 5, 1 + random() * 3.4, -(2 + random() * 8), 0.016 + random() * 0.034, hex[i % 2], 0.9, i % 3 ? 0.4 : 1);
      if (["wreck", "box", "drum", "tub", "crates"].includes(o.k)) for (let i = 0; i < 12; i++) bits.add(f.x, 0.8 + random() * 0.6, -f.z, (random() - 0.5) * 4, 1 + random() * 3, -(6 + random() * 7), 0.02, random() < 0.5 ? 0xffe0a0 : 0xff9a3a, 0.4, 2.4);
    },
    clear() { bits.clear(); crows.clear(); wind.clear(); post.clear(); mirror.clear(); for (const m of darker.values()) m.dispose(); if (watcher) scene.remove(watcher.r.g); },
  };

  // ---------- between two of them ----------
  function sights(run, dt, now) {
    lastM = run.m;
    for (const q of run.chase.sights) {
      const dz = q.at - run.m;
      if (q.done || dz > (q.k === "wolves" ? feel.speed * 2.5 : feel.appear * 1.1)) continue;
      if (!q.on) { q.on = true; if (q.k === "crows") crows.sit(run.x * 0.4, -q.at, q.side); else if (q.k === "watcher") watch(q); else pack(q); }
      if (q.k === "crows") { if (dz < feel.speed * 1.25 && crows.fly()) { q.done = true; play("caw", 1); } }
      else if (dz < -10) q.done = true;
    }
    crows.move(dt, now);
    if (watcher) {
      // He stands in the middle of the way and only looks. Whoever comes near finds nobody there: he goes backwards into the fog.
      const dz = watcher.z - run.m;
      if (dz < feel.speed * 1.6) { if (!watcher.v) play("breath", 0.5); watcher.v = min(feel.speed * 1.9, watcher.v + dt * 26); }
      watcher.z += watcher.v * dt;
      const { r } = watcher, h = sin(now * 1.1) * 0.05;
      r.g.position.set(watcher.x, 0, -watcher.z); r.g.rotation.set(0, atan2(run.x - watcher.x, max(1, dz)), h * 0.5);
      r.torso.rotation.set(0.08, 0, h); r.head.rotation.set(0.05, 0, 0.42); r.arms[0].up.rotation.set(-0.05, 0, -0.06); r.arms[1].up.rotation.set(-0.05, 0, 0.06); r.arms[0].low.rotation.x = r.arms[1].low.rotation.x = -0.1;
      r.g.visible = dz > 0 && dz < feel.appear * 1.36;
      if (watcher.v && dz > feel.appear * 1.36) { scene.remove(r.g); watcher = null; }
    }
    if (wolves) {
      wolves.t += dt;
      let gone = true;
      for (const w of wolves.list) {
        const u = max(0, wolves.t - w.lag), x = w.x + wolves.side * -1 * (w.v * u - 15), dz = w.z - run.m, s = sin(u * 15 + w.lag * 9), q = cos(u * 15 + w.lag * 9);
        w.r.g.visible = abs(x) < 15 && dz > -2;
        if (x * -wolves.side < 14) gone = false;
        w.r.g.position.set(x, abs(s) * 0.1, -w.z); w.r.g.rotation.set(s * 0.08, wolves.side * -P / 2, 0);
        w.r.legs.forEach((l, i) => { const a = i < 2 ? s : q; l.up.rotation.x = a * 0.95; l.low.rotation.x = -max(0, -a) * 0.9; });
        w.r.head.rotation.set(-0.1 + s * 0.06, wolves.side * 0.7, 0);
      }
      if (gone) { for (const w of wolves.list) scene.remove(w.r.g); wolves = null; }
    }
  }
  function watch(q) {
    // A woman in a long dress. She never does anything.
    const r = infected("screamer", 1);
    r.g.traverse((o) => { if (o.isMesh) { o.material = dark(o.material); o.castShadow = o.receiveShadow = false; o.frustumCulled = false; } });
    r.g.rotation.order = "YXZ";
    scene.add(r.g);
    watcher = { r, x: q.side * 1.1, z: q.at, v: 0 };
  }
  function pack(q) { play("wolf", 0.9, undefined, q.side * 0.7); const list = [0, 0.42, 0.8].map((lag, i) => { const r = beast("wolf"); r.g.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = false; } }); r.g.rotation.order = "YXZ"; scene.add(r.g); return { r, lag, x: 0, z: q.at - 2 + i * 1.5, v: 10.5 }; }); wolves = { side: q.side, t: 0, list }; }
}
