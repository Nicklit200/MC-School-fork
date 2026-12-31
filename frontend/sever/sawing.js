// The log that goes through the round blade, as one long deed of handiwork.js. A trial, like foundry.js.
import * as T from "three";
import { halo, steps } from "./chores.js";
import { frame, mesh, EU } from "./layers.js";
import { Hand, Puppet, V } from "./palms.js";
import { clamp, ease, hard, over, strike, wait } from "./deeds.js";
import { apart, rand } from "./dice.js";
import { voice } from "./craftsound.js";
import { BLADE, WOOD, cut, feed, hardAt, knotsOf, LONG, LOT } from "./rip.js";
const P = Math.PI, E = P / 2, { sin, cos, max, min, abs, sqrt, floor } = Math, UP = V(0, 1, 0);
const LOOK = { plank: [0xe8b890, 0xf6d49c, 0xdcaa64], birchplank: [0xf4efe2, 0xfaeed4, 0xe2cfa8], oakplank: [0xa88060, 0xc8985e, 0xa8783e], mapleplank: [0xc89a70, 0xe8ae74, 0xc88448] };
const GAIN = 1.25, TH = 0.026, SLAB = 0.024, TOP = 0.885, BR = 0.33, BY = 0.87, FROM = 0.33, LEN = 0.9;
export function sawing(k, o) {
  const it = k.site.items.find((q) => q.name === "sawtable"), big = k.level > 1, F = frame(k, { item: "sawtable", free: true }), [bark, pale, grain] = LOOK[o.k], w = WOOD[o.k], L = LEN;
  // The table is his own; its boards and its still blade are left out, a blade that turns comes in their place.
  steps(it, [], (x, y, z, s) => (y > 0.88 && y < 0.95 && s.x > 0.7 && s.x < 1.2) || (abs(z) < 0.05 && y > 0.45 && y < 1.22 && abs(x) < 0.4 && s.x < 0.7) || (big && y > 1.2 && x < 0.3));
  it.used = true; k.keep.push(it);
  const blade = new T.Group(), disc = mesh((b) => { b.cyl("*plain", 0xb4bec4, 0, -0.005, 0, BR, 0.01, 48, BR, E); for (let i = 0; i < 28; i++) { const a = (i / 28) * 2 * P; b.box("*plain", 0xeef4f6, cos(a) * BR * 1.015, sin(a) * BR * 1.015 - 0.016, 0, 0.04, 0.032, 0.012, 0, 0, a + 0.6); } b.cyl("*plain", 0xb8342a, 0, -0.01, 0.004, 0.13, 0.02, 20, 0.13, E); for (let i = 0; i < 6; i++) b.box("*plain", 0x8c969c, cos((i * P) / 3) * 0.23, sin((i * P) / 3) * 0.23, 0.006, 0.02, 0.09, 0.002, 0, 0, (i * P) / 3 - E); }); blade.add(disc);
  blade.position.copy(F.at(0, BY, 0)); blade.quaternion.copy(F.q); k.scene.add(blade);
  const stack = new Puppet(Array.from({ length: 16 }, () => (b) => b.box("grain", pale, 0, 0, 0, L, TH * 0.85, 0.19).box("bark", bark, 0, 0, 0.097, L, TH * 0.8, 0.01).box("bark", bark, 0, 0, -0.097, L, TH * 0.8, 0.01)));
  for (let i = 0; i < 16; i++) stack.hide(i); k.scene.add(stack.mesh); k.drops.push(() => stack.dispose());
  const stick = mesh((b) => b.box("grain", 0xc8a070, 0.09, -0.025, 0, 0.2, 0.05, 0.035)); k.scene.add(stick);
  const gold = halo(k, (b) => b.box("plain", 0xffffff, 0, -0.01, 0, L * 0.99, 0.03, 0.03)); gold.visible = false;
  let doll = null, m = 0, R = 0, mid = 0, edges = [], knots = [], piece = 0, x = 0, turn = 0, an = 0, lean = 0, heap = 0, held = false, pace2 = 20, now = null;
  k.drops.push(() => doll?.dispose());
  // A log of so many boards: a slab of bark in front, the boards, a slab behind. All of them are slices of one round log.
  const load = (n) => {
    doll?.dispose(); m = n; knots = o.knots || knotsOf(o.k, rand); R = ((m * TH) / 2 + SLAB) * 1.04; mid = TOP + R; const half = (m * TH) / 2; edges = [half + SLAB, ...Array.from({ length: m + 1 }, (_, i) => half - i * TH), -half - SLAB];
    const h = (z) => sqrt(max(0.0003, R * R - z * z)), slice = (b, a, c) => { const n = 5, ring = []; for (let i = 0; i <= n; i++) { const z = a + ((c - a) * i) / n; ring.push([z, h(z)]); } for (let i = n; i >= 0; i--) { const z = a + ((c - a) * i) / n; ring.push([z, -h(z)]); } b.loft("bark", bark, [ring.map(([z, y]) => [-L / 2, y, z]), ring.map(([z, y]) => [L / 2, y, z])], { crease: 0.7 }); const f = min(h(a), h(c)); b.box("plain", pale, 0, -f + 0.002, (a + c) / 2, L + 0.004, 2 * f - 0.004, c - a + 0.0012); for (const s of [a, c]) if (abs(s) < R * 0.93) { for (let j = 0; j < 4; j++) b.box("plain", grain, 0, (j - 1.5) * f * 0.42, s, L * 0.98, 0.0035, 0.0024); for (const q of knots) b.ball("plain", 0x6a3c1c, q.x * L - L / 2, 0, s, q.w * L * 0.62, min(0.05, f * 0.55), 0.003, 14, 5).ball("plain", 0x2c160a, q.x * L - L / 2, 0, s, q.w * L * 0.3, min(0.024, f * 0.3), 0.0045, 12, 5); } };
    doll = new Puppet(edges.slice(0, -1).map((c, i) => (b) => slice(b, edges[i + 1], c))); k.scene.add(doll.mesh); piece = 0; x = 0;
  };
  const PILE = (n) => F.at(-0.5 + ((n * 7) % 3) * 0.012, 0.892 + (n % 16) * 0.0235, 0.36 + ((n * 5) % 3) * 0.006);
  const X = () => FROM + L / 2 - x * L, h = (z) => sqrt(max(0.0003, R * R - z * z)), shift = () => edges[piece + 1];
  const put = () => {
    for (let i = piece; i < edges.length - 1; i++) { const a = i === piece ? lean * x : 0; doll.put(i, F.at(X(), mid, -shift() + a * 0.055), F.q.clone().multiply(EU(0, -a * 0.075, 0))); }
    blade.quaternion.copy(F.q).multiply(EU(0, 0, an));
    const rx = X() + L / 2 + 0.2; stick.position.copy(F.at(X() + L / 2 + 0.005, mid, -0.03)); stick.quaternion.copy(F.q); k.busy(k.right); k.right.stiff = 30; k.right.aim(F.at(rx, mid + 0.015, -0.03 + 0.012 * sin(k.clock() * 50) * (turn < 0.5 ? 1 : 0.12)), Hand.turn(V().copy(F.u).negate().addScaledVector(F.h, -0.25), V().copy(F.h).addScaledVector(UP, 0.7)), "flat");
    if (gold.visible) { gold.position.copy(F.at(X(), mid + h(edges[m + 1] - 0.012) + 0.004, -shift() + edges[m + 1] - 0.012)); gold.quaternion.copy(F.q); }
  };
  const view = F.view({ look: [0.24, 0.99], c: 0.02, far: 0.98, side: 0, eye: 1.62 });
  // Push: the log goes with his thumb, one to one, as fast as the blade can take it.
  function* pass(q) {
    const px = () => { const a = k.pixels(F.at(0, TOP + 0.1, 0)), b = k.pixels(F.at(0.5, TOP + 0.1, 0)); return ((b[0] - a[0]) / 0.5) * L; };
    now = q; let was = 0, wedge = w.pinch ? w.pinch[0] + rand() * (w.pinch[1] - w.pinch[0]) : 9, was2 = 0; q.turn = turn;
    for (;;) {
      const dt = yield, { thumb } = k, W = px();
      if (thumb.hit) was = thumb.x;
      const move = thumb.down ? ((was - thumb.x) * GAIN) / W : 0; was = thumb.x;
      const done = feed(q, dt, move, thumb.down), near = max(...[0, 0.03, 0.06].map((a) => hardAt(w, q.knots, min(LONG, q.x + a)))) / w.hard, pace = (0.62 / w.hard ** 0.9) / (1 + 0.55 * (near - 1)), a = [k.W * 0.82, k.H * 0.78];
      turn = q.turn; x = q.x; put();
      // Where a good thumb is a ninth of a second later.
      k.want = { how: "swipe", path: [a, [a[0] - (W * 0.98) / GAIN, a[1]]], next: q.jam > 0 ? [thumb.down ? thumb.x : a[0], thumb.down ? thumb.y : a[1]] : thumb.down ? [thumb.x - (pace * W) / 9 / GAIN, thumb.y] : a };
      if (q.stuck) { k.play("craft-stuck"); k.jolt(0.8, F.u, 1); k.halt(0.05); }
      if (q.v > 0.05) { if (Math.random() < dt * 60 * q.v) k.chips(F.at(FROM - 0.04, TOP + 0.04 + rand() * 0.1, 0.03), V().copy(F.h).multiplyScalar(0.7).addScaledVector(F.u, 0.9).addScaledVector(UP, 0.4), 1, 0.7); if (Math.random() < dt * 26 * q.v) k.puff(F.at(FROM - 0.02, TOP + 0.02, 0.05), F.h, 1, 0.45, [0.95, 0.84, 0.6]); }
      if (q.slow > 0.15 && Math.random() < dt * 24) k.puff(F.at(FROM - 0.05, mid + R, 0), UP, 1, 0.6, [0.5, 0.46, 0.42]);
      if (q.turn < 0.5 && Math.random() < dt * 40) k.burst(F.at(FROM - 0.06, mid + R, 0), UP, 1, "hot", 0.6);
      if (q.x > wedge) { wedge = 9; k.want = null; k.play("hand-squeak"); held = true; const at = F.at(-0.12, mid + R + 0.03, 0); yield* strike(k, { tool: "mallet", blows: 1, beat: 0.5, at: () => at, axis: V().copy(F.n).negate().addScaledVector(F.u, -0.3), front: V(0, -1, 0), show: () => {}, sound: "hand-wood", last: "hand-crack", dull: true, spark: "wood" }); was = k.thumb.x; held = false; q.turn = 0.75; }
      if (done) break; void was2;
    }
    now = null;
    k.want = null;
  }
  // The piece tips over towards him and lands on the pile.
  function* falls(kind) {
    const i = piece, p0 = F.at(X(), mid, -shift() + 0.05), n = heap, to = kind ? PILE(n) : F.at(-0.5, -0.4, 0.9), q0 = F.q.clone().multiply(EU(0, -0.075, 0)), q1 = F.q.clone().multiply(EU(E, 0, 0)); let gone = false;
    if (kind) heap++;
    k.play("hand-crack", 0.7);
    yield* over(0.36, (u) => { const f = hard(u); if (u > 0.9 && kind && !gone) { gone = true; doll.hide(i); stack.put(n % 16, to, F.q); k.play("hand-board"); } if (!gone) doll.put(i, V().lerpVectors(p0, to, u).addScaledVector(UP, 0.12 * sin(u * P)), q0.clone().slerp(q1, ease(u))); const back = 1 - ease(u); x = LONG * back; piece = i + 1; if (u < 1) { const s = piece; for (let j = s; j < edges.length - 1; j++) doll.put(j, F.at(FROM + L / 2 - x * L, mid, -edges[s] * back - (edges[s + 1] ?? -R) * (1 - back)), F.q); } k.right.aim(F.at(FROM + L - x * L + 0.2, mid + 0.015, -0.03), k.right.to.q, "flat"); stick.position.copy(F.at(FROM + L - x * L + 0.005, mid, -0.03)); });
    doll.hide(i); x = 0; lean = 1;
    if (piece < edges.length - 1) put();
  }
  return {
    weight: 1, view: () => view,
    *own() {
      it.g.visible = true; k.alive.push((t, dt) => { pace2 += ((held ? 0 : 2 + 26 * turn) - pace2) * min(1, dt * 12); an += dt * pace2; voice("blade", held ? 0.02 : 0.35 + 0.65 * turn, held ? 0 : turn); voice("cut", now ? clamp(now.v) : 0, now && now.hard > 1.5 ? 0.1 : 0.6); });
      let round1 = 0; const log = (k.log = []);
      while (o.left > 0) {
        const take = min(2 * LOT, o.left), lot = min(LOT, take), own = min(lot, o.deft ? 3 : w.own), t0 = k.clock(), say = (text) => { if (!round1 && o.talk) k.line(text); }; let bad = 0, passes = [];
        if (round1) k.line(o.words());
        load(lot); lean = 1; turn = 0.8; gold.visible = lot === LOT; put(); say("Толкайте бревно");
        for (let j = 0; j <= own; j++) { const q = cut(o.k, knots, o.first), t1 = k.clock(); yield* pass(q); passes.push([+(k.clock() - t1).toFixed(2), q.scar]); if (j) { o.piece(); if (q.scar) bad++; } if (gold.visible && bad > (own > 3 ? 1 : 0)) { gold.visible = false; k.play("craft-lost"); } yield* falls(j > 0); if (!j) say("На сучке потише"); }
        const gift = lot === LOT && bad <= (own > 3 ? 1 : 0);
        if (gift && own === lot) { k.play("craft-gold"); const q = cut(o.k, knots, o.first); if (o.talk) k.line("Хватит ещё на доску"); yield* pass(q); o.gift(); yield* falls(true); gold.visible = false; }
        log.push({ lot, take, own, passes, gift, all: +(k.clock() - t0).toFixed(1) });
        const rest = take - own + (gift && own < lot ? 1 : 0) + (gift && take === 2 * LOT ? 1 : 0);
        if (rest) { for (let j = 0; j < take - own; j++) o.piece(); for (let j = take - own; j < rest; j++) o.gift(); gold.visible = false; k.line("Дальше сам"); yield* k.lapse(Array.from({ length: rest }, () => { const n = heap++; return { go: (u) => stack.put(n % 16, V().lerpVectors(F.at(0.4, 1, 0), PILE(n), ease(u)).addScaledVector(UP, 0.3 * sin(u * P)), F.q), at: F.at(0.1, 1, 0) }; }), { sec: 1.6, tool: null, hour2: k.script.from }); }
        o.went(); round1++;
      }
      yield* wait(0.2);
    },
  };
}
