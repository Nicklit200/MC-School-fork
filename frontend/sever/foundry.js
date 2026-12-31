// The furnace as one long deed of handiwork.js. A trial: only to see where everything lies, and to let robots play it.
import * as T from "three";
import { CHORES, halo } from "./chores.js";
import { frame, lightOf, mesh, EU } from "./layers.js";
import { Hand, Puppet, V, around } from "./palms.js";
import { carry, clamp, ease, over, pull, strike, wait } from "./deeds.js";
import { apart, rand } from "./dice.js";
import { voice } from "./craftsound.js";
import { AIR, FULL, LOT, METAL, blow, fire, moulds, pour } from "./melt.js";
const P = Math.PI, E = P / 2, { sin, cos, max, min, abs, exp, floor, round } = Math, UP = V(0, 1, 0), wob = (v) => (rand() - 0.5) * v, IRON = 0x3b444a;
// What glowing metal looks like, from dark red to white.
const RAMP = [[0, 0x2a0c06], [0.3, 0x8a1c06], [0.55, 0xe84a10], [0.75, 0xffa028], [0.92, 0xffe08a], [1.05, 0xfffbe6]].map(([a, h]) => [a, new T.Color(h)]), C = new T.Color();
export const glow = (t) => { const i = max(1, RAMP.findIndex(([a]) => a >= t)), [a, p] = RAMP[i - 1] || RAMP[0], [b, q] = RAMP[i] || RAMP.at(-1); return C.copy(p).lerp(q, clamp((t - a) / max(1e-3, b - a))); };
const BAR = { ingot: 0xaab6bd, copperbar: 0xc9703c, steel: 0x5f7f9c, titanbar: 0x9fc6dc }, ORE = { ingot: 0xb06a48, copperbar: 0x58c0a0, steel: 0xaab6bd, titanbar: 0xb8d4e4 };
const LONG = 82, GAIN = 1.7, STEP = 0.2;

// Pull down: the lever goes with his thumb, how far he pulls is how much air there is. Up again: with or without lifting.
function* pump(k, q, { step, at }) {
  let a = 0, side = 0, last = -1;
  const p = [0, 0];
  for (;;) {
    const dt = yield, { thumb } = k, both = !!q.m.pair;
    if (thumb.hit) { a = thumb.y; if (both) side = thumb.x < k.W / 2 ? 0 : 1; }
    p[0] = p[1] = 0;
    if (thumb.down) { a = max(min(a, thumb.y), thumb.y - LONG); p[side] = clamp((thumb.y - a) / LONG); }
    const done = blow(q, dt, p), [lo, hi] = q.gold, miss = lo + (hi - lo) * 0.7 - q.T - q.air, next = both ? 1 - side : 0;
    // What a good thumb does now: for the small hand and for the robot.
    k.want = { how: "pull", at: at(next), dir: [0, 1], long: LONG * clamp(miss / q.m.gain, 0.3, 1), free: q.p[next] < 0.06 && miss > (hi - lo) * 0.3 };
    step(q, dt);
    if (done) break;
    last = side;
  }
  void last;
  k.want = null;
}
// Slide: the stream goes where his thumb goes, from wherever it has touched the glass.
function* stream(k, q, { step, px }) {
  let x = 0, from = 0;
  for (;;) {
    const dt = yield, { thumb } = k, W = px();
    if (thumb.hit) from = x;
    if (thumb.down) x = clamp(from + ((thumb.x - thumb.x0) * GAIN) / W, -0.45, q.n - 0.55);
    const more = thumb.down ? clamp(1 + (thumb.y - thumb.y0) / 140, 1, 1.5) : 1, done = pour(q, dt, x, thumb.down, more), i = q.lv.findIndex((v) => v < (thumb.down ? 0.98 : FULL)), a = [k.W * 0.6, k.H * 0.76], to = i < 0 ? x : i;
    k.want = { how: "swipe", path: [a, [a[0] + ((q.lot - 1) * W) / GAIN, a[1]]], next: thumb.down ? [thumb.x + (((to - x) * W) / GAIN) * (abs(to - x) > 0.02 ? 1.6 : 1), thumb.y0] : a };
    step(q, x, thumb.down, dt);
    if (done) break;
  }
  k.want = null;
}

export function foundry(k, o) {
  const it = k.site.items.find((q) => q.name === "furnace"), big = k.level > 1, d = big ? 1.35 : 1.15, front = d / 2 - 0.1, m = METAL[o.k];
  CHORES.kindle(k, big ? { item: "furnace", never: (x, y) => y > 1.28 && y < 1.5 && x > 0.3, at: [0, 0.5, 0.3], big: 1.25, power: 18, far2: 9, hearth: [[1.7, 1.75, 1.35], 0.37, 0.42, 1.06] } : { item: "furnace", at: [0, 0.53, 0.26], hearth: [[1.35, 1.2, 1.15], 0.3, 0.36, 0.965] });
  const F = frame(k, { item: "furnace", free: true }), z = front + 0.8, y = 0.56, X = (i, n) => (i - (n - 1) / 2) * STEP, basic = () => { const q = new T.MeshBasicMaterial({ color: 0xffffff, toneMapped: false, fog: false }); k.junk.push(q); return q; };
  // The crucible: the metal in it is a disc that gives its own light, the ore are lumps that sink into it.
  const pot = new T.Group(), face = new T.Mesh(new T.CircleGeometry(0.128, 20).rotateX(-E), basic());
  pot.add(mesh((b) => b.lathe("*metal", 0x4a4340, [[0, -0.13], [0.1, -0.13], [0.142, 0.1], [0.158, 0.12], [0.13, 0.11], [0.095, -0.05], [0, -0.05]], 0, 0, 0, 20).box("*metal", 0x4a4340, 0, 0.1, 0.15, 0.06, 0.02, 0.05)), face);
  const ore = apart(71, () => new Puppet(Array.from({ length: 9 }, () => { const r = 0.032 + rand() * 0.018; return (b) => b.ball("rock", ORE[o.k] || ORE.steel, 0, 0, 0, r, r * 0.8, r, 6, 4); }), { cast: false })), spots = apart(73, () => Array.from({ length: 9 }, (_, i) => V(cos(i * 2.4) * 0.026 * Math.sqrt(i), 0.065 + (i > 5 ? 0.045 : 0) + rand() * 0.02, sin(i * 2.4) * 0.026 * Math.sqrt(i))));
  pot.add(ore.mesh); k.drops.push(() => ore.dispose()); k.scene.add(pot);
  // The round eye in the middle of the brow: gold where the needle belongs.
  const top = big ? 1.17 : 1.13, A = (t) => 2.2 - t * 3.95, dial = mesh((b) => { b.cyl("*metal", 0xc8a058, 0, -0.012, 0, 0.15, 0.03, 26, 0.15, E).cyl("plain", 0x241c18, 0, -0.004, 0.014, 0.133, 0.008, 26, 0.133, E); const n = 34; for (let i = 0; i < n; i++) { const t = (i / (n - 1)) * 1.12, gold = t >= m.gold[0] && t <= m.gold[1], a = A(t); b.box(gold ? "!plain" : "plain", gold ? 0xffb52e : t > m.gold[1] ? 0x9a2414 : 0x6a625a, -sin(a) * 0.098, cos(a) * 0.098 - (gold ? 0.021 : 0.008), 0.022, 0.019, gold ? 0.042 : 0.016, 0.004, 0, 0, a); } }), needle = mesh((b) => b.box("!plain", 0xfff2d8, 0, -0.02, 0, 0.011, 0.128, 0.005).cyl("*metal", 0xc8a058, 0, -0.008, 0.002, 0.02, 0.01, 12, 0.02, E));
  for (const q of [dial, needle]) { q.position.copy(F.at(0, top, front + 0.05)); q.quaternion.copy(F.q); k.scene.add(q); }
  needle.position.copy(F.at(0, top, front + 0.082));
  // A lever for every pair of bellows.
  const levers = (m.pair ? [-1, 1] : [-1]).map((s) => { const g = mesh((b) => b.rod("grain", 0x9a6a42, 0, 0, -0.5, 0, 0, 0.12, 0.018, 9).rod("fabric", 0xd8c49a, 0, 0, -0.42, 0, 0.9, -0.42, 0.007, 6).ball("grain", 0x7a5030, 0, 0, 0.13, 0.03, 0.03, 0.03, 9, 6)); k.scene.add(g); return { g, s }; });
  // The tray of sand. One more place than the row has: the small golden one.
  const wide = (LOT + 1) * STEP + 0.14, tray = mesh((b) => { b.box("wood", 0xb08a5c, STEP / 2, 0.36, 0, wide, 0.18, 0.46).box("dirt", 0xc8b090, STEP / 2, 0.535, 0, wide - 0.08, 0.012, 0.4); for (const s of [-1, 1]) b.box("wood", 0x8a6840, STEP / 2 + s * (wide / 2 - 0.06), 0, 0, 0.08, 0.36, 0.4); }); tray.position.copy(F.at(0, 0, z)); tray.quaternion.copy(F.q); const bed = new T.Group(); k.scene.add(bed); bed.add(tray);
  const holes = new Puppet(Array.from({ length: LOT + 1 }, (_, i) => (b) => { if (i === LOT) for (const [a, c, w, h] of [[0, -0.166, STEP * m.wide + 0.02, 0.014], [0, 0.166, STEP * m.wide + 0.02, 0.014], [-STEP * m.wide / 2 - 0.004, 0, 0.012, 0.33], [STEP * m.wide / 2 + 0.004, 0, 0.012, 0.33]]) b.box("*metal", 0x9a7440, a, 0.001, c, w, 0.006, h); b.box("plain", 0x2a1c14, 0, 0, 0, STEP * m.wide, 0.003, 0.32); })); for (let i = 0; i <= LOT; i++) holes.hide(i); bed.add(holes.mesh); k.drops.push(() => holes.dispose());
  const metal = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), basic(), LOT + 1); metal.frustumCulled = false; metal.instanceMatrix.setUsage(T.DynamicDrawUsage); for (let i = 0; i <= LOT; i++) metal.setColorAt(i, C.setHex(0)); bed.add(metal);
  // The rim of the small golden mould glows as long as it can be won.
  const rim = halo(k, (b) => { for (const [a, c, w, h] of [[0, -0.168, STEP * m.wide + 0.03, 0.02], [0, 0.168, STEP * m.wide + 0.03, 0.02], [-STEP * m.wide / 2 - 0.006, 0, 0.018, 0.34], [STEP * m.wide / 2 + 0.006, 0, 0.018, 0.34]]) b.box("plain", 0xffffff, a, 0, c, w, 0.03, h); });
  // Titanium goes into the water: a long tub before the tray.
  const tub = m.dip ? mesh((b) => { const w = wide - 0.06; b.box("*metal", 0x6a757b, 0, 0, 0, w, 0.03, 0.32); for (const s of [-1, 1]) b.box("*metal", 0x7c888e, 0, 0, s * 0.165, w, 0.3, 0.02).box("*metal", 0x7c888e, s * (w / 2), 0, 0, 0.02, 0.3, 0.33); b.box("*plain", 0x2c5660, 0, 0.23, 0, w - 0.02, 0.006, 0.31); }) : null; if (tub) { tub.position.copy(F.at(STEP / 2, 0.12, z + 0.43)); tub.quaternion.copy(F.q); k.scene.add(tub); }
  // Dark plates that float on the copper.
  const slag = m.slag ? new Puppet(Array.from({ length: 7 }, (_, i) => (b) => b.soft("rock", [0x3a3230, 0x4a403a, 0x2e2826][i % 3], 0, -0.006, 0, 0.05 + (i % 3) * 0.014, 0.014, 0.044 + (i % 2) * 0.016, 0.005, 0, i * 1.3, 0)), { cast: false }) : null, raft = Array.from({ length: 7 }, (_, i) => [cos(i * 2.4 + 0.4) * 0.036 * Math.sqrt(i + 0.3), sin(i * 2.4 + 0.4) * 0.036 * Math.sqrt(i + 0.3)]); if (slag) { pot.add(slag.mesh); k.drops.push(() => slag.dispose()); for (let i = 0; i < 7; i++) slag.hide(i); }
  const bars = new Puppet(Array.from({ length: 24 }, () => (b) => b.loft("*metal", BAR[o.k] || BAR.steel, [[-0.13, 0.055, 0.04], [0.13, 0.055, 0.04]].map(([c, w, t]) => [[-w, 0, c], [-t, 0.055, c], [t, 0.055, c], [w, 0, c]]), { crease: 0.99 }))); for (let i = 0; i < 24; i++) bars.hide(i); k.scene.add(bars.mesh); k.drops.push(() => bars.dispose());
  const jet = new T.Mesh(new T.CylinderGeometry(1, 0.8, 1, 8).translate(0, 0.5, 0), basic()); k.scene.add(jet); jet.visible = false;
  const lit = { p: V(), hex: 0xffa040, power: 6, far: 3, u: 0 }; k.glows.push(lit);
  const M = new T.Matrix4(), lay = (i, n, u, t, out = 0) => { M.compose(F.at(X(i, n), 0.549, z + out), F.q, V(STEP * m.wide * 0.94, max(1e-4, 0.03 * min(1.12, u)), 0.3)); metal.setMatrixAt(i, M); metal.setColorAt(i, glow(t)); metal.instanceMatrix.needsUpdate = metal.instanceColor.needsUpdate = true; };
  let heap = 0;
  const home = () => F.at(0, 0.5, front - 0.08), hold = (h, p, ax, pose = "tight") => { k.busy(h); h.stiff = 24; h.aim(...around(p, ax, h.elbow, h.side, 0.028, 0.03), pose); };
  const view = { fire: F.view({ look: [0.02, 0.8], c: front - 0.06, far: 1.16, side: -0.06, eye: 1.32 }), pour: F.view({ look: [0.06, 0.66], c: z - 0.03, far: 0.84, eye: 1.52 }) };
  // His left hand holds the crucible from the left: its arm lies over what is full, never over what comes.
  const tongs = (p) => { const at = V().copy(p).addScaledVector(F.u, -0.5).addScaledVector(F.n, 0.16).addScaledVector(UP, 0.12), t = V().copy(p).addScaledVector(F.u, -0.1).sub(at); k.show(k.tool("tongs"), k.left, at, k.facing(UP, t)); hold(k.left, at, V().copy(t).normalize(), "fist"); };
  return {
    weight: 1, view: () => view.fire,
    *own() {
      let round1 = 0; const log = (k.log = []);
      while (o.left > 0) {
        const go = min(2 * LOT, o.left), lot = min(LOT, go), t0 = k.clock(), q = fire(o.k, lot, { hot: round1 > 0 || o.hot, soft: o.first }), say = (text) => { if (!round1 && o.talk) k.line(text); };
        if (round1) k.line(o.words());
        k.stand(view.fire.p, view.fire.at);
        spots.forEach((p, i) => ore.put(i, p)); face.visible = false; bed.position.set(0, 0, 0); bed.quaternion.identity(); pot.position.copy(home()); pot.quaternion.copy(F.q);
        say("Качните мехи");
        k.swap = !!m.pair;
        yield* pump(k, q, { at: (s) => (m.pair ? [k.W * (s ? 0.72 : 0.28), k.H * 0.42] : [k.W * 0.3, k.H * 0.42]), step(v, dt) {
          voice("fire", 0.2 + 0.6 * v.T, v.T, v.T >= v.gold[0] && v.T <= v.gold[1] ? 1 : 0); k.fire.set(clamp(0.2 + v.T * 0.85)); if (m.green) k.fire.hue(clamp(1 - abs((v.T - (v.gold[0] + v.gold[1]) / 2) / (v.gold[1] - v.gold[0])) * 1.6));
          levers.forEach((l, i) => { const a = v.p[i]; if (a > 0.5 && !(l.was > 0.5)) { k.fire.blow(0.6); k.play("hand-bellows"); k.jolt(0.12, UP); } if (l.was > 0.04 && a <= 0.04) k.play("craft-clap", 0.6); l.was = a; l.g.position.copy(F.at(l.s * 0.5, 0.98 - 0.2 * a, front + 0.38)); l.g.quaternion.copy(F.q).multiply(EU(0.3 * a, 0, 0)); hold(l.s < 0 ? k.left : k.right, F.at(l.s * 0.5, 0.98 - 0.23 * a, front + 0.47), F.u); });
          needle.quaternion.copy(F.q).multiply(EU(0, 0, A(clamp(v.T, 0, 1.1)) + 0.012 * sin(k.clock() * 31) * (v.over > 0 ? 2.5 : 1)));
          face.visible = v.melt > 0.04; face.position.y = -0.045 + 0.12 * v.melt; face.scale.setScalar(0.72 + 0.28 * v.melt); face.material.color.copy(glow(v.T));
          spots.forEach((p, i) => { const u = clamp(v.melt * 1.5 - i * 0.055); ore.put(i, V(p.x, p.y - 0.13 * u, p.z), undefined, max(0.01, 1 - u)); });
          if (v.fell) { k.play("craft-lump"); for (let i = 0; i < 8; i++) k.ember(pot.position, 1.2); }
          if (v.over > AIR.grace && Math.random() < dt * 30) k.ember(pot.position, 1.5);
        } });
        const a = k.clock() - t0; k.swap = false; k.rest(9);
        for (let i = 0; i < (m.coal || 0); i++) { const c = (k.coal ??= mesh((b) => b.ball("*plain", 0x1c1e22, 0, 0, 0, 0.055, 0.044, 0.05, 7, 5))); if (!c.parent) k.scene.add(c); c.visible = true; if (!i) say("Подбросьте уголь"); yield* carry(k, { from: { p: F.at(0.46, 0.66, front + 0.36), q: F.q.clone() }, to: { p: F.at(0, 0.64, front - 0.05), q: F.q }, n: F.n, near: 0.14, weight: 0.2, sound: "hand-stone", put: (p, r) => { c.position.copy(p); c.quaternion.copy(r); }, hold: (p) => { k.busy(k.right); k.right.stiff = 24; k.right.aim(V().copy(p).addScaledVector(UP, 0.05).addScaledVector(F.n, 0.05), Hand.turn(V().copy(F.n).negate(), UP), "claw"); } }); c.visible = false; k.fire.blow(1); for (let e = 0; e < 14; e++) k.ember(pot.position, 1.4); }
        // ---------- out of the fire, by himself ----------
        k.rest(9); k.play("hand-tight"); const p0 = pot.position.clone(), p1 = F.at(X(0, lot), y + 0.3, z - 0.2);
        const c = moulds(o.k, lot, q.bad, o.first), cool = Array(LOT + 1).fill(0), paid = [];
        for (let i = 0; i <= LOT; i++) if (i < lot || i === LOT) holes.put(i, F.at(i < lot ? X(i, lot) : X(LOT, LOT), 0.547, z), F.q); else holes.hide(i);
        rim.position.copy(F.at(X(LOT, LOT), 0.545, z)); rim.quaternion.copy(F.q); rim.visible = c.gift;
        k.stand(view.pour.p, view.pour.at, 6);
        yield* over(0.7, (u) => { pot.position.lerpVectors(p0, p1, ease(u)).addScaledVector(UP, 0.1 * sin(u * P)); tongs(pot.position); });
        if (slag) {
          say("Снимите шлак"); const plates = raft.map(([a, c]) => ({ a, c, fall: 0 })), sweep = (u, dt) => { const x = -0.15 + 0.34 * u, at = V().copy(pot.position).addScaledVector(F.u, x).addScaledVector(F.n, 0.42).addScaledVector(UP, 0.3), to = V().copy(pot.position).addScaledVector(F.u, x).addScaledVector(UP, 0.1).sub(at).normalize(), up = V().crossVectors(F.u, to).normalize(); k.show(k.tool("skimmer"), k.right, at, k.facing(up, to)); hold(k.right, at, V().copy(to), "fist"); plates.forEach((p, i) => { if (p.a < x) { p.a = max(p.a, x); if (p.a > 0.125) { if (!p.fall) k.play("hand-brick", 0.4); p.fall += dt; } } slag.put(i, V(p.a + p.fall * 0.3, 0.078 - 2.6 * p.fall * p.fall, p.c)); }); };
          sweep(0, 0); yield* pull(k, { at: V().copy(pot.position).addScaledVector(F.u, -0.12), pulls: 1, long: 120, dir: [1, 0], sound: "hand-brush", step: (u, dt) => sweep(u, dt) });
          yield* over(0.25, (u) => sweep(1 + 0.2 * u, 1 / 60)); for (let i = 0; i < 7; i++) slag.hide(i); k.rest(9); k.play("hand-glass", 0.5); tongs(pot.position);
        }
        // ---------- into the moulds ----------
        say("Лейте в формы");
        const t1 = k.clock(); let told = 0;
        yield* stream(k, c, { px: () => { const a = k.pixels(F.at(0, y, z)), b = k.pixels(F.at(STEP, y, z)); return b[0] - a[0]; }, step(v, x, down, dt) {
          const lx = X(v.x, lot); pot.position.copy(F.at(lx, y + 0.3, z - 0.2)); pot.quaternion.copy(F.q).multiply(EU(0.2 + 0.75 * v.on, 0, 0)); tongs(pot.position);
          if (!v.gift && rim.visible) { rim.visible = false; k.play("craft-lost"); }
          voice("stream", v.on > 0.9 ? 1 : 0, v.lv[clamp(round(v.x), 0, v.n - 1)] || 0);
          if (v.n > v.lot && !told++) { if (o.talk) k.line("Хватит ещё на один"); k.play("craft-gold"); }
          v.lv.forEach((l, i) => { if (l >= FULL && !paid[i]) { paid[i] = true; if (i < lot) o.piece(); else o.gift(); k.play("craft-full", 1, i); } });
          jet.visible = v.on > 0.9; if (jet.visible) { const w = 0.012 + 0.003 * sin(k.clock() * 40); jet.position.copy(F.at(lx, y - 0.01, z)); jet.scale.set(w, 0.31, w); jet.material.color.copy(glow(0.98)); lit.p.copy(F.at(lx, y + 0.1, z)); if (Math.random() < dt * 40) k.ember(lit.p, 0.7); }
          lit.u += ((jet.visible ? 1 : 0.25) - lit.u) * min(1, dt * 10);
          v.lv.forEach((l, i) => { if (l > 0) { cool[i] += dt; lay(i, lot, l, max(0.42, 0.98 - cool[i] * 0.09)); } });
        } });
        const b = k.clock() - t1; jet.visible = false;
        // ---------- one blow ----------
        const back0 = pot.position.clone();
        yield* over(0.4, (u) => { pot.position.lerpVectors(back0, F.at(-0.75, 0.2, front + 0.35), ease(u)); pot.quaternion.slerp(F.q, u); tongs(pot.position); lit.u *= 0.94; c.lv.forEach((l, i) => lay(i, lot, l, 0.5 - 0.2 * u)); });
        k.rest(9);
        const P0 = F.at(0, 0.36, z + 0.23), tip = (v) => { bed.quaternion.setFromAxisAngle(F.u, v); bed.position.copy(P0).sub(V().copy(P0).applyQuaternion(bed.quaternion)); };
        rim.visible = false;
        if (m.dip) {
          // The tray is tipped, and all of them slide into the water.
          say("Опрокиньте в воду"); let slide = 0, wet = false; const both = () => { for (const h of [k.right, k.left]) { k.busy(h); h.stiff = 22; h.aim(V(h.side * 0.5 + STEP / 2, 0.55, 0.22).applyQuaternion(F.q).add(F.at(0, 0, z)).applyQuaternion(bed.quaternion).add(bed.position), Hand.turn(V().copy(F.n).negate().addScaledVector(UP, 0.2), UP), "claw"); } };
          both(); yield* pull(k, { at: F.at(STEP / 2, y, z + 0.1), pulls: 1, long: 105, sound: "hand-none", step(u) { tip(0.95 * u); both(); } });
          yield* over(1.3, (u, t) => { tip(0.95); slide = min(0.46, 2.6 * t * t); for (let i = 0; i < c.lv.length; i++) lay(i, lot, slide < 0.45 ? c.lv[i] : 0, 0.6, slide); if (slide > 0.3 && !wet) { wet = true; k.play("hand-steam"); k.jolt(0.3, UP); } if (wet && Math.random() < 0.9 * (1 - u)) k.puff(F.at(STEP / 2 + wob(1.1), 0.4, z + 0.45), UP, 2, 1.8, [0.96, 0.95, 0.92]); });
          k.rest(8);
        } else {
        say("Выбейте слитки");
        const hit = F.at(X(lot - 1, lot) + 0.17, y + 0.02, z + 0.06);
        yield* strike(k, { tool: "smith", blows: 1, beat: 0.56, at: () => hit, axis: V().copy(F.n).negate().addScaledVector(F.u, -0.3), front: V(0, -1, 0), show: () => {}, sound: "hand-anvil", last: "hand-anvil", dull: true, spark: "hot", force: 1.2, blow: () => k.puff(hit, UP, 4, 0.8, [0.7, 0.66, 0.6]) });
        }
        for (let i = 0; i <= LOT; i++) lay(i, lot, 0, 0);
        const made = c.lv.length, extra = go > lot ? go - lot + (c.gift && go === 2 * LOT ? 1 : 0) : 0, fly = (j) => { const n = heap++, to = F.at(0.98 + (n % 2) * 0.15, 0.03 + floor((n % 24) / 2) * 0.06, z - 0.05), a = F.at(X(j % (LOT + 1), lot), m.dip ? 0.36 : y, m.dip ? z + 0.43 : z); return (v) => bars.put(n % 24, V().lerpVectors(a, to, ease(v)).addScaledVector(UP, 0.34 * sin(v * P)), F.q.clone().multiply(EU(v * P * 2, 0, 0))); };
        const list = Array.from({ length: made }, (_, j) => fly(j));
        yield* over(0.6, (u) => list.forEach((f, j) => f(clamp(u * 1.5 - j * 0.09))));
        k.play("hand-tight", 0.8); k.rest(9);
        if (extra) { for (let j = 0; j < go - lot; j++) o.piece(); if (extra > go - lot) o.gift(); k.line("Дальше сам"); yield* k.lapse(Array.from({ length: extra }, (_, j) => ({ go: fly(j), at: F.at(X(j % LOT, LOT), y, z) })), { sec: 1.6, hour2: k.script.from }); }
        log.push({ lot, go, fire: a, pour: b, all: k.clock() - t0, bad: c.bad, gift: c.n > c.lot, made: made + extra });
        o.went(); round1++;
      }
      yield* wait(0.2);
    },
  };
}
