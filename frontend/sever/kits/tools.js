// Tools he makes out of a log and a stone, wherever he is: see kits.js. The first number goes along the handle, the second down to him;
// the finished drawing is also what he holds in his hand. Each of them has one moment: the axe gets its bright edge, the stone of the
// pick swings through the wood, the crooked branch of the spear snaps straight.
import { AXE, crust, rim as edgeOf } from "../bladeaxe.js";
import { PICK, REACH, horn } from "../bladesledge.js";
import { SHAFT, SPEAR, TURNS } from "../bladespear.js";
import { beat, die, ends, flash, gone, hard, mix, on, out, span, star, stick } from "./shapes.js";

const P = Math.PI, { sin, cos, min, max, abs, floor, atan2, exp } = Math;
const PALE = 0xf0d6a2;

// ---------- shapes ----------
// What is left of a twig: a stump that leans up to him, so that he sees its pale cut. side: over the far edge, -1, or over the near one, 1.
function stump(o, a, b, side, r) {
  const ring = (t, q) => { const d = r * (0.62 + 0.92 * t), w0 = 0.72, k = 0.0118 * (1.2 - 0.3 * t) * q; return Array.from({ length: 11 }, (_, j) => { const w = (side * 2 * P * (j % 10)) / 10; return [a + 0.008 * t + cos(w) * k, b + side * (cos(w0) * d - sin(w0) * sin(w) * k), sin(w0) * d + cos(w0) * sin(w) * k]; }); };
  o.skin("bark", 0xffffff, [ring(0, 1.25), ring(0.55, 1.05), ring(1, 1)], { grain: [6, 8], worn: 0.1 });
  return o.skin("plain", PALE, [1, 0.62, 0.54, 0.3, 0.22, 0.01].map((q) => ring(1, q)), { tone: (i) => [0.95, 1, 0.76, 1, 0.78, 0.9][i], worn: 0, fade: 0 });
}
// A piece of bark that still sits on it, ragged at both ends. w0, w1: from where to where it goes around, 90 is the side he sees.
function bark(o, line, from, to, w0, w1, seed) {
  const N = 9, C = 8;
  return o.skin("bark", 0xffffff, Array.from({ length: N + 1 }, (_, i) => Array.from({ length: C + 1 }, (_, j) => { const rag = (i === 0 ? 1 : i === N ? -1 : 0) * 0.022 * die(seed + j * 3 + i), a = mix(from, to, i / N) + rag, [, b, r] = on(line, a), w = (mix(w1, w0, j / C) * P) / 180, edge = i === 0 || i === N || j === 0 || j === C, R = r * (edge ? 1.03 : 1.17 + 0.09 * die(seed * 3 + i * 7 + j * 13)); return [a, b + cos(w) * R, sin(w) * R]; })), { grain: [3.2, 6], seed, tone: () => 1.1, worn: 0.1 });
}
// ---------- the axe ----------
// Its parts are those he carries afterwards, see bladeaxe.js. Here is only what he grinds: five places along the edge, and which way he goes.
const GRIND = [0.12, 0.3, 0.5, 0.7, 0.88].map((s) => edgeOf(s, 0.5)), ALONG = [[edgeOf(0, 0)[0], 0.24], [edgeOf(1, 0)[0], 0.24]], BACK = [ALONG[1], ALONG[0]], HEART = edgeOf(0.5, 0.45);

// ---------- the pick ----------
// An arc of steel around a point of the handle, on which it swings. Its parts are those he carries afterwards, see bladesledge.js. open: how far it is turned before he pulls it through.
const OPEN = -0.5, arcAt = (w) => horn(w / REACH);

// ---------- the spear ----------
// Its parts are those he carries afterwards, only that its shaft is shorter here, see bladespear.js. Here is how crooked it was.
const A0 = -0.125, A1 = 0.6, arch = (a) => { const s = span(a, A0, A1); return -(0.086 * sin(P * s) - 0.018 * sin(2 * P * s)); }, lean = (a) => { const s = span(a, A0, A1); return (-P * (0.086 * cos(P * s) - 0.036 * cos(2 * P * s))) / (A1 - A0); };
// A point of the straight spear, [along, down], as it lies in the crooked one, and how far it is turned there. k: how crooked it still is.
const bow = (a, b, k) => { const w = atan2(lean(a) * k, 1), over = a - max(A0, min(A1, a)); return [a - sin(w) * b, k * (arch(a) + over * lean(a)) + cos(w) * b, w]; };
// slack: how loose the point sits in it, and every turn of the rope around it, from the last one to the first.
function crook(c, k, slack = [0, 0, 0, 0, 0], off = 0) {
  const { q } = c, tip = c.part("tip");
  q.body.traverse((m) => {
    if (!m.isMesh) return;
    let o = m.parent;
    while (o !== q.body && !o.userData.at) o = o.parent;
    const at = o.userData.at, [y, z] = [q.c.y + (at?.y || 0), q.c.z + (at?.z || 0)], { position: p, normal: n } = m.geometry.attributes, was = (m.userData.straight ??= [p.array.slice(), n.array.slice()]);
    for (let i = 0; i < p.count * 3; i += 3) { const [a, b, w] = bow(was[0][i + 1] + y, was[0][i + 2] + z, k), u = was[1][i + 1], v = was[1][i + 2]; p.array[i + 1] = a - y; p.array[i + 2] = b - z; n.array[i + 1] = u * cos(w) - v * sin(w); n.array[i + 2] = u * sin(w) + v * cos(w); }
    p.needsUpdate = n.needsUpdate = true;
  });
  const lay = (g, a, far = 0, turn = 0) => { const [x, b, w] = bow(a, 0, k); c.slide(g, x - a + cos(w) * far, b + sin(w) * far); c.spin(g, w + turn); };
  lay(tip.own("point"), 0.64, 0.024 * off, 0.13 * off);
  TURNS.forEach((a, i) => { const g = tip.own("turn" + i), v = 1 + 0.6 * slack[i]; lay(g, a, 0.012 * off, 0.1 * slack[i] * (i % 2 ? 1 : -1)); g.scale.set(v, 1 + (v - 1) * 0.35, v); });
}
// He leans on it: it gives way, cracks, sticks, and then it jumps.
const strain = (u) => 1 - 0.3 * span(u, 0, 0.3) - 0.08 * hard(span(u, 0.3, 0.34)) - 0.2 * span(u, 0.34, 0.6) - 0.08 * hard(span(u, 0.6, 0.64)) - 0.06 * span(u, 0.64, 0.88) - 0.28 * hard(span(u, 0.88, 1)), BARKS = [[0.125, 0.235, 30, 200, 2], [0.225, 0.33, -20, 130, 5], [0.32, 0.43, 40, 205, 8], [0.42, 0.52, -10, 140, 11], [0.13, 0.22, -50, 20, 14]], LOOSE = [1, 1, 1, 1, 1];

export const KIT = {
  // ---------------------------------------------------------------- a stick, a stone with its wedge, and an edge that shines
  axe: {
    where: "hand", scale: 415, at: [-18, -4], show: "roll", held: true, left: "stone",
    parts: [
      {
        id: "haft", name: "Рукоять", at: [-84, 140, -2], from: [-0.06, 0], sound: "wood", act: "rest",
        draw: AXE.haft,
      },
      {
        id: "head", name: "Лезвие", at: [230, 82, 0], from: [0.26, 0], sound: "steel",
        draw(o) {
          AXE.head(o);
          // The rust that still lies over its edge: his first stroke takes the outer half of it, the second one the rest.
          crust(o.own("_dull", [...edgeOf(0.5, 0.2), 0]), 0, 0.5, 3); crust(o.own("_rough", [...edgeOf(0.5, 0.7), 0]), 0.5, 1, 7);
          // What flies while he grinds, three pictures of it that take turns, and the light that runs along the edge at the end.
          for (const n of [0, 1, 2]) { const f = o.own("_spray" + n, [...HEART, -0.05]); for (let i = 0; i < 13; i++) { const w = (i - 6) * 0.12 + (die(i + n * 20) - 0.5) * 0.2, r = 0.026 + 0.06 * die(i * 3 + n), l = 0.022 + 0.05 * die(i * 7 + n), k = 0.0014 + 0.0009 * die(i), at = (d, e) => [HEART[0] + cos(w) * d - sin(w) * e, HEART[1] + sin(w) * d + cos(w) * e]; f.mark([0xffffff, 0xffe08a, 0xffb347][i % 3], [at(r, 0), at(r + l * 0.7, k), at(r + l, 0), at(r + l * 0.7, -k)], 0, { kind: "glow", x: -0.05, both: false }); } }
          star(o, "_glint", ...HEART, 0.05);
        },
        // It hangs crooked, and the wedge in it drives itself home: two knocks, and it sits straight.
        act: {
          sec: 0.46,
          show(u, c) {
            const slack = out(span(u, 0, 0.16)), one = hard(span(u, 0.3, 0.44)), two = hard(span(u, 0.76, 0.9)), left = slack * (1 - 0.6 * one - 0.4 * two), shiver = u < 0.44 ? 0 : 0.03 * exp(-(u - 0.44) * 16) * sin((u - 0.44) * 60);
            c.slide(c.own("wedge"), 0.075 * left, 0);
            c.spin(c.body, u < 1 ? 0.15 * left + shiver : 0);
            beat(c, "k1", u >= 0.44, () => { c.play("tool-peg", 0.8); c.push(-40, 0, -0.2); c.quake(0.4); c.dust(0.78, 0, 1, 0xcfc4b0); });
            beat(c, "k2", u >= 0.9, () => { c.play("tool-jam", 0.8); c.push(-70, 0, 0.2); c.quake(0.8); c.dust(0.78, 0, 1, 0xcfc4b0); c.dust(0.69, 0, 1, 0xcfc4b0); c.chip(0.8, 0, 4, PALE, { size: 4 }); });
          },
        },
      },
    ],
    last: {
      do: "rub", text: "Наточите топор", tool: "stone", on: "head", path: GRIND, times: 2, x: -0.012,
      show(u, c) {
        if (ends(c, u)) return;
        // So many lengths he has gone. Once he can do it in his sleep one of them is enough, and takes all of it at once.
        const far = u * this.times, once = this.times < 1.5, one = span(far, 0, 1), two = once ? one : span(far, 1, 2), glint = c.own("_glint"), spray = [0, 1, 2].map((n) => c.own("_spray" + n));
        c.go(c.own("_dull"), one, ALONG); gone(c, "_dull", one >= 1);
        c.go(c.own("_rough"), two, once ? ALONG : BACK); gone(c, "_rough", two >= 1);
        for (const g of spray) c.grow(g, 0);
        c.grow(glint, 0);
        if (!c.live) return;
        // The way it flies is the way the stone goes, a little down to him.
        const [a, b] = c.tool || GRIND[0], way = Math.sign(a - (c.was ?? a)) || 1, n = (c.n = ((c.n || 0) + 1) % 3), g = spray[n], mine = (c.turn = (c.turn || 0) + 1);
        c.was = a;
        if (u < 1) { gone(c, "_spray" + n, false); c.grow(g, 0.8 + 0.7 * Math.random()); c.slide(g, a - HEART[0] + way * 0.05, b - HEART[1] + 0.01); c.spin(g, (way > 0 ? 0.55 : P - 0.55) + (Math.random() - 0.5) * 0.3); c.sparks(a + way * 0.06, b + 0.02, 2); c.wait(0.05, () => { if (c.turn === mine) c.grow(g, 0); }); }
        else { gone(c, "_glint", false); c.play("tool-ring"); c.move(0.34, (v) => { const [p, q] = edgeOf(0.04 + 0.92 * v, 0); c.slide(glint, p - HEART[0], q - HEART[1]); c.grow(glint, 1.25 * sin(P * min(1, v * 1.02)) ** 0.6); c.spin(glint, v * 0.9); }, () => c.grow(glint, 0)); }
      },
    },
  },

  // ---------------------------------------------------------------- a handle with a slot, and the stone sickle that is pulled through it
  pick: {
    where: "hand", scale: 425, at: [-10, -14], show: "roll", held: true, left: "log",
    parts: [
      {
        id: "haft", name: "Рукоять", at: [-80, 143, -1.5], from: [-0.06, 0], sound: "wood", act: "rest",
        draw: PICK.haft,
      },
      {
        id: "stone", name: "Остриё", at: [236, 46, 40], from: [-0.04, -0.17], sound: "steel", act: "slip",
        draw(o) { star(o, "_up", ...horn(-1), 0.03, 0.9); star(o, "_low", ...horn(1), 0.03, 0.9); PICK.stone(o); },
      },
    ],
    last: {
      do: "pull", text: "Протяните остриё", tool: "hand", sound: "tool-grind", on: "stone", from: arcAt(REACH + OPEN + 0.02), to: arcAt(REACH),
      show(u, c) {
        if (ends(c, u)) return;
        const sickle = c.own("sickle"), peg = c.part("haft").own("peg"), up = (h, w = 0) => { c.slide(peg, 0, 0, -h); c.spin(peg, w, "down"); };
        c.spin(sickle, OPEN * (1 - u));
        for (const n of ["_up", "_low"]) c.grow(c.own(n), 0);
        // The peg rides on the stone that slides by underneath, until the hole of the one lies under the hole of the other.
        if (u < 1) up(0.05 + 0.007 * abs(sin(u * 31)), 0.13 * sin(u * 22)); else up(0);
        if (!c.live) return;
        if (u < 1) {
          const n = floor(u * 22);
          if (n > (c.n ?? 0)) { c.dust(0.713, n % 2 ? 0.075 : -0.075, 1, 0xc9c4b8); c.chip(0.7 + 0.03 * Math.random(), 0.07, 2, n % 3 ? 0xe0b27a : 0x8d9aa2, { far: 0.3, size: 4 }); }
          c.n = n;
          return;
        }
        c.n = 0;
        // It jams, everything jumps, and the peg falls in.
        c.play("tool-jam"); c.quake(1); c.push(-30, 130, 0.35); c.dust(0.713, 0.08, 2, 0xc9c4b8); c.dust(0.713, -0.08, 1, 0xc9c4b8); c.chip(0.713, 0.075, 5, 0xe0b27a);
        c.move(0.24, (v) => c.spin(sickle, 0.07 * exp(-v * 4) * sin(v * 9)), () => c.spin(sickle, 0));
        up(0.05);
        c.move(0.11, (v) => up(0.05 + 0.05 * out(v), 0.1 * (1 - v)), () => c.move(0.1, (v) => up(0.1 * (1 - hard(v))), () => {
          up(0); c.play("tool-peg"); c.quake(0.7); c.push(0, 46, -0.15); c.sparks(0.72, 0, 9, 0xffe6b0); c.dust(0.72, 0.01, 1, PALE);
          flash(c, "_up", 0.24); c.wait(0.05, () => flash(c, "_low", 0.26));
        }));
      },
    },
  },

  // ---------------------------------------------------------------- a crooked branch, a stone point with its rope, and one long press
  spear: {
    where: "hand", scale: 440, at: [0, -26], show: "roll", held: { from: 0.12, to: 0.52, more: 0.72 }, left: "log",
    parts: [
      {
        id: "shaft", name: "Древко", at: [-104, 142, 0], from: [-0.06, -0.03], sound: "wood", act: "settle",
        draw(o) {
          SPEAR.shaft(o, 0);
          stump(o, 0.2, 0, -1, 0.0186); stump(o, 0.405, 0, 1, 0.0178);
          BARKS.forEach((b, i) => bark(o.own("_bark" + i), SHAFT, ...b));
        },
      },
      {
        id: "tip", name: "Остриё", at: [220, 98, -16], from: [0.14, 0.074], sound: "steel", act: "tap",
        draw(o) {
          star(o, "_glint", 0.88, 0, 0.03, 0.9);
          SPEAR.tip(o, 0);
        },
      },
    ],
    last: {
      do: "hold", text: "Выпрямите копьё", tool: "hand", sound: "tool-creak", on: "shaft", at: [0.26, -0.066], sec: 0.8,
      show(u, c) {
        if (ends(c, u)) return;
        crook(c, u < 1 ? strain(u) + 0.02 * u * sin(u * 190) * (u > 0.62 ? 1 : 0.3) : 0, u < 1 ? LOOSE : undefined, u < 1 ? 1 : 0);
        // What has once come off stays off, even if he lets go.
        if (c.live) c.most = max(c.most || 0, u);
        BARKS.forEach((_, i) => { const at = [1, 0.34, 1, 0.64, 1][i]; gone(c, "_bark" + i, u >= at || c.most >= at); });
        c.grow(c.part("tip").own("_glint"), 0);
        for (const [n, at, a] of [[1, 0.34, 0.28], [2, 0.64, 0.47]]) beat(c, "crack" + n, u >= at, () => { c.play("tool-crack", 0.8); c.quake(0.5); c.chip(a, -0.05, 9, 0x5a3b26, { far: 0.5, long: 2.8 }); c.dust(a, -0.05, 1, 0xb59a78); });
        if (!c.live || u < 1) return;
        // Straight as an arrow: the rest of the bark flies off, it hums, and turn after turn the rope draws tight.
        c.play("tool-snap"); c.quake(1); c.push(0, 120, 0.2);
        for (const a of [0.16, 0.26, 0.38, 0.48]) c.chip(a, 0, 6, 0x5a3b26, { far: 0.75, long: 3 });
        c.dust(0.2, 0, 1, 0xb59a78); c.dust(0.42, 0, 1, 0xb59a78);
        const tight = (i, t) => 1 - span(t, 0.1 + (4 - i) * 0.055, 0.16 + (4 - i) * 0.055);
        crook(c, 0.12, LOOSE, 1);
        c.move(0.5, (v) => { const t = v * 0.5; crook(c, 0.13 * exp(-v * 4.5) * cos(v * 34), LOOSE.map((_, i) => tight(i, t)), 1 - out(span(t, 0.08, 0.3))); LOOSE.forEach((_, i) => { if (t > 0.15 + (4 - i) * 0.055) beat(c, "tight" + i, true, () => { c.play("tool-zip", 0.8, 1 - i / 5); c.push(-14, 0, 0); }); }); }, () => { crook(c, 0); LOOSE.forEach((_, i) => { c["tight" + i] = false; }); });
        c.wait(0.36, () => { c.play("tool-ring", 0.5); flash(c, "_glint", 0.28, 1.3, c.part("tip")); });
      },
    },
  },
};
