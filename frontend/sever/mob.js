// The bodies of the crowd in the fog. There are only so many of them: whoever comes out of the fog borrows one and gives it
// back when he is far behind. One mesh for each body, one for all shadows under their feet and one for all eyes.
import * as T from "three";
import { infected } from "./models.js";
import { HUES, stance } from "./brood.js";
import { LINE, WAVE, createOmens } from "./omens.js";
import { WILD } from "./crowd.js";
import { finely, spare, sparely } from "./spare.js";

const P = Math.PI, { sin, cos, abs, min, max, sign, atan2 } = Math, clamp = (v, a, b) => (v < a ? a : v > b ? b : v), mix = (a, b, t) => a + (b - a) * t, ease = (t) => t * t * (3 - 2 * t);
// A sign over somebody nobody runs down: a red triangle that can be read from very far away.
function alarm() {
  const c = document.createElement("canvas"), x = c.getContext("2d");
  c.width = c.height = 64;
  x.lineJoin = "round";
  for (const [w, stroke, fill] of [[15, "#2a0803", "#2a0803"], [7, "#fff1e4", "#ff2f16"]]) { x.lineWidth = w; x.strokeStyle = stroke; x.fillStyle = fill; x.beginPath(); x.moveTo(32, 11); x.lineTo(56, 53); x.lineTo(8, 53); x.closePath(); x.stroke(); x.fill(); }
  x.fillStyle = "#fff"; x.fillRect(29, 25, 6, 15); x.fillRect(29, 43, 6, 6);
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  return t;
}
// How near somebody has to be to be drawn at all: before that the fog has swallowed him. brute: for somebody with an engine the big
// ones are what counts: so much taller they are than the others then, and red. sign: and they have a sign over their heads.
// own: on a ride somebody else says who can be seen and how he holds himself, see chaseview.js. need: how many of each kind there are then at once.
// grasp: how one of them holds the hero, see there. seen: so many metres behind him is who sees him from outside: as far back one sees all of them. board: how those hold
// themselves who jump on to the car, see boardview.js.
export function createMob(scene, { kinds, fast, wild = [], most = 26, soft, far = 36, quick = null, brute = 0, sign: marked = false, own = null, need = null, grasp = null, seen = 0, board = null }) {
  const free = new Map(), all = [], red = new Map(), alert = brute && marked ? alarm() : null;
  const tint = (m) => { if (!red.has(m)) { const q = m.clone(); q.onBeforeCompile = m.onBeforeCompile; q.customProgramCacheKey = m.customProgramCacheKey; q.color?.setRGB(1.75, 0.62, 0.46); red.set(m, q); } return red.get(m); };
  const like = spare() ? sparely : finely;
  function grow(look) {
    const r = like(() => infected(look)), b = { r, look, f: null, idle: Math.random() * 20, phase: Math.random() * 6, fly: 0, up: 0, yaw: 0, lean: 0, fall: 0, push: 0, slip: 0, x: 0, limp: 0.7 + Math.random() * 0.6, seen: false, swing: 0, mid: new T.Vector3(), v: new T.Vector3(), tip: 0, spin: 0, twist: 0 };
    r.g.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = false; o.frustumCulled = false; } });
    if (brute && look === "heavy") {
      r.g.scale.setScalar(brute);
      r.g.traverse((o) => { if (o.isMesh) o.material = tint(o.material); });
      if (alert) { b.sign = new T.Sprite(new T.SpriteMaterial({ map: alert, transparent: true, depthWrite: false, depthTest: false, fog: false, toneMapped: false })); b.sign.visible = false; b.sign.renderOrder = 6; scene.add(b.sign); }
    }
    r.g.visible = false;
    if (own) { b.parts = []; r.g.traverse((o) => { if (o.isMesh) { o.material = own.dark(o.material); b.parts.push(o); } }); }
    r.g.rotation.order = "YXZ";
    scene.add(r.g);
    all.push(b);
    (free.get(look) || free.set(look, []).get(look)).push(b);
  }
  // Enough of each kind from the start, so that nothing has to be built while he runs.
  const each = Math.ceil((most * 1.25) / kinds.length);
  if (need) for (const k in need) for (let i = 0; i < need[k]; i++) grow(k);
  else {
    for (const k of kinds) for (let i = 0; i < each; i++) grow(k);
    for (let i = 0; i < 5; i++) grow(fast);
    for (const k of wild) for (let i = 0; i < 3; i++) grow(k);
  }
  // The line of a leap on the ground, and the wave when somebody bursts.
  const omens = createOmens(scene), waves = [];
  const top = all.length;
  const shade = new T.InstancedMesh(new T.CircleGeometry(0.5, 14).rotateX(-P / 2), new T.MeshBasicMaterial({ color: 0x14110d, transparent: true, opacity: 0.52, depthWrite: false, map: soft }), top);
  shade.frustumCulled = false;
  shade.renderOrder = 1;
  scene.add(shade);
  // The eyes: points that stay a little longer in the fog than the faces around them.
  const at = new Float32Array(top * 6), glow = new Float32Array(top * 2), eyes = new T.BufferGeometry();
  eyes.setAttribute("position", new T.BufferAttribute(at, 3).setUsage(T.DynamicDrawUsage));
  eyes.setAttribute("glow", new T.BufferAttribute(glow, 1).setUsage(T.DynamicDrawUsage));
  const gleam = new T.ShaderMaterial({
    transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { map: { value: soft }, size: { value: 1 }, reach: { value: far } },
    vertexShader: "attribute float glow; uniform float size, reach; varying float vA; void main() { vec4 p = modelViewMatrix * vec4(position, 1.); float d = -p.z; vA = glow * smoothstep(reach * .74, reach * .34, d) * (.35 + .65 * smoothstep(2., 9., d)); gl_Position = projectionMatrix * p; gl_PointSize = vA > 0. ? clamp(size * .075 / max(.4, d), size * .0058, size * .016) : 0.; }",
    fragmentShader: "uniform sampler2D map; varying float vA; void main() { float a = texture2D(map, gl_PointCoord).a; gl_FragColor = vec4(mix(vec3(1., .42, .1), vec3(1., .8, .42), a * a) * a * vA * 1.15, 1.);\n#include <colorspace_fragment>\n}",
  });
  const spark = new T.Points(eyes, gleam);
  spark.frustumCulled = false;
  spark.renderOrder = 2;
  scene.add(spark);

  const M = new T.Matrix4(), V = new T.Vector3(), NONE = new T.Matrix4().makeScale(0, 0, 0);
  function take(f) {
    let l = free.get(f.look), b = l?.pop();
    // Nobody of this kind is left: somebody else steps in.
    if (!b) for (l of free.values()) if ((b = l.pop())) break;
    if (!b) return null;
    b.f = f;
    f.body = b;
    b.up = b.fall = b.push = b.slip = b.lean = b.swing = b.spin = b.fly = b.how = b.upon = b.sunk = b.deep = 0;
    b.seen = false;
    b.x = f.x;
    b.yaw = facing(f, null);
    b.r.g.visible = true;
    b.r.more?.belly?.scale.setScalar(1);
    return b;
  }
  function give(b) {
    b.r.g.visible = false;
    b.f.body = null;
    b.f = null;
    free.get(b.look).push(b);
  }
  // Which way he looks: 0 is towards the hero.
  function facing(f, run) {
    const dx = run ? run.x - f.x : 0, away = run ? max(1, f.z - run.m) : 9;
    switch (f.do) {
      case "stand": case "lurk": return f.state === "grab" ? atan2(dx, away) : P + ((f.turn % 2) - 1) * (f.deaf ? 1.5 : 0.8);
      case "drift": return atan2(f.vx, 0.35);
      case "step": return f.side * 1.1;
      case "lie": case "rise": return f.do === "rise" && f.t > 0.4 ? atan2(dx, away) : f.turn;
      case "charge": return atan2(f.vx, f.v);
      case "perch": case "aim": return atan2((f.mark ?? run?.x ?? 0) - f.x, 0.4);
      case "pounce": case "sprawl": return f.side > 0 ? -P / 2 : P / 2;
      // Somebody who ran beside him when it happened.
      case "chase": case "reach": case "come": return f.vz > 1 ? P - sign(dx || 1) * 0.4 : atan2(dx, away);
      default: return atan2(dx, away);
    }
  }
  const limb = (o, x, z = 0) => o.rotation.set(x, 0, z);

  // One body for one picture. shake: how hard he is shaken when somebody has him.
  function put(b, run, dt, clock, held) {
    const f = b.f, { r } = b, g = r.g, away = f.z - run.m, dx = run.x - f.x, down = f.state === "down", v = abs(f.x - b.x) / max(dt, 1e-3), did = f.do;
    b.x = f.x;
    b.idle += dt;
    const runs = did === "charge", moves = down ? 0 : runs ? 1 : did === "stand" || did === "lie" || did === "lurk" || did === "turn" ? 0 : did === "rise" ? 0 : min(1, 0.45 + v * 0.3);
    b.swing += (moves - b.swing) * min(1, dt * 7);
    b.phase += dt * (runs ? 12.5 : 2.2 + min(5, v * 2.4)) * (moves ? 1 : 0.25);
    const want = held ? 0 : facing(f, run), turn = atan2(sin(want - b.yaw), cos(want - b.yaw));
    b.yaw += turn * min(1, dt * (did === "turn" || did === "rise" ? 5 : 7));
    // The arms come up when he has seen the hero, and reach out when he has chosen his spot.
    const awake = held || did === "hunt" || did === "turn" || did === "step" || runs || f.state === "grab", grabs = held || f.state === "grab";
    b.up += ((awake && !down ? (grabs ? 1 : 0.86) : 0) - b.up) * min(1, dt * (grabs ? 9 : 4));
    const lunge = held ? 1 : grabs && !down ? clamp((5.4 - away) / 4, 0, 1) : 0;
    if (down) b.fall = min(1, b.fall + dt * 2.7);
    const e = b.fall * b.fall, s = sin(b.phase), c = cos(b.phase), w = b.swing, breath = sin(b.idle * 1.7) * 0.02, [L, R] = r.arms, [l1, l2] = r.legs;
    if (f.look === "leaper" && b.look === "leaper" && !held) {
      // On all fours, see brood.js. In the air he is as high as a man's chest.
      const how = down ? "lie" : { aim: "coil", pounce: "leap", sprawl: "lie" }[did] || "", u = down ? 0.5 : did === "aim" ? min(1, f.t / f.sign) : did === "pounce" ? min(1, f.t / WILD.air) : 0.5;
      stance("leaper", r, { do: how, u, idle: b.idle, phase: b.phase, move: 0 });
      g.position.set(f.x, how === "leap" ? 0.75 * sin(P * u) : 0, -f.z);
      g.rotation.set(0, b.yaw, down ? 1.3 * b.fall * b.fall * f.side : 0);
      return;
    }
    // ---------- legs ----------
    const stride = runs ? 1.02 : 0.5 * b.limp, knee = runs ? 1.5 : 0.75;
    if (did === "crawl" && !down) {
      limb(l1.up, 0.1 + s * 0.12, 0.12); limb(l1.low, 0.12); limb(l2.up, 0.06 - s * 0.16, -0.2); limb(l2.low, 0.5 + s * 0.3);
    } else {
      l1.up.rotation.set(-s * stride * w - max(0, c) * 0.25 * w, 0, -0.05); l1.low.rotation.set(0.08 + max(0, -c) * knee * w, 0, 0);
      l2.up.rotation.set(s * stride * w - max(0, -c) * 0.25 * w, 0, 0.07); l2.low.rotation.set(0.1 + max(0, c) * knee * w * (runs ? 1 : 0.6), 0, 0);
    }
    r.hips.position.y = 0.92 - 0.02 * w + abs(s) * (runs ? 0.09 : 0.03) * w;
    // ---------- body and head ----------
    let lean = 0.2 + breath + lunge * 0.24 + (runs ? 0.34 : 0.08) * w, tilt = sin(b.idle * 1.3 + f.turn) * 0.17 + 0.08, nod = -lean * 0.5;
    if (!awake) { lean = 0.24 + breath; nod = 0.28 + sin(b.idle * 0.7 + f.turn) * 0.14; }
    if (did === "crawl") { lean = -0.24 + sin(b.phase) * 0.06; nod = -0.95; tilt *= 0.5; }
    // Face to face: he looks right into the eyes of the hero.
    if (held) { lean = 0.22; nod = -0.42 + sin(clock * 17) * 0.06; tilt *= 0.4; }
    b.lean += (lean - b.lean) * min(1, dt * 8);
    r.torso.rotation.set(b.lean, s * (runs ? 0.26 : 0.12) * w, sin(b.idle * 0.9 + f.turn) * 0.05);
    // Eyes and hands stay on the hero although the body goes its own way.
    const look = held ? 0 : awake && !down ? clamp(atan2(dx, max(0.5, away)) - b.yaw, -0.9, 0.9) : 0;
    r.head.rotation.set(nod, look, tilt * (1 - lunge * 0.6));
    // ---------- arms ----------
    const claw = sin(b.idle * 9) * 0.14 * lunge, near = dx > 0 ? 1 : -1, pump = runs && !grabs ? 1 : 0;
    if (did === "crawl" && !down) {
      // Hand over hand through the grass.
      L.up.rotation.set(-2.5 - s * 0.55, 0, -0.25); L.low.rotation.set(-0.35 - max(0, s) * 0.5, 0, 0);
      R.up.rotation.set(-2.5 + s * 0.55, 0, 0.25); R.low.rotation.set(-0.35 - max(0, -s) * 0.5, 0, 0);
    } else if (pump) {
      L.up.rotation.set(-0.5 + s * 1.05, 0, -0.22); L.low.rotation.set(-1.25, 0, 0);
      R.up.rotation.set(-0.5 - s * 1.05, 0, 0.22); R.low.rotation.set(-1.25, 0, 0);
    } else {
      // Hanging arms: he has noticed nothing. Raised ones, wide apart, can be told from far away: he is coming. In the
      // last moment both of them go straight for the hero.
      const u = b.up, high = b.limp > 1, to = look * 0.9, g1 = sin(b.idle * 2.1) * 0.09, g2 = cos(b.idle * 1.8) * 0.09;
      L.up.rotation.set(mix(mix(-0.12, high ? -2 : -1.45, u) + g1, -1.62 + claw, lunge), 0, mix(-0.12 - 0.42 * u, to + (near > 0 ? 0.16 : -0.02), lunge));
      L.low.rotation.set(mix(-0.3 - 0.35 * u, -0.12, lunge), 0, 0);
      R.up.rotation.set(mix(mix(-0.06, high ? -1.4 : -2.05, u) + g2, -1.5 - claw, lunge), 0, mix(0.12 + 0.42 * u, to + (near < 0 ? -0.16 : 0.02), lunge));
      R.low.rotation.set(mix(-0.22 - 0.35 * u, -0.1, lunge), 0, 0);
    }
    if (down || did === "lie") { const q = down ? e : 1; for (const [a, k] of ARMS) { const o = a ? R : L; o.up.rotation.x *= 1 - q * 0.9; o.up.rotation.z += k * q * 0.8; o.low.rotation.x *= 1 - q * 0.8; } }
    // ---------- where he stands ----------
    // Whoever is run into stays in front of the eyes and is pushed aside, without a jump.
    if (!down && did !== "crawl") {
      if (!(b.push > 0.4)) b.slip = sign(-dx - run.vx * 0.1) || f.side;
      b.push = (f.hit ? 1 : clamp((1.2 - abs(dx)) / 0.5, 0, 1)) * max(0, 1.25 - away);
    }
    // Hit by something with an engine.
    if ((f.flung && down && f.speed !== undefined) || did === "sprawl8") { soar(b, run, dt); return; }
    // Hit by a motorcycle: he is carried along for a moment, turns over in the air and comes down beside the way.
    if (f.flung && down) {
      b.fly += dt;
      const t = min(1, b.fly / 0.85), out = 1 - (1 - t) * (1 - t), s1 = f.flung;
      g.position.set(f.x + s1 * out * (2.6 + (f.n % 3) * 0.7), max(0.12, sin(min(1, t * 1.15) * P) * (1.1 + (f.n % 4) * 0.16)), -f.z - out * (5.5 + (f.n % 5) * 0.7));
      g.rotation.set(-1.5 * min(1, t * 2.2) - (1 - t) * sin(t * P) * 1.1, b.yaw + s1 * out * 2.6, s1 * -0.5 * sin(t * P));
      return;
    }
    const x = f.x + b.slip * max(0, b.push - 0.4) * 1.8;
    // His face right before the face of the hero, and both hands on him.
    if (held) { const q = grasp?.near || 0; b.deep = grasp?.low || 0; g.position.set(run.x + sin(clock * 31) * 0.02, 0.02 * q - b.deep, -run.m - mix(0.98, 0.8, q)); g.rotation.set(0.06 + 0.12 * q + sin(clock * 23) * 0.03, 0, 0); if (grasp) { g.updateMatrixWorld(true); grasp.take(r); } return; }
    if (did === "crawl" && !down) { g.position.set(x - sin(b.yaw) * 0.9, 0.17 + abs(s) * 0.03, -f.z - cos(b.yaw) * 0.9); g.rotation.set(1.42, b.yaw, sin(b.phase) * 0.06); return; }
    // On his back like the others who have been lying here for long. Then he sits up, and stands.
    const flat = did === "lie" ? 1 : did === "rise" ? 1 - ease(clamp(f.t / 0.9, 0, 1)) : 0;
    if (flat > 0) { g.position.set(x, 0.12 * flat, -f.z); g.rotation.set(-1.5 * flat, b.yaw, 0); return; }
    // Whoever has held him from down there goes down there as well.
    g.position.set(x, down ? 0.12 * e - b.deep * (1 - e) : 0, -f.z + lunge * 0.22 - b.push - (down ? e * 0.35 : 0));
    g.rotation.set(down ? -1.5 * e : (runs ? 0.1 : 0.06) + lunge * 0.16, b.yaw, down ? 0.25 * e * f.side : sin(b.idle * 0.8 + f.turn) * 0.035 - (runs ? clamp(f.vx * 0.05, -0.2, 0.2) : 0));
  }
  const ARMS = [[0, -1], [1, 1]];
  // Hit by the car, or by the ram of a motorcycle, see ramming.js: he turns over in the air around his middle. Whom the car has met with the middle of its
  // bonnet slides over that, up the glass, and the glass throws him over the roof. The others go to their side. Nobody goes through the tin.
  // OVER: the outline of the car from its tail to its nose: how far before its middle, and how high it is there.
  const OVER = [[-2.9, 0], [-2.5, 0.9], [-1.5, 1], [-0.5, 1.36], [0.2, 1.36], [0.8, 0.98], [2.3, 0.88], [2.7, 0]], TURN = new T.Euler(0, 0, 0, "YXZ");
  const tin = (z) => { if (z <= OVER[0][0] || z >= OVER[7][0]) return 0; let i = 1; while (z > OVER[i][0]) i++; const [a, h] = OVER[i - 1], [c, k] = OVER[i]; return mix(h, k, (z - a) / (c - a)); };
  function soar(b, run, dt) {
    const f = b.f, { r } = b, g = r.g, s = f.flung || f.side, car = !!run.feel?.car, big = g.scale.y, half = 0.92 * big, u = (f.n * 0.37) % 1, w = (f.n * 0.61) % 1, v = (run.feel?.speed || 17) * min(1.3, f.speed ?? 1);
    if (!b.fly) {
      // From where he is, standing, in the air or on the flank of the car. how: he was torn off it at something, thrown off it, or has missed it.
      const { how } = b;
      r.hips.getWorldPosition(b.mid);
      if (how === "torn") b.v.set(s * (0.6 + w), 2 + u * 1.5, -v * (0.1 + 0.16 * u));
      else if (how === "miss") b.v.set(((f.mark ?? f.x) - (f.from || f.x)) * 1.6, 0.6, -2 - 2 * u);
      else if (how === "shed") b.v.set(s * (4.5 + 2.5 * w), 3 + u * 1.5, -v * 0.62);
      else b.v.set(s * (f.over ? 0.3 + 1.5 * w : 3 + 3 * w), (f.over ? 2.2 : 2.9) * f.high + u, -v * (f.over ? 0.4 + 0.16 * u : 0.46 + 0.2 * u));
      b.tip = how ? 0.9 : 0.35; b.spin = how === "torn" ? -9 - 3 * w : f.over ? 8 + 3 * w : 5 + 3 * w; b.twist = (s || 1) * (f.over ? w * 2 : 3.5 + 2 * u);
    }
    b.fly += dt;
    b.v.y -= 15 * dt;
    b.mid.addScaledVector(b.v, dt);
    const flat = abs(cos(b.tip)), low = (0.17 + 0.6 * flat) * big;
    if (car && run.by !== "foot") {
      const z = -b.mid.z - run.m + 1.26, h = tin(z), x = b.mid.x - run.x;
      // Over it, as long as he is above it. Or along its flank.
      if (h && f.over && abs(x) < 1.15) { const top = h + (0.16 + 0.2 * flat) * big; if (b.mid.y < top) { b.v.y = max(b.v.y, min(7, (top - b.mid.y) / max(dt, 0.008)) * 0.62); b.mid.y = top; } }
      else if (h && x * s < 1.3) b.mid.x = run.x + s * 1.3;
    }
    if (b.mid.y < low) {
      // Down. He slides on for a little and lies there.
      b.mid.y = low;
      b.v.y = b.v.y < -3 ? -b.v.y * 0.24 : 0;
      const k = Math.exp(-dt * 5);
      b.v.x *= k; b.v.z *= k; b.spin *= k * k; b.twist *= k;
      b.tip += (Math.round(b.tip / P - 0.5) * P + P / 2 - b.tip) * min(1, dt * 9);
    }
    b.tip += b.spin * dt; b.yaw += b.twist * dt;
    // Arms and legs fly about, and at last they only lie there.
    const wild = min(1, b.v.length() / 9), q = b.fly * 13 + f.n, [L, R] = r.arms, [l1, l2] = r.legs;
    l1.up.rotation.set(-0.15 + sin(q) * 0.9 * wild, 0, -0.14); l1.low.rotation.set(0.25 + (0.5 + 0.5 * cos(q)) * wild, 0, 0); l2.up.rotation.set(-0.1 - sin(q * 0.9) * 0.9 * wild, 0, 0.16); l2.low.rotation.set(0.2 + (0.5 - 0.5 * cos(q)) * wild, 0, 0);
    L.up.rotation.set(-0.3 - (1.1 + sin(q * 1.1)) * wild, 0, -0.9); L.low.rotation.set(-0.3, 0, 0); R.up.rotation.set(-0.3 - (1.1 - sin(q * 1.2)) * wild, 0, 0.9); R.low.rotation.set(-0.3, 0, 0);
    r.torso.rotation.set(0.1 + sin(q * 0.7) * 0.35 * wild, 0, sin(q * 0.5) * 0.25 * wild); r.head.rotation.set(sin(q * 0.8) * 0.5 * wild, 0, 0.2);
    TURN.set(b.tip, b.yaw, f.over ? 0 : s * -0.5 * wild);
    V.set(0, -half, 0).applyEuler(TURN);
    g.position.copy(b.mid).add(V); g.rotation.copy(TURN);
  }
  // Is he the one who has got hold of him?
  const has = (run, f) => run.held?.id === f.id || run.taken === f.id;

  return {
    // Everybody at once, once for every picture.
    move(run, dt, clock) {
      for (const f of run.near) {
        const away = f.z - run.m, shown = own ? own.shown(f, away, far) : seen ? away < far && away > -seen : f.state === "down" ? away > -2.6 : away < far && away > -1.25 && !(f.state === "past" && away < -1);
        if (shown || has(run, f)) f.body || take(f);
        else if (f.body) give(f.body);
      }
      for (let i = 0; i < top; i++) {
        const b = all[i], f = b.f, j = i * 6;
        // Whoever is no longer among those who matter has gone.
        if (f && f.z < run.m - (own ? 34 : 6 + seen)) give(b);
        if (b.sign) b.sign.visible = false;
        if (!b.f) { shade.setMatrixAt(i, NONE); glow[i * 2] = glow[i * 2 + 1] = 0; continue; }
        // Whoever is dead falls here as everybody does, also when somebody else says how he has held himself before.
        if (!own?.put(b, run, dt, clock) && !board?.put(b, run, dt)) put(b, run, dt, clock, has(run, f));
        // Whoever is behind the eye of whoever looks on is not drawn at all.
        if (own) b.r.g.visible = f.z - run.m > own.near; else if (seen) b.r.g.visible = -b.r.g.position.z - run.m > 1 - seen;
        // Never smaller than a thumb nail in the picture, however far he is, and gone when it is too late for it.
        const off = f.z - run.m;
        if (b.sign && brute && f.state !== "down" && off > 3) { const k = max(0.8, (off + seen) * 0.056) * (1 + 0.07 * sin(clock * 9)); b.sign.visible = true; b.sign.scale.set(k, k, 1); b.sign.position.set(b.r.g.position.x, 1.95 * brute + k * 0.55, b.r.g.position.z); b.sign.material.opacity = clamp((off - 3) / 6, 0, 1); }
        const p = b.r.g.position, flat = f.do === "crawl" || f.do === "lie" ? 1.5 : 1;
        // Of whoever flies it is there where his middle is.
        if (b.spin) M.makeScale(1.5, 1, 1.5).setPosition(b.mid.x, 0.03, b.mid.z); else M.makeScale(1.7 * flat, 1, 1.5 * flat).setPosition(p.x, 0.03, p.z + (f.do === "crawl" ? 0.8 : 0));
        shade.setMatrixAt(i, M);
        b.r.g.updateMatrixWorld(true);
        const e = b.r.head.matrixWorld.elements, on = own ? own.gleam(f) : f.state === "down" || f.do === "lie" ? 0 : 1;
        for (let k = 0; k < 2; k++) {
          const x = k ? 0.045 : -0.045, y = 0.158, z = 0.135;
          at[j + k * 3] = e[0] * x + e[4] * y + e[8] * z + e[12]; at[j + k * 3 + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; at[j + k * 3 + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
          // They only shine for somebody who is in front of them.
          glow[i * 2 + k] = on * max(0, min(1, e[10] * 2));
        }
      }
      omens.begin(dt);
      for (const f of run.near) {
        if (!f.line || (f.do !== "aim" && f.do !== "pounce") || f.state === "down" || !f.body) continue;
        const [a, z] = f.line, long = abs(z - a), sure = f.do === "pounce";
        omens.put(LINE, HUES.leaper, (a + z) / 2, 0, -f.z, 0.62, { fill: sure ? 1 : min(1, f.t / f.sign), light: sure ? 1 - f.t / WILD.air : min(1, f.t * 8), long: long / 2, own: long, turn: z > a ? P / 2 : -P / 2 });
      }
      for (let i = waves.length; i--; ) { const w = waves[i]; if ((w.t += dt) > 0.5) waves.splice(i, 1); else omens.put(WAVE, HUES.bloater, w.x, 0, w.z, WILD.blast, { fill: w.t / 0.5, light: 1.3 * (1 - w.t * 2) }); }
      omens.end();
      shade.instanceMatrix.needsUpdate = true;
      eyes.attributes.position.needsUpdate = eyes.attributes.glow.needsUpdate = true;
    },
    // Somebody has burst: of him only the skin is left.
    burst(f) { waves.push({ x: f.x, z: -f.z, t: 0 }); if (f.body?.r.more?.belly) f.body.r.more.belly.scale.setScalar(0.3); },
    show(on) { for (const b of all) if (!b.f) b.r.g.visible = on; },
    // He sees less far than before: whoever gets out of a car stands in thicker fog.
    reach(v) { far = v; gleam.uniforms.reach.value = v; if (brute) for (const b of all) if (b.look === "heavy") b.r.g.scale.setScalar(1); brute = 0; },
    size(h) { gleam.uniforms.size.value = h; },
    // The head of somebody in the world, or null when he has no body.
    head(f, out) { return f.body ? out.setFromMatrixPosition(f.body.r.head.matrixWorld) : null; },
    get drawn() { let n = 0; for (const b of all) if (b.f) n++; return n; },
    clear() { shade.dispose(); alert?.dispose(); for (const m of red.values()) m.dispose(); },
    V,
  };
}
