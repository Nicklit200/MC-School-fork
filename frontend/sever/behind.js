// The ride from outside: he sees himself on his bicycle or his motorcycle, from behind and a little from above. How he treads and leans into the bend,
// looks over his shoulder, shoots, binds his arm, and how he goes down with it and gets up again. The rules: chase.js and roads.js, the bodies of the
// others: chaseview.js, the camera: follow.js, what flies up from under his wheels: spray.js, the road around it: fog.js.
import * as T from "three";
import { createFollow } from "./follow.js";
import { ITEMS } from "./data.js";
import { reveal } from "./gearup.js";
import { hold } from "./grasp.js";
import { coarsely, dispose, item } from "./models.js";
import { bare } from "./gunmods.js";
import { mount, moves, sit, weld } from "./mounts.js";
import { jolt } from "./people3d.js";
import { flames, ray } from "./rideglow.js";
import { createBits, createPuffs, shatter } from "./spray.js";
import { createTumble } from "./tumble.js";

const P = Math.PI, { sin, cos, abs, min, max, sign, atan2, hypot, random } = Math, clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v), mix = (a, b, t) => a + (b - a) * t;
// What somebody does who is after him.
const AFTER = new Set(["come", "chase", "reach", "hang", "ride"]), SIDES = [-1, 1];
// How far it leans over in the sharpest bend, and when somebody has pulled it nearly to the ground, in radians.
const BEND = { bike: 0.4, moto: 0.52 }, LEANS = 0.74;
const A = new T.Vector3(), B = new T.Vector3(), M = new T.Matrix4(), Q = new T.Quaternion(), EU = new T.Euler(), DOWN = new T.Vector3(0, -1, 0), FAR = new T.Vector3();

// figure: makes the hero in his own clothes, with his weapons on him. grade: the box of the bicycle, kit: what hangs on the motorcycle, gun: what he shoots
// with, guns: all he may take for that on this ride, steel: his knife, soft: the picture of a puff. dirt: the colour of the way, wet: how deep its ruts are.
export function createBehind({ scene, soft, by, figure, grade = 0, kit = {}, gun = null, guns = gun ? [gun] : [], steel = "knife", dirt = 0xd2bf9c, wet = 1, steady = false, mild = false }) {
  const moto = by === "moto", eye = createFollow(by, steady), all = new T.Group(), m = coarsely(() => mount(moto ? "moto" : "bike", grade, kit)), r = figure(), bits = createBits(scene), puffs = createPuffs(scene, soft, mild ? 40 : 72);
  m.stand?.removeFromParent();
  r.fists?.(true, true);
  r.g.rotation.order = m.g.rotation.order = "YXZ";
  all.add(m.g, r.g);
  // All of it is a handful of meshes, with everything that hangs on him. Only his guns come and go.
  reveal(r, "");
  weld([m.g, ...(r.kit?.list || []).filter((o) => o.away?.visible && ITEMS[o.k].slot !== "gun").map((o) => o.away)], [m.body, m.bar, m.fore, m.rear, m.crank, r.hips, r.torso, ...r.legs.map((l) => l.up)].filter(Boolean), all);
  all.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = false; o.frustumCulled = false; } });
  all.rotation.order = "YXZ";
  scene.add(all);
  // The shadow below both of them: long, dark in its middle.
  const shade = new T.InstancedMesh(new T.PlaneGeometry(1, 1).rotateX(-P / 2), new T.ShaderMaterial({
    transparent: true, depthWrite: false, vertexShader: "varying vec2 vU; void main() { vU = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.); }",
    fragmentShader: "varying vec2 vU; void main() { gl_FragColor = vec4(.02, .016, .012, .68 * smoothstep(1., .12, length(vU))); }",
  }), 2), blot = (i, x, z, turn, wide, long) => shade.setMatrixAt(i, M.compose(A.set(x, 0.035, z), Q.setFromEuler(EU.set(0, turn, 0)), B.set(wide, 1, long)));
  shade.renderOrder = 1; shade.frustumCulled = false;
  scene.add(shade);
  // With the searchlight the light is wide and goes far, and at the lamp itself there is a star.
  const light = moto ? ray(!!kit.lamp) : null, star = light && new T.Sprite(new T.SpriteMaterial({ map: soft, color: 0xffe6b8, transparent: true, opacity: 0.9, depthWrite: false, fog: false, blending: T.AdditiveBlending }));
  if (light) { light.position.set(0, 0.06, m.lamp[2] + 0.2); star.position.fromArray(m.lamp); star.scale.setScalar(kit.lamp ? 0.8 : 0.45); all.add(light); m.g.add(star); }
  const fire = kit.turbo ? flames() : null;
  if (fire) m.g.add(fire);
  // What he shoots with lies in his right hand as soon as there is somebody to shoot at.
  const fist = new T.Group(), muzzle = new T.Object3D(), flash = new T.Sprite(new T.SpriteMaterial({ map: soft, color: 0xffd890, transparent: true, depthWrite: false, fog: false, blending: T.AdditiveBlending }));
  fist.position.set(0, -0.03, 0.03); fist.visible = false;
  r.arms[0].hand.add(fist);
  const barrels = {};
  for (const k of guns) if (!barrels[k]) { const q = item(k).mesh(fist); q.rotation.x = P; barrels[k] = { q, end: -new T.Box3().setFromObject(q, true).max.y }; q.visible = false; q.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = false; }); }
  // The one in front lies in his hand, the others hang on him.
  const arms = (k) => { for (const [v, { q, end }] of Object.entries(barrels)) { q.visible = v === k; if (v === k) muzzle.position.set(0, end, 0.02); } };
  arms(gun);
  fist.add(muzzle);
  flash.scale.setScalar(0.9); flash.visible = false; flash.renderOrder = 7;
  scene.add(flash);
  // His knife, as long as somebody is over him.
  const knife = new T.Group();
  knife.position.set(0, -0.03, 0.03); knife.visible = false;
  r.arms[0].hand.add(knife);
  item(steel).mesh(knife).rotation.x = P / 2 - 0.25;
  knife.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = false; });
  const tumble = createTumble({ all, m, r, moto, knife, bits, puffs, dirt });
  // What he binds his arm with: the roll in his right hand, the strip that runs off it, and the white sleeve that grows on his left arm and stays there.
  const linen = new T.MeshStandardMaterial({ color: 0xf1eadb, roughness: 0.95 }), cloth = (g, at) => { const q = new T.Mesh(g, linen); q.visible = q.frustumCulled = false; at.add(q); return q; };
  const sleeve = cloth(new T.CylinderGeometry(0.088, 0.082, 1, 12, 1, true), r.arms[1].up), roll = cloth(new T.CylinderGeometry(0.042, 0.042, 0.075, 12).rotateX(P / 2), r.arms[0].hand), strip = cloth(new T.BoxGeometry(0.05, 0.006, 1), scene);
  roll.position.set(0, -0.06, 0.03);

  // What is behind his seat: the edge of the box, or of the blanket on the bags. Where somebody would sit there, and where something lies on top of it.
  const RACK = moto ? [0.36, 0.95, -0.7] : grade ? [0.36, 1.42, -0.52] : [0.28, 1.18, -0.5], SEAT = moto ? [1, -0.72] : [1.2, -0.7], LOAD = moto ? [0.97, -0.5] : grade ? [1.62, -0.56] : [1.2, -0.44];
  let far = 0, pedal = 0, turn = 0, lean = 0, swing = 0, yaw = 0, look = 0, fear = 0, haste = 0, aim = 0, mark = null, kick = 0, drawn = null, revs = 0, dust = 0, hop = 0, high = false, peek = 0, tend = 0, last = 0, pace = 0, from = 0, over = false, glide = 0, stands = 0, bow = 0, whole = 0, after = 0, post = 0;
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
  // The way is at its end, or he has nothing left to hold on with: nobody counts metres any more, but it still rolls on for a few.
  function coast(dt) { pace *= Math.exp(-dt * (over ? 3.4 : 1.9)); if (pace < 0.05) pace = 0; glide += pace * dt; return pace; }
  // What he has ridden straight into, and on which side of it there is room for him to get past.
  function struck(run) {
    for (const o of run.things) if (o.high && abs(o.z - o.d - 0.3 - run.m) < 0.9 && abs(o.x - run.x) < o.w + 0.6) { const q = sign(run.x - o.x) || 1, s = abs(o.x + q * (o.w + 0.45)) > run.feel.side ? -sign(o.x) : q; return { o, s, x: o.x + s * (o.w + 0.65) - run.x }; }
    return null;
  }
  // Something high stands right on his way, and he comes up to it: that he must not fail to see.
  function ahead(run) {
    for (const o of run.things) { if (o.z - o.d > run.m + 30) break; if (o.high && o.z + o.d > run.m && abs(o.x - run.x) < o.w + 0.5) return true; }
    return false;
  }
  // ---------- on it ----------
  function ride(run, dt, clock) {
    const { feel, chase: c } = run, on = run.state === "run" ? 1 : 0, pace = run.pace ?? 1, v = on ? feel.speed * pace : coast(dt), way = clamp(run.vx / feel.strafe, -1.2, 1.2), hang = c ? c.hang[-1] || c.hang[1] : null, two = c && c.hang[-1] && c.hang[1], tilt = c?.tilt || 0, hot = run.trim?.boost > 0;
    watch(run, dt);
    // Whoever hangs there tears at it: it wobbles, the more the longer he pulls, and with one on every side it is thrown to and fro.
    const tug = hang || c?.seat ? 1 : 0, wild = tug * (two ? 0.1 : 0.025 + 0.085 * abs(tilt)), wob = (sin(clock * 7.1) + 0.5 * sin(clock * 11.3 + 1)) * wild;
    // It has weight: it comes over a little late, and a little too far.
    const h = min(dt, 0.05);
    swing += ((way * BEND[by] + tilt * LEANS + wob - lean) * 95 - swing * 13) * h;
    lean += swing * h;
    yaw = mix(yaw, way * 0.3, min(1, dt * 9));
    turn = mix(turn, -way * 0.3 + wob * 1.6, min(1, dt * 11));
    after = 0;
    if (c) for (const f of run.near) if (AFTER.has(f.do) && f.state !== "down") after++;
    fear += (min(1, after / 2) - fear) * min(1, dt * 2.5);
    // With them behind him he stands on the pedals.
    haste += ((m.crank && after && !run.cure && !hang && pace > 0.7 ? 1 : 0) - haste) * min(1, dt * 3);
    far += v * dt; pedal += on * v * dt * 0.62;
    stands += ((!on && v < 1.5 ? 1 : 0) - stands) * min(1, dt * 5);
    const tread = m.crank ? sin(pedal) : 0, rough = (sin(far * 1.7) * 0.5 + sin(far * 3.1 + 1) * 0.5) * 0.014 * pace + (moto ? sin(clock * 190) * 0.0025 : 0);
    hop = max(0, hop - dt / (high ? 0.5 : 0.55));
    const air = hop > 0 && !high ? sin((1 - hop) * P) * 0.34 : 0, dive = hop > 0 ? (high ? sin((1 - hop) * P) * 0.3 : -cos((1 - hop) * P) * 0.26 * sin((1 - hop) * P) ** 0.5) : 0;
    all.rotation.set(0, P - yaw, 0);
    m.g.position.y = rough + air; m.g.rotation.set(dive, 0, lean - haste * tread * 0.09 - stands * 0.1);
    r.g.position.set(0, rough * 0.6 + air * 1.15, m.seat[2]); r.g.rotation.set(dive * 0.5, 0, lean - stands * 0.1);
    moves(m, far, turn, pedal);
    const s = hang && !two ? sign(hang.side) : 0, twist = -s * (0.22 + 0.25 * abs(tilt));
    sit(r, m, 1, pedal, { hurry: 0.55 + 0.35 * fear + (hot ? 0.9 : 0), look: mix(clamp(-look, -1.25, 1.25), 0.5, tend), sway: m.crank ? tread * (0.5 + haste * 0.8) : 0, stand: haste, tip: -tilt * 0.34 + way * (moto ? 0.16 : 0.05) + bow * 0.62, twist: twist - clamp(look, -0.6, 0.6) * 0.4, free: aim > 0.3 || tend > 0.3 ? 0 : -1 });
    r.head.rotation.x += 0.35 * tend;
    bow = 0;
    // He is there: it stands, and so does he, with one foot on the ground.
    if (stands > 0.01) { const { up, low } = r.legs[1]; up.rotation.x += (-0.12 - up.rotation.x) * stands; up.rotation.z += (0.34 - up.rotation.z) * stands; low.rotation.x += (0.12 - low.rotation.x) * stands; }
    if (r.load) jolt(r, m.crank ? pedal : far * 1.1, pace * 0.8);
    // An engine turns faster with every gear, and drops back when he shifts up.
    const gear = pace < 0.34 ? 0 : pace < 0.68 ? 1 : 2;
    if (moto) revs += ((run.off ? 0.12 : [0.35 + pace * 1.7, 0.3 + (pace - 0.34) * 1.6, 0.45 + (pace - 0.68) * 0.9][gear]) - revs) * min(1, dt * 7);
    return v;
  }
  // He binds his left arm above the elbow: that hand stays on the bar, the other one goes round and round it with the roll.
  function binds(run, dt, clock) {
    tend += ((run.cure ? 1 : 0) - tend) * min(1, dt * 7);
    if (tend < 0.01) tend = 0;
    roll.visible = strip.visible = !!run.cure && tend > 0.5;
    if (!tend) return;
    const [right, left] = r.arms, u = run.cure ? min(1, run.cure.t / run.cure.long) : 1, turn = clock * 8.5, y = -0.07 - 0.11 * u;
    if (run.cure) { const long = 0.03 + 0.12 * u; sleeve.visible = tend > 0.5; sleeve.scale.y = long; sleeve.position.y = -0.065 - long / 2; }
    all.updateMatrixWorld(true);
    left.up.localToWorld(A.set(cos(turn) * 0.13 - 0.03, y, sin(turn) * 0.13 + 0.02));
    hold(right, A, B.set(0.7, -0.8, -0.3), tend);
    right.hand.rotation.set(right.hand.rotation.x * (1 - tend), right.hand.rotation.y * (1 - tend), right.hand.rotation.z * (1 - tend));
    if (!strip.visible) return;
    right.hand.updateWorldMatrix(true, false); roll.updateWorldMatrix(false, false);
    A.setFromMatrixPosition(roll.matrixWorld); left.up.localToWorld(B.set(cos(turn + 0.7) * 0.085, y, sin(turn + 0.7) * 0.085));
    strip.position.copy(A).lerp(B, 0.5); strip.scale.z = A.distanceTo(B); strip.lookAt(B);
  }
  // His right arm goes out to whoever he aims at, straight, and the gun lies along it.
  function shoots(run, dt) {
    const busy = run.cure || run.off || run.state !== "run", want = gun && mark && !busy ? 1 : 0;
    kick = max(0, kick - dt * 5);
    aim += (want - aim) * min(1, dt * (want ? 13 : 7));
    if (aim < 0.01) aim = 0;
    const now = aim > 0.4 ? bare(gun) : "";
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
    if (v < 1 || (dust -= dt * (0.4 + v / 18)) > 0) return;
    const hard = clamp(abs(run.vx) / run.feel.strafe), s = -sign(run.vx) || 1, bx = run.x - sin(yaw) * 0.6, bz = -run.m + 0.75, rut = wet > 0.3 && abs(abs(run.x) - 1.02) < 0.4;
    dust = rut ? 0.035 : 0.05;
    if (rut) {
      // To both sides, as high as his knees, and the wheel carries some of it up with it.
      for (const q of SIDES) { bits.add(bx + q * 0.06, 0.06, bz - random(), q * (1.1 + random() * 1.7), 1.4 + random() * 1.7, -v * (0.5 + random() * 0.3), 0.016 + random() * 0.02, random() < 0.5 ? 0xc3cdca : 0x7f7666, 0.5, 2.2); puffs.add(bx + q * 0.16, 0.14, bz - random() * 0.5, q * (0.9 + random()), 0.9 + random() * 0.8, -v * 0.36, 0.42, 1.9, 0xe2e6de, 0.75, 0.4); }
    } else puffs.add(bx + s * hard * 0.12 + (random() - 0.5) * 0.3, 0.1, bz - random() * 0.35, s * hard * 2.2 + (random() - 0.5) * 1.5, 0.6 + random() * 0.8, -v * (0.5 + random() * 0.28), 0.42, 2.1 + hard * 1.2, dirt, (moto ? 0.66 : 0.52) + 0.3 * hard, 0.7);
    // Leaves and clods, where it throws itself around.
    if (hard > 0.5 && random() < 0.5) bits.add(bx, 0.08, bz, s * (1 + random() * 2.4), 1 + random() * 1.8, -v * 0.5, 0.035 + random() * 0.05, random() < 0.5 ? 0x5a4630 : 0xb08a48, 0.7, 0.6);
  }
  return {
    all, m, r, bits, puffs,
    // How many of them are after him.
    get after() { return after; },
    get lean() { return lean; }, get yaw() { return yaw; }, get revs() { return revs; },
    // Where something of him is in the world: his shoulder, his backpack or what is behind his seat, each on the side s, his chest, or the place behind him.
    spot(k, s, o) {
      if (k === "shoulder") { r.arms[s > 0 ? 0 : 1].up.getWorldPosition(o); o.y += 0.05; return o; }
      if (k === "pack") return o.set(-s * 0.14, 0.36, -0.2).applyMatrix4(r.torso.matrixWorld);
      if (k === "chest") return tumble.on ? o.copy(tumble.chest) : o.set(0, 0.3, 0.05).applyMatrix4(r.torso.matrixWorld);
      return (k === "rack" ? o.set(-s * RACK[0], RACK[1], RACK[2]) : k === "load" ? o.set(0, ...LOAD) : o.set(0, ...SEAT)).applyMatrix4(m.g.matrixWorld);
    },
    // Whoever is over him, where his chest is: that is what he defends himself against.
    set foe(p) { tumble.foe = p; },
    stab() { tumble.stab(); },
    // Something throws him over the handlebar. side: where it is, he flies past it on the other one.
    thrown(side) { from = -side; },
    // The last of his health is gone, and nobody has got hold of him: down he goes. side: where it came from.
    die(side) { if (!tumble.on) { over = true; from = side; } },
    // So much farther than the rules say he has rolled when it was over.
    get glide() { return glide; },
    // Where what he rides is, for those who stand around it.
    bike(o) { return m.g.getWorldPosition(o); },
    // He leans out of the saddle, from -1 to 1, and the arm on the side s goes to a place in the world. k: how much of it. Both for one picture.
    bow(v) { bow = v; },
    reach(s, at, k) { if (tumble.on || !k) return; const a = r.arms[s > 0 ? 0 : 1]; hold(a, at, B.set(s * 0.6, 0.5, 0.4), k); a.hand.rotation.set(a.hand.rotation.x * (1 - k), a.hand.rotation.y * (1 - k), a.hand.rotation.z * (1 - k)); },
    // Somebody is torn off at something right beside him: for a moment that is to be seen as well.
    passes() { post = 1; this.jerk(); },
    // Somebody tears at it.
    jerk() { swing += (random() < 0.5 ? -1 : 1) * 2.2; },
    // f: whoever he could hit right now, or nobody.
    aim(f) { mark = f; },
    // A shot goes off. Where its flash and its streak begin.
    shot(f, out) { kick = 1; mark = f; aim = max(aim, 0.75); return this.muzzle(out); },
    muzzle(out) { return muzzle.getWorldPosition(out); },
    disarm() { gun = null; },
    arm(k) { gun = k; arms(k); aim = min(aim, 0.3); drawn = null; },
    // The gun in his hand while he aims, for the light of a laser.
    barrel: () => (fist.visible && aim > 0.8 ? barrels[gun]?.q : null),
    // The plough throws somebody aside: a jolt, and dirt flies. big: one of the heavy ones.
    ram(big) { swing += (random() < 0.5 ? -1 : 1) * (big ? 1.6 : 0.7); for (let i = 0; i < (big ? 12 : 6); i++) { const q = (random() - 0.5) * 2; puffs.add(all.position.x + q * 0.5, 0.2 + random() * 0.5, all.position.z - 1.3, q * 3, 0.8 + random() * 1.4, -3 - random() * 3, 0.45, 2.4, dirt, 0.55, 0.6); bits.add(all.position.x + q * 0.4, 0.2, all.position.z - 1.3, q * 5, 1.5 + random() * 2.5, -6 - random() * 6, 0.04 + random() * 0.05, random() < 0.5 ? 0x5a4630 : 0xb08a48, 0.7); } },
    // He has run into something: over a low thing he hops, a high one stops him.
    trip(tall) { hop = 1; high = tall; for (let i = 0; i < 5; i++) puffs.add(all.position.x + (random() - 0.5), 0.15, all.position.z - 0.4, (random() - 0.5) * 2, 0.8 + random(), -3, 0.5, 2, dirt, 0.5, 0.8); },
    move(run, dt, cam, z, clock, shake) {
      const { x } = run, way = clamp(run.vx / run.feel.strafe, -1, 1);
      if ((run.off && (!tumble.on || tumble.rises)) || (over && !tumble.on)) { 
        const q = run.off?.crash ? struck(run) : null;
        tumble.begin({ side: q?.s || run.off?.side || from || sign(x - last), tip: !run.off || !!run.off.tip, lean, v: pace, shift: last - x, beyond: q && q.x });
        if (q) shatter({ bits, puffs }, q.o, mix(last, q.o.x, 0.5), -(q.o.z - q.o.d) + 0.1);
        from = 0;
      }
      all.position.set(x, 0, z);
      if (tumble.on) {
        // He has let go of everything, and lies there with it.
        if (aim || tend || fist.visible) { aim = tend = 0; drawn = null; fist.visible = roll.visible = strip.visible = false; reveal(r, ""); }
        yaw = mix(yaw, 0, min(1, dt * 9)); turn = mix(turn, 0.5, min(1, dt * 4)); lean = swing = look = haste = hop = 0;
        all.rotation.set(0, P - yaw, 0);
        far += tumble.move(run, dt, clock) * dt;
        if (over && !run.off) coast(dt);
        moves(m, far, turn, pedal);
      } else {
        const v = ride(run, dt, clock);
        binds(run, dt, clock);
        shoots(run, dt);
        throws(run, dt, v);
        pace = v;
      }
      last = x;
      const lies = tumble.lies;
      blot(0, x + sin(lean) * 0.55, z + 0.05, -yaw, 1.5 + abs(lean) * 1.3, moto ? 3.5 : 3);
      if (tumble.on) { m.g.getWorldPosition(A); blot(0, A.x, A.z, -yaw, 2.2, moto ? 3.5 : 3); r.hips.getWorldPosition(A); blot(1, A.x, A.z, 0, 2.1, 1.3); } else blot(1, 0, 0, 0, 0, 0);
      shade.instanceMatrix.needsUpdate = true;
      if (light) { light.rotation.y = turn * 0.7; light.material.uniforms.glow.value = ((kit.lamp ? 0.62 : 0.42) + sin(clock * 27) * 0.015) * (1 - 0.7 * lies); }
      if (fire) { const { burn, t, lean: tilt } = fire.material.uniforms, hot = run.trim?.boost > 0; burn.value += ((hot ? 1 : 0) - burn.value) * min(1, dt * (hot ? 14 : 7)); t.value = clock; tilt.value = m.g.rotation.z; fire.visible = burn.value > 0.02; }
      puffs.move(dt); bits.move(dt);
      whole += ((ahead(run) ? 1 : 0) - whole) * min(1, dt * 7); post = max(0, post - dt * 1.6);
      eye.move(cam, { x: x + tumble.beside * lies, z: z - tumble.ahead * lies, sway: way, shake, rush: run.trim?.boost > 0 ? 1 : 0, lies, lean, whole, beside: min(1, post * 2) }, dt, clock);
      // Whoever holds on to him wants to know where he is.
      all.updateMatrixWorld(true);
      flash.visible = kick > 0.72;
      if (flash.visible) flash.position.setFromMatrixPosition(muzzle.matrixWorld);
    },
    size(h) { puffs.size(h); },
    // All that hides until it is needed is to be seen for one picture. Returns what hides it again.
    show() { const list = [fist, flash, knife, sleeve, roll, strip, fire, bits.m, puffs.m].filter((o) => o && !o.visible); for (const o of list) o.visible = true; return () => { for (const o of list) o.visible = false; }; },
    clear() { bits.clear(); puffs.clear(); dispose(all); shade.dispose(); shade.material.dispose(); flash.material.dispose(); linen.dispose(); for (const o of [light, star, fire]) o?.material.dispose(); },
  };
}
