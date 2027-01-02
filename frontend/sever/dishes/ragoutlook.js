// The ragout: how it looks and what his hands do with it. The rules: ragout.js and swirl.js, his kitchen: ../kitchen.js.
import * as T from "three";
import { BOARD, BOWL, POT, board, bowl, knife, ladle, pot, spoon as wooden } from "../cookware.js";
import { voice } from "../craftsound.js";
import { ease, span } from "../deeds.js";
import { back, dye, lin } from "../gloss.js";
import { FIRES, STAND, TOP } from "../hob.js";
import { MAIN, SIDE, TABLE, over } from "../kitchen.js";
import { EU } from "../layers.js";
import { V } from "../palms.js";
import { more } from "../sound.js";
import { KINDS, SIDES, THIN, flock, rest, seared, squashed, taper } from "./larder.js";
import { brew, disc, ladleful, potful } from "./potful.js";
import { LONG, MANY, begin, chops, creeps, edge, floats, hand, pale, saws, shown, stews, sweeps, up, worth } from "./ragout.js";
import { SQUARES } from "./swirl.js";

const P = Math.PI, { sin, cos, max, min, abs, hypot, exp, sqrt } = Math, clamp = (v, a = 0, b = 1) => max(a, min(b, v)), M = 0.001, UP = V(0, 1, 0), rnd = (a, b) => a + Math.random() * (b - a);
// Both pieces as they lie on the board: half as high and half as deep as they are, and how far to him. FROM: where they begin, from the middle of the board.
const LIE = { pumpkin: { h: 0.027, d: 0.037, z: -0.049, own: [["kind", 4]] }, meat: { h: 0.0215, d: 0.03, z: 0.035, own: SIDES } }, KIND = ["pumpkin", "meat"], FROM = -0.122, ON = BOARD.high;
// So many of each swim on top, the others have gone under. And what lies in his bowl: [which, aside, to him, turned, how it leans].
const SWIM = { pumpkin: 8, meat: 7 }, BITS = { pumpkin: [[-46, -30, 0.4, 1.18], [38, -44, 2.1, 1.32], [56, 24, 3.6, 1.12], [-18, 50, 5.1, 1.26], [4, -4, 1.3, 1.36]], meat: [[-62, 20, 1.1, 1.24], [-4, -58, 2.6, 1.2], [20, 30, 4.4, 1.3], [60, -14, 0.2, 1.22], [-32, 8, 5.6, 1.1]] };
// Sour cream: it is the last thing that falls on it.
const sour = () => dye("sour", { uni: { sheet: null }, paint: `gloss = .2; diffuseColor = vec4(${lin(0xf3ecdc)}, 1.);`, light: "totalEmissiveRadiance += mirror(normal, eye, .22) * sheen(normal, eye, .045) * .8 + diffuseColor.rgb * .12;" });
// A spoonful of it, as it falls off the spoon: round below, a fold around it, and a soft tip that leans over.
const dollop = (n = 40) => { const g = new T.SphereGeometry(1, n, Math.round(n * 0.7)), p = g.attributes.position, smooth = (v) => v * v * (3 - 2 * v); for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), r = hypot(x, z), up2 = smooth(clamp((y + 0.15) / 1.15)), fold = 0.075 * sin(a * 2 + up2 * 7) * up2 * (1 - up2) * 4, k = (1 + 0.05 * sin(a * 3 + 1) - 0.34 * up2 ** 3) * (1 + fold), tip = smooth(clamp(1 - r * 2.3)) * (y > 0 ? 1 : 0); p.setXYZ(i, x * k + 0.13 * up2 * up2, max(-0.42, y * 0.66 + 0.2 * tip), z * k); } g.computeVertexNormals(); weld(g, n + 1, Math.round(n * 0.7) + 1); return g.scale(0.0275, 0.023, 0.025); };
// Where the ball is sewn together both sides have to lean the same way.
function weld(g, w, h) { const a = g.attributes.normal; for (let j = 0; j < h; j++) { const p = j * w, q = p + w - 1, v = [0, 1, 2].map((c) => a.array[p * 3 + c] + a.array[q * 3 + c]), l = hypot(...v) || 1; for (const i of [p, q]) v.forEach((n, c) => (a.array[i * 3 + c] = n / l)); } }

// ---------- what can be heard ----------
more(({ tone, hiss, rnd: r, sfx, echo }) => ({
  // Through the flesh and on to the wood, every next one a little higher.
  "ragout-chop"(t, v, x = 0) { const f = (1 + 0.5 * x) * r(0.98, 1.02); hiss(t, 0.032, 2300 * f, 0.34 * v, { q: 0.8, bend: 1.3 }); tone(232 * f, t + 0.014, 0.06, 0.34 * v, "triangle", sfx(), 0.001, 0.7); tone(128 * f, t + 0.014, 0.08, 0.4 * v, "sine", sfx(), 0.001, 0.6); hiss(t + 0.014, 0.014, 3300, 0.34 * v); tone(930 * f, t + 0.016, 0.04, 0.05 * v, "sine", sfx(), 0.001); },
  "ragout-fall"(t, v) { hiss(t, 0.05, 900, 0.3 * v, { type: "lowpass" }); tone(r(140, 180), t, 0.05, 0.16 * v, "sine", sfx(), 0.002, 0.7); },
  // The blade pushes all of it over the board.
  "ragout-sweep"(t, v) { hiss(t, 0.15, r(1500, 1900), 0.2 * v, { attack: 0.04, q: 1, bend: 1.2 }); hiss(t, 0.14, 560, 0.18 * v, { attack: 0.04, type: "lowpass" }); },
  // Something comes loose at the bottom of the pot.
  "ragout-dig"(t, v) { hiss(t, 0.14, r(430, 620), 0.34 * v, { attack: 0.03, q: 1.3, bend: 1.3 }); hiss(t, 0.1, r(1500, 2200), 0.06 * v, { attack: 0.02 }); tone(r(86, 104), t, 0.1, 0.1 * v, "sine", sfx(), 0.02, 1.2); },
  "ragout-catch"(t, v) { hiss(t, 0.7, 3400, 0.34 * v, { attack: 0.03, bend: 0.6, q: 0.5 }); for (let i = 0; i < 7; i++) hiss(t + r(0, 0.6), 0.016, r(1400, 3600), 0.24 * v); tone(104, t, 0.12, 0.2 * v, "sine", sfx(), 0.006, 0.7); },
  // The spoon is knocked off on the rim.
  "ragout-tap"(t, v) { for (const [f, g] of [[1180, 1], [1870, 0.6], [3120, 0.4]]) tone(f * r(0.99, 1.01), t, 0.16, 0.06 * v * g, "sine", sfx(), 0.001).connect(echo()); tone(286, t, 0.04, 0.24 * v, "triangle", sfx(), 0.001, 0.7); hiss(t, 0.014, 2100, 0.3 * v); },
  "ragout-ready"(t, v) { for (const [f, d] of [[294, 0], [440, 0.1], [587, 0.2]]) { tone(f, t + d, 0.8, 0.07 * v, "triangle", sfx(), 0.01).connect(echo()); tone(f * 2, t + d, 0.3, 0.02 * v, "sine", sfx(), 0.006); } },
  "ragout-cream"(t, v) { tone(260, t, 0.1, 0.22 * v, "sine", sfx(), 0.004, 0.55); hiss(t, 0.08, 800, 0.24 * v, { type: "lowpass", attack: 0.006 }); },
}));

// ---------- his hands at it ----------
export function cook(K, o) {
  const { k, S, F } = K, q = begin({ soft: o.first, brief: o.brief, dice: o.dice || Math.random }), a0 = FIRES[MAIN];
  // One paint for what lies on the board and later in his bowl, one for what is in the pot.
  const skins = { pumpkin: [squashed(), squashed()], meat: [seared(), seared()] }, stew = potful(), dipped = potful(), eaten = potful(), white = sour(), paints = [...skins.pumpkin, ...skins.meat, stew, dipped, eaten, white];
  // ---------- what stands there ----------
  const tray = new T.Group(), wood = board(), blade = knife(), table = K.at(TABLE.a - 0.01, TOP, 0.02); wood.rotation.y = P; tray.add(wood); tray.position.copy(table); tray.quaternion.copy(F.q); K.put(tray); K.put(blade); blade.visible = true;
  const long = {}, cut = {}, sunk = {}, LID = MANY + 1;
  for (const kind of KIND) {
    const { h, d, z, own } = LIE[kind], [dry, wet] = skins[kind], geo = KINDS[kind].long();
    const body = (long[kind] = flock(geo, dry, 1, own)); body.cut = rest(geo, kind); body.put(0, V(FROM + LONG * M * 0.5, ON + h, z), EU(0, 0, 0), V(LONG * M * 0.5, h, d)); cut[kind] = flock(KINDS[kind].slice(), dry, MANY + 2, own); sunk[kind] = flock(KINDS[kind].slice(), wet, SWIM[kind] + 6, own); tray.add(body.m, cut[kind].m); sunk[kind].m.visible = false;
    if (kind === "pumpkin") body.tell("kind", 0, [0.3, 0, 0, 1]); else { body.tell("side0", 0, [0, 0, 0, 0]); body.tell("side1", 0, [0, 0, 0, 0.4]); }
  }
  // How brown and how wet one of them is: f: a flock, soft: how well done, coat: how much of the sauce is on it.
  const tells = (f, kind, i, seed, soft = 0, coat = 0) => { if (kind === "pumpkin") f.tell("kind", i, [seed, soft, coat, 0]); else { const v = 0.62 * soft; f.tell("side0", i, [v, v * 1.1, v, v * 0.9]); f.tell("side1", i, [v * 0.95, v * 1.1, coat, seed]); } };
  const g = new T.Group(), broth2 = brew(stew), deep = broth2.deep, home = K.at(a0, STAND, 0); g.add(pot(), broth2.m, sunk.pumpkin.m, sunk.meat.m); g.position.copy(home); g.quaternion.copy(F.q); K.put(g); K.fire(MAIN, 0.85, "pot"); K.cover(SIDE);
  const spoon = wooden(), scoop = ladle(), load = ladleful(dipped, 0.0435), serving = new T.Group(), own = bowl({ hex: 0x6a4a34, glaze: 0xe6d8bc, line: 0x3f2a1c }), filled = ladleful(eaten, BOWL.wide), cream = new T.Mesh(dollop(), white); K.put(spoon.g); K.put(scoop.g); scoop.g.add(load.m); load.m.visible = false;
  serving.add(own, filled.m, cream); serving.position.copy(K.at(0.27, STAND, 0.11)); serving.quaternion.copy(F.q); K.put(serving); filled.m.visible = cream.visible = false; cream.castShadow = true;
  const bits = Object.fromEntries(KIND.map((kind) => { const f = flock(KINDS[kind].slice(), skins[kind][0], BITS[kind].length + 1, LIE[kind].own); f.m.visible = false; serving.add(f.m); return [kind, f]; }));
  const herb = K.greens(22);
  // ---------- the others of his order ----------
  // In the bowl every slice lies half in the sauce, as thick as he has cut it. Told again when he is through.
  const fat = { of: 1 }, sits = (kind, [x, z, yaw, lean], i, to) => { const { h, d } = LIE[kind]; to.position.set(x * M, 0, z * M); to.quaternion.copy(EU(0, yaw, 0)).multiply(EU(0.16 * sin(i * 2.7), 0, lean)); to.scale.set(0.0072 * fat.of, h * 0.8, d * 0.78); return to; }, list = Object.fromEntries(KIND.map((kind) => [kind, BITS[kind].map((v, i) => sits(kind, v, i, new T.Object3D()))]));
  const plain = Object.fromEntries(KIND.map((kind) => { const geo = KINDS[kind].slice([1, 4, 4]), n = BITS[kind].length; for (const [name, size] of LIE[kind].own) geo.setAttribute(name, new T.InstancedBufferAttribute(new Float32Array(n * size), size)); BITS[kind].forEach((_, i) => { const seed = (i * 0.37 + 0.2) % 1, v = 0.66; if (kind === "pumpkin") geo.attributes.kind.array.set([seed, 1, 0.55, 0], i * 4); else { geo.attributes.side0.array.set([v, v * 1.1, v, v * 0.9], i * 4); geo.attributes.side1.array.set([v * 0.95, v * 1.1, 0.55, seed], i * 4); } }); return [kind, geo]; }));
  const LEVEL = BOWL.deep, spot0 = V(-0.014, LEVEL + 0.004, 0.012), top = new T.Object3D(); top.position.copy(spot0); top.quaternion.copy(EU(0, 0.6, 0));
  const many = K.crowd([{ geo: K.solid(bowl({ n: 28 })), mat: K.solid(own, true) }, { geo: disc(BOWL.wide, 8, 28), mat: eaten, y: LEVEL, order: 2 }, ...KIND.map((kind) => ({ geo: plain[kind], mat: skins[kind][0], y: LEVEL, each: list[kind] })), { geo: dollop(18), mat: white, each: [top] }]);
  k.drops.push(() => { for (const m of paints) back(m); broth2.dispose(); load.dispose(); filled.dispose(); });

  // ---------- on the board ----------
  // Where every slice is and how it falls: lean: from 0, as it stood, to lying. to: how far it goes: the first one lies flat, the others on each other.
  const falls = [], at = V(), at2 = V(), q0 = new T.Quaternion(), q1 = new T.Quaternion(), size = V(); let sweeping = false, cutting = true;
  const fell = (s, now = false) => { const i = s.i, v = (falls[i] = { s, x: FROM + s.x * M, lean: 0, v: now ? 0 : 1.6, to: i ? 0.94 + 0.07 * sin(i * 2.3) : 1.47, slide: 0.01 + 0.003 * sin(i * 1.7), t: now ? 9 : s.last ? -0.1 : 0, yaw: 0, up: 0, seed: (i * 0.37 + 0.11) % 1, heard: now }); if (now) v.lean = v.to; for (const kind of KIND) tells(cut[kind], kind, i, v.seed); };
  q.slices.forEach((s) => fell(s, true));
  function lays(dt) {
    for (const v of falls) {
      if (v.s.gone) { for (const kind of KIND) cut[kind].hide(v.s.i); continue; }
      v.t += dt; if (v.t > 0 && v.lean < v.to) { v.v += (14 + 60 * sin(v.lean)) * dt; v.lean += v.v * dt; if (v.lean >= v.to) { v.lean = v.to; if (!v.heard) { v.heard = true; k.play("ragout-fall", 0.6); } } }
      const u = v.lean / v.to, half = v.s.thick * M * 0.5;
      for (const kind of KIND) {
        const { h, d, z } = LIE[kind], w = taper((v.s.x / LONG) * 2 - 1, THIN[kind]), a = v.lean;
        // It turns over its lower right edge.
        at.set(-half, h * w, 0).applyQuaternion(q0.setFromAxisAngle(ZED, -a)); at.x += (sweeping ? v.s.lies * M - 0.2 : v.x + v.slide * ease(clamp(u))) + half; at.y += ON + v.up; at.z = z + d - d * w; if (sweeping) { at.x -= 0.012; q0.premultiply(q1.setFromAxisAngle(UP, v.yaw * (kind === "meat" ? 1 : -0.8))); at.z += v.yaw * 0.012; }
        cut[kind].put(v.s.i, at, q0, size.set(half, h * w, d * w));
      }
    }
    // What is not cut yet, and its face.
    const x = q.rest > 0 ? (q.rest / LONG) * 2 - 1 : -2; for (const kind of KIND) { const b = long[kind]; b.m.visible = x > -1; if (x > -1) { if (b.was !== x) { b.was = x; b.cut(x); } const { h, d, z } = LIE[kind], w = taper(x, THIN[kind]); cut[kind].put(LID, at.set(FROM + q.rest * M - 0.001, ON + h * w, z + d - d * w), EU(0, 0, 0), size.set(0.0011, h * w * 0.995, d * w * 0.995)); } else cut[kind].hide(LID); }
  }
  for (const kind of KIND) tells(cut[kind], kind, LID, 0.4);
  // The knife over the board: x: where it cuts, u: how far down it is. In the space of the board.
  const grips = (stiff) => { blade.updateMatrixWorld(true); K.grab(k.right, blade.localToWorld(at.set(0, -0.004, 0.07)), at2.set(0, 0.12, -1).transformDirection(blade.matrixWorld), stiff); };
  function holds(x, u, stiff = 60) { const w = u * u; blade.position.copy(tray.localToWorld(at.set(x, ON + 0.0262 + 0.062 * (1 - w), 0.098 - 0.016 * sin(u * P * 0.5)))); blade.quaternion.copy(tray.quaternion).multiply(EU(-0.2 * (1 - w), 0.02, 0)); grips(stiff); }
  // His other hand lies on what is left of them, and goes back before the knife.
  function keeps(x, lift = 0) { K.lay(k.left, tray.localToWorld(at.set(x, ON + 0.068 + lift, -0.012)), at2.copy(F.u).multiplyScalar(0.8).addScaledVector(UP, -0.3).addScaledVector(F.h, -0.52).normalize(), V().copy(F.u).multiplyScalar(0.28).addScaledVector(UP, 0.95).addScaledVector(F.h, 0.08), "claw", 22); }

  // ---------- in the pot ----------
  const swim = [], LESS = 0.8, HUE = new T.Color(), jet = { puff: 0, blub: 0, smoke: 0 }; let hot = 1, stage = "cut", stirred = 0, digs = 0;
  // One of them goes over the edge: from where it is, into the pot. Some stay on top, the rest goes under.
  const counts = { pumpkin: 0, meat: 0 };
  function drops(v) {
    for (const kind of KIND) {
      const n = counts[kind]++, own2 = sunk[kind], float = n < SWIM[kind], i = float ? n : SWIM[kind] + (n % 6), m = new T.Matrix4(), p = V(), r = new T.Quaternion(), s = V(); cut[kind].m.getMatrixAt(v.s.i, m); m.premultiply(tray.matrixWorld).premultiply(g.matrixWorld.clone().invert()).decompose(p, r, s); own2.m.visible = true;
      const c = { kind, i, float, t: -rnd(0, 0.05), from: p, q0: r, s, yaw: rnd(0, 7), lean: rnd(1.1, 1.42), rock: rnd(0, 7), coat: 0, soft: 0, low: true, up: 0, seed: v.seed };
      if (float) floats(q, c, kind === "pumpkin" ? 23 : 20, 33); else { const a = rnd(0, 7), d = sqrt(Math.random()) * 95; c.x = cos(a) * d; c.z = sin(a) * d; } swim.push(c);
    }
  }
  function bobs(t, dt) {
    for (const c of swim) {
      const f = sunk[c.kind], was = c.t; c.t += dt; const u = clamp(c.t / 0.3), y1 = deep + 0.001;
      if (c.t < 0.3) { at.copy(c.from).lerp(at2.set(c.x * M, y1, c.z * M), ease(u) * 0.35 + u * 0.65); at.y = c.from.y + (y1 - c.from.y) * u * u + 0.05 * u * (1 - u); q0.slerpQuaternions(c.q0, q1.copy(EU(0, c.yaw, c.lean + 2 * P * (1 - u))), u); f.put(c.i, at, q0, size.copy(c.s).multiplyScalar(1 - (1 - LESS) * u)); tells(f, c.kind, c.i, c.seed); continue; }
      if (was < 0.3) { broth2.ring(c.x, c.z, 5); k.play("cook-plop", 0.5, rnd(0.2, 0.8)); g.localToWorld(at.set(c.x * M, deep + 0.01, c.z * M)); K.spit(at, 3, 0.7, [0.95, 0.6, 0.2]); if (Math.random() < 0.5) K.steam.add(at2.copy(at).addScaledVector(UP, 0.02), rnd(0.08, 0.13), rnd(0.3, 0.5), 0, rnd(0.9, 1.4)); }
      const w = c.t - 0.3, dip = c.float ? -0.034 * exp(-w * 3.2) * cos(w * 6.5) : -0.07 * clamp(w / 0.3); c.low = false; c.up = c.float ? clamp(1 + dip * 40) : 0; if (!c.float && w > 0.4) { f.hide(c.i); continue; }
      // It turns with what runs around it, rocks where it boils, and gets done.
      c.yaw += (c.vx * 0.0011 * sin(c.rock) + q.pool.turn * 0.7) * dt; c.soft = min(1, c.soft + dt / 5); c.coat += (clamp(q.brown * 1.1) * 0.75 - c.coat) * (1 - exp(-dt * (0.25 + hypot(c.vx, c.vz) * 0.02)));
      q0.copy(EU(0, c.yaw, 0)).multiply(q1.copy(EU(0.13 * sin(t * 1.9 + c.rock) + 0.0012 * c.vz, 0, c.lean + 0.07 * sin(t * 2.6 + c.rock * 2)))); f.put(c.i, at.set(c.x * M, deep - 0.002 + dip + 0.0022 * sin(t * 2.3 + c.rock), c.z * M), q0, size.copy(c.s).multiplyScalar(LESS)); tells(f, c.kind, c.i, c.seed, 0.35 + 0.65 * c.soft, c.coat);
    }
  }
  k.alive.push((t, dt) => {
    for (const m of paints) m.userData.uni.t.value = t % 173; const u = stew.userData.uni, thick = ease(clamp(q.brown * 1.15));
    if (cutting || sweeping) lays(dt); bobs(t, dt);
    broth2.boil(hot * (stage === "cut" ? 0.7 : 1), thick, dt, (v) => { if (stage !== "cut" || Math.random() < 0.4) k.play("cook-blub", (0.24 + 0.3 * thick) * hot * (stage === "cut" ? 0.5 : 1), clamp(0.3 * v + 0.7 * thick)); });
    u.thick.value = thick; u.hot.value = hot * 0.9; u.fat.value = 0.5 + 0.3 * thick; HUE.copy(u.c0.value).lerp(u.c1.value, clamp(q.brown * 1.1)).multiplyScalar(0.72); for (const kind of KIND) { const w = skins[kind][1].userData.uni; w.level.value = deep + 0.0005; w.hue.value.copy(HUE); w.thick.value = 0.45 + 0.45 * thick; }
    broth2.lay({ color: (n) => shown(q, n), soot: (n) => q.s[n] + q.c[n] * 0.55, swims: q.swims, spoon: q.pool.in ? q.pool : null, wakes: q.pool.wakes, thick });
    if ((jet.puff -= dt) < 0) { jet.puff = 0.11; const a = rnd(0, 7), r = sqrt(Math.random()) * 105; K.steam.add(g.localToWorld(at.set(cos(a) * r * M, deep + 0.02, sin(a) * r * M)), rnd(0.1, 0.17), rnd(0.24, 0.4) * (1 - 0.45 * thick) * S.fog * hot, 0, rnd(0.9, 1.4)); }
    // Where it catches it smokes: there he has to go.
    if (stage === "stew" && (jet.smoke -= dt) < 0) { jet.smoke = 0.05; for (let i = 0; i < 4; i++) { const [n, x, z] = SQUARES[Math.floor(Math.random() * SQUARES.length)]; if (q.c[n] > 0.12) { K.steam.add(g.localToWorld(at.set(x * M, deep + 0.012, z * M)), rnd(0.06, 0.1), 0.35 + 0.6 * q.c[n], 0.9, rnd(0.9, 1.3)); break; } } }
    voice("boil", (0.22 + 0.3 * (1 - thick)) * hot * (stage === "cut" ? 0.55 : 1), clamp(0.3 - 0.2 * thick), 1); if (stirred > 0.01) voice("stir", clamp(stirred) * (0.35 + 0.35 * thick), 0.7 - 0.5 * thick, 1); stirred *= exp(-dt * 9);
  });

  // ---------- the knife ----------
  const eye = V(), look = V(), view = K.look(TABLE.a - 0.01, 0.0, [0.085, 0.33, 0.215], [0.012, 0.022, 0.0]);
  function* cuts() {
    const { thumb } = k, h = hand(), none = { down: false, hit: false, y: 0 }, lead = o.talk ? 0.55 : 0.2, first = q.slices.length; let t = 0, x = FROM + edge(q) * M, told = false, lift = 0;
    K.say("Режьте: пальцем вверх и вниз");
    for (;;) {
      const dt = yield; t += dt;
      // After the last stroke the blade comes up by itself, also when his thumb stays where it is.
      if (saws(h, dt, t > lead && q.phase === "cut" ? thumb : none)) {
        const on = chops(q); on.forEach((s) => fell(s)); const n = q.slices.length - first; if (on.length) { k.play("ragout-chop", 0.9, min(1, n / 13)); k.buzz(9); k.jolt(0.11, UP); K.spit(tray.localToWorld(at.set(x, ON + 0.03, -0.03)), 3, 0.5, [1, 0.62, 0.2]); }
        if (!told && q.lumps > 0.3 && n > 2) { told = true; K.say("Чаще: куски выйдут тоньше"); }
      }
      creeps(q, dt, up(h) && t > lead * 0.6);
      // It stands still while it goes down, and goes on as soon as it is over them again.
      const want = FROM + edge(q) * M; if (h.way <= 0 && h.u < 0.5) x += (want - x) * (1 - exp(-dt * 30)); holds(x, h.u, 80);
      const gone = q.rest < 46; lift += ((gone ? 1 : 0) - lift) * (1 - exp(-dt * 8)); keeps(FROM + clamp(q.rest * M - 0.098, -0.045, 0.02) - 0.07 * lift, 0.05 * lift);
      // His eyes go with the knife.
      const aside = (FROM + edge(q) * M - 0.03) * 0.42; k.stand(eye.copy(view.p).addScaledVector(F.u, aside), look.copy(view.at).addScaledVector(F.u, aside), 5);
      const px = k.W * 0.6, py = k.H * 0.56, goes = h.way === 0 && h.u < 0.5 && q.ahead > 11.5; k.want = q.phase === "cut" ? { how: "swipe", kind: "cut", sec: 0.55, quiet: K.hush(), path: [[px, py - 26], [px, py + 34]], next: thumb.down ? [thumb.x, thumb.y + (goes ? 1 : -1) * (goes && !h.low ? 60 : h.low && !goes ? 60 : 0)] : [px, py - 26] } : null;
      if (q.phase !== "cut" && h.u <= 0.3 && falls.every((v) => v.lean >= v.to)) break;
    }
    k.want = null;
  }

  // ---------- all of it into the pot ----------
  const TILT = 0.13, over2 = K.at(a0 - 0.113 - 0.2 * cos(TILT), STAND + POT.high + 0.008 + 0.2 * sin(TILT), 0.0), tipped = new T.Quaternion().copy(F.q).multiply(EU(0, 0, -TILT)), wide = K.look(a0 - 0.1, 0, [0.0, 0.53, 0.33], [0.01, 0.15, 0.005]);
  const carried = () => { tray.updateMatrixWorld(true); K.grab(k.left, tray.localToWorld(at.set(-BOARD.w / 2 - 0.045, ON * 0.5, 0)), at2.copy(F.u).multiplyScalar(0.94).addScaledVector(UP, 0.1).addScaledVector(F.h, -0.3).normalize(), 40); };
  const scrapes = (x, high = 0, stiff = 50) => { blade.position.copy(tray.localToWorld(at.set(x * M - 0.2, ON + 0.0262 + high, 0.1))); blade.quaternion.copy(tray.quaternion).multiply(EU(0, 0.03, 0.1)); grips(stiff); };
  function* pushes() {
    const { thumb } = k, p0 = tray.position.clone(), r0 = tray.quaternion.clone(), least = min(...falls.map((v) => v.x + v.slide)) * 1000 + 200; let blade2 = max(30, least - 40), goal = blade2, x0 = 0, base = 0, made = 0, hint = null, since = -1; const lay = thumb.down ? [thumb.x, thumb.x0] : null; q.swept = blade2;
    for (const v of falls) v.s.lies = (v.x + v.slide) * 1000 + 200; cutting = false; sweeping = true; k.rest(10); k.play("hand-lift", 0.6); k.stand(wide.p, wide.at, 4.5);
    yield* over(0.5, (u) => { const w = ease(u); tray.position.lerpVectors(p0, over2, w).addScaledVector(UP, 0.1 * sin(w * P)); tray.quaternion.slerpQuaternions(r0, tipped, w); carried(); scrapes(blade2, 0.05 * (1 - w), 30); });
    k.play("hand-board", 0.5); K.say("Сдвиньте всё в кастрюлю");
    // A thumb that still lies there from cutting pushes nothing before it goes on, and what he has drawn while the board was on its way counts.
    const gain = 330 / (k.W * 0.38); x0 = !thumb.down ? thumb.x : lay && lay[1] === thumb.x0 ? lay[0] : thumb.x0; base = goal;
    for (let t = 0; ; ) {
      const dt = yield; t += dt; if (thumb.hit) { x0 = thumb.x; base = goal; since = t; } if (thumb.down) goal = clamp(max(goal, base + (thumb.x - x0) * gain), blade2, 404);
      // A short tap pushes it a good piece on as well.
      else if (since >= 0) { if (t - since < 0.25 && goal - base < 14) goal = min(404, goal + 120); since = -1; }
      const was = blade2; blade2 += (goal - blade2) * (1 - exp(-dt * 20)); const on = sweeps(q, blade2), far = blade2 - was; made += far; if (made > 26) { made = 0; k.play("ragout-sweep", 0.8); }
      for (const v of falls) { if (v.s.gone || v.s.lies < blade2 + 9) continue; const near = clamp(1 - (v.s.lies - blade2) / 120); if (far > 0.05 && v.s.lies > (v.had ?? v.s.lies) + 0.02) { v.yaw += far * 0.006 * sin(v.s.i * 3.1); v.lean += (1.2 + 0.25 * sin(v.s.i * 1.9) - v.lean) * min(1, far * 0.03); v.up += ((0.004 + 0.012 * ((v.s.i * 0.618) % 1)) * near - v.up) * min(1, far * 0.05); } v.had = v.s.lies; }
      on.forEach((s) => { drops(falls[s.i]); k.buzz(5); }); carried(); scrapes(blade2, 0.0015 * sin(t * 3));
      const a = k.pixels(tray.localToWorld(at.set(blade2 * M - 0.2, ON, 0.05))), from = [clamp(a[0], 60, k.W - 80 - k.W * 0.38), clamp(a[1] + 10, 70, k.H - 40)]; hint ??= from; k.want = { how: "swipe", kind: "sweep", sec: 1.1, quiet: K.hush(), path: [hint, [hint[0] + k.W * 0.36, hint[1]]], next: thumb.down ? [thumb.x + 60, thumb.y] : from };
      if (q.phase === "stew") break;
    }
    k.want = null;
    // The board goes out of the picture, and the knife with it.
    const p1 = tray.position.clone(); yield* over(0.3, (u) => { const w = u * u; tray.position.copy(p1).addScaledVector(F.u, -0.34 * w).addScaledVector(UP, 0.03 * w).addScaledVector(F.h, 0.16 * w); tray.updateMatrixWorld(true); carried(); scrapes(404, 0.01 + 0.03 * u, 40); }); tray.visible = blade.visible = false; sweeping = false; k.rest(12);
  }

  // ---------- the spoon ----------
  // The nearer to him it stirs, the more the stick leans out to the side: or his own hand would be before the pot.
  // So deep the spoon goes in: a part of its bowl stays over the stew, so he sees where he stirs.
  const DIP = -0.012;
  const wields = (p, high, more2 = {}) => K.wield(spoon, g.localToWorld(at2.set(p[0] * M, deep + high, p[1] * M)), { pot: { at: g.position }, yaw: -0.3 + 0.0046 * p[1], held: 0.278, stiff: 46, ...more2 });
  function* stirs() {
    const { thumb } = k; stage = "stew"; k.stand(K.view.pot.p, K.view.pot.at, 4); const spot = [104, 62]; let goal = [84, 48], t = 0, high = 0.1, told = false, last = 0;
    K.say("Мешайте везде, иначе пригорит");
    for (;;) {
      const dt = yield; t += dt; const e = 1 - exp(-dt * 24);
      if (thumb.down) { const p = g.worldToLocal(k.ray(thumb.x, thumb.y - 22, g.localToWorld(at.set(0, deep, 0)), UP)), x = p.x / M, z = p.z / M, r = hypot(x, z), s = r > 112 ? 112 / r : 1; goal = [x * s, z * s]; }
      spot[0] += (goal[0] - spot[0]) * e; spot[1] += (goal[1] - spot[1]) * e; high += (DIP - high) * (1 - exp(-dt * 11));
      const had = q.left, x1 = q.pool.x, z1 = q.pool.z, on = stews(q, dt, high < 0.012 ? spot : null), far = hypot(q.pool.x - x1, q.pool.z - z1); stirred = max(stirred, clamp(far / 9));
      if ((digs += (had - q.left) * 90) > 1 && (last -= dt) < 0) { digs = 0; last = 0.1; k.play("ragout-dig", 0.7); k.buzz(4); }
      wields(spot, high, { roll: clamp(q.pool.vz * 0.0006, -0.25, 0.25), tip: clamp(-q.pool.vx * 0.0006, -0.25, 0.25) });
      for (const e2 of on) if (e2 === "catches") { k.play("ragout-catch", 0.9); if (!told) { told = true; K.say("Пригорает! Мешайте там, где дым"); } }
      const c = pale(q), glass = (x, z) => { const [u, v] = k.pixels(g.localToWorld(at.set(x * M, deep, z * M))); return [clamp(u, 40, k.W - 90), clamp(v + 22, 56, k.H - 22)]; }; k.want = c ? { how: "swipe", kind: "stir", sec: 1.5, quiet: K.hush(told), path: [glass(-70, -30), glass(80, 40)], next: glass(...c) } : null;
      if (q.phase !== "stew") break;
    }
    k.want = null;
    // It is brown and thick: he knocks the spoon off on the rim.
    if (q.phase === "ready") k.play("ragout-ready", 0.9); const from = [...spot], h0 = high; let knocks = 0;
    yield* over(0.55, (u) => { const w = ease(min(1, u * 2.2)), b = u > 0.46 ? abs(sin((u - 0.46) * P * 3.7)) : 1; if (u > 0.46 && b < 0.3 && knocks < 1 + (u > 0.76)) { knocks++; k.play("ragout-tap", 0.8); k.buzz(6); } stews(q, k.dt, null); wields([from[0] + (118 - from[0]) * w, from[1] + (66 - from[1]) * w], h0 + (0.062 + 0.016 * b - h0) * w, { roll: 0 }); }); spoon.g.visible = false; k.rest(12);
  }

  // ---------- into the bowl ----------
  const hovers = (p, tip = 0) => K.wield(scoop, p, { yaw: -0.5, lean: 1.2, tip, stiff: 44 });
  // How full it is, from 0 to 1, and what comes up in it.
  function level(u) {
    const on = u > 0.02, y = BOWL.bed + 0.005 + (LEVEL - BOWL.bed - 0.005) * u, r = (0.04 + (BOWL.wide - 0.04) * sqrt(u)) / BOWL.wide; filled.m.visible = on; filled.m.position.y = y; filled.m.scale.set(r, 1, r);
    for (const kind of KIND) { const f = bits[kind]; f.m.visible = on; list[kind].forEach((b, i) => f.put(i, at.copy(b.position).multiplyScalar(r).setY(y - 0.016 * (1 - ease(clamp(u * 1.6 - 0.1 * i)))), b.quaternion, size.copy(b.scale).multiplyScalar(0.6 + 0.4 * r))); skins[kind][0].userData.uni.level.value = y; }
  }
  return {
    view,
    log: () => ({ slices: q.slices.length, lumps: +q.lumps.toFixed(2), burnt: +q.burnt.toFixed(3) }),
    now: { q, falls, swim, tray, brew: broth2, spoon },
    *own() {
      holds(FROM + edge(q) * M, 0); lays(0);
      yield* cuts();
      yield* pushes();
      yield* stirs();
      q.on = false; return worth(q);
    },
    // One full ladle, with the best pieces in it.
    *plate() {
      const goal = V().copy(serving.position).addScaledVector(UP, BOWL.high + 0.036), p = V(), p1 = V(), low = V(), thick2 = q.slices.filter((s) => !s.before); K.fire(MAIN, 0.35); hot = 0.45; k.stand(K.view.give.p, K.view.give.at, 4); k.line(null);
      // Everything in the bowl is as he has made it: as brown, as burnt, as thick.
      fat.of = clamp(thick2.reduce((a, s) => a + s.thick, 0) / max(1, thick2.length) / 13.5, 0.85, 2); for (const kind of KIND) BITS[kind].forEach((v, i) => sits(kind, v, i, list[kind][i]));
      for (const m of [dipped, eaten]) { const u = m.userData.uni; u.thick.value = stew.userData.uni.thick.value; u.fat.value = 0.85; u.fleck.value = 0; }
      const streak = (x, z) => 0.5 + 0.5 * sin(0.052 * x + 0.031 * z + 2.1 * sin(0.037 * z - 0.019 * x + 1) + 1.3 * sin(0.061 * x + 2)), soot = (x, z) => clamp(q.burnt * (0.3 + 3.4 * streak(x, z) ** 2)), color = (x, z) => 0.86 + 0.14 * sin(x * 0.05) * sin(z * 0.06 + 1); filled.lay({ color, soot, swims: KIND.flatMap((kind) => BITS[kind].map(([x, z]) => ({ x, z, r: 15 }))) }); load.lay({ color, soot, high: (x, z) => 7 * max(0, 1 - (x * x + z * z) / 1500) });
      for (const kind of KIND) { const w = skins[kind][0].userData.uni; w.hue.value.copy(HUE); w.thick.value = 0.9; list[kind].forEach((_, i) => tells(bits[kind], kind, i, (i * 0.37 + 0.2) % 1, 1, 0.55)); tells(bits[kind], kind, BITS[kind].length, 0.5, 1, 0.6); bits[kind].m.visible = true; }
      const ride = (shown) => KIND.forEach((kind, j) => { const f = bits[kind], i = BITS[kind].length; if (!shown) return f.hide(i); serving.worldToLocal(at.copy(scoop.g.position).addScaledVector(F.u, j ? 0.011 : -0.013).addScaledVector(F.h, j ? 0.008 : -0.006).addScaledVector(UP, 0.004)); f.put(i, at, q0.copy(EU(0.2, 1.3 + j * 2, 1.15)), size.set(0.0064 * fat.of, LIE[kind].h * 0.62, LIE[kind].d * 0.6)); });
      // In, and up again.
      yield* over(0.56, (u) => { const w = ease(min(1, u * 1.9)), v = ease(max(0, u * 1.9 - 0.9)); g.localToWorld(p.set(0.03 + 0.05 * (1 - w), deep + 0.1 * (1 - w) - 0.03 * w * (1 - v) + 0.085 * v, 0.03)); K.wield(scoop, p, { pot: { at: g.position }, yaw: -0.6, tip: 0.5 * sin(w * P) * (1 - v), stiff: 44 }); load.m.visible = u > 0.52; load.m.position.y = -0.004; ride(u > 0.52); skins.pumpkin[0].userData.uni.level.value = skins.meat[0].userData.uni.level.value = 0; stews(q, k.dt, null); if (u > 0.45 && !low.y) { low.y = 1; k.play("cook-plop", 0.8, 0.9); broth2.ring(30, 30, 5); } });
      p1.copy(p); low.copy(goal).addScaledVector(F.u, 0.03); yield* over(0.36, (u) => { hovers(p.lerpVectors(p1, goal, ease(u)).addScaledVector(UP, 0.03 * sin(u * P))); ride(true); });
      p1.copy(p); let poured = false;
      yield* over(0.6, (u) => { const w = ease(min(1, u * 2.4)), e = span(u, 0.2, 0.86); hovers(p.lerpVectors(p1, low, w), 1.3 * ease(span(u, 0.06, 0.4)) * (1 - ease(span(u, 0.84, 1)))); load.m.visible = u < 0.6; load.m.scale.setScalar(max(0.2, 1 - e)); load.m.position.y = -0.004 - 0.02 * e; ride(u < 0.34); level(e); if (u > 0.3 && !poured) { poured = true; k.play("craft-gush", 0.4); k.play("cook-plop", 0.7, 0.8); K.spit(V().copy(serving.position).addScaledVector(UP, 0.06), 4, 0.5, [0.55, 0.25, 0.08]); } });
      level(1); scoop.g.visible = false; k.play("cook-plop", 0.4, 0.2); k.rest(11);
    },
    // A spoonful of sour cream, and something green.
    *last() {
      const rings = Array.from({ length: 22 }, (_, i) => { const a = rnd(0, 7), r = sqrt(Math.random()) * 0.082; return { x: cos(a) * r, z: sin(a) * r, r: EU(rnd(-0.3, 0.3), rnd(0, 6), rnd(-0.3, 0.3)), s: rnd(0.75, 1.2), t: 0.14 + (i / 22) * 0.34 }; }), near = (x, z) => KIND.some((kind) => list[kind].some((b) => hypot(b.position.x - x, b.position.z - z) < 0.017)); herb.m.removeFromParent(); serving.add(herb.m); cream.visible = true; cream.quaternion.copy(top.quaternion); let heard = false; k.play("cook-fall", 0.8);
      yield* over(0.68, (_, t) => { const w = clamp(t / 0.2), sq = t > 0.2 ? 1 + 0.22 * sin((t - 0.2) * 26) * exp(-(t - 0.2) * 9) : 1; cream.position.copy(spot0).addScaledVector(UP, 0.15 * (1 - w * w)); cream.scale.set(sq, 2 - sq, sq); if (w >= 1 && !heard) { heard = true; k.play("ragout-cream", 0.9); } rings.forEach((d, i) => { const u = clamp((t - d.t) / 0.2); if (u > 0) herb.put(i, at.set(d.x, LEVEL + (near(d.x, d.z) ? 0.015 : 0.0045) + 0.14 * (1 - u * u), d.z), d.r, d.s); }); });
    },
    copies: (l) => many.set(l), comes: (l) => many.move(l),
    g: serving, r: BOWL.r, edge: BOWL.high, high: 0.08, spoon: true,
  };
}
const ZED = V(0, 0, 1);
