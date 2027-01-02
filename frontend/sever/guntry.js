// He tries out what he has built: his eye goes behind the gun, far back in the dark a steel plate comes down, and the gun fires at it three times,
// or one burst. With its own sound and its own kick, with the flash, the smoke and the casings it has, with a silencer hardly more than a breath,
// and as close together as it shoots out there. It costs him nothing. The stage is gunstage.js, who asks for it is gunshop.js.
import * as T from "three";
import { specOf } from "./gunmods.js";
import { rateOf, sureOf } from "./guns.js";
import { Kit } from "./models.js";

const P = Math.PI, { sin, cos, max, min, sqrt, exp, abs } = Math, V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), rnd = (a, b) => a + Math.random() * (b - a);
const soft = (u) => u * u * (3 - 2 * u), clamp = (v) => max(0, min(1, v));
// Which of its parts move when it fires, by their names at the table, see table.js. A gun that has none of them only kicks.
export const WORKS = { pistol: ["slide"], smg: ["bolt"], rifle: ["bolt"], carbine: ["bolt"], crossbow: ["arrow"], minigun: ["barrels", "ring"] };
// far: so far back it goes, at: so long after the shot, back, home: how long it takes. by: his hand does it, and one hears it.
const CYCLE = { pistol: { far: 0.062, at: 0, back: 0.03, home: 0.085 }, smg: { far: 0.06, at: 0, back: 0.028, home: 0.05 }, rifle: { far: 0.075, at: 0.2, back: 0.11, home: 0.15, by: true }, carbine: { far: 0.07, at: 0.12, back: 0.07, home: 0.1, by: true } };
// What jumps out of it: how long and how thick. Nothing out of the bow and out of the two barrels.
const CASE = { pistol: [0.03, 0.0075], smg: [0.04, 0.0075], rifle: [0.062, 0.009], carbine: [0.055, 0.009], minigun: [0.05, 0.0075] };
// From where he looks, and how far back the plate hangs. FALL: so far down its casings find stone.
const VIEW = { yaw: 0.98, roll: 0.12, zoom: 1.06 }, DEEP = -5.7, WIDE = 0.64, FALL = -1.72, AFTER = 1.15, READY = 0.46;
const BRASS = 0xc79440;

// A star of fire, never the same twice because it is turned every time.
function star() {
  const c = document.createElement("canvas"), n = (c.width = c.height = 128), x = c.getContext("2d"), t = (x.globalCompositeOperation = "lighter");
  const ball = (r, stops) => { const g = x.createRadialGradient(0, 0, 0, 0, 0, r); for (const [at, hue] of stops) g.addColorStop(at, hue); x.fillStyle = g; x.fillRect(-r, -r, r * 2, r * 2); };
  x.translate(n / 2, n / 2);
  for (const [a, l, w] of [[0.1, 62, 9], [1.35, 47, 7], [2.5, 58, 8], [3.7, 50, 9], [4.75, 60, 7], [5.6, 38, 6]]) { x.save(); x.rotate(a); x.translate(l * 0.42, 0); x.scale(1, w / l); ball(l * 0.58, [[0, "rgba(255,214,140,.95)"], [0.4, "rgba(255,160,70,.5)"], [1, "rgba(255,110,30,0)"]]); x.restore(); }
  ball(34, [[0, "rgba(255,255,244,1)"], [0.3, "rgba(255,236,178,.95)"], [0.65, "rgba(255,166,76,.4)"], [1, "rgba(255,120,40,0)"]]);
  return t && Object.assign(new T.CanvasTexture(c), { colorSpace: T.SRGBColorSpace });
}

export function createTry(stage, { s, play, buzz, steady }) {
  const { scene, gun, hold } = stage, junk = [], keep = (o) => (junk.push(o), o), map = keep(star()), more = { blending: T.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false, transparent: true };
  const fire = [0, 1].map((i) => { const m = new T.Sprite(keep(new T.SpriteMaterial({ map, opacity: 0, depthTest: !i, ...more }))); m.visible = false; m.renderOrder = 12 + i; scene.add(m); return m; });
  const streak = new T.Mesh(keep(new T.BoxGeometry(1, 1, 1)), keep(new T.MeshBasicMaterial({ color: 0xffdca0, opacity: 0, ...more })));
  streak.visible = false;
  scene.add(streak);
  // The plate on its two chains: it swings around the place where they hang.
  const hang = new T.Group(), plate = new T.Group();
  const kit = new Kit(), round = new T.CylinderGeometry(1, 1, 1, 30).rotateX(P / 2), ring = (r, w) => new T.RingGeometry(r - w, r, 36);
  kit.add("shiny", round, 0x1d2427, [0, 0, 0], [WIDE, WIDE, 0.07]);
  for (const [r, w] of [[0.59, 0.03], [0.36, 0.028], [0.1, 0.1]]) kit.add("plain", ring(r, w), 0x6f7671, [0, 0, 0.038]);
  for (const x of [-0.4, 0.4]) for (let i = 0; i < 12; i++) kit.add("shiny", i % 2 ? CHAIN[0] : CHAIN[1], 0x59646a, [x, 0.52 + i * 0.15, 0]);
  kit.mesh(plate);
  plate.traverse((m) => { if (m.isMesh) m.castShadow = m.receiveShadow = false; });
  plate.position.y = -2.3;
  hang.add(plate);
  hang.visible = false;
  scene.add(hang);
  // Casings: as many as are in the air at once.
  const shell = new Kit().add("shiny", new T.CylinderGeometry(1, 1, 1, 9), BRASS).add("shiny", new T.CylinderGeometry(1.12, 1.12, 0.08, 9), 0x8d672c, [0, -0.5, 0]), first = shell.mesh().children[0], shells = Array.from({ length: 12 }, () => { const m = new T.Mesh(first.geometry, first.material); m.visible = false; m.castShadow = false; scene.add(m); return { m, life: 0, v: V(), w: V(), hits: 0 }; });
  junk.push(first.geometry, ...[round]);

  const v = V(), v2 = V(), dir = V(), mouth = V(), goal = V(), q = new T.Quaternion(), later = [];
  let o = null, it = null, m = null, t = 0, left = 0, next = 0, over = 0, cycle = -1, life = 0, swing = 0, sway = 0, fume = 0, spin = 0, thrown = false, calm = false;
  const aimed = () => { dir.set(0, 1, 0).applyQuaternion(hold.getWorldQuaternion(q)).normalize(); gun.updateWorldMatrix(true, false); return gun.localToWorld(mouth.set(m.across[(left + 1) % m.across.length] || 0, m.mouth, m.axis)); };
  function load() { const auto = it.auto; left = auto ? (it.spin ? 18 : 9) : it.spread || o.k === "crossbow" ? 2 : 3; }
  function shot() {
    left--;
    const sec = rateOf(s, o), power = it.auto ? 0.34 : it.spread ? 1.6 : min(1.35, it.dmg / 44);
    next += it.auto ? sec : max(0.36, min(0.95, sec));
    if (left <= 0) over = t + AFTER;
    aimed();
    play(it.sound || (it.spread ? "blast" : "shot"));
    buzz(it.auto ? 8 : 20);
    // Each one throws it in its own way: a light one jumps with its mouth, a heavy one goes back.
    if (o.k === "crossbow") stage.kick(-1.1, 0.25, 0.1); else stage.kick(1.5 * power, (o.k === "pistol" ? 3.6 : 1.35) * power, rnd(-0.5, 0.5) * power);
    if (!steady()) stage.shake(it.auto ? 0.42 : it.spread ? 1.1 : it.quiet ? 0.35 : 0.72);
    if (!it.quiet) {
      const big = (it.spread ? 2.3 : it.auto ? 1.15 : 1.5) * rnd(0.85, 1.15);
      life = it.auto ? 0.045 : 0.06;
      fire.forEach((f, i) => { f.visible = true; f.position.copy(mouth).addScaledVector(dir, i ? 0.02 : 0.16); f.scale.setScalar(big * (i ? 2.1 : 1)); f.material.opacity = i ? 0.34 : 1; f.material.rotation = rnd(0, 6.3); });
      stage.blaze(v.copy(mouth).addScaledVector(dir, 0.25).add(v2.set(-0.1, 0.16, 0.3)), it.spread ? 1.7 : it.auto ? 0.85 : 1.2);
      stage.sparks(mouth, it.spread ? 12 : 5, { far: 0.7, size: 0.035, way: v2.copy(dir).multiplyScalar(2.6) });
      const long = mouth.distanceTo(goal);
      streak.visible = true; streak.material.opacity = 0.5; streak.position.copy(mouth).lerp(goal, rnd(0.45, 0.6)); streak.scale.set(0.014, 0.014, long * 0.5); streak.lookAt(goal);
    }
    stage.puff(mouth, it.spread ? 5 : it.auto ? 1 : 3, { way: v2.copy(dir).multiplyScalar(1.1), big: 0.1, grow: 0.42, a: it.quiet ? 0.09 : 0.15, life: 1.1 });
    cycle = 0; thrown = false;
    // Where it strikes: the surer it is, the closer to the middle. What goes past the plate strikes the wall.
    const wide = (1 - sureOf(s, o) / 100) * 1.9;
    for (let i = 0; i < (it.spread ? 6 : 1); i++) { const a = rnd(0, 2 * P), r = (it.spread ? 0.42 : wide) * sqrt(Math.random()); later.push({ at: t + (o.k === "crossbow" ? 0.15 : 0.07) + i * 0.006, x: cos(a) * r, y: sin(a) * r, loud: i === 0 || i === 3 }); }
  }
  function strike(h) {
    const on = sqrt(h.x * h.x + h.y * h.y) < WIDE, p = v.copy(goal).add(v2.set(h.x, h.y, 0).applyQuaternion(hang.quaternion));
    if (on) { stage.sparks(p.addScaledVector(dir, -0.06), it.auto ? 5 : 9, { far: 1.5, size: 0.075, way: v2.copy(dir).multiplyScalar(-0.9) }); stage.sparkle.add({ x: p.x, y: p.y, z: p.z + 0.05, life: 1.5, s: 0.06, r: 1, g: 0.72, b: 0.36, a: 0.9 }); sway += (it.auto ? 0.5 : 1.7) * (1 - 0.4 * abs(h.x)); } else stage.sparks(p.addScaledVector(dir, 1.1), 3, { far: 0.6, size: 0.05, hue: [0.9, 0.6, 0.36] });
    if (h.loud) play("smith-plate", on ? (it.auto ? 0.5 : 0.9) : 0.6, on ? 1 : 0);
  }
  function eject() {
    const c = CASE[o.k], b = shells.find((z) => z.life <= 0);
    thrown = true;
    if (!c || !b) return;
    // Out of its side that looks at him, up and a little back.
    const at = m.works?.port || [m.box.min.x * 0.6, m.mid[1] * 0.4 + (m.box.min.y + m.box.max.y) * 0.3, m.axis];
    gun.localToWorld(b.m.position.set(at[0], at[1], at[2]));
    b.v.set(-rnd(1.7, 2.5), -rnd(0.5, 1.1), -rnd(1.2, 2)).applyQuaternion(hold.getWorldQuaternion(q));
    b.w.set(rnd(-16, 16), rnd(-9, 9), rnd(-16, 16));
    b.m.scale.set(c[1], c[0], c[1]).multiplyScalar(stage.scale);
    b.m.quaternion.copy(q);
    b.life = 1.5; b.hits = 0; b.m.visible = true;
  }
  const still = () => { life = 0; for (const f of [...fire, streak]) { f.visible = false; f.material.opacity = 0; } for (const b of shells) { b.life = 0; b.m.visible = false; } hang.visible = false; if (m?.works) { m.works.root.position.set(0, 0, 0); m.works.root.visible = true; } if (m?.mag) { m.mag.position.set(0, 0, 0); m.mag.visible = true; } later.length = 0; };
  return {
    get left() { return left; },
    // parts: { box, mouth: how far along its barrel ends, across: where its barrels lie, axis: how far down, works: what moves, mid: its middle }.
    begin(gun0, parts) {
      o = gun0; it = specOf(o); m = parts; t = 0; over = 0; cycle = -1; swing = sway = 0; fume = 0; spin = 0; calm = false;
      if (m.works) { const b = new T.Box3(); m.works.root.traverse((n) => { if (!n.isMesh) return; n.geometry.computeBoundingBox(); b.union(n.geometry.boundingBox); }); m.works.port = [b.min.x, (b.min.y + b.max.y) / 2, b.min.z * 0.6 + b.max.z * 0.4]; }
      load();
      next = READY + (it.spin || 0);
      stage.look(VIEW, 11);
      stage.mood(1.2, 0);
      // Where the barrel will look when his eye has come to rest, and there the plate comes down.
      const { yaw, roll } = VIEW, k = stage.scale;
      dir.set(cos(yaw), sin(yaw) * sin(roll), -sin(yaw) * cos(roll));
      goal.copy(dir).multiplyScalar((m.mouth - m.mid[1]) * k).add(v.set(0, -cos(roll), -sin(roll)).multiplyScalar((m.axis - m.mid[2]) * k));
      goal.addScaledVector(dir, (DEEP - goal.z) / dir.z);
      hang.visible = true;
      hang.quaternion.setFromUnitVectors(v.set(0, 0, 1), v2.copy(dir).setY(0).negate().normalize());
      play("smith-near");
    },
    // Once more before it is over, or enough of it.
    more() { if (left > 0 || !m) return; load(); next = max(t, next); over = 0; },
    stop() { left = 0; calm = true; over = min(over || 1e9, t + 0.12); },
    // false: it is over.
    step(dt) {
      if (!m) return false;
      t += dt;
      const down = soft(clamp(t / 0.42)), up = over ? soft(clamp((t - over + 0.34) / 0.34)) : 0;
      // It falls into its chains, and swings when it is hit.
      sway += (-26 * swing - 1.5 * sway) * min(dt, 0.033); swing += sway * min(dt, 0.033);
      hang.position.set(goal.x, goal.y + 2.3 + (1 - down) * 2.6 + up * 3.4, goal.z);
      plate.rotation.x = swing * 0.3;
      plate.position.set(0, -2.3 * cos(swing * 0.3), 2.3 * -sin(swing * 0.3));
      stage.lamps[1].position.set(goal.x - 0.7, goal.y + 1.1, goal.z + 1.3); stage.lamps[1].distance = 4; stage.lamps[1].intensity = 3.2 * down * (1 - up);
      if (it.spin) { spin += ((left > 0 ? 24 : 0) - spin) * min(1, dt * (left > 0 ? 3.4 : 1.4)); for (const g of m.works?.spins || []) g.rotation.y += spin * dt; }
      while (left > 0 && t >= next) shot();
      for (let i = later.length - 1; i >= 0; i--) if (t >= later[i].at) strike(later.splice(i, 1)[0]);
      // Its works.
      if (cycle >= 0) {
        cycle += dt;
        const c = CYCLE[o.k], root = m.works?.root;
        if (o.k === "crossbow" && root) { const u = clamp(cycle / 0.13); root.position.y = u * 9; root.visible = u < 1; if (left > 0 && cycle > 0.55) { root.visible = true; root.position.y = -0.16 * (1 - soft(clamp((cycle - 0.55) / 0.22))); } if (!left && cycle > 0.8) { root.visible = true; root.position.y = 0; } }
        else if (c && root) { const u = cycle - c.at, back = clamp(u / c.back), fore = clamp((u - c.back) / c.home); root.position.y = -c.far * (u < c.back ? soft(back) : 1 - soft(fore)); if (c.by && u > 0 && u - dt <= 0) play("desk-back", 0.6); if (c.by && u > c.back && u - dt <= c.back) play("desk-fore", 0.5); }
        if (!thrown && cycle >= (c ? c.at + c.back * 0.8 : 0.03)) eject();
      }
      if (life > 0 && (life -= dt) <= 0) for (const f of [...fire, streak]) { f.visible = false; f.material.opacity = 0; }
      // And then another magazine, where it has one: out with the old one, in with the next.
      if (over && m.mag && !calm) { const u = t - (over - AFTER) - 0.34; if (u > 0 && u - dt <= 0) play("smith-load"); const far = u < 0.3 ? soft(clamp(u / 0.16)) : 1 - soft(clamp((u - 0.3) / 0.14)); m.mag.position.set(0, -0.05 * far, 0.3 * far); m.mag.visible = far < 0.96; if (u > 0.44 && u - dt <= 0.44) stage.kick(0, 0.9, 0.2); }
      // The last breath of smoke out of its mouth.
      if (!left && !calm && o.k !== "crossbow" && t < over - 0.25 && (fume -= dt) < 0) { fume = 0.055; aimed(); stage.puff(mouth, 1, { way: v2.set(0, 0.42, 0), big: 0.045, grow: 0.16, a: 0.13, life: 0.9 }); }
      for (const b of shells) {
        if (b.life <= 0) continue;
        b.life -= dt;
        b.v.y -= 7.5 * dt;
        b.m.position.addScaledVector(b.v, dt);
        b.m.rotateX(b.w.x * dt); b.m.rotateZ(b.w.z * dt);
        if (b.m.position.y < FALL && b.v.y < 0) { b.m.position.y = FALL; b.v.multiplyScalar(0.5); b.v.y = abs(b.v.y) * 0.72; b.w.multiplyScalar(0.55); if (!b.hits++) play("smith-case", it.auto ? 0.5 : 0.9); }
        if (b.life <= 0) b.m.visible = false; else if (b.life < 0.25) b.m.scale.multiplyScalar(exp(-dt * 9));
      }
      if (over && t >= over) { still(); stage.lamps[1].intensity = 0; stage.lamps[1].distance = 6; m = null; return false; }
      return true;
    },
    dispose() { still(); for (const j of junk) j.dispose(); plate.traverse((n) => n.isMesh && n.geometry.dispose()); },
  };
}
// The links of a chain, seen from the front and from the side.
const CHAIN = [new T.TorusGeometry(0.05, 0.014, 5, 10).scale(0.7, 1.25, 1), new T.TorusGeometry(0.05, 0.014, 5, 10).scale(0.7, 1.25, 1).rotateY(P / 2)];
