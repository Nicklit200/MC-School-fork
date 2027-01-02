// He weaves his cloth himself: the shuttle waits at one side of the warp, his thumb throws it through to the other, then it pulls the beam home,
// and one more row of the picture is in the cloth. Whoever pulls before the shuttle is through strikes it, and that row stays crooked. A dozen
// rows are one picture, and as he weaves that one, so the rest of his order comes out. One long deed of handiwork.js. The rules: weave.js, the
// picture: loompattern.js, how it sounds: loomsound.js, what is told to the rest of the game: crafts.js.
import * as T from "three";
import { halo, steps } from "./chores.js";
import { clamp, ease, hard, out, over, tempo } from "./deeds.js";
import { frame, mesh, EU } from "./layers.js";
import { Hand, V, around } from "./palms.js";
import { skillOf } from "./labor.js";
import { MANY, ROWS, sheet, threadOf } from "./loompattern.js";
import { REACH, anew, begin, flown, read, rowsOf, step, thumb as feel } from "./weave.js";
import "./loomsound.js";

const P = Math.PI, E = P / 2, { sin, cos, max, min, abs, round, hypot } = Math, UP = V(0, 1, 0);
// Half as wide as the cloth is, how deep one row of it, where it ends before the threads begin, and how high it lies.
const HALF = 0.62, DEEP = 0.0275, FELL = 0.2, TOP = 0.986;
// The breast beam, the beam with the threads, the two frames of heddles, and where the batten hangs when nobody pulls it.
const BREAST = 0.585, BACK = [1.075, -0.58], SHAFTS = [-0.17, -0.25], REST = -0.07;
// The shuttle runs right before the comb, and lies so far aside. So far the threads open.
const RUN = REST + 0.05, ASIDE = 0.735, LIFT = 0.056;
const WOOD = 0xd2a066, DARK = 0xa87444, PALE = 0xe6c694, CREAM = 0xfff6e2, SAND = 0xa8946c, BRASS = 0xe0ac3c, RED = 0x8c2828;
const rnd = (a, b) => a + Math.random() * (b - a);

// ---------- what is drawn ----------
// The picture on the loom: twelve strips, each of them is seen once it is woven. It begins at z = 0 and goes away from him.
function picture(tex) {
  const g = new T.BufferGeometry(), p = [], n = [], u = [], i = [];
  for (let r = 0; r < ROWS; r++) for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { p.push((a * 2 - 1) * HALF, 0, -(r + b) * DEEP); n.push(0, 1, 0); u.push(a, (r + b) / ROWS); }
  for (let r = 0; r < ROWS; r++) i.push(...[0, 1, 2, 0, 2, 3].map((v) => r * 4 + v));
  g.setAttribute("position", new T.Float32BufferAttribute(p, 3)); g.setAttribute("normal", new T.Float32BufferAttribute(n, 3)); g.setAttribute("uv", new T.Float32BufferAttribute(u, 2)); g.setIndex(i);
  g.setDrawRange(0, 0);
  const m = new T.Mesh(g, new T.MeshLambertMaterial({ map: tex }));
  m.receiveShadow = true;
  return m;
}
// A piece of cloth, folded: a round edge in front, its layers at the sides, and the middle of the picture on top.
const LONG = 0.35, THICK = 0.027, WIDE = 0.19;
function folded() {
  const s = new T.Shape(), r = THICK / 2, x = WIDE / 2 - r;
  s.moveTo(-WIDE / 2, 0); s.lineTo(x, 0); s.absarc(x, r, r, -E, E, false); s.lineTo(-WIDE / 2, THICK);
  const g = new T.ExtrudeGeometry(s, { depth: LONG, bevelEnabled: false, curveSegments: 5 }), p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const a = p.getZ(i) / LONG, b = p.getX(i) / WIDE + 0.5, y = p.getY(i) / THICK;
    // From above: the picture. From the side: a few rows of it above each other are its layers.
    if (abs(n.getZ(i)) > 0.5) uv.setXY(i, 0.03 + 0.06 * b, 0.1 + 0.55 * y); else uv.setXY(i, 0.24 + 0.52 * a, n.getX(i) > 0.3 ? 0.005 + 0.05 * y : 0.02 + 0.96 * (1 - b));
  }
  g.rotateY(-E); g.translate(LONG / 2, 0, 0);
  g.computeBoundingSphere();
  return g;
}

// The light of this room: the sun stands low in the window to his left and lies across the cloth. The colours of his threads are to be seen as they
// are, so it is not as red as outside.
function shine(k) {
  // On the first level it falls right on the cloth, later the loom stands aside.
  const { light } = k, set = light.set, bright = k.level > 1 ? 0.74 : 0.55, white = new T.Color(1, 0.93, 0.82), cool = new T.Color(0.78, 0.86, 1);
  light.set = (u, e = 0) => { const r = set(u, e); light.sun.color.lerp(white, 0.62); light.sun.intensity *= bright; light.sky.color.lerp(cool, 0.35); light.sky.intensity *= 1.12; return r; };
  k.day(k.script.from ?? 0.55);
}

export function weaving(k, o) {
  const it = k.site.items.find((q) => q.name === "loom"), F = frame(k, { item: "loom", free: true }), g = F.group(), { thumb } = k, nth = o.nth || 0, pic = sheet(nth), old = sheet(nth + MANY - 1), own = rowsOf(nth), junk = [pic, old];
  // The beams are those of his own loom. Everything that moves in it is drawn anew and finer.
  steps(it, [], (x, y, z, s) => y > 0.68 && y < 1.5 && z < 0.6 && s.x < 1.65 && abs(x) < 0.8);
  it.used = true; k.keep.push(it);
  shine(k);
  const yarn = new T.MeshLambertMaterial({ color: 0xffffff }), gold = new T.MeshBasicMaterial({ color: 0xffae2a, transparent: true, opacity: 0, depthWrite: false });
  junk.push(yarn, gold);
  const keep = (m) => { junk.push(m.geometry); return m; };

  // ---------- the cloth and the threads ----------
  const cloth = picture(pic.tex); keep(cloth); junk.push(cloth.material);
  cloth.position.y = TOP + 0.006;
  // What was woven before: the picture of the last time, a red band after it, and the hem. Row after row it goes over the beam.
  const last = picture(old.tex); keep(last); junk.push(last.material); last.position.y = TOP + 0.006;
  const band = mesh((b) => { b.box("fabric", RED, 0, -0.008, DEEP / 2, HALF * 2, 0.0135, DEEP); for (let i = 0; i < 31; i++) b.box("plain", 0xf4e4c4, -0.6 + i * 0.04, 0.0044, DEEP / 2, 0.016, 0.0016, 0.007); }); band.position.y = TOP + 0.005;
  const hem = mesh((b) => b.box("fabric", RED, 0, -0.008, 0.5, HALF * 2, 0.012, 1)); hem.position.y = TOP + 0.005;
  const under = mesh((b) => b.box("fabric", 0xd8c8a4, 0, -0.009, -0.5, HALF * 2, 0.008, 1)); under.position.set(0, TOP + 0.005, FELL);
  // Over the beam and down.
  const fall = mesh((b) => { b.rod("fabric", RED, -HALF, 0.932, BREAST, HALF, 0.932, BREAST, 0.0575, 14); for (const [a, hex, d] of [[1.02, 0xf0dcb4, 0.01], [0.62, 0x2f5578, 0.018], [0.22, 0xf0dcb4, 0.01]]) b.box("fabric", hex, 0, 0.932 + sin(a) * 0.0572 - 0.002, BREAST + cos(a) * 0.0572, HALF * 2, 0.004, d, E - a); });
  // The edges of the cloth are of gold, as long as he makes no mistake.
  const edges = [-1, 1].map((s) => { const m = keep(new T.Mesh(new T.BoxGeometry(0.0085, 0.009, 1).translate(0, 0, -0.5), gold)); m.position.set(s * (HALF + 0.002), TOP + 0.007, BREAST); m.renderOrder = 6; return m; });
  // Two layers of threads, each of them in two pieces: from the cloth to the heddles and from there to the beam in the back. One metre long and
  // bent into its place.
  const N = 40, layer = (j) => mesh((b) => { for (let i = 0; i < N; i++) { const x = -HALF + 0.008 + ((i + (j ? 0.5 : 0)) / N) * (HALF * 2 - 0.004); b.rod("plain", i % 8 === 3 ? 0xd8785c : j ? SAND : CREAM, x, 0, 0, x, 0, 1, 0.0034, 3); } });
  const warp = [0, 1].map((j) => [layer(j), layer(j)]); warp.flat().forEach((m) => { m.matrixAutoUpdate = false; });
  const M = new T.Matrix4(), A = V(), B = V(), stretch = (m, [ya, za], [yb, zb]) => { m.matrix.copy(M.makeBasis(V(1, 0, 0), V(0, 1, 0), V(0, yb - ya, zb - za)).setPosition(0, ya, za)); m.matrixWorldNeedsUpdate = true; };
  // The frames with the heddles: strings with an eye each.
  const shafts = SHAFTS.map((z, j) => { const m = mesh((b) => { b.box("grain", DARK, 0, 0.27, 0, 1.4, 0.04, 0.026).box("grain", DARK, 0, -0.27, 0, 1.4, 0.04, 0.026); for (let i = 0; i < N; i += 1) { const x = -HALF + 0.008 + ((i + (j ? 0.5 : 0)) / N) * (HALF * 2 - 0.004); b.rod("plain", 0xdcd8c8, x, -0.25, 0, x, 0.27, 0, 0.0016, 3); } for (const s of [-0.5, 0.5]) b.rod("plain", CREAM, s, 0.3, 0, s, 0.62, 0, 0.006, 4); }); m.position.z = z; return m; });

  // ---------- the beam and the shuttle ----------
  const beam = mesh((b) => {
    b.box("grain", WOOD, 0, 0.862, 0, 1.54, 0.06, 0.05).box("grain", PALE, 0, 0.922, 0.03, 1.54, 0.014, 0.085).box("grain", WOOD, 0, 1.108, 0, 1.54, 0.036, 0.046).rod("grain", WOOD, -0.77, 1.144, 0, 0.77, 1.144, 0, 0.024, 8);
    for (let i = 0; i < 52; i++) b.box("*metal", 0xb88a3c, -0.64 + (i * 1.28) / 51, 0.93, 0.004, 0.0046, 0.18, 0.012);
    for (const s of [-1, 1]) b.box("grain", DARK, s * 0.69, 0.93, 0, 0.1, 0.18, 0.04).cyl("*metal", BRASS, s * 0.755, 1.0, 0.022, 0.011, 0.008, 8, 0.011, E).cyl("*metal", BRASS, s * 0.755, 1.07, 0.022, 0.011, 0.008, 8, 0.011, E);
  });
  const arms = [-1, 1].map((s) => { const m = mesh((b) => b.box("grain", DARK, 0, -1, 0, 0.055, 1, 0.045)); m.position.set(s * 0.755, 1.56, -0.08); return m; });
  // His hand belongs here: a glimmer, as long as he is new to it.
  const grip = halo(k, (b) => b.rod("plain", 0xffffff, -0.13, 1.144, 0, 0.13, 1.144, 0, 0.031, 8), beam);
  const shuttle = mesh((b) => {
    b.lathe("*plain", 0x8e4a28, [[0, -0.165], [0.008, -0.15], [0.021, -0.1], [0.027, -0.03], [0.027, 0.03], [0.021, 0.1], [0.008, 0.15], [0, 0.165]], 0, 0, 0, 10, 0, 0, E, 1, 0.8);
    for (const s of [-1, 1]) b.lathe("*metal", BRASS, [[0, s * 0.172], [0.006, s * 0.158], [0.012, s * 0.138], [0, s * 0.136]], 0, 0, 0, 8, 0, 0, E, 1, 0.8);
    b.box("plain", 0x2a1810, 0, 0.0085, 0, 0.15, 0.015, 0.026);
  });
  const bobbin = keep(new T.Mesh(new T.CylinderGeometry(0.0115, 0.0115, 0.125, 9).rotateZ(E), yarn)); bobbin.position.y = 0.0165; shuttle.add(bobbin);
  const thread = () => { const m = keep(new T.Mesh(new T.CylinderGeometry(0.0055, 0.0055, 1, 6).translate(0, 0.5, 0), yarn)); m.castShadow = true; return m; }, weft = thread(), tail = thread(), Q = new T.Quaternion();
  const draw = (m, a, b) => { A.copy(a); B.copy(b).sub(a); const l = B.length(); m.visible = l > 0.004; if (!m.visible) return; m.position.copy(a); m.quaternion.copy(Q.setFromUnitVectors(UP, B.multiplyScalar(1 / l))); m.scale.set(1, l, 1); };
  // The thread once it has tangled, and the loops that stay where a row went wrong.
  const snarl = keep(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(Array.from({ length: 15 }, (_, i) => V(0.07 * sin(i * 2.4) * (0.5 + 0.5 * cos(i * 1.3)), 0.014 + 0.05 * abs(sin(i * 1.9)), 0.055 * cos(i * 2.9)))), 80, 0.0048, 5), yarn)); snarl.visible = false; snarl.castShadow = true;
    function loop(r, hex) {
    const mat = new T.MeshLambertMaterial({ color: hex }); junk.push(mat);
    for (let i = 0; i < 4; i++) { const m = keep(new T.Mesh(new T.TorusGeometry(rnd(0.008, 0.016), 0.0042, 5, 12, rnd(2.6, 4.6)), mat)); m.position.set(i < 2 ? (i ? 1 : -1) * (HALF + 0.006) : rnd(-0.5, 0.5), 0.006, -(r + 0.5) * DEEP); m.rotation.set(rnd(-0.9, 0.3), rnd(0, 6), rnd(0, 6)); m.castShadow = true; cloth.add(m); }
  }
  // A light runs over every new row that is clean.
  const shimmer = keep(new T.Mesh(new T.PlaneGeometry(HALF * 2, DEEP * 1.1).rotateX(-E), new T.MeshBasicMaterial({ color: 0xffd890, transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false }))); junk.push(shimmer.material); shimmer.renderOrder = 6;
  g.add(cloth, last, band, hem, under, fall, ...edges, ...warp.flat(), ...shafts, beam, ...arms, shuttle, weft, tail, snarl, shimmer);
  k.drops.push(() => { for (const j of junk) j.dispose?.(); for (const m of packs) m.dispose(); });

  // ---------- what there is just now ----------
  // open: how the two layers of threads stand, 1 or -1. grown: so many rows are seen, shown: how far the cloth has come towards him by now.
  const q = begin(own, { brief: o.brief, ...(o.tight ? { tight: o.tight } : {}) }), h = feel(), view = F.view({ look: [0, 0.99], c: 0.2, far: 0.8, side: 0, eye: 1.6 }), packs = [], bales = [];
  let open = 1, goal = 1, grown = 0, shown = 0, clean = 0, gild = o.prize ? 1 : 0, lit = 0, busy = true, hue = 0, auto = null;
  const lie = V(ASIDE * q.side, 0.955, RUN), spin = new T.Quaternion(), tightNow = () => q.tight.includes(q.row) && ["throw", "fly"].includes(q.phase);
  const colour = (r) => { hue = threadOf(nth, min(ROWS - 1, r)); yarn.color.setHex(hue); };
  colour(0);
  // For the robots of the tests: what is going on just now.
  k.loom = { q, pic, own, over: false, get grown() { return grown; }, get bales() { return bales.length; }, get gild() { return gild; } };
  const reed = () => REST + (FELL - REST - 0.004) * (auto ?? q.beam), at = (x, y, z) => F.at(x, y, z), way = (a, b, c) => V().addScaledVector(F.u, a).addScaledVector(UP, b).addScaledVector(F.h, c);

  // ---------- his hands ----------
  // One holds the shuttle, the other one the beam, and after every throw they change places.
  function hands() {
    for (const hand of [k.right, k.left]) {
      const s = hand.side;
      k.busy(hand); hand.stiff = 24;
      if (q.phase === "done" || auto !== null) { const [p, r] = around(at(s * 0.3, 1.144, reed()), way(1, 0, 0), hand.elbow, s, 0.03, 0.022); hand.aim(p, r, "fist"); continue; }
      const holds = q.side === s && q.phase !== "fly", pulls = q.side === -s && (q.phase === "beat" || (q.phase === "knot" && q.hit === "crash"));
      if (holds) hand.aim(at(lie.x + s * 0.052, lie.y + 0.05, lie.z + 0.045), Hand.turn(way(-s * 0.86, -0.34, -0.42), way(-s * 0.1, 0.95, 0.24)), "pinch");
      else if (pulls) { const [p, r] = around(at(s * 0.27, 1.144, reed()), way(1, 0, 0), hand.elbow, s, 0.03, 0.022); hand.aim(p, r, "fist"); }
      // He has thrown it, his hand is still open, or it waits for it on the other side.
      else if (q.phase === "fly" && q.side === s) { const u = flown(q); hand.aim(at(s * (0.66 - 0.16 * min(1, u * 2)), 1.02 + 0.05 * u, RUN + 0.07), Hand.turn(way(-s * 0.9, 0.1, -0.35), way(0, 0.9, 0.4)), "flat"); }
      else hand.aim(at(s * (ASIDE + 0.075), 1.0, RUN + 0.1), Hand.turn(way(-s * 0.62, -0.3, -0.7), way(-s * 0.3, 0.9, 0.3)), "claw");
    }
  }

  // ---------- one picture ----------
  function paint(dt) {
    const t = k.clock(), b = auto ?? q.beam, z = reed(), tight = tightNow(), gap = LIFT * (tight ? 0.56 : 1) * open + (tight ? 0.0016 * sin(t * 190) : 0);
    open += clamp(goal - open, -11 * dt, 11 * dt);
    shown += (grown - shown) * min(1, dt * 20);
    const front = FELL + shown * DEEP;
    cloth.position.z = front; cloth.geometry.setDrawRange(0, grown * 6);
    band.position.z = front; last.position.z = front + 13 * DEEP; hem.position.z = front + 13 * DEEP; hem.scale.z = max(0.001, BREAST - hem.position.z); hem.visible = hem.position.z < BREAST - 0.002;
    const first = clamp(Math.ceil(shown - 1.5), 0, ROWS); last.geometry.setDrawRange(first * 6, (ROWS - first) * 6); under.position.z = front; under.scale.z = max(0.001, shown * DEEP); under.visible = shown > 0.05;
      for (const j of [0, 1]) {
      const y = TOP + 0.006 + (j ? -1 : 1) * gap, zs = SHAFTS[j];
      stretch(warp[j][0], [TOP, FELL], [y, zs]); stretch(warp[j][1], [y, zs], BACK);
      shafts[j].position.y = y;
    }
    beam.position.z = z;
    // It hangs from above: its arms follow it.
    for (const m of arms) { const dy = 0.9 - m.position.y, dz = z - m.position.z; m.rotation.x = Math.atan2(-dz, -dy); m.scale.y = hypot(dy, dz); }
    // Where the shuttle is.
    const s = q.side;
    spin.identity();
    if (q.phase === "fly") { const u = flown(q); lie.set(s * ASIDE * (1 - 2 * u), 0.955 + (tight ? 0.0025 * sin(t * 150) : 0), RUN); }
    else if (q.phase === "knot" && q.hit === "crash") { const u = clamp(q.t / (0.5 * o.brief)), x0 = s * ASIDE * (1 - 2 * (q.at ?? 0.5)); lie.set(x0 + (-s * ASIDE - x0) * ease(clamp(u * 1.4 - 0.4)), 0.965 + 0.16 * sin(min(1, u * 1.15) * P), RUN + 0.07 * sin(u * P)); spin.copy(EU(u * 7 * s, sin(u * 9) * 0.5 * (1 - u), sin(u * 7) * 0.4 * (1 - u))); }
    else if (q.phase === "knot") { const u = clamp(q.t / (0.5 * o.brief)), x = s * ASIDE - s * 0.16 * sin(u * P); lie.set(x, 0.955 + 0.09 * sin(u * P), RUN + 0.05 * sin(u * P)); spin.copy(EU(0, 0, sin(u * P) * 0.9 * s)); }
    else lie.set(s * (ASIDE + 0.02), 0.985, RUN + 0.055);
    shuttle.position.copy(lie); shuttle.quaternion.copy(spin);
    shuttle.visible = auto === null;
    // The thread runs from the edge of the cloth to it. Once it is through it lies across, and the comb pushes it home.
    const from = q.phase === "beat" || (q.phase === "knot" && q.hit === "crash") ? -s : s, a = V(from * HALF, TOP + 0.006, FELL);
    if (auto !== null) { weft.visible = tail.visible = false; }
    else if (q.phase === "beat") { const c = V(-from * HALF, TOP - 0.01, max(RUN, z + 0.014)); a.z = max(a.z - 0.004, z + 0.014); draw(weft, a, c); draw(tail, c, V().copy(lie).add(V(0, 0.016, 0))); }
    else { draw(weft, a, V().copy(lie).add(V(0, 0.016, 0))); tail.visible = false; }
    snarl.visible = q.phase === "knot"; if (snarl.visible) { const u = clamp(q.t / (0.5 * o.brief)); snarl.position.copy(lie).add(V(from * 0.06, 0, 0.02)); snarl.scale.setScalar(1.5 * (1 - hard(u)) + 0.05); snarl.rotation.y = u * 3; }
    gold.opacity += (gild * (0.86 + 0.14 * sin(t * 4.2)) - gold.opacity) * min(1, dt * 8);
    for (const m of edges) m.scale.z = BREAST - FELL + 0.02;
    lit = max(0, lit - dt * 3.2); shimmer.material.opacity = 0.75 * lit; shimmer.position.set(0, TOP + 0.011, FELL + DEEP * 0.5);
    grip.visible = !!o.talk && q.phase === "beat" && b < 0.05 && auto === null; grip.position.x = -q.side * 0.27;
    // He leans into it a little.
    if (busy) hands();
    if (busy) k.stand(V().copy(view.p).addScaledVector(F.h, 0.045 * b).addScaledVector(UP, -0.012 * b), view.at, 9);
  }

  // ---------- what has happened ----------
  let jams = 0;
  const say = (text) => { if (o.talk) k.line(text); };
  function happens(e) {
    const r = q.row;
    if (e === "fly") { k.play("loom-fly", tightNow() ? 0.8 : 1, q.long); if (tightNow()) say("Нити тугие, дайте ему пройти"); else if (r === 0) say(""); }
    else if (e === "land") { k.play("loom-box"); k.jolt(0.12, F.u); k.buzz(6); if (r === 0) say("Тяните на себя"); }
    else if (e === "bump" || e === "crash") {
      k.play("loom-knot"); k.jolt(0.7, F.u, 0.8); k.halt(0.05); k.buzz(22); clean = 0;
      for (let i = 0; i < 5; i++) k.puff(F.at(lie.x + rnd(-0.06, 0.06), 1.0, RUN), UP, 1, 0.5, [0.95, 0.9, 0.78]);
      if (gild) { gild = 0; k.play("craft-lost", 0.8); }
      // Whoever is quicker than the loom is told so, twice at most.
      if (++jams < 3) k.line(e === "bump" ? "Дайте раме отойти назад" : "Рано: челнок ещё не долетел");
      pic.row(r, "bad");
    }
    else if (e === "row" || e === "loose") {
      const bad = e === "loose", n = grown++;
      // step() is at the next one already.
      if (bad) { k.play("loom-dull"); loop(n, hue); } else { k.play("loom-beat", 1, clean++); lit = 1; }
      k.jolt(bad ? 0.3 : 0.42, F.h, 0.2); k.halt(0.03); k.buzz(bad ? 14 : 9);
      for (const x of [-0.45, -0.1, 0.3, 0.5]) k.puff(F.at(x + rnd(-0.08, 0.08), TOP + 0.02, FELL), UP, 1, 0.34, [0.96, 0.92, 0.82]);
      goal = -goal; k.play("loom-shed", 0.7);
      anew(h, thumb.x, thumb.y);
      if (q.phase !== "done") colour(q.row);
      if (n === 0) say("Теперь обратно");
    }
  }

  k.alive.push((t, dt) => { paint(dt); for (const v of [...bales]) if (v.t < 1) { v.t = min(1, v.t + (dt * tempo.of) / v.sec); v.go(v.t); if (v.t >= 1) v.end?.(); } });
  return {
    weight: 1, view: () => view,
    *own() {
      const t0 = k.clock();
      it.g.visible = true;
      for (const [x, z, f] of [[it.home.x + 0.2, it.home.z + 1.1, 0.75], [it.home.x + 2.4, it.home.z - 0.2, 0.55]]) k.lamp([x, z], k.level > 1 ? f : f * 0.5);
      k.stand(view.p, view.at, 7);
      say("Бросьте челнок");
      for (;;) {
        const dt = yield, { flick, pull } = read(h, thumb);
        for (const e of step(q, dt, { flick, pull })) happens(e);
        if (q.phase === "done") break;
        // Where a good thumb goes now.
        const a = k.pixels(F.at(lie.x * 0.8, 1.0, RUN)), m = k.pixels(F.at(-q.side * 0.27, 1.144, REST)), x = clamp(a[0], 60, k.W - 60), y = clamp(a[1] + 30, 60, k.H - 60), path = [[x, y], [x - q.side * k.W * 0.3, y]];
        k.want = q.phase === "throw" && q.beam < 0.3 ? { how: "swipe", path, next: path[thumb.down ? 1 : 0], sec: 1.3 } : q.phase === "beat" ? { how: "pull", at: [m[0], min(m[1], k.H - 120)], dir: [0, 1], long: REACH * 1.25, sec: 1.3, free: true } : null;
      }
      k.want = null;
      const skill = skillOf(q.bad.length, own), mine = k.clock() - t0;
      // The rest of the picture goes by itself, and as well as his own rows did.
      for (let r = own; r < ROWS; r++) {
        const bad = q.bad.includes(r % own);
        colour(r); if (bad) pic.row(r, "bad");
        yield* over(0.13, (u) => { auto = sin(u * P) ** 0.8; if (u > 0.5 && grown === r) { grown++; goal = -goal; k.play(bad ? "loom-dull" : "loom-beat", 0.7, clean++); if (bad) loop(r, hue); else lit = 1; k.jolt(0.2, F.h); } });
      }
      auto = null;
      k.log = [{ rows: own, bad: [...q.bad], skill, tight: q.tight, sec: +mine.toFixed(1), all: o.all }];
      yield* ends(skill);
      k.log[0].whole = +(k.clock() - t0).toFixed(1);
    },
  };

  // ---------- what has become of his order ----------
  // He takes a step back. One piece after the other comes off the loom, folds itself and lies down on the pile, those that are spoilt fall to the
  // floor, and what he has got on top comes last, in gold.
  function* ends(skill) {
    const r = o.rest(skill), rich = sheet(nth), good = min(r.good + (r.third || 0), 30), more = min(r.more, 6), bad = min(r.bad, 7), n = good + more + bad, geo = folded(), mats = [new T.MeshLambertMaterial({ map: pic.tex }), new T.MeshLambertMaterial({ map: rich.tex, color: 0xffd98a, emissive: 0x7a4206, emissiveIntensity: 1 }), new T.MeshLambertMaterial({ map: pic.tex, color: 0x6e5c50 })];
    junk.push(geo, rich, ...mats); for (let i = 0; i < ROWS; i++) rich.row(i, "gold");
    const sets = [good, more, bad].map((v, i) => { const m = new T.InstancedMesh(geo, mats[i], max(1, v)); m.count = v; m.frustumCulled = false; m.castShadow = m.receiveShadow = true; for (let j = 0; j < v; j++) m.setMatrixAt(j, M.makeScale(0, 0, 0)); g.add(m); packs.push(m); return m; });
    k.line(r.line); k.rest(9); auto = 0; busy = false; gild = skill > 0 ? gild : 0;
    const back = F.view({ look: [0, 1.0], c: 0.3, far: 0.94, side: 0, eye: 1.62 });
    k.stand(back.p, back.at, 5);
    // How many piles, and how high each of them is by now.
    const piles = good + more > 20 ? 3 : good + more > 8 ? 2 : 1, high = Array(piles).fill(0), place = () => { const i = high.indexOf(min(...high)), y = high[i]++; return V((i - (piles - 1) / 2) * 0.43 + rnd(-0.006, 0.006), TOP + 0.014 + y * (THICK + 0.0012), 0.4 + rnd(-0.005, 0.005)); };
    const sec = clamp(0.4 + n * 0.055, 0.55, 1.5), each = 0.36, p = V(), s3 = V(), e0 = new T.Quaternion(), list = [];
    const add = (kind, j, to, turn, when) => list.push({ kind, j, to, turn, when });
    for (let j = 0; j < good; j++) add(0, j, null, EU(0, rnd(-0.03, 0.03), 0), (j + 0.5) / n);
    for (let j = 0; j < bad; j++) add(2, j, V((j % 2 ? 1 : -1) * rnd(0.85, 1.15), 0.05, 0.85 + rnd(-0.1, 0.2)), EU(rnd(1, 3), rnd(-1, 1), rnd(-1.4, 1.4)), (good * ((j + 0.7) / max(1, bad)) + j * 0.1) / n);
    for (let j = 0; j < more; j++) add(1, j, null, EU(0, rnd(-0.03, 0.03), 0), (good + bad + j + 0.5) / n);
    list.sort((a, b) => a.when - b.when);
    let next = 0, bells = 0, landed = 0;
    const every = max(1, round(list.length / 12)), start = V(0, TOP + 0.02, FELL + 0.02);
    const t0 = k.clock();
    while (next < list.length || bales.some((v) => v.t < 1)) {
      const u = ((k.clock() - t0) * tempo.of) / sec;
      while (next < list.length && list[next].when * 0.92 <= u) {
        const v = list[next++], to = v.to || place(), wide = (HALF * 2) / LONG;
        auto = 0.9;
        bales.push({ t: 0, sec: each, go(w) {
          // It comes as wide as the cloth is, and folds on its way.
          const c = ease(w), f = out(w); p.lerpVectors(start, to, c).addScaledVector(UP, (v.kind === 2 ? 0.34 : 0.1 + 0.6 * (to.y - TOP)) * sin(c * P));
          s3.set(wide + (1 - wide) * f, 0.25 + 0.75 * f, 1.5 - 0.5 * f); e0.identity().slerp(v.turn, v.kind === 2 ? w * 1.6 : c);
          sets[v.kind].setMatrixAt(v.j, M.compose(p, e0, s3)); sets[v.kind].instanceMatrix.needsUpdate = true;
        }, end() {
          if (v.kind === 2) return void k.play("craft-dull", 0.6);
          if (v.kind === 1 || landed++ % every === 0) { k.play("loom-fold", 0.9, v.kind === 1 ? 8 + bells++ : round((7 * landed) / max(1, good))); k.puff(F.at(to.x, to.y + THICK, to.z + 0.09), F.h, 1, 0.5, v.kind === 1 ? [1, 0.84, 0.4] : [0.96, 0.92, 0.82]); }
          if (v.kind === 1) { k.play("craft-clean", 0.8, min(6, 2 + bells)); k.burst(F.at(to.x, to.y + 0.03, to.z + 0.08), UP, 5, "steel", 0.5); }
        } });
      }
      auto = max(0, (auto ?? 0) - k.dt * 6);
      yield;
    }
    auto = 0;
    k.loom.over = true;
    k.jolt(0.2, UP);
    if (skill > 0) k.play("craft-gold"); else if (skill < 0) k.play("craft-lost");
    yield* over(1.1, (u) => { mats[1].emissiveIntensity = 1 - 0.6 * ease(u); });
  }
}
