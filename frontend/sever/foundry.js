// He smelts with his own hands, seen through his eyes: one long deed for handiwork.js. He works the bellows until the needle stands in the gold and
// all of the ore is liquid, leads the ladle from mould to mould and tips it over each of them, and one blow brings the bars out. There is one
// crucible and one row of moulds, whatever he has ordered: as he pours them, so the rest comes out, and it comes by itself. The rules: melt.js,
// what glows: molten.js, who opens it and what he gets for it: crafts.js.
import * as T from "three";
import { U, tileOf } from "./batch.js";
import { CHORES, halo } from "./chores.js";
import { frame, mesh, EU } from "./layers.js";
import { Hand, Puppet, V, around } from "./palms.js";
import { carry, clamp, ease, hard, over, pull, strike, wait } from "./deeds.js";
import { apart, rand } from "./dice.js";
import { flames, motes } from "./worksite.js";
import { voice } from "./craftsound.js";
import { AIR, DEAD, FULL, GAIN, FEW, LOT, METAL, blow, dropOf, fire, grip, lead, moulds, pour, settled, worth } from "./melt.js";
import { castings, dial, halos, jet, pool, tick, warm } from "./molten.js";

const P = Math.PI, E = P / 2, { sin, cos, tan, atan, atan2, max, min, abs, exp, floor, round } = Math, UP = V(0, 1, 0), DOWN = V(0, -1, 0), wob = (v) => (rand() - 0.5) * v, smooth = (a, b, v) => ease(clamp((v - a) / (b - a)));
// The colour of what comes out, and of what goes in.
const BAR = { ingot: 0xb4bdc2, copperbar: 0xd07038, steel: 0x6d8ba6, titanbar: 0x8db4c9 }, ORE = { ingot: 0xa8624a, copperbar: 0x56b094, steel: 0x8b969c, titanbar: 0xb4cddb };
// Copper glows with a touch of rose, titanium almost white.
const TONE = { copperbar: [1, 0.86, 0.8], titanbar: [0.97, 1, 1.12] };
// So long is one whole pull at the bellows for his thumb, and so far is it from one mould to the next.
const LONG = 82, STEP = 0.2;
// How high the sand lies on the table, how high a mould is, and half its length.
const SAND = 0.5, HIGH = 0.07, DEEP = 0.15, BRICK = tileOf("brick").layer;

// His sparks and two tongues of fire are made once: what has been compiled for them stays, and the next time he does not wait for it.
let lasting = null;
const kept = () => (lasting ??= { sparks: motes(120, true), tongues: [0, 1].map(() => { const q = flames(0.26, 0.46); q.g.userData.own = false; return q; }) });

// ---------- what stands there ----------
// A rectangle with its corners cut off, seen from above and against the clock: whatever has a wall is a row of them.
const block = (w, l, y, r = 0.01) => [[w, y, l - r], [w, y, r - l], [w - r, y, -l], [r - w, y, -l], [-w, y, r - l], [-w, y, l - r], [r - w, y, l], [w - r, y, l]];
// A mould of cast iron: up its wall outside, over the rim, and down again inside.
const trough = (b, hex, w, l) => b.loft("concrete", hex, [block(w + 0.013, l + 0.016, 0), block(w + 0.0165, l + 0.0195, 0.052), block(w + 0.0165, l + 0.0195, 0.064), block(w + 0.013, l + 0.016, HIGH), block(w + 0.004, l + 0.005, HIGH), block(w, l, HIGH - 0.005), block(w * 0.76, l * 0.88, 0.012)], { crease: 0.86 });
const shade = new T.Color(), tint = (hex, k) => shade.setHex(hex).multiplyScalar(k).getHex();
// The bars, and the parts that are cast. Clean metal: dark flanks, bright edges, a stamp. high: how much room one of them takes on the pile.
const SHAPE = {
  bar: { high: 0.052, draw: (b, hex) => b.loft("*plain", tint(hex, 0.5), [block(0.05, 0.13, 0, 0.012), block(0.053, 0.133, 0.007, 0.013), block(0.0425, 0.1195, 0.044, 0.011)], { crease: 0.9 }).loft("*plain", tint(hex, 1.15), [block(0.0425, 0.1195, 0.044, 0.011), block(0.037, 0.114, 0.0505, 0.01)], { crease: 0.9, caps: false }).loft("*plain", tint(hex, 0.72), [block(0.037, 0.114, 0.0504, 0.01), block(0.034, 0.111, 0.0508, 0.01)], { crease: 0.9 }).box("*plain", tint(hex, 0.36), 0, 0.0508, 0.03, 0.03, 0.0012, 0.046).box("*plain", tint(hex, 0.9), 0, 0.0514, 0.03, 0.022, 0.0012, 0.038) },
  spring: { high: 0.078, draw: (b, hex) => { for (let i = 0; i < 5; i++) b.ring("*plain", hex, 0, 0.008 + i * 0.016, 0, 0.042, 0.0078, 0.09, 0, 0, 10, 3); } },
  tube: { high: 0.05, draw: (b, hex) => b.lathe("*plain", hex, [[0.011, 0], [0.017, 0], [0.018, 0.21], [0.025, 0.215], [0.025, 0.3], [0.011, 0.3], [0.011, 0.2]], 0, 0.025, -0.15, 12, E) },
  receiver: { high: 0.054, draw: (b, hex) => b.soft("*plain", hex, 0, 0, 0, 0.056, 0.05, 0.2, 0.007).box("*plain", 0x2c3034, 0, 0.042, -0.02, 0.026, 0.009, 0.09).soft("*plain", hex, 0, 0.004, 0.115, 0.036, 0.034, 0.05, 0.006).cyl("*plain", 0x2c3034, 0, 0.018, -0.1, 0.012, 0.004, 9, 0.012, E) },
  disc: { high: 0.018, draw: (b, hex) => { for (const s of [-1, 1]) b.cyl("*plain", hex, 0, 0, s * 0.052, 0.05, 0.012, 20, 0.05).cyl("*plain", 0x2c3034, 0, 0.012, s * 0.052, 0.012, 0.002, 9); } },
  plate: { high: 0.016, draw: (b, hex) => b.soft("*plain", hex, 0, 0, 0, 0.11, 0.012, 0.27, 0.004) },
};
// The wall of the crucible from the middle of its foot up over the thick rim and down inside: how far from the middle, how high. Its lip looks to him.
const WALL = [[0, -0.135], [0.082, -0.135], [0.102, -0.122], [0.129, -0.045], [0.14, 0.035], [0.142, 0.066], [0.152, 0.072], [0.156, 0.096], [0.151, 0.114], [0.14, 0.121], [0.13, 0.116], [0.126, 0.1], [0.124, 0.06], [0.119, 0], [0.104, -0.06], [0.078, -0.095], [0, -0.1]], INSIDE = 9, ROUND = 30, LIP = V(0, 0.104, 0.187), EDGE = 0.168;
const lipped = (x, y, z) => { const w = exp(-((atan2(x, z) / 0.33) ** 2)) * smooth(0.02, 0.11, y); return [x * (1 + 0.03 * w), y - 0.014 * w, z * (1 + 0.25 * w)]; };
function crucible() {
  const g = mesh((b) => b.lathe("concrete", 0x4e4946, WALL, 0, 0, 0, ROUND)), geo = g.children[0].geometry, p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) p.setXYZ(i, ...lipped(p.getX(i), p.getY(i), p.getZ(i)));
  const row = 2 * (ROUND + 1), heat = warm(geo, 0, p.count, row);
  // t: how hot it is, level: how high the metal in it stands, tilt: how far it is tipped, coals: does it stand in them. Its wall glows where metal
  // is or has just been, its rim always, and most of all where it runs over.
  return { g, heat(t, level, tilt = 0, coals = 0) {
    const c = cos(tilt), s = sin(tilt), wet = level > -0.099;
    heat((i, x, y, z) => {
      if (floor(i / row) >= INSIDE) { const over2 = (y - level) * c - z * s; return t * (0.32 + (wet ? 0.66 * exp(-max(0, over2) * 26) : 0.1) + 0.3 * smooth(0.08, 0.118, y)); }
      return max(t * (0.9 + 0.16 * smooth(0.12, 0.18, z)) * smooth(0.07, 0.117, y), coals * t * 0.7 * smooth(-0.05, -0.135, y));
    });
  } };
}
// A pair of bellows seen from above: narrow where the air comes out, wide where his hand is. lean: how much it rises to the back.
const PEAR = [[0.032, 0], [0.056, 0.05], [0.1, 0.14], [0.121, 0.24], [0.115, 0.33], [0.088, 0.37]], pear = (y, k = 1, lean = 0) => [...[...PEAR].reverse().map(([x, z]) => [x * k, y + z * lean, z]), ...PEAR.map(([x, z]) => [-x * k, y + z * lean, z])];
const FOLDS = 5, HINGE = 0.71, OPEN = 0.52, SHUT = 0.07, GRIP = 0.5;
const bellows = () => new Puppet([
  // What stands still: the lower board on its legs, the iron pipe into the furnace.
  (b) => { b.loft("grain", 0x9a6c42, [pear(-0.024), pear(0)], { crease: 0.7 }); for (const s of [-1, 1]) b.bar("wood", 0x8a6244, s * 0.085, -HINGE, 0.27, s * 0.06, -0.02, 0.24, 0.045); b.box("wood", 0x8a6244, 0, -0.4, 0.262, 0.17, 0.04, 0.03).rod("*metal", 0x4c5358, 0, 0.01, 0.03, 0, -0.02, -0.12, 0.03, 10, 0.02).ring("*plain", 0xb08840, 0, 0.008, 0.02, 0.034, 0.007, E, 0, 0, 12, 5); },
  (b) => b.loft("grain", 0xb07c4c, [pear(0), pear(0.022)], { crease: 0.7 }).soft("grain", 0xa87446, 0, 0.018, 0.345, 0.034, 0.026, 0.34, 0.008).rod("grain", 0xc08c58, -0.078, 0.031, GRIP, 0.078, 0.031, GRIP, 0.0155, 10).ball("*plain", 0xb08840, 0, 0.026, 0.2, 0.014, 0.008, 0.014, 9, 5).ball("*plain", 0xb08840, 0, 0.026, 0.3, 0.014, 0.008, 0.014, 9, 5),
  ...Array.from({ length: FOLDS }, (_, i) => (b) => b.loft("fabric", i % 2 ? 0x7c4630 : 0x6c3a28, [pear(0, 0.94), pear(0, 1.12, 0.5), pear(0, 0.94, 1)], { crease: 0.2, caps: false })),
]);

// How bright metal is at this heat of the fire. Near the end of the scale it goes slower, or nothing would be seen but white.
const bright = (t) => 0.34 + 0.7 * min(t, 0.78) + 0.2 * max(0, t - 0.78);

// ---------- what his thumb does ----------
// Pull down: the lever goes with his thumb, how far he pulls is how much air there is. Up again: with or without lifting. A flick counts
// as far as it went: the lever goes down to there by itself before it comes up.
function* pump(k, q, { step, at }) {
  const p = [0, 0], deep = [0, 0], both = !!q.m.pair, [lo, hi] = q.gold;
  let a = 0, side = 0;
  for (;;) {
    const dt = yield, { thumb } = k;
    if (thumb.hit) { a = thumb.y; if (both) side = thumb.x < k.W / 2 ? 0 : 1; }
    p[0] = p[1] = 0;
    if (thumb.down) { a = max(min(a, thumb.y), thumb.y - LONG); p[side] = clamp((thumb.y - a) / LONG); deep[side] = max(deep[side], p[side]); }
    for (const i of [0, 1]) if (q.p[i] < deep[i] - 0.01) p[i] = deep[i]; else deep[i] = 0;
    const done = blow(q, dt, p), miss = lo + (hi - lo) * 0.7 - q.T - q.air, next = both ? 1 - side : 0;
    // What a good thumb does now: for the small hand and for the robot.
    k.want = { how: "pull", at: at(next), dir: [0, 1], long: LONG * clamp(miss / q.m.gain, 0.3, 1), free: q.p[next] < 0.06 && miss > (hi - lo) * 0.3 };
    step(q, dt);
    if (done) break;
  }
  k.want = null;
}
// Aside the ladle goes along with his thumb, wherever that lies, and nothing runs out. Down it is tipped, the further the faster it runs, up again or
// lifted it rights itself. What his thumb means: lead() in melt.js. row(): where the first mould is on the glass, and how far it is to the next.
function* stream(k, q, { row, step }) {
  // As long as the small hand shows how it is done, the ladle goes along with that, but nothing runs.
  const h = grip(), ghost = grip(), shows = (x, y, down) => { hand = { x, y, down: !!down }; };
  let base = 0, hand = null;
  for (;;) {
    const dt = yield, { thumb } = k, { x: x0, w } = row();
    if (thumb.hit) base = thumb.y;
    lead(h, dt, thumb, w, q.n - 1);
    lead(ghost, dt, (!thumb.down && hand) || { down: false }, w, q.n - 1);
    const shown = !thumb.down && hand ? ghost : null; if (!shown) ghost.x = q.x; hand = null;
    const done = pour(q, dt, settled(h.x), h.tip), over2 = clamp(round(h.x), 0, q.n - 1), open = q.lv.findIndex((v) => v < FULL), i = q.lv[over2] < FULL || open < 0 ? over2 : open, full = q.lv[over2] + (q.runs ? (q.rate * 0.11) / q.flow : 0) >= 0.94 || (q.lv[over2] >= FULL && h.tip <= 0);
    // What a good thumb does now, for the robots, and what the small hand shows: down and up, aside, down and up. Over a full one it goes aside first.
    const fresh = q.lv[over2] < FULL, side = ((fresh ? (over2 < q.n - 1 ? 1 : -1) : i - over2) * w) / GAIN, a = [clamp(x0 + over2 * w, k.W * 0.16 + max(0, -side), k.W * 0.8 - max(0, side)), k.H * 0.5], put = (x, y) => [a[0] + x, a[1] + y], way = [put(0, 0), put(side, 0), put(side, 56), put(side, 0)];
    k.want = { how: "swipe", kind: "ladle", sec: fresh ? 3.4 : 2.6, shows, path: fresh ? [way[0], put(0, 56), ...way] : way, next: !thumb.down ? a : full || i !== over2 ? (h.tip > 0 || q.on > 0 ? [thumb.x, base] : [thumb.x + ((i - h.x) * w) / GAIN, base]) : [thumb.x, h.top + DEAD + 44] };
    step(q, dt, h, shown);
    if (done) break;
  }
  k.want = null;
}

export function foundry(k, o) {
  const it = k.site.items.find((q) => q.name === "furnace"), big = k.level > 1, d = big ? 1.35 : 1.15, front = d / 2 - 0.1, m = METAL[o.k], F = frame(k, { item: "furnace", free: true }), z = front + 0.8, IN = V().copy(F.n).negate(), OUT = V().copy(F.u).negate();
  // The old gauge of the big one is left out, and its open door where the second bellows stand.
  const never = (x, y, c) => (big && x > 0.3 && y > 1.28 && y < 1.5) || (m.pair && x > 0.4 && y > 0.3 && y < 1.2 && c > d / 2 - 0.02);
  CHORES.kindle(k, { item: "furnace", never, dim: 0.5, ...(big ? { at: [0, 0.48, 0.3], big: 1.62, hearth: [[1.7, 1.75, 1.35], 0.37, 0.42, 1.06] } : { at: [0, 0.43, 0.26], big: 1.45, hearth: [[1.35, 1.2, 1.15], 0.3, 0.36, 0.965] }) });

  // ---------- the light ----------
  // T: how hot the fire is, gust: the breath that goes through it just now, green: copper is right, run: the stream, row: what glows in the moulds.
  const S = { T: o.hot ? AIR.hot : AIR.cold, gust: 0, green: 0, run: 0, row: 0, flash: 0, roar: 1, good: 0, pile: 0 }, lampAt = F.at(0.1, 0.86, z + 0.05), tone = new T.Color(...(TONE[o.k] || [1, 1, 1])), foot = V(), live = (t) => (0.3 + 0.7 * S.T) * (0.9 + 0.06 * sin(t * 11.3) + 0.05 * sin(t * 17.9 + 1)) + 0.7 * S.gust + 0.6 * S.flash;
  // The lamps of the furnace: before its mouth, where the stream falls, and over the moulds. They are asked in every picture, so a breath is seen at once.
  const WARM = new T.Color(0xffa060), GREEN = new T.Color(0x8cf09a), lampOf = (p, power, far, hex) => ({ p, far, get hex() { return typeof hex === "function" ? hex() : hex; }, u: 1, get power() { return power(); } }), C1 = new T.Color();
  k.glows.length = 0;
  k.glows.push(lampOf(F.at(0, 0.9, front + 0.34), () => 1.5 * live(k.clock()), 4.2, () => C1.copy(WARM).lerp(GREEN, S.green * 0.5).getHex()), lampOf(foot, () => 0.04 + 1.7 * S.run, 2.4, 0xffb560), lampOf(lampAt, () => 0.02 + 0.55 * S.row + 0.55 * S.pile, 2, () => (S.pile > 0.1 ? 0xffd2a8 : 0xff7a30)), lampOf(F.at(0, big ? 0.76 : 0.68, front - 0.2), () => 0.36 * live(k.clock()), 1.1, 0xff7a2c), lampOf(F.at(-0.15, 1.2, front + 2.05), () => 1.05 * live(k.clock()), 4.4, 0xff9a5c));
  // The sun is down. What is left of the day comes from above, and its lamp, the only one that throws shadows, stands in the mouth of the furnace.
  const { light } = k, { sun, sky } = light, set0 = light.set, from = F.at(0, 1.05, front - 0.06), to = F.at(0, 0.2, front + 1.2), hills = k.scene.children.filter((q) => q.userData.k);
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -1.55, right: 1.55, top: 1.25, bottom: -1.25, near: 0.04, far: 4.2 });
  sun.shadow.camera.updateProjectionMatrix();
  light.beams.visible = false;
  light.set = () => {
    set0(1);
    sun.color.setHex(0xff9a52); sun.position.copy(from); sun.target.position.copy(to); sun.target.updateMatrixWorld();
    sky.color.setHex(0x8d8494); sky.groundColor.setHex(0x5c3a28); sky.intensity = 0.95;
    for (const q of hills) q.material.color.multiplyScalar(0.3);
    k.scene.fog.color.setHex(0x2a2026); k.scene.fog.near = 3; k.scene.fog.far = 15;
    for (const n of ["low", "high", "warm"]) light.dome.material.uniforms[n].value.multiplyScalar(n === "warm" ? 0.1 : 0.32);
    U.air.value.setRGB(0.16, 0.085, 0.045);
    return light.state;
  };
  k.day(1);
  // Only what stands before the fire throws a shadow of it, and a hand that hangs down out of the picture is not drawn.
  for (const r of [k.site.root, it.g]) r.traverse((q) => { if (q.isMesh) q.castShadow = false; });
  // Bricks right beside a fire turn into red lacquer: here they are browner than by day.
  for (const r of [k.site.root, it.g]) r.traverse((q) => { const t = q.isMesh && q.geometry.attributes.tint; if (t) { for (let i = 0, a = t.array; i < a.length; i += 4) if ((a[i + 3] & 31) === BRICK) { a[i] *= 0.82; a[i + 1] = min(255, a[i + 1] * 1.03); a[i + 2] = min(255, a[i + 2] * 1.05); } t.needsUpdate = true; } });
  const seen = V();
  k.alive.push(() => { for (const h of k.hands) { seen.copy(h.p).applyMatrix4(k.cam.matrixWorldInverse); h.shown = seen.y > seen.z * 0.95 - 0.04; } });
  // Sparks of his own, without the grey dust that comes with those of a hammer. p, where they fly, how many, how hot, how far.
  const { sparks, tongues } = kept(), HOT = [[1, 0.42, 0.1], [1, 0.68, 0.28], [1, 0.93, 0.78]], spray = (p, n, many, hot = 1, wide = 1) => { for (let i = 0; i < many; i++) { const a = Math.random() * 7, r = (0.15 + Math.random() * 0.75) * wide, c = HOT[min(2, floor(hot + Math.random() * 0.8))], v = 0.5 + Math.random() * 1.1; sparks.add({ x: p.x, y: p.y, z: p.z, vx: n.x * v * wide + cos(a) * r, vy: n.y * v * (0.6 + 0.5 * wide) + Math.random() * 0.4, vz: n.z * v * wide + sin(a) * r, life: 0.2 + Math.random() * 0.4, s: 0.0022 + Math.random() * 0.0042, r: c[0], g: c[1], b: c[2], fall: 5.2, drag: 1.1, low: 0.02 }); } };
  for (const q of sparks.all) q.life = 0;
  k.scene.add(sparks.m); k.drops.push(() => { sparks.m.geometry.dispose(); sparks.m.removeFromParent(); });
  const rays = halos(5), mouth = F.at(0, big ? 0.72 : 0.64, front - 0.02), SOFT = [new T.Color(1, 0.46, 0.13), new T.Color(0.5, 0.9, 0.42), new T.Color(1, 0.7, 0.34)], soft = new T.Color();
  k.scene.add(rays.m); k.drops.push(() => rays.m.dispose());

  // The coals around the crucible: every breath goes through them.
  const floorOf = big ? 0.42 : 0.36, wideOf = big ? 0.33 : 0.265, COALS = 46, bedOf = apart(81, () => Array.from({ length: COALS }, () => { const x = (rand() * 2 - 1) * wideOf, c = front - 0.045 - rand() * 0.4, near = Math.hypot(x, (c - front + 0.12) * 0.9), r = 0.022 + rand() * 0.022; return { x, c, r, y: floorOf + 0.02 + rand() * 0.05 + 0.05 * exp(-(((near - 0.15) / 0.07) ** 2)), k: clamp(1.15 - near * 1.9 + wob(0.7)), f: rand() * 7, a: [rand() * 6, rand() * 6] }; })), coals = apart(82, () => new Puppet(bedOf.map((q) => (b) => b.ball("rock", 0x4a4340, 0, 0, 0, q.r, q.r * (0.62 + rand() * 0.3), q.r * (0.8 + rand() * 0.5), 6, 4)), { cast: false })), hotCoal = bedOf.map((q, i) => { coals.put(i, F.at(q.x, q.y, q.c), EU(q.a[0], q.a[1], 0)); return warm(coals.mesh.geometry, coals.from[i], coals.from[i + 1]); }), base = F.at(0, 0, 0).y;
  // Two tongues beside the crucible, so that it stands in the fire and not before it.
  tongues.forEach((q, i) => { q.g.scale.setScalar(big ? 1.14 : 1); q.g.position.copy(F.at((i * 2 - 1) * (big ? 0.2 : 0.17), floorOf + 0.07, front - 0.1)); q.hue(0); k.scene.add(q.g); k.drops.push(() => { q.g.geometry.dispose(); q.g.removeFromParent(); }); });
  let odd = 0;
  k.scene.add(coals.mesh); k.drops.push(() => coals.dispose());

  // ---------- the furniture ----------
  // The round eye in the middle of the brow: gold where the needle belongs. The needle has weight, it swings a little.
  const top = big ? 1.145 : 1.125, gauge = dial(m.gold, 0.128), hoop = mesh((b) => { b.ring("*plain", 0x8a6636, 0, 0, 0, 0.14, 0.0155, E, 0, 0, 34, 7).cyl("*plain", 0x3a2f26, 0, -0.02, -0.016, 0.145, 0.03, 26, 0.145, E); for (let i = 0; i < 6; i++) b.ball("*plain", 0xb08840, cos(i * P / 3 + 0.5) * 0.14, sin(i * P / 3 + 0.5) * 0.14, 0.014, 0.0075, 0.0075, 0.005, 7, 4); }), still = (g) => { g.traverse((q) => { if (q.isMesh) q.castShadow = false; }); return g; }, pin = { a: S.T, v: 0 };
  hoop.position.copy(F.at(0, top, front + 0.055)); gauge.m.position.copy(F.at(0, top, front + 0.062)); hoop.quaternion.copy(F.q); gauge.m.quaternion.copy(F.q); k.scene.add(still(hoop), gauge.m);
  const needle = (t, over2, dt) => { pin.v += ((t - pin.a) * 230 - pin.v * 19) * dt; pin.a += pin.v * dt; const shake = clamp(over2 / 0.3); gauge.u.now.value = clamp(pin.a + shake * 0.009 * sin(k.clock() * 47), -0.02, 1.14); gauge.u.over.value = shake; gauge.u.good.value += (S.good - gauge.u.good.value) * (1 - exp(-dt * 14)); };
  // A pair of bellows for every lever.
  const pairs = (m.pair ? [-1, 1] : [-1]).map((s) => { const doll = bellows(); k.scene.add(doll.mesh); k.drops.push(() => doll.dispose()); const root = F.at(s * 0.5, HINGE, front + 0.03); doll.put(0, root, F.q); return { s, doll, root, a: -1, air: false, far: 0, h: s < 0 ? k.left : k.right }; });
  function squeeze(l, a) {
    if (l.a !== a) { const w = OPEN + (SHUT - OPEN) * a, q = (v) => EU(-v, 0, 0).premultiply(F.q); l.doll.put(1, l.root, q(w)); for (let i = 0; i < FOLDS; i++) l.doll.put(2 + i, l.root, q((w * i) / FOLDS), V(1, tan(w / FOLDS), 1)); l.grip = V(0, 0.031, GRIP).applyQuaternion(q(w)).add(l.root); }
    l.a = a;
  }
  for (const l of pairs) squeeze(l, 0);
  // The crucible with the ore in it.
  const pot = crucible(), ladle = pot.g, bath = pool([-0.1, 0.112], [0.086, 0.136], 0.25), jetty = jet(), home = F.at(0, big ? 0.56 : 0.51, front - 0.08); let level = -0.1;
  for (const u of [bath.u, jetty.u]) u.tone.value = tone;
  k.scene.add(ladle, bath.m, jetty.m);
  const LUMPS = 11, sizes = apart(71, () => Array.from({ length: LUMPS }, (_, i) => (i > LUMPS - 3 ? 0.05 : 0.034 + rand() * 0.014))), ore = apart(72, () => new Puppet(sizes.map((r) => (b) => b.ball("rock", ORE[o.k] || ORE.steel, 0, 0, 0, r, r * (0.72 + rand() * 0.2), r * (0.85 + rand() * 0.3), 6, 4)), { cast: false })), hotOre = sizes.map((_, i) => warm(ore.mesh.geometry, ore.from[i], ore.from[i + 1])), spots = apart(73, () => sizes.map((_, i) => ({ p: V(cos(i * 2.4) * 0.027 * Math.sqrt(i), 0.03 + i * 0.0085 + rand() * 0.012, sin(i * 2.4) * 0.027 * Math.sqrt(i)), q: EU(rand() * 6, rand() * 6, rand() * 6) })));
  ladle.add(ore.mesh); k.drops.push(() => ore.dispose());
  // Where the crucible is, how far it is tipped, and what lies in it. side: it leans the way it goes.
  const shine = (v) => { foot.set(0, level + 0.16, 0.04).applyMatrix4(ladle.matrixWorld); S.run = v; };
  function stand(p, tilt = 0, side = 0) { ladle.position.copy(p); ladle.quaternion.copy(EU(tilt, 0, side)).premultiply(F.q); ladle.updateMatrixWorld(true); bath.u.back.value.copy(ladle.matrixWorld).invert(); bath.m.position.set(0, level, 0).applyMatrix4(ladle.matrixWorld); bath.m.scale.setScalar(0.62); }
  // The same, but it turns around its lip, and that is where it is told to be.
  const lipAt = V(), tip = (p, tilt, side = 0) => { ladle.quaternion.copy(EU(tilt, 0, side)).premultiply(F.q); lipAt.copy(LIP).applyQuaternion(ladle.quaternion); stand(V().copy(p).sub(lipAt), tilt, side); lipAt.copy(p); };
  // The table with the sand and the moulds: one more than the row has, the small golden one. All of it is one thing that can be tipped.
  const wide = (LOT + 1) * STEP + 0.14, bed = new T.Group(), half = (STEP * m.wide) / 2, X = (i, n) => ((i === LOT ? n : i) - (n - 1) / 2) * STEP;
  k.scene.add(bed);
  const table = mesh((b) => {
    const x = STEP / 2, w = wide + 0.06;
    b.box("wood", 0x8c6444, x, 0.37, 0, w, 0.1, 0.5).box("dirt", 0xc8b294, x, 0.45, 0, w - 0.05, 0.05, 0.45);
    for (const s of [-1, 1]) { b.box("wood", 0x9a7048, x, 0.44, s * 0.243, w + 0.02, 0.082, 0.035).box("wood", 0x9a7048, x + s * (w / 2 - 0.005), 0.44, 0, 0.035, 0.082, 0.47); for (const c of [-1, 1]) b.box("wood", 0x7a563a, x + s * (w / 2 - 0.09), 0, c * 0.17, 0.09, 0.37, 0.085); b.box("*metal", 0x5a5f63, x + s * (w / 2 - 0.16), 0.365, 0.2435, 0.05, 0.16, 0.045); }
    // Where the hammer falls: a block of iron at its end.
    b.soft("*concrete", 0x5a5e62, x + w / 2 - 0.045, 0.49, 0.11, 0.075, 0.065, 0.16, 0.01);
    apart(77, () => { for (let i = 0; i < 26; i++) b.ball("dirt", 0xb49c7e, x + wob(w - 0.12), 0.498, (rand() < 0.5 ? -1 : 1) * (0.19 + rand() * 0.025), 0.012 + rand() * 0.02, 0.006, 0.012 + rand() * 0.014, 6, 3); });
  });
  table.position.copy(F.at(0, 0, z)); table.quaternion.copy(F.q); bed.add(table);
  // reaches: so far along the mould the metal stands, seen from its middle. It runs towards him, and there is a mark where it is enough.
  const reaches = (u) => DEEP * (2 * min(1, 0.16 + 0.84 * u ** 0.9) - 1), MARK = reaches(FULL);
  const forms = new Puppet(Array.from({ length: LOT + 1 }, (_, i) => (b) => trough(b, i < LOT ? 0x57534f : 0xb98a3a, half, DEEP))), hotForm = Array.from({ length: LOT + 1 }, (_, i) => warm(forms.mesh.geometry, forms.from[i], forms.from[i + 1], undefined, true)), cast = castings(LOT + 1), marks = new Puppet(Array.from({ length: LOT + 1 }, () => (b) => { for (const s of [-1, 1]) b.box("!plain", 0xffe2a8, s * (half + 0.0055), HIGH - 0.002, MARK, 0.021, 0.0055, 0.008); b.box("!plain", 0xb98848, 0, 0.0122, MARK - 0.004, half * 1.5, 0.0012, 0.006); }), { cast: false }); forms.mesh.castShadow = false; bed.add(forms.mesh, marks.mesh, cast.m); k.drops.push(() => marks.dispose()); k.drops.push(() => { forms.dispose(); cast.m.dispose(); }); cast.u.tone.value = tone;
  // The rim of the golden one shines as long as it can be won.
  const rim = halo(k, (b) => { for (const s of [-1, 1]) b.box("plain", 0xffffff, 0, 0, s * 0.161, half * 2 + 0.036, 0.018, 0.02).box("plain", 0xffffff, s * (half + 0.0085), 0, 0, 0.018, 0.018, 0.301); });
  // Metal in a mould: how full, how hot, how much it trembles. It runs along the mould and rises, and in the end it stands over the brim.
  const M = new T.Matrix4(), S1 = V(), fill = (i, n, u, heat, wave = 0, at = 0, slide = 0) => {
    if (u <= 0.004) { cast.hide(i); hotForm[i](0); return; }
    const v = clamp(u), over2 = max(0, u - 1), w = half * (0.8 + 0.2 * v) + 0.002 + over2 * 0.07, far = -DEEP * (0.9 + 0.1 * v) - over2 * 0.07, near = reaches(v) * (0.97 + 0.03 * v) + over2 * 0.07;
    M.compose(F.at(X(i, n), SAND + 0.013 + 0.053 * v + over2 * 0.07, z + slide + (far + near) / 2), F.q, S1.set(w * 2, 1, near - far)); cast.set(i, M, heat, wave, at + i * 0.31);
    // Only its inside, see trough(): the corners from the rim on, and the floor.
    hotForm[i]((j, _, y, c) => { const wet = smooth(near + 0.05, near - 0.01, c); return ((j >= 128 && j < 192) || j >= 200 ? heat * 0.66 : heat * 0.34 * smooth(0.045, HIGH, y)) * (0.25 + 0.75 * wet); });
  };
  // What falls beside the moulds lies in the sand and glows there, larger the more of it there is: a puddle, and drops around it.
  const DROPS = 8, drops = new Puppet(Array.from({ length: DROPS }, (_, i) => (b) => apart(90 + i, () => { b.ball("*plain", 0x5c5a58, 0, 0, 0, 0.03, 0.008, 0.021, 10, 4).ball("*plain", 0x5c5a58, 0.017, 0, 0.007, 0.02, 0.006, 0.013, 8, 4).ball("*plain", 0x5c5a58, -0.02, 0, -0.005, 0.018, 0.006, 0.014, 8, 4); for (let j = 0; j < 6; j++) { const a = j * 1.05 + rand(), r = 0.034 + 0.026 * rand(), s = 0.003 + 0.005 * rand(); b.ball("*plain", 0x5c5a58, cos(a) * r * 1.2, 0, sin(a) * r * 0.75, s, 0.004, s, 6, 3); } })), { cast: false }), hotDrop = Array.from({ length: DROPS }, (_, i) => warm(drops.mesh.geometry, drops.from[i], drops.from[i + 1])), spilt = Array.from({ length: DROPS }, () => ({ heat: 0, x: 0, size: 0 })); for (let i = 0; i < DROPS; i++) drops.hide(i); bed.add(drops.mesh); k.drops.push(() => drops.dispose());
  // Titanium goes into the water: a long tub before the table.
  const tub = m.dip ? mesh((b) => { const w = wide - 0.02; b.box("*plain", 0x4c565c, 0, 0, 0, w, 0.03, 0.34); for (const s of [-1, 1]) b.box("*plain", 0x5e6a70, 0, 0, s * 0.175, w, 0.31, 0.02).box("*plain", 0x5e6a70, s * (w / 2), 0, 0, 0.02, 0.31, 0.35).rod("*plain", 0x747f85, -w / 2, 0.31, s * 0.175, w / 2, 0.31, s * 0.175, 0.013, 7); b.box("*plain", 0x2f6c7e, 0, 0.262, 0, w - 0.02, 0.006, 0.33); for (let i = 0; i < 7; i++) b.box("*plain", 0x44889b, -w * 0.42 + i * w * 0.14, 0.267, 0.1 * sin(i * 2.4), 0.09 + 0.03 * sin(i * 5), 0.002, 0.007); }) : null;
  if (tub) { tub.position.copy(F.at(STEP / 2, 0.11, z + 0.47)); tub.quaternion.copy(F.q); k.scene.add(tub); }
  // Dark plates that float on the copper.
  const PLATES = 8, slag = m.slag ? new Puppet(Array.from({ length: PLATES }, (_, i) => (b) => b.soft("rock", [0x4a403c, 0x5a4c44, 0x3c3431][i % 3], 0, -0.006, 0, 0.056 + (i % 3) * 0.014, 0.012, 0.048 + (i % 2) * 0.018, 0.005, 0, i * 1.3, 0)), { cast: false }) : null, raft = Array.from({ length: PLATES }, (_, i) => [cos(i * 2.4 + 0.4) * 0.037 * Math.sqrt(i + 0.2), sin(i * 2.4 + 0.4) * 0.037 * Math.sqrt(i + 0.2)]);
  if (slag) { ladle.add(slag.mesh); k.drops.push(() => slag.dispose()); for (let i = 0; i < PLATES; i++) slag.hide(i); }
  // The bars, and where they lie: two beside each other, the next two across, or three when there are many. No more of them than one can look over.
  const PILE = 36, kind = SHAPE[o.k] || SHAPE.bar, side = o.all > 14 && kind === SHAPE.bar ? 3 : 2, bars = new Puppet(Array.from({ length: min(PILE, o.all + 11) }, () => (b) => kind.draw(b, BAR[o.k] || BAR.steel)), { cast: false }), hotBar = Array.from({ length: bars.n }, (_, i) => ({ set: warm(bars.mesh.geometry, bars.from[i], bars.from[i + 1]), h: 0 })), PLACE = [1.09, 0.27, z + 0.02], pallet = mesh((b) => { b.box("wood", 0x7a5a3e, 0, 0, 0, 0.36, 0.22, 0.36); for (const s of [-1, 1]) b.box("wood", 0x9a7650, 0, 0.22, s * 0.11, 0.42, 0.03, 0.08).box("wood", 0xa8845c, s * 0.12, 0.25, 0, 0.11, 0.02, 0.38).box("*metal", 0x5a5f63, s * 0.181, 0.02, 0, 0.006, 0.05, 0.37); });
  for (let i = 0; i < bars.n; i++) bars.hide(i);
  k.scene.add(bars.mesh, still(pallet)); bars.mesh.visible = false; k.drops.push(() => bars.dispose()); pallet.position.copy(F.at(PLACE[0], 0, PLACE[2])); pallet.quaternion.copy(F.q);
  const pileAt = (n) => { const row = floor(n / side), s = (n % side) - (side - 1) / 2, across = row % 2, off = side > 2 ? 0.118 : 0.125; return { p: F.at(PLACE[0] + (across ? 0 : s * off), PLACE[1] + row * kind.high, PLACE[2] + (across ? s * off : 0)), q: EU(0, (across ? E : 0) + sin(n * 7.3) * 0.04, 0).premultiply(F.q) }; };
  // What is spoilt: it is black and full of holes, and it breaks.
  const SCRAP = 6, scrap = new Puppet(Array.from({ length: SCRAP * 2 }, (_, i) => (b) => apart(110 + i, () => { const s = i % 2 ? 1 : -1; b.soft("rock", 0x6e625a, 0, 0, s * 0.062, 0.1, 0.044, 0.118, 0.012); for (let j = 0; j < 5; j++) b.ball("rock", j % 2 ? 0x7c6c60 : 0x544a44, (j - 2) * 0.021, 0.008 + 0.028 * rand(), s * (0.002 + 0.012 * rand()), 0.012 + 0.006 * rand(), 0.011, 0.014 + 0.012 * rand(), 6, 4); for (let j = 0; j < 4; j++) b.ball("*plain", 0x17130f, (rand() - 0.5) * 0.08, 0.043, s * (0.03 + 0.07 * rand()), 0.006 + 0.006 * rand(), 0.003, 0.006, 7, 3); })), { cast: false }), hotScrap = Array.from({ length: SCRAP * 2 }, (_, i) => warm(scrap.mesh.geometry, scrap.from[i], scrap.from[i + 1]));
  for (let i = 0; i < SCRAP * 2; i++) scrap.hide(i);
  k.scene.add(scrap.mesh); k.drops.push(() => scrap.dispose());

  // ---------- his hands ----------
  const hold = (h, p, ax, pose = "tight") => { k.busy(h); h.stiff = 26; h.aim(...around(p, ax, h.elbow, h.side, 0.028, 0.03), pose); };
  // His left hand holds the crucible from the left: its arm lies over what is full, never over what comes. off: the tongs are still so far away.
  const tongs = (p, off = 0) => { const at = V().copy(p).addScaledVector(F.u, -0.52 - off).addScaledVector(F.n, 0.15).addScaledVector(UP, 0.13), t = V().copy(p).addScaledVector(F.u, -0.1 - off).addScaledVector(UP, 0.03).sub(at); k.show(k.tool("tongs"), k.left, at, k.facing(UP, t)); hold(k.left, at, V().copy(t).normalize(), "fist"); };
  // When he pours, he stands turned to the right: his arm comes in from the side and leaves the moulds free.
  const reach = { u: 0 }, left = k.left, step0 = left.step.bind(left), away = V();
  left.step = (dt) => { if (reach.u > 0) left.elbow.addScaledVector(away.set(-0.42, 0.2, 0.05).applyQuaternion(k.cam.quaternion), reach.u); step0(dt); };
  const view = { fire: F.view({ look: [0.02, 0.8], c: front - 0.06, far: 1.16, side: -0.06, eye: 1.32 }), pour: F.view({ look: [0.06, 0.66], c: z - 0.03, far: 0.84, eye: 1.52 }), dip: F.view({ look: [0.08, 0.54], c: z + 0.17, far: 0.82, eye: 1.68 }), end: F.view({ look: [0.56, 0.51], c: z, far: 1.02, side: 0.1, eye: 1.5 }) };

  // ---------- what goes on by itself ----------
  const stoke = () => { k.fire.now(clamp((0.4 + 0.6 * S.T) * (0.62 + 0.38 * S.roar))); if (S.gust > 0.02) k.fire.blow(S.gust * 0.9); };
  k.alive.push((t, dt) => {
    tick(t);
    sparks.m.material.uniforms.high.value = (k.H * k.g.R.getPixelRatio()) / tan((k.cam.fov * P) / 360); sparks.step(dt);
    S.gust *= exp(-dt * 4.5); S.flash *= exp(-dt * 5);
    stoke();
    const v = live(t);
    voice("fire", S.roar * (0.16 + 0.5 * S.T) + 0.34 * S.gust, S.T * 0.8 + 0.3 * S.gust, S.good * S.roar);
    sun.intensity = (4.1 - 1.1 * S.roar) * v; gauge.u.fire.value = 0.45 * v; sun.position.copy(from).addScaledVector(F.u, 0.05 * sin(t * 7.1) + 0.03 * sin(t * 16.3)).addScaledVector(UP, 0.03 * sin(t * 9.7));
    if (m.green) k.fire.hue(S.green);
    soft.copy(SOFT[0]).lerp(SOFT[1], S.green * 0.8);
    rays.set(0, mouth, 0.62, 0.17 * v, 0.5, soft);
    if (Math.random() < S.gust * dt * 46) k.ember(V().copy(mouth).addScaledVector(UP, -0.12), 1.2 + S.gust);
    // Coals glow from below, on top they have ash. Half of them in every picture is enough.
    odd ^= 1;
    for (let i = odd; i < COALS; i += 2) { const q = bedOf[i], h = q.k * (0.5 + 0.44 * S.T + 0.5 * S.gust) + 0.05 * sin(t * 1.7 + q.f) + 0.16 * S.gust; hotCoal[i]((_, x, y) => clamp(h * (1.1 - 0.5 * smooth(-0.2, 1, (y - base - q.y) / q.r)), 0, 0.95)); }
    tongues.forEach((q, i) => { q.set(clamp((0.26 + 0.42 * S.T) * (0.86 + 0.14 * sin(t * 4.3 + i * 2)) + 0.4 * S.gust), t * 1.1 + i * 3); if (m.green) q.hue(S.green); });
    for (const q of hotBar) if (q.h > 0) { q.h = max(0, q.h - dt * 0.5); q.set(q.h, 0.8); }
    for (let i = 0; i < DROPS; i++) if (spilt[i].heat > 0.5) { spilt[i].heat = max(0.5, spilt[i].heat - dt * 0.1); hotDrop[i](spilt[i].heat); }
  });

  return {
    weight: 1, view: () => view.fire,
    *own() {
      // The whole order is one crucible and one row of moulds. slot: the golden one is the last of the row, however long that is.
      const { all } = o, lot = min(o.deft ? FEW : LOT, all), slot = (j) => (j < lot ? j : LOT), t0 = k.clock(), q = fire(o.k, lot, { hot: o.hot, soft: o.first, brief: o.brief }), say = (text) => { if (o.talk) k.line(text); }, full = 0.005 * lot - 0.005, sink = spots.map(() => 0);
      S.T = q.T; k.stand(view.fire.p, view.fire.at, 7);
      bath.m.visible = false; stand(home); spots.forEach((s, i) => { ore.put(i, s.p, s.q); hotOre[i](0); });
      // ---------- the fire ----------
      let good = false, burnt = false;
      say(m.pair ? "Качайте по очереди" : "Качните мехи");
      k.swap = !!m.pair;
      yield* pump(k, q, { at: (s) => (m.pair ? [k.W * (s ? 0.72 : 0.28), k.H * 0.42] : [k.W * 0.3, k.H * 0.42]), step(v, dt) {
        const [lo, hi] = v.gold, right = v.T >= lo && v.T <= hi, boil = clamp((v.over - 0.05) / AIR.grace);
        S.T = v.T; S.good = right ? 1 : 0; good ||= right;
        if (!good && o.talk && o.first && k.clock() - t0 > 3) { good = true; k.line("Держите стрелку в золоте"); }
        // What burns is lost: he is told once.
        if (v.bad > dropOf(o.first) && !burnt) { burnt = true; k.line("Слишком жарко, металл горит"); if (o.prize) k.play("craft-lost"); }
        for (const [i, l] of pairs.entries()) {
          const a = v.p[i], push = (a - max(0, l.a)) / max(dt, 1e-3) / AIR.down;
          // Every stroke is answered at once: the breath, the flames, the light, and he leans into it.
          if (push > 0.05) { if (!l.air) { l.air = true; k.play("craft-breath", 0.8); k.jolt(0.85, IN); k.buzz(7); } S.gust = max(S.gust, min(1, push * (0.45 + 0.55 * a))); l.far = max(l.far, a); k.eye.jv.addScaledVector(IN, 0.5 * push * dt); }
          if (l.air && a < 0.05) { l.air = false; if (l.far > 0.3) k.play("craft-clap", 0.6 * l.far); l.far = 0; }
          squeeze(l, a); hold(l.h, l.grip, l.s < 0 ? F.u : OUT);
        }
        stoke();
        if (m.green) S.green += (clamp(1.5 - abs(v.T - (lo + hi) / 2) / (hi - lo) * 1.9) - S.green) * (1 - exp(-dt * 7));
        needle(v.T, v.over, dt);
        // The ore glows, sags and goes under. The two big lumps stay on top until they fall in.
        const n = m.dips.length;
        level = -0.085 + (0.085 + full) * v.melt; bath.m.visible = v.melt > 0.03;
        const hot = bright(v.T);
        bath.u.heat.value = hot; bath.u.skin.value = clamp((lo - v.T) / 0.16) + 0.2 * (1 - v.melt); bath.u.boil.value = boil; bath.u.flash.value = 0;
        spots.forEach((s, i) => { const late = i - (LUMPS - n), w = late >= 0 ? (v.dips > late ? 1 : 0.12 * v.melt) : clamp(v.melt * 1.75 - i * 0.075), e = (sink[i] += (w - sink[i]) * (1 - exp(-dt * (late >= 0 ? 9 : 30)))); ore.put(i, V(s.p.x * (1 - 0.3 * e), max(s.p.y - 0.03 * v.melt - 0.16 * e, level - sizes[i] * 1.1) + (late >= 0 ? 0 : 0.02 * v.melt * (1 - e)), s.p.z * (1 - 0.3 * e)), s.q, max(0.01, 1 - 0.75 * e)); hotOre[i](clamp(v.T * 0.55 + 0.6 * v.melt * v.T + e * 0.3, 0, 0.8)); });
        stand(home); pot.heat(min(v.T, 0.92), level, 0, 1);
        rays.set(1, V().copy(home).addScaledVector(UP, 0.1), 0.24, 0.42 * v.melt * (0.4 + v.T), 0.13, SOFT[2]);
        if (v.fell) { k.play("craft-lump"); k.jolt(0.5, DOWN); k.buzz(9); for (let i = 0; i < 10; i++) k.ember(V().copy(home).addScaledVector(UP, 0.1), 1.3); spray(V().copy(home).addScaledVector(UP, 0.13), UP, 9, 1, 0.6); }
        // Too hot: it boils, and white sparks jump out.
        if (v.over > 0.1 && Math.random() < dt * (14 + 30 * boil)) spray(V().copy(home).addScaledVector(UP, 0.12), UP, 3, 2, 0.8);
      } });
      const a = k.clock() - t0;
      k.swap = false; S.good = 0; k.rest(9);
      // All of it is liquid: for a blink it lies there like a mirror.
      spots.forEach((_, i) => ore.hide(i));
      k.play("craft-mirror"); S.flash = 1; k.jolt(1, IN); k.halt(0.05); k.buzz(14);
      yield* over(0.3, (u) => { bath.u.flash.value = 1 - u; bath.u.skin.value *= 0.8; bath.u.boil.value *= 0.8; for (const l of pairs) squeeze(l, l.a * 0.8); needle(q.T, 0, k.dt); S.T = q.T; });
      bath.u.flash.value = 0;
      // ---------- coal, for what has to be hard ----------
      if (m.coal) {
        const c = mesh((b) => apart(79, () => { b.ball("*plain", 0x1b1c20, 0, 0, 0, 0.058, 0.045, 0.052, 6, 4).ball("*plain", 0x2a2b31, 0.02, 0.013, 0.012, 0.036, 0.034, 0.034, 5, 4).ball("*plain", 0x141518, -0.022, 0.01, 0.018, 0.032, 0.028, 0.03, 5, 4); })), hole = halo(k, (b) => b.cyl("plain", 0xffffff, 0, 0, 0, 0.12, 0.012, 24, 0.12));
        k.scene.add(c); hole.position.copy(F.at(0, home.y - F.org.y + 0.13, front - 0.08));
        for (let i = 0; i < m.coal; i++) {
          c.visible = true;
          if (!i) say("Подбросьте уголь");
          yield* carry(k, { from: { p: F.at(0.46, 0.66, front + 0.36), q: F.q.clone() }, to: { p: F.at(0, home.y - F.org.y + 0.13, front - 0.05), q: F.q }, n: F.n, near: 0.14, weight: 0.2, ghost: hole, sound: "hand-stone", put: (p, r) => { c.position.copy(p); c.quaternion.copy(r); }, hold: (p) => { k.busy(k.right); k.right.stiff = 24; k.right.aim(V().copy(p).addScaledVector(UP, 0.035).addScaledVector(F.n, 0.045).addScaledVector(F.u, 0.075), Hand.turn(V().copy(IN).addScaledVector(F.u, -0.75), V().copy(UP).addScaledVector(F.u, 0.6)), "claw"); lampAt.copy(p).addScaledVector(UP, 0.26).addScaledVector(F.n, 0.16); S.pile = 0.24; } });
          c.visible = false; k.play("craft-lump", 0.8); S.gust = max(S.gust, 0.8); S.flash = 0.5; bath.u.flash.value = 0.6;
          for (let e = 0; e < 16; e++) k.ember(V().copy(home).addScaledVector(UP, 0.1), 1.5);
          spray(V().copy(home).addScaledVector(UP, 0.13), UP, 14, 1, 0.9);
          yield* over(0.12, (u) => { bath.u.flash.value = 0.6 * (1 - u); });
        }
        say("");
      }
      bath.u.flash.value = S.pile = 0; lampAt.copy(F.at(0.1, 0.86, z + 0.05));
      // ---------- out of the fire, by himself ----------
      k.rest(9);
      const c = moulds(o.k, lot, q.bad, o.first, o.brief, o.prize), cool = Array(LOT + 1).fill(0), paid = [], hot = bright(max(q.T, q.gold[0])), rest = [];
      k.ladle = c;
      for (let i = 0; i <= LOT; i++) { const on = i < lot || (i === LOT && o.prize); for (const d of [forms, marks]) if (on) d.put(i, F.at(X(i, lot), SAND, z), F.q); else d.hide(i); fill(i, lot, 0, 0); }
      rim.position.copy(F.at(X(LOT, lot), SAND + HIGH - 0.006, z)); rim.quaternion.copy(F.q); rim.visible = c.gift;
      // How far it has to be tipped so that it just runs over: the less there is in it, the further. When nothing is to run it stands upright.
      const REST = 0.05, tilt0 = atan((LIP.y - full) / EDGE), lean = () => tilt0 + (1.16 - tilt0) * clamp(c.lv.reduce((s, v) => s + v, 0) / (lot + (c.gift ? 1 : 0.4))) ** 0.9, mouthAt = (x) => F.at(x, SAND + 0.36, z - 0.085), p0 = ladle.position.clone(), q1 = V();
      k.stand(view.pour.p, view.pour.at, 6);
      for (const l of pairs) l.doll.mesh.castShadow = false;
      ladle.quaternion.copy(EU(REST, 0, 0)).premultiply(F.q); q1.copy(mouthAt(X(0, lot))).sub(V().copy(LIP).applyQuaternion(ladle.quaternion));
      yield* over(0.66, (u) => {
        const w = ease(clamp((u - 0.2) / 0.8)); if (u > 0.2 && !rest[0]) { rest[0] = 1; k.play("hand-tight"); k.jolt(0.6, UP); S.gust = 0.5; }
        stand(V().lerpVectors(p0, q1, w).addScaledVector(UP, 0.1 * sin(w * P)), REST * w, 0.1 * sin(w * P)); tongs(ladle.position, 0.3 * (1 - ease(clamp(u * 5))));
        reach.u = w; S.roar = 1 - 0.55 * w; S.green *= 0.95; pot.heat(min(q.T, 0.92), level, REST * w, 1 - w); rays.set(1, V(0, 0.1, 0).applyMatrix4(ladle.matrixWorld), 0.22, 0.42, 0.15, SOFT[2]); shine(0.45 * w);
      });
      if (slag) {
        // ---------- the slag, off the copper ----------
        say("Снимите шлак");
        const plates = raft.map(([x, y]) => ({ x, y, fall: 0 })), sweep = (u, dt) => {
          const x = -0.16 + 0.36 * u, at = V().copy(ladle.position).addScaledVector(F.u, x + 0.55).addScaledVector(F.n, 0.22).addScaledVector(UP, 0.29), to2 = V().copy(ladle.position).addScaledVector(F.u, x).addScaledVector(UP, 0.085).sub(at).normalize(), up = V().crossVectors(V().crossVectors(to2, UP), to2).normalize();
          k.show(k.tool("skimmer"), k.right, at, k.facing(up, to2)); hold(k.right, at, V().copy(to2), "fist");
          plates.forEach((p, i) => { if (p.x < x - 0.02) { p.x = x - 0.02; if (p.x > 0.115) { if (!p.fall) { k.play("hand-brick", 0.35); spray(V(p.x, 0.12, p.y).applyMatrix4(ladle.matrixWorld), F.u, 4, 0, 0.5); } p.fall += dt; } } slag.put(i, V(p.x + p.fall * 0.34, level + 0.012 + (p.x > 0.115 ? 0.06 : 0) - 2.8 * p.fall * p.fall, p.y), EU(0, 0, -p.fall * 5)); });
        };
        bath.u.skin.value = 0.5;
        sweep(0, 0);
        yield* pull(k, { at: V().copy(ladle.position).addScaledVector(F.u, -0.12), pulls: 1, long: 120, dir: [1, 0], sound: "hand-brush", step: (u, dt) => { sweep(u, dt); bath.u.skin.value = 0.5 * (1 - u); tongs(ladle.position); } });
        yield* over(0.26, (u) => { sweep(1 + 0.2 * u, k.dt); tongs(ladle.position); });
        for (let i = 0; i < PLATES; i++) slag.hide(i);
        k.rest(9); k.play("hand-glass", 0.5); S.flash = 0.6; bath.u.skin.value = 0;
      }
      // ---------- into the moulds ----------
      say("Ведите вбок, тяните вниз и лейте");
      const t1 = k.clock(), off = { v: 0, x: X(0, lot), tilt: REST, g: 0 };
      let told = 0, bad = c.bad, hiss = 0, gush = 0, lost = 0, wet = null;
      // A mould that is full is his at once. What has gone wrong by then takes one of them away.
      const pays = (v) => v.lv.forEach((l, j) => { if (l < FULL || paid[j] || (v.runs && v.into === j)) return; paid[j] = true; if (j >= lot) { o.gift(); return; } const gone = o.costs(worth(v)) > lost; o.piece(!gone); if (gone) lost++; });
      yield* stream(k, c, { row: () => { const a2 = k.pixels(F.at(X(0, lot), SAND + HIGH, z)), b2 = k.pixels(F.at(X(0, lot) + STEP, SAND + HIGH, z)); return { x: a2[0], w: b2[0] - a2[0] }; }, step(v, dt, h, shown) {
        off.g += ((shown ? settled(shown.x) - v.x : 0) - off.g) * (1 - exp(-dt * (k.thumb.down ? 30 : 12)));
        const i = round(v.x), lx = X(0, lot) + (v.x + off.g) * STEP, near = shown ? max(shown.near, shown.tip && 1) : h.near, run = v.runs, into = v.into >= 0, y = into ? SAND + 0.013 + 0.053 * min(1, v.lv[i]) : SAND + HIGH * (abs(v.x - i) < m.wide / 2 + 0.09 ? 1 : 0.02), thick = (v.rate - 0.4) / 1.1;
        // It leans the way it goes: it is heavy. In the dead way of his thumb it leans over already, and runs when that is behind him.
        off.v += ((lx - off.x) / max(dt, 1e-3) - off.v) * (1 - exp(-dt * 12)); off.x = lx; const goal = h.tip > 0 ? lean() + 0.09 * h.tip : REST + (lean() - REST) * 0.7 * near; off.tilt += (goal - off.tilt) * (1 - exp(-dt * (h.tip > 0 ? 26 : 18)));
        level = LIP.y - EDGE * tan(lean());
        tip(mouthAt(lx + clamp(off.v * 0.035, -0.03, 0.03)), off.tilt, clamp(-off.v * 0.14, -0.13, 0.13)); tongs(ladle.position);
        bath.u.heat.value = hot; bath.u.skin.value = 0.12; pot.heat(min(q.T, 0.92) * 0.95, level, off.tilt);
        // The stream itself: bright, thin or broad, and where it falls it splashes.
        foot.copy(F.at(lx, y, z - 0.05)); jetty.m.visible = v.on > 0.02;
        const goes = h.tip > 0;
        jetty.u.a.value.copy(lipAt); jetty.u.b.value.copy(foot); jetty.u.head.value = goes && !run ? v.on : 1.01; jetty.u.tail.value = goes ? 0 : 1 - v.on; jetty.u.thick.value = 0.005 + 0.0055 * thick;
        S.run += ((run ? 0.7 + 0.4 * thick : 0.35) - S.run) * min(1, dt * 16);
        if (run) foot.addScaledVector(UP, 0.13).addScaledVector(F.n, 0.04); else foot.set(0, level + 0.16, 0.04).applyMatrix4(ladle.matrixWorld);
        rays.set(1, V(0, level + 0.02, 0).applyMatrix4(ladle.matrixWorld), 0.2, 0.36, 0.15, SOFT[2]);
        rays.set(2, F.at(lx, y + 0.005, z - 0.05), 0.12 + 0.05 * thick, run ? 0.5 + 0.2 * thick + 0.1 * sin(k.clock() * 39) : 0, 0.11, SOFT[2]); rays.set(3, F.at(lx, (y + SAND + 0.36) / 2, z - 0.06), 0.05, run ? 0.42 : 0, 0.24, SOFT[2]);
        if (run && Math.random() < dt * 34) spray(F.at(lx, y + 0.01, z - 0.05), UP, 1, 1, 0.5);
        if (run && !gush) { gush = 1; k.play("craft-gush"); } else if (v.on <= 0) gush = 0;
        voice("stream", run ? 0.6 + 0.4 * thick : 0, into ? min(1, v.lv[i]) : 0.05);
        // Beside it, or over the brim: it hisses on the sand and lies there, and as long as it runs the puddle grows.
        if (v.bad > bad) {
          const px = into ? X(0, lot) + i * STEP : lx, size = (v.bad - bad) * 2.2;
          if (!wet || abs(wet.x - px) > STEP * 0.4) { const n = spilt.indexOf(spilt.reduce((s, w) => (w.size < s.size ? w : s))); wet = spilt[n]; Object.assign(wet, { n, x: px, size: 0.35, heat: 1 }); }
          wet.size = min(1.7, wet.size + size); wet.heat = 1; drops.put(wet.n, F.at(wet.x, SAND + 0.003, z + 0.19), F.q, V(0.6 + 0.6 * wet.size, 1 + 0.5 * wet.size, 0.7 + 0.35 * wet.size)); hotDrop[wet.n](1);
          if (hiss <= 0) { hiss = 0.3; k.play("craft-spill", 0.9); k.jolt(0.2, UP); }
          if (Math.random() < dt * 70) spray(F.at(wet.x + wob(0.05), SAND + 0.03, z + 0.18), UP, 3, 1, 1);
          if (Math.random() < dt * 16) k.puff(F.at(wet.x, SAND + 0.04, z + 0.18), UP, 1, 0.7, [0.62, 0.55, 0.5]);
          bad = v.bad;
        } else if (!run) wet = null;
        hiss -= dt;
        if (!v.gift && rim.visible) { rim.visible = false; k.play("craft-lost"); for (let e = 0; e < 8; e++) spray(F.at(X(LOT, lot) + wob(0.12), SAND + HIGH, z + wob(0.3)), UP, 1, 1, 0.4); }
        if (v.n > v.lot && !told) { told = 1; say("Хватит ещё на один"); k.play("craft-gold"); }
        // The mark is reached: it rings.
        v.lv.forEach((l, j) => { if (l >= FULL && !v.rung?.[j]) { (v.rung ??= [])[j] = true; k.play("craft-full", 1, j); k.buzz(6); spray(F.at(X(j, lot), SAND + HIGH, z + MARK), UP, 8, 1, 0.6); } });
        pays(v);
        S.row = 0;
        v.lv.forEach((l, j) => { if (l <= 0) return; const here = run && v.into === j; cool[j] = here ? max(0, cool[j] - dt * 2) : cool[j] + dt; const heat = max(0.45, hot + 0.04 - 0.125 * cool[j] ** 0.8); S.row += heat * 0.2; fill(slot(j), lot, l, heat, here ? 0.5 + 0.5 * thick : exp(-cool[j] * 2.6) * 0.6, here ? clamp((v.x - i) * 5, -0.7, 0.7) : 0); });
        needle(q.T, 0, dt);
      } });
      pays(c);
      const b = k.clock() - t1, skill = worth(c), won = c.n > lot && c.lv[lot] >= FULL;
      k.log = [{ all, lot, fire: a, hot: q.bad, pour: b, bad: c.bad, spoil: c.spoil, skill, sec: k.clock() - t0 }];
      jetty.m.visible = false; S.run = 0; rays.set(2, foot, 0, 0); rays.set(3, foot, 0, 0); rim.visible = false;
      // ---------- one blow ----------
      const p2 = ladle.position.clone(), tilt2 = off.tilt, aside = F.at(-0.86, 0.137, front + 0.5), heats = c.lv.map((_, j) => max(0.45, hot + 0.04 - 0.125 * cool[j] ** 0.8)), chill = (u) => c.lv.forEach((l, j) => fill(slot(j), lot, l, heats[j] + (0.5 - heats[j]) * u));
      yield* over(0.44, (u) => { const w = ease(u); stand(V().lerpVectors(p2, aside, w).addScaledVector(UP, 0.08 * sin(w * P)), tilt2 * (1 - w)); tongs(ladle.position); chill(u * 0.6); pot.heat(min(q.T, 0.92) * (0.95 - 0.52 * u), -0.1); rays.set(1, ladle.position, 0.2, 0.36 * (1 - u), 0.15, SOFT[2]); });
      bath.m.visible = false; k.rest(9); k.play("hand-stone", 0.6);
      bars.mesh.visible = true;
      // Those that have gone wrong most are the ones that break.
      const broken = c.spoil.slice(0, lot).map((v, j) => [v, j]).sort((x, y) => y[0] - x[0]).slice(0, lost).map(([, j]) => j), whole = c.lv.map((_, j) => j).filter((j) => (j < lot ? !broken.includes(j) : won));
      let heap = 0; const P0 = F.at(0, 0.36, z + 0.27), lay = (v) => { bed.quaternion.setFromAxisAngle(F.u, v); bed.position.copy(P0).sub(V().copy(P0).applyQuaternion(bed.quaternion)); };
      // Out of its mould and in a bow to its place on the pile, turned over on the way.
      const start = (j) => (m.dip ? F.at(X(j, lot), 0.32, z + 0.47) : F.at(X(j, lot), SAND + 0.062, z)), fly = (j, h) => { const i = heap++, { p, q: r } = pileAt(i), a2 = start(j), q2 = EU(P, 0, 0).premultiply(F.q), at = V(), turned = new T.Quaternion(); let lies = false, lit = h; return (v) => { if (v <= 0) return; if (lit) { hotBar[i].h = lit; lit = 0; } bars.put(i, at.lerpVectors(a2, p, v).addScaledVector(UP, 0.4 * sin(v * P) * (1 - 0.3 * v)), turned.copy(q2).slerp(r, ease(clamp(v * 1.25))), 1); if (!h) hotBar[i].set(0); if (v >= 1 && !lies) { lies = true; if (i < 7 || i % 4 === 0) k.play("craft-bar", 0.8, i < 7 ? i : 3 + (i % 4)); k.puff(p, UP, 1, 0.5, [0.5, 0.42, 0.36]); } }; };
      // A spoilt one comes out in two pieces, and they fall before the table.
      let junk = 0; const falls = (a2) => { const n = junk++ % SCRAP, ends2 = [0, 1].map((e) => ({ i: n * 2 + e, to: F.at(-0.42 + ((n * 0.37) % 1) * 0.9 + e * 0.09, 0.005, z + 0.5 + ((n * 0.53) % 1) * 0.16 + e * 0.05), q0: EU(P, 0, 0).premultiply(F.q), q1: EU(0.2 * sin(n * 3), n * 2.1 + e * 1.3, 0.2 * cos(n * 5)).premultiply(F.q) })), at = V(), r = new T.Quaternion(); let fell = false; return (v) => { if (v <= 0) return; for (const w of ends2) { scrap.put(w.i, at.lerpVectors(a2, w.to, v).addScaledVector(UP, 1.15 * v * (1 - v)), r.copy(w.q0).slerp(w.q1, v)); hotScrap[w.i](0.66 - 0.14 * v, 0.7); } if (v >= 1 && !fell) { fell = true; k.play("craft-crack"); k.puff(ends2[0].to, UP, 3, 0.8, [0.34, 0.3, 0.28]); } }; };
      if (m.dip) {
        // The table is tipped, and all of them slide into the water.
        say("Опрокиньте в воду"); k.stand(view.dip.p, view.dip.at, 5);
        let slide = 0, in2 = false;
        const grips = () => { for (const h of [k.right, k.left]) { k.busy(h); h.stiff = 22; h.aim(V(h.side * 0.56 + STEP / 2, 0.53, 0.27).applyQuaternion(F.q).add(F.at(0, 0, z)).applyQuaternion(bed.quaternion).add(bed.position), Hand.turn(V().copy(IN).addScaledVector(UP, 0.2), UP), "claw"); } };
        grips();
        yield* pull(k, { at: F.at(STEP / 2, SAND + HIGH, z + 0.1), pulls: 1, long: 105, sound: "hand-none", step(u) { lay(0.95 * u); grips(); chill(0.6 + 0.4 * u); } });
        yield* over(1.15, (u, t) => {
          lay(0.95 + 0.06 * sin(min(1, t * 6) * P)); grips(); slide = min(0.5, 2.8 * t * t);
          c.lv.forEach((l, j) => fill(slot(j), lot, slide < 0.48 ? l : 0, 0.5, 0, 0, slide));
          if (slide > 0.3 && !in2) { in2 = true; k.play("hand-steam"); k.jolt(0.6, UP, 1); k.halt(0.05); for (let j = 0; j < 26; j++) spray(F.at(STEP / 2 + (Math.random() - 0.5) * 1.1, 0.36, z + 0.47), UP, 1, 1, 1); }
          // They glow on under the water for a while, and the steam is lit by them.
          const w = in2 ? 1 - ease(clamp((u - 0.35) / 0.6)) : 0;
          foot.copy(F.at(STEP / 2, 0.5, z + 0.5)); S.run = 0.9 * w; rays.set(2, F.at(STEP / 2, 0.35, z + 0.47), 0.72, 0.62 * w, 0.17, SOFT[0]); rays.set(3, F.at(STEP / 2, 0.55, z + 0.47), 0.6, 0.22 * w, 0.4, SOFT[2]);
          S.row *= 0.97; if (in2 && Math.random() < 1.1 * (1 - u)) k.puff(F.at(STEP / 2 + (Math.random() - 0.5) * 1.15, 0.38, z + 0.47), UP, 3, 2.3, [0.94, 0.86, 0.78]);
        });
        S.run = 0; rays.set(2, foot, 0, 0); rays.set(3, foot, 0, 0); k.stand(view.pour.p, view.pour.at, 5);
        k.rest(8);
      } else {
        say(kind === SHAPE.bar ? "Выбейте слитки" : "Выбейте отливки");
        const hit = F.at(STEP / 2 + wide / 2 - 0.015, 0.556, z + 0.11);
        // The light goes with his eyes: to the hammer now, to the pile afterwards.
        lampAt.copy(hit).addScaledVector(UP, 0.42).addScaledVector(F.n, 0.24).addScaledVector(F.u, -0.1); S.pile = 0.6;
        k.busy(k.right);
        yield* strike(k, { tool: "smith", blows: 1, beat: 0.56, at: () => hit, axis: V().copy(IN).addScaledVector(F.u, -0.35), front: DOWN, show: () => {}, sound: "craft-knock", last: "craft-knock", dull: true, spark: "hot", force: 2.2, blow: (_, good2) => { k.halt(good2 ? 0.07 : 0.03); k.puff(hit, UP, 3, 0.8, [0.36, 0.27, 0.2]); for (let j = 0; j < lot; j++) k.puff(F.at(X(j, lot), SAND + 0.02, z + 0.2), F.n, 1, 0.7, [0.42, 0.32, 0.24]); } });
      }
      // ---------- what has become of his order ----------
      // All of it is his before it is shown. They leap out of their moulds, still dark red, and onto the pile, and the rest comes after them by itself.
      const r = o.rest(skill), flies = whole.map((j) => fly(j, m.dip ? 0 : 0.44)), breaks = broken.map((j) => falls(start(j)));
      const room = bars.n - heap, n2 = min(r.more, room), n0 = min(r.good, room - n2), n1 = min(r.bad, SCRAP - junk), extra = Array.from({ length: n0 + n2 }, (_, i) => ({ go: fly(i % (lot + (o.prize ? 1 : 0)), 0.95), gold: i >= n0 })), odd2 = Array.from({ length: max(0, n1) }, (_, i) => ({ go: falls(start((i * 2) % lot)) }));
      odd2.forEach((v, i) => extra.splice(round(((i + 1) * n0) / (odd2.length + 1)) + i, 0, v));
      for (let j = 0; j <= LOT; j++) fill(j, lot, 0, 0);
      k.line(r.line); k.stand(view.end.p, view.end.at, 4);
      if (m.dip) k.play("hand-board", 0.6); else {
        k.play("hand-anvil", 0.7);
        yield* over(0.16, (u) => whole.forEach((j, n) => { flies[n](0.001); bars.put(n, start(j).addScaledVector(UP, 0.07 * sin(u * P * 0.62) * (1 + 0.3 * sin(j * 5))), EU(P + 0.12 * sin(j * 3.1) * u, 0, 0.16 * sin(j * 4.7) * u).premultiply(F.q), 1); }));
      }
      k.rest(9); lampAt.copy(F.at(0.86, 0.8, z + 0.34)); S.pile = 1;
      const all2 = [...flies, ...breaks], sec = extra.length ? clamp(0.3 + extra.length * 0.045, 0.45, 1.15) : 0, one = 0.36;
      yield* over(0.62 + (sec ? sec - 0.1 : 0), (_, t) => {
        all2.forEach((f, j) => f(clamp(t / 0.41 - j * 0.115)));
        // As long as they come the moulds flash up again and again.
        extra.forEach((v, i) => { const w = clamp((t - 0.34 - (sec - one) * (extra.length > 1 ? (i / (extra.length - 1)) ** 0.85 : 0)) / one); if (w > 0 && !v.over) { v.go(w); if (w >= 1) v.over = true; } });
        if (sec && t > 0.3 && t < 0.3 + sec - 0.2) for (let j = 0; j < lot; j++) fill(j, lot, 0.5 + 0.5 * sin(t * 31 + j * 2.1), 0.62 + 0.3 * sin(t * 47 + j), 0.5); else for (let j = 0; j < lot; j++) fill(j, lot, 0, 0);
        S.row = sec ? 0.5 * clamp(1.4 - t) : S.row * 0.94; if (m.dip) lay(0.95 * (1 - ease(clamp(t * 2.2))));
      });
      for (const v of extra) v.go(1);
      S.row = 0;
      if (skill > 0) k.play("craft-gold"); else if (skill < 0) k.play("craft-lost");
      k.log[0].whole = k.clock() - t0;
      yield* wait(1);
    },
  };
}
