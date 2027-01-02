// The weapons, cut into the parts he puts them together from. On the table he pulls these parts into place one by one, and what
// he carries afterwards is the same drawing in one piece: item() in models.js takes it from here. All of them are toys of our
// own, simple shapes with a friendly name, and nothing about them is a real one.
// As everywhere the muzzle looks along +y and the grip along +z, x goes across. So a side view is drawn like on paper: [along
// the barrel, down to the grip].
import * as T from "three";
import { Kit, stones } from "./models.js";
import { PARTS } from "./table.js";
import { KITS } from "./kits.js";
import { brushes, remains } from "./brushes.js";
import { FABRIC } from "./fabric.js";
import { read } from "./gunmods.js";
import { INSTEAD, extra } from "./gunextras.js";

const P = Math.PI, { sin, cos, max, min, abs, hypot, sign } = Math;
const STEEL = 0x434e55, PALE = 0x7e8d95, BRIGHT = 0xb9c5ca, DARK = 0x161b1e, BLACK = 0x2a2f33, BRASS = 0xcf9a45, RED = 0xb83a2c, WALNUT = 0x7d5a3c, OAK = 0x8a6240, BEECH = 0xa27850, RAW = 0xb58a5a, TAPE = 0x2f6fb0, GREEN = 0x4f6339, ROPE = 0xeadfc4;

// ---------- shapes ----------
const area = (l) => l.reduce((a, [x, y], i) => a + x * l[(i + 1) % l.length][1] - l[(i + 1) % l.length][0] * y, 0) / 2;
// Corner points, the third number says how round a corner is.
function round(pts) {
  return pts.flatMap((p, i) => {
    const r = p[2] || 0, a = pts[(i || pts.length) - 1], b = pts[(i + 1) % pts.length];
    if (!r) return [[p[0], p[1]]];
    const to = (q) => { const l = hypot(q[0] - p[0], q[1] - p[1]), d = min(r, l * 0.48) / l; return [p[0] + (q[0] - p[0]) * d, p[1] + (q[1] - p[1]) * d]; }, A = to(a), B = to(b), n = r > 0.03 ? 5 : 3;
    return Array.from({ length: n + 1 }, (_, j) => { const u = j / n, v = 1 - u; return [v * v * A[0] + 2 * u * v * p[0] + u * u * B[0], v * v * A[1] + 2 * u * v * p[1] + u * u * B[1]]; });
  });
}
// A side view cut out of something as thick as wanted. Its edges are broken all around, in as many steps as asked for: only an
// edge that catches the light makes steel out of a grey face.
// fine: its two faces are laid out in pieces no larger than that, so that something can be painted on them.
function carve(outer, holes, thick, bevel, steps, fine) {
  const pos = [], nor = [], half = thick / 2, b = min(bevel, half * 0.95), tri = (v) => {
    const [p, q, r] = v.map((o) => o[0]), u = q.map((c, i) => c - p[i]), w = r.map((c, i) => c - p[i]), c = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
    const n = v.reduce((a, [, m]) => a + m[0] * c[0] + m[1] * c[1] + m[2] * c[2], 0);
    for (const o of n < 0 ? [v[0], v[2], v[1]] : v) { pos.push(...o[0]); nor.push(...o[1]); }
  }, inner = [];
  for (const [n, l] of [outer, ...holes].entries()) {
    const loop = area(l) > 0 === !n ? l : [...l].reverse(), N = loop.length, edge = loop.map((p, i) => { const q = loop[(i + 1) % N], l = hypot(q[0] - p[0], q[1] - p[1]) || 1; return [(q[1] - p[1]) / l, (p[0] - q[0]) / l]; });
    const corner = loop.map((p, i) => { const a = edge[(i || N) - 1], c = edge[i], d = a[0] * c[0] + a[1] * c[1], k = 1 / max(0.35, 1 + d); return { soft: d > 0.72, mid: [(a[0] + c[0]) * k, (a[1] + c[1]) * k] }; });
    const at = (i, inset, h) => [h, loop[i][0] - corner[i].mid[0] * inset, loop[i][1] - corner[i].mid[1] * inset];
    const out = (i, e, up, side) => { const m = corner[i].soft ? corner[i].mid : edge[e], l = hypot(...m) || 1, c = cos(up); return [side * sin(up), (m[0] / l) * c, (m[1] / l) * c]; };
    for (let i = 0; i < N; i++) {
      const j = (i + 1) % N, face = (r0, r1) => { const [a, c, d, e] = [[i, r0], [j, r0], [j, r1], [i, r1]].map(([v, r]) => [at(v, r.inset, r.h), out(v, i, r.up, r.side)]); tri([a, c, d]); tri([a, d, e]); };
      const ring = (s, side) => { const up = ((s / steps) * P) / 2; return { inset: b * (1 - cos(up)), h: side * (half - b + b * sin(up)), up, side }; };
      face(ring(0, 1), ring(0, -1));
      for (const side of [-1, 1]) for (let s = 0; s < steps; s++) face(ring(s, side), ring(s + 1, side));
    }
    inner.push(loop.map((_, i) => at(i, b, 0).slice(1)));
  }
  if (fine) {
    // From corner to corner along the paper: in between only straight sides run through, and always two of them hold a piece of the face.
    const sides = inner.flatMap((l) => l.map((p, i) => { const q = l[(i + 1) % l.length]; return p[0] < q[0] ? [p, q] : [q, p]; })), cuts = [...new Set(inner.flat().map((p) => p[0].toFixed(5)))].map(Number).sort((a, b) => a - b), at = ([p, q], a) => p[1] + ((q[1] - p[1]) * (a - p[0])) / (q[0] - p[0] || 1);
    for (let i = 1; i < cuts.length; i++) {
      const [a, c] = [cuts[i - 1], cuts[i]], m = (a + c) / 2, run = c - a < 1e-5 ? [] : sides.filter(([p, q]) => p[0] < m && q[0] > m).sort((p, q) => at(p, m) - at(q, m)), n = Math.ceil((c - a) / fine);
      for (let k = 0; k + 1 < run.length; k += 2) { const w = max(1, Math.ceil(max(at(run[k + 1], a) - at(run[k], a), at(run[k + 1], c) - at(run[k], c)) / fine)), spot = (u, v) => { const y = a + ((c - a) * u) / n, lo = at(run[k], y), hi = at(run[k + 1], y); return [y, lo + ((hi - lo) * v) / w]; }; for (let u = 0; u < n; u++) for (let v = 0; v < w; v++) { const [p, q, r, t] = [spot(u, v), spot(u + 1, v), spot(u + 1, v + 1), spot(u, v + 1)]; for (const side of [-1, 1]) for (const f of [[p, q, r], [p, r, t]]) tri(f.map((o) => [[side * half, ...o], [side, 0, 0]])); } }
    }
    return shape(pos, nor);
  }
  const all = inner.flat(), v2 = (l) => l.map((p) => new T.Vector2(...p));
  for (const f of T.ShapeUtils.triangulateShape(v2(inner[0]), inner.slice(1).map(v2))) for (const side of [-1, 1]) tri(f.map((i) => [[side * half, ...all[i]], [side, 0, 0]]));
  return shape(pos, nor);
}
// The grain of wood runs along the barrel, and a piece is as large on the picture as it is long.
function shape(pos, nor, idx) {
  const g = new T.BufferGeometry(), n = pos.length / 3, uv = new Float32Array(n * 2), lo = [1e9, 1e9], hi = [-1e9, -1e9];
  for (let i = 0; i < n; i++) for (const c of [0, 1]) { const v = pos[i * 3 + 1 + c]; lo[c] = min(lo[c], v); hi[c] = max(hi[c], v); }
  const l = max(hi[0] - lo[0], hi[1] - lo[1], 0.2), off = (1 - (hi[1] - lo[1]) / l) * (abs(lo[0] * 7.3 + hi[1] * 3.1) % 1);
  for (let i = 0; i < n; i++) uv.set([(pos[i * 3 + 2] - lo[1]) / l + off, (pos[i * 3 + 1] - lo[0]) / l], i * 2);
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new T.Float32BufferAttribute(nor, 3));
  g.setAttribute("uv", new T.BufferAttribute(uv, 2));
  if (idx) g.setIndex(idx);
  return g;
}
// Something turned on a lathe: [how thick, how far along], round the barrel.
const turned = (pts, seg) => new T.LatheGeometry(pts.map(([r, a]) => new T.Vector2(max(r, 1e-4), a)), seg);
// Wire along a line of points, for springs and strings.
function wire(points, r, seg = 6) {
  const pos = [], nor = [], idx = [], n = points.length, d = new T.Vector3(), a = new T.Vector3(), b = new T.Vector3(), v = points.map((p) => new T.Vector3(...p));
  for (let i = 0; i < n; i++) {
    d.subVectors(v[min(n - 1, i + 1)], v[max(0, i - 1)]).normalize();
    a.set(0, 1, 0);
    if (abs(d.y) > 0.9) a.set(1, 0, 0);
    a.cross(d).normalize();
    b.crossVectors(d, a);
    for (let j = 0; j < seg; j++) { const w = (j / seg) * 2 * P, c = cos(w), s = sin(w), m = [a.x * c + b.x * s, a.y * c + b.y * s, a.z * c + b.z * s]; pos.push(v[i].x + m[0] * r, v[i].y + m[1] * r, v[i].z + m[2] * r); nor.push(...m); }
    if (i) for (let j = 0; j < seg; j++) { const p = (i - 1) * seg + j, q = (i - 1) * seg + ((j + 1) % seg); idx.push(p, q, p + seg, q, q + seg, p + seg); }
  }
  return shape(pos, nor, idx);
}
export { wire };

// ---------- the tools of the drawings ----------
const tint = new T.Color(), pale = new T.Color();
// k: the Kit it goes into. Everything a part is made of comes from these few. top: what is drawn is not seen from the side but
// from above, as the crossbow lies: then x says how deep below the paper something is.
// bent: turned around a point of the belly view, for the two halves of the bow.
function tools(k, own, top, bent) {
  // worn: how bright the edges are rubbed, fade: how much darker it is below than above. Both are painted on, so a part looks
  // like metal wherever it is seen, without a mirror around it. ink(colour, along, down, x, i): whatever else is painted on it.
  // hue: how much brighter every corner is than that, three numbers for each: grain, dirt, a dull place. fine: so many times finer than
  // usual the threads of a cloth are.
  const put = (kind, geo, hex, { worn = 0.6, fade = 0.3, hue, ink, fine = 1 } = {}) => {
    const wood = kind === "wood", drawn = wood || ["canvas", "bark", "rock"].includes(kind);
    if (top) geo.rotateY(-P / 2);
    if (bent) geo.translate(0, -bent.at[0], 0).rotateZ(bent.by).translate(0, bent.at[0], 0);
    k.add(kind, geo.index ? geo.toNonIndexed() : geo, hex);
    const g = k.parts[drawn ? "atlas" : kind].at(-1), { position: p, normal: n, color: c } = g.attributes;
    let lo = 1e9, hi = -1e9;
    for (let i = 0; i < p.count; i++) { lo = min(lo, p.getZ(i)); hi = max(hi, p.getZ(i)); }
    // Woven, knitted, tanned: the picture lies on the paper like the thing itself does.
    if (FABRIC[kind]) { const m = FABRIC[kind] * fine, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) { const up = abs(n.getX(i)) > 0.45; uv.setXY(i, p.getY(i) * m + (up ? 0 : p.getX(i) * m * (abs(n.getY(i)) > 0.7 ? 1 : 0)), p.getZ(i) * m + (up ? 0 : p.getX(i) * m * (abs(n.getY(i)) > 0.7 ? 0 : 1))); } }
    pale.setHex(wood ? 0xffd2a0 : FABRIC[kind] ? 0xffffff : 0xdfe8ec);
    for (let i = 0; i < p.count; i++) {
      const x = abs(top ? n.getZ(i) : n.getX(i)), edge = worn * max(0, 1 - abs(x - 0.7) / 0.32), low = 1 + fade * (0.5 - (p.getZ(i) - lo) / (hi - lo || 1));
      tint.fromBufferAttribute(c, i).lerp(pale, edge * (wood ? 0.3 : FABRIC[kind] ? 0.12 : 0.45)).multiplyScalar(low * (x < 0.2 ? 0.9 : 1));
      ink?.(tint, p.getY(i), p.getZ(i), p.getX(i), i);
      if (hue) c.setXYZ(i, tint.r * hue[i * 3], tint.g * hue[i * 3 + 1], tint.b * hue[i * 3 + 2]); else c.setXYZ(i, tint.r, tint.g, tint.b);
    }
    return t;
  };
  const t = {
    // A side view, thick: across, x: how far it lies to one side, hole: side views of what is cut out of it, fine: see carve().
    slab: (kind, hex, pts, thick, { x = 0, bevel = 0.006, steps = 2, hole = [], fine, ...more } = {}) => put(kind, carve(round(pts), hole.map(round), thick, bevel, steps, fine).translate(x, 0, 0), hex, more),
    // A tube or a stick along the barrel, from one place to the other. r2: thinner or thicker at its end.
    rod: (kind, hex, from, to, z, r, { x = 0, r2 = r, seg = 14, edge = min(0.006, r * 0.3) } = {}) => put(kind, turned([[0, from], [r - edge, from], [r, from + edge], [r2, to - edge], [r2 - edge, to], [0, to]], seg).translate(x, 0, z), hex, { worn: 0.1, fade: 0.1 }),
    // The same with a shape of its own: [how thick, how far along].
    lathe: (kind, hex, pts, z, { x = 0, seg = 16 } = {}) => put(kind, turned(pts, seg).translate(x, 0, z), hex, { worn: 0.1, fade: 0.1 }),
    // The dark end of a barrel.
    bore: (y, z, r, x = 0) => put("shiny", new T.CircleGeometry(r, 12).rotateX(-P / 2).translate(x, y + 0.0008, z), DARK, { worn: 0, fade: 0 }),
    // A round thing across: a pin, a button, the head of a screw with its slot. Seen on both sides.
    pin: (kind, hex, y, z, r, thick, { x = 0, seg = 12 } = {}) => put(kind, turned([[0, -thick / 2], [r - 0.003, -thick / 2], [r, -thick / 2 + 0.003], [r, thick / 2 - 0.003], [r - 0.003, thick / 2], [0, thick / 2]], seg).rotateZ(-P / 2).translate(x, y, z), hex, { worn: 0.5, fade: 0 }),
    screw: (y, z, r, thick, hex = BRASS, turn = 0.6) => { t.pin("shiny", hex, y, z, r, thick); return t.mark(DARK, [[-0.72, -0.14], [0.72, -0.14], [0.72, 0.14], [-0.72, 0.14]].map(([a, b]) => [y + r * (a * cos(turn) - b * sin(turn)), z + r * (a * sin(turn) + b * cos(turn))]), thick); },
    // A flat mark on both faces of something that is so thick.
    mark: (hex, pts, thick, { kind = "shiny", x = 0, both = true } = {}) => { const s = new T.ShapeGeometry(new T.Shape(round(pts).map((p) => new T.Vector2(...p)))), h = thick / 2 + 0.0008; for (const side of both ? [-1, 1] : [-1]) { const g = s.clone(), p = g.attributes.position, n = g.attributes.normal; for (let i = 0; i < p.count; i++) { p.setXYZ(i, side * h + x, p.getX(i), p.getY(i)); n.setXYZ(i, side, 0, 0); } if (side < 0) { const q = g.index.array; for (let i = 0; i < q.length; i += 3) [q[i], q[i + 1]] = [q[i + 1], q[i]]; } put(kind, g, hex, { worn: 0, fade: 0 }); } s.dispose(); return t; },
    // A line of a certain width as such a mark.
    line: (hex, [a, b], [c, d], w, thick, more) => { const l = hypot(c - a, d - b), x = (-(d - b) / l) * w * 0.5, y = ((c - a) / l) * w * 0.5; return t.mark(hex, [[a + x, b + y], [c + x, d + y], [c - x, d - y], [a - x, b - y]], thick, more); },
    // Steel wire wound around something.
    coil: (hex, from, to, z, R, r, turns, { x = 0 } = {}) => { const n = turns * 11, l = to - from; return put("shiny", wire(Array.from({ length: n + 1 }, (_, i) => { const u = i / n, a = u * turns * 2 * P, flat = max(0, min(1, (u - 0.06) / 0.88)); return [x + cos(a) * R, from + r + flat * (l - 2 * r), z + sin(a) * R]; }), r), hex, { worn: 0, fade: 0.25 }); },
    wire: (kind, hex, pts, r, seg) => put(kind, wire(pts, r, seg), hex, { worn: 0, fade: 0 }),
    // Cloth that has its colours in a picture of its own: pieces of what he wears, see kits/outfit.js.
    garb(pos, nor, at) { const g = new T.BufferGeometry(); for (const [name, l, n] of [["position", pos, 3], ["normal", nor, 3], ["uv", at, 2], ["color", new Float32Array(pos.length).fill(1), 3]]) g.setAttribute(name, new T.Float32BufferAttribute(l, n)); (k.parts.garb ??= []).push(g); return t; },
    ball: (kind, hex, y, z, r, { x = 0, flat = 1 } = {}) => put(kind, new T.SphereGeometry(r, 12, 9).scale(flat, 1, 1).translate(x, y, z), hex, { worn: 0, fade: 0.2 }),
    // Something that moves by itself: at: the point it turns around or grows from, [along, down, across].
    own,
    top: () => tools(k, own, true, bent),
  };
  // Cloth, bowls, stones, rope: for everything that is no weapon.
  return Object.assign(t, brushes({ put, shape, round, wire, area, turned, stones: () => stones, self: () => t }));
}

// The string of the crossbow from tip to tip: how far it is drawn, from 0 to 1. The tips give way with it.
export const TIP = [0.388, 0.314], ROOT = [0.452, 0], BEND = 0.21, NOCK = 0.17;
export function cord(drawn, bow = drawn) {
  const a = BEND * bow, u = TIP[0] - ROOT[0], y = ROOT[0] + u * cos(a) - TIP[1] * sin(a), b = TIP[1] * cos(a) + u * sin(a), mid = TIP[0] + (NOCK - TIP[0]) * drawn, n = 12;
  return Array.from({ length: n + 1 }, (_, i) => { const v = (i / n) * 2 - 1, w = abs(v); return [-v * b, mid + (y - mid) * (drawn > 0.02 ? w ** 1.06 : w), -0.033]; });
}

// ---------- the parts ----------
// from: where a part comes in from, before it glides into its place. act: what it does as soon as it is in, see tabletop.js.
// sound: what it is made of. lie: how it lies on the cloth before that: "flat" on its round face, "belly" as in the hand.
const ring = (y, z, r, w = 0.36) => Array.from({ length: 12 }, (_, i) => [y + cos((i / 6) * P) * r, z + sin((i / 6) * P) * r, r * w]);
const box = (a, b, c, d, r = 0) => [[a, b, r], [c, b, r], [c, d, r], [a, d, r]];

const GUNS = {
  // ---------------------------------------------------------------- a stick, a tube, some tape and a bolt
  zipgun: {
    wood: {
      sound: "wood", from: [0, 0.05],
      draw(o) {
        o.slab("wood", RAW, [[-0.05, 0.004, 0.01], [0.38, 0.004, 0.01], [0.392, 0.04, 0.02], [0.35, 0.07, 0.02], [0.09, 0.084, 0.04], [0.05, 0.12, 0.05], [0.034, 0.262, 0.026], [-0.088, 0.25, 0.026], [-0.066, 0.13, 0.05], [-0.056, 0.05, 0.02]], 0.072, { bevel: 0.014, steps: 3 });
        o.wire("shiny", 0x9aa5aa, [[0, 0.1, 0.06], [0, 0.112, 0.1], [0, 0.103, 0.135], [0, 0.092, 0.15]], 0.0065, 6).pin("shiny", 0x9aa5aa, 0.02, 0.2, 0.011, 0.08);
      },
    },
    tube: {
      sound: "steel", from: [0.09, -0.03],
      draw(o) { o.rod("shiny", 0x9a7a62, -0.03, 0.6, -0.03, 0.034).rod("shiny", 0x6b767d, -0.045, 0.085, -0.03, 0.05).rod("shiny", 0x6b767d, 0.53, 0.605, -0.03, 0.044).bore(0.605, -0.03, 0.026); for (const y of [0.0, 0.028, 0.056]) o.lathe("shiny", STEEL, [[0.0505, y], [0.053, y + 0.003], [0.053, y + 0.009], [0.0505, y + 0.012]], -0.03); },
    },
    tape: {
      sound: "tape", act: "wind", from: [0, -0.02], lie: "flat",
      draw(o) {
        for (const [a, b] of [[0.13, 0.19], [0.31, 0.375]]) { const q = o.own("band" + a, [(a + b) / 2, 0.075, 0]); q.slab("shiny", TAPE, [[a, -0.071, 0.012], [b, -0.071, 0.012], [b, b > 0.3 ? 0.076 : 0.086, 0.012], [a, b > 0.3 ? 0.08 : 0.088, 0.012]], 0.092, { bevel: 0.018, steps: 3, worn: 0.2 }); for (const c of [0.3, 0.62]) q.line(0x255a90, [a + (b - a) * c, -0.06], [a + (b - a) * c - 0.004, 0.07], 0.003, 0.092); }
        const r = o.own("_roll", [0.25, 0, 0]);
        r.slab("shiny", TAPE, ring(0.25, 0, 0.075), 0.05, { hole: [ring(0.25, 0, 0.05)], bevel: 0.004, worn: 0.2 }).slab("plain", 0xc8a873, ring(0.25, 0, 0.0505), 0.054, { hole: [ring(0.25, 0, 0.043)], bevel: 0.002 });
        for (const a of [0.056, 0.063, 0.069]) r.slab("shiny", 0x255a90, ring(0.25, 0, a + 0.0012), 0.0512, { hole: [ring(0.25, 0, a)], bevel: 0.0004, steps: 1, worn: 0 });
      },
    },
    bolt: {
      sound: "steel", act: "screw", from: [-0.12, 0],
      draw(o) { o.rod("shiny", BRIGHT, -0.15, -0.03, -0.03, 0.0125, { seg: 10 }).lathe("shiny", 0xa8b4b9, [[0, -0.178], [0.036, -0.178], [0.041, -0.173], [0.041, -0.158], [0.036, -0.153], [0, -0.153]], -0.03, { seg: 6 }); for (let i = 0; i < 6; i++) o.lathe("shiny", PALE, [[0.012, -0.12 + i * 0.012], [0.0155, -0.116 + i * 0.012], [0.012, -0.112 + i * 0.012]], -0.03, { seg: 10 }); },
    },
  },
  // ---------------------------------------------------------------- small and quick
  pistol: {
    grip: {
      sound: "wood", from: [0, 0.05],
      // The rail on which everything sits, the ring for the finger, the wood under it.
      draw(o) {
        o.slab("shiny", STEEL, [[-0.045, 0.012, 0.008], [0.385, 0.012, 0.006], [0.407, 0.026, 0.012], [0.407, 0.052, 0.012], [0.225, 0.064, 0.03], [-0.05, 0.064, 0.014]], 0.062);
        o.slab("shiny", STEEL, [[0.06, 0.05], [0.226, 0.05], [0.22, 0.116, 0.04], [0.1, 0.13, 0.04], [0.06, 0.1, 0.01]], 0.026, { hole: [[[0.086, 0.064, 0.008], [0.204, 0.064, 0.008], [0.2, 0.103, 0.028], [0.11, 0.113, 0.028], [0.086, 0.094, 0.01]]] });
        o.slab("shiny", BRIGHT, [[0.13, 0.056], [0.154, 0.056], [0.144, 0.08, 0.02], [0.156, 0.106, 0.005], [0.137, 0.102, 0.01], [0.126, 0.078, 0.02]], 0.017);
        o.slab("wood", WALNUT, [[0.0, 0.048, 0.01], [0.088, 0.048, 0.01], [0.082, 0.09, 0.04], [0.056, 0.15, 0.05], [0.054, 0.243, 0.022], [-0.062, 0.228, 0.022], [-0.042, 0.155, 0.05], [-0.034, 0.1, 0.03], [-0.058, 0.066, 0.02]], 0.082, { bevel: 0.02, steps: 3 });
        for (let i = 0; i < 6; i++) o.line(0x3a2415, [-0.03 - i * 0.003, 0.122 + i * 0.017], [0.052 - i * 0.002, 0.13 + i * 0.017], 0.003, 0.082);
        o.screw(0.018, 0.092, 0.0125, 0.087).pin("shiny", PALE, 0.33, 0.037, 0.0085, 0.066);
      },
    },
    barrel: {
      sound: "steel", from: [0.09, -0.03],
      draw(o) { o.lathe("shiny", PALE, [[0, 0.15], [0.021, 0.15], [0.0205, 0.4], [0.025, 0.403], [0.0265, 0.408], [0.0265, 0.424], [0.023, 0.428], [0, 0.428]], -0.024).slab("shiny", BRIGHT, [[0.055, -0.052, 0.008], [0.155, -0.052, 0.006], [0.165, -0.04, 0.006], [0.165, 0.0, 0.006], [0.075, 0.004, 0.006], [0.055, -0.012, 0.006]], 0.054).bore(0.428, -0.024, 0.0135).line(DARK, [0.075, -0.024], [0.13, -0.024], 0.006, 0.054); },
    },
    spring: {
      sound: "spring", act: "spring", from: [0.12, 0], inside: true,
      draw(o) { o.coil(BRIGHT, 0.17, 0.385, -0.024, 0.0275, 0.0052, 10); },
    },
    slide: {
      sound: "slide", act: "rack", from: [0.1, -0.03], back: 0.085,
      draw(o) {
        o.slab("shiny", STEEL, [[-0.048, -0.03, 0.006], [-0.03, -0.066, 0.012], [0.398, -0.068, 0.012], [0.413, -0.05, 0.012], [0.413, 0.008, 0.01], [0.395, 0.018, 0.008], [-0.048, 0.018, 0.006]], 0.086, { bevel: 0.009 });
        o.slab("shiny", PALE, [[-0.026, -0.07, 0.006], [0.39, -0.072, 0.006], [0.394, -0.054, 0.004], [-0.03, -0.052, 0.004]], 0.07, { bevel: 0.007 });
        // The window, with a piece of the barrel in it.
        o.mark(DARK, box(0.108, -0.05, 0.205, -0.017, 0.006), 0.086).mark(BRIGHT, box(0.122, -0.043, 0.199, -0.026, 0.004), 0.0872);
        for (let i = 0; i < 6; i++) o.line(DARK, [-0.028 + i * 0.0145, -0.042], [-0.034 + i * 0.0145, 0.01], 0.0055, 0.086);
        for (let i = 0; i < 3; i++) o.line(DARK, [0.338 + i * 0.0145, -0.042], [0.332 + i * 0.0145, 0.01], 0.0045, 0.086);
        o.slab("shiny", BLACK, [[0.345, -0.066], [0.36, -0.086, 0.004], [0.374, -0.086, 0.004], [0.38, -0.066]], 0.018, { bevel: 0.003 }).slab("shiny", BLACK, [[-0.022, -0.064], [-0.018, -0.084, 0.004], [0.006, -0.084, 0.004], [0.014, -0.064]], 0.046, { bevel: 0.003 }).pin("plain", 0xf2ead8, 0.367, -0.0785, 0.0042, 0.0195).pin("plain", 0xf2ead8, -0.006, -0.0755, 0.0042, 0.0475);
      },
    },
    latch: {
      sound: "click", act: "turn", from: [0, 0, -0.06], turn: 1.35, pivot: [0.078, 0.038, -0.04],
      // A lever with its pin: it goes in upright and is turned down over the edge.
      draw(o) { o.slab("shiny", 0x9aa7ad, [[0.052, 0.022, 0.014], [0.1, 0.02, 0.016], [0.176, 0.03, 0.008], [0.18, 0.047, 0.008], [0.1, 0.057, 0.016], [0.052, 0.054, 0.014]], 0.016, { x: -0.04, bevel: 0.005 }).pin("shiny", BRIGHT, 0.078, 0.038, 0.011, 0.024, { x: -0.041 }).pin("shiny", PALE, 0.078, 0.038, 0.007, 0.06, { x: -0.018 }); for (let i = 0; i < 4; i++) o.line(DARK, [0.145 + i * 0.0085, 0.031], [0.145 + i * 0.0085, 0.046], 0.0034, 0.016, { x: -0.04 }); o.mark(RED, ring(0.078, 0.038, 0.0055, 0.3), 0.024, { x: -0.041 }); },
    },
    mag: {
      sound: "mag", act: "slam", from: [-0.035, 0.135],
      draw(o) {
        const q = (a, b) => [0.044 - (b - 0.06) * 0.262 + a, b], pts = (l) => l.map(([a, b, r]) => [...q(a, b), r]);
        // Two brass tips look out at the top.
        for (const [a, b] of [[0.004, 0.062], [0.004, 0.079]]) { const [y, z] = q(a, b); o.rod("shiny", BRASS, y - 0.022, y + 0.014, z, 0.0095, { seg: 10 }).lathe("shiny", 0xb0683c, [[0.0088, y + 0.013], [0.0075, y + 0.022], [0.004, y + 0.03], [0, y + 0.032]], z, { seg: 10 }); }
        o.slab("shiny", 0x5d6a72, pts([[-0.027, 0.076, 0.004], [0.027, 0.072, 0.004], [0.027, 0.24], [-0.027, 0.24]]), 0.036);
        for (let i = 0; i < 4; i++) { const [y, z] = q(0.002, 0.112 + i * 0.028); o.mark(DARK, ring(y, z, 0.0068, 0.3), 0.036).mark(BRASS, ring(y, z, 0.0044, 0.3), 0.0372); }
        o.slab("shiny", BLACK, pts([[-0.036, 0.236, 0.006], [0.036, 0.236, 0.006], [0.04, 0.262, 0.009], [-0.036, 0.262, 0.009]]), 0.066, { bevel: 0.007 });
      },
    },
  },
  // ---------------------------------------------------------------- two barrels that break open
  shotgun: {
    stock: {
      sound: "wood", from: [-0.05, 0.04],
      draw(o) {
        o.slab("wood", OAK, [[0.03, -0.036, 0.008], [-0.03, -0.034, 0.02], [-0.11, 0.016, 0.05], [-0.4, 0.056, 0.02], [-0.415, 0.19, 0.018], [-0.18, 0.112, 0.06], [-0.092, 0.1, 0.03], [-0.098, 0.188, 0.018], [-0.03, 0.2, 0.018], [0.004, 0.108, 0.04], [0.05, 0.07, 0.01]], 0.076, { bevel: 0.022, steps: 3 });
        o.slab("plain", 0x2b2320, [[-0.396, 0.052, 0.01], [-0.418, 0.054, 0.01], [-0.434, 0.194, 0.012], [-0.41, 0.196, 0.01]], 0.08, { bevel: 0.012, steps: 3 }).screw(-0.03, 0.052, 0.012, 0.081);
        for (let i = 0; i < 5; i++) o.line(0x3f2817, [-0.082 - i * 0.001, 0.122 + i * 0.013], [-0.016 - i * 0.004, 0.13 + i * 0.013], 0.003, 0.0765);
      },
    },
    body: {
      sound: "steel", from: [0.08, 0],
      // The jaw in front is open: there the barrels hang.
      draw(o) {
        o.slab("shiny", STEEL, [[0.0, -0.046, 0.008], [0.17, -0.052, 0.02], [0.212, -0.036, 0.012], [0.212, 0.022, 0.004], [0.35, 0.026, 0.008], [0.358, 0.054, 0.014], [0.3, 0.07, 0.02], [0.03, 0.078, 0.014], [0.0, 0.06, 0.01]], 0.09, { bevel: 0.009 });
        o.mark(PALE, [[0.018, -0.03, 0.012], [0.165, -0.034, 0.02], [0.19, -0.018, 0.012], [0.19, 0.03, 0.02], [0.03, 0.056, 0.014]], 0.09).line(STEEL, [0.04, 0.034], [0.09, -0.01], 0.005, 0.0912).line(STEEL, [0.09, -0.01], [0.165, 0.006], 0.005, 0.0912).screw(0.036, 0.0, 0.011, 0.096, BRIGHT, 1.1).screw(0.172, 0.018, 0.011, 0.096, BRIGHT, 0.2);
        o.slab("shiny", STEEL, [[0.02, 0.066], [0.16, 0.066], [0.154, 0.122, 0.036], [0.062, 0.134, 0.036], [0.02, 0.1, 0.01]], 0.024, { hole: [[[0.042, 0.078, 0.008], [0.14, 0.078, 0.008], [0.136, 0.108, 0.024], [0.07, 0.119, 0.024], [0.042, 0.096, 0.01]]] });
        for (const y of [0.074, 0.106]) o.slab("shiny", BRASS, [[y, 0.07], [y + 0.014, 0.07], [y + 0.006, 0.09, 0.01], [y + 0.014, 0.112, 0.004], [y, 0.106, 0.008], [y - 0.004, 0.088, 0.01]], 0.013, { bevel: 0.003 });
        o.slab("shiny", 0x8d9aa1, [[0.0, -0.044], [-0.014, -0.078, 0.008], [0.004, -0.086, 0.006], [0.028, -0.06, 0.012], [0.04, -0.044]], 0.03, { bevel: 0.005 }).pin("shiny", BRIGHT, 0.316, 0.043, 0.0165, 0.1);
      },
    },
    spring: {
      sound: "spring", act: "spring", from: [0.1, -0.04],
      draw(o) { o.coil(BRIGHT, 0.222, 0.345, 0.002, 0.021, 0.0052, 7).lathe("shiny", PALE, [[0, 0.214], [0.0245, 0.214], [0.0265, 0.217], [0.0265, 0.224], [0.0245, 0.226], [0, 0.226]], 0.002); },
    },
    barrels: {
      sound: "steel", act: "drop", from: [0.08, -0.05], swings: true,
      draw(o) {
        for (const x of [-0.026, 0.026]) o.lathe("shiny", PALE, [[0, 0.214], [0.028, 0.214], [0.0285, 0.3], [0.0245, 0.345], [0.0235, 0.868], [0.027, 0.872], [0.027, 0.888], [0.024, 0.892], [0, 0.892]], -0.014, { x }).bore(0.892, -0.014, 0.017, x);
        o.slab("shiny", STEEL, [[0.226, 0.0], [0.36, 0.0], [0.35, 0.02, 0.008], [0.3, 0.034, 0.012], [0.24, 0.03, 0.01]], 0.036).slab("shiny", STEEL, [[0.216, -0.046, 0.004], [0.88, -0.044, 0.004], [0.88, -0.034], [0.216, -0.03]], 0.016, { bevel: 0.003 }).ball("shiny", BRASS, 0.872, -0.048, 0.0085);
        for (const y of [0.62, 0.66]) o.lathe("shiny", STEEL, [[0.0238, y], [0.0262, y + 0.003], [0.0262, y + 0.013], [0.0238, y + 0.016]], -0.014, { x: -0.026 }).lathe("shiny", STEEL, [[0.0238, y], [0.0262, y + 0.003], [0.0262, y + 0.013], [0.0238, y + 0.016]], -0.014, { x: 0.026 });
      },
    },
    fore: {
      sound: "wood", act: "settle", from: [0.05, 0.09], swings: true,
      draw(o) { o.slab("wood", BEECH, [[0.366, 0.004, 0.006], [0.6, -0.002, 0.01], [0.622, 0.014, 0.014], [0.6, 0.05, 0.04], [0.46, 0.074, 0.05], [0.376, 0.07, 0.016]], 0.088, { bevel: 0.022, steps: 3 }); for (let i = 0; i < 6; i++) o.line(0x4a3019, [0.41 + i * 0.026, 0.018], [0.396 + i * 0.026, 0.056], 0.0032, 0.0885); o.slab("shiny", BRASS, box(0.596, -0.001, 0.61, 0.036, 0.005), 0.06, { bevel: 0.004 }); },
    },
    shells: {
      sound: "shells", act: "slip", from: [-0.12, 0], swings: true, lie: "belly",
      draw(o) { for (const x of [-0.026, 0.026]) o.rod("plain", 0xb8322a, 0.222, 0.335, -0.014, 0.0215, { x, seg: 14 }).lathe("shiny", BRASS, [[0, 0.198], [0.0255, 0.198], [0.027, 0.201], [0.027, 0.207], [0.0222, 0.21], [0.0222, 0.246], [0.0216, 0.248]], -0.014, { x, seg: 14 }).lathe("plain", 0x8a221c, [[0.0205, 0.3345], [0.013, 0.331], [0, 0.331]], -0.014, { x, seg: 12 }); },
    },
  },
  // ---------------------------------------------------------------- the long one
  rifle: {
    stock: {
      sound: "wood", from: [0, 0.05],
      draw(o) {
        o.slab("wood", OAK, [[-0.405, 0.052, 0.02], [-0.13, 0.0, 0.06], [-0.05, 0.02, 0.03], [0.0, 0.03, 0.01], [0.585, 0.014, 0.008], [0.612, 0.03, 0.016], [0.59, 0.058, 0.03], [0.3, 0.082, 0.05], [0.03, 0.09, 0.03], [-0.004, 0.196, 0.018], [-0.074, 0.184, 0.018], [-0.066, 0.1, 0.03], [-0.16, 0.104, 0.05], [-0.415, 0.176, 0.02]], 0.074, { bevel: 0.021, steps: 3 });
        o.slab("plain", 0x2b2320, [[-0.4, 0.049, 0.01], [-0.424, 0.053, 0.01], [-0.436, 0.184, 0.012], [-0.41, 0.184, 0.01]], 0.078, { bevel: 0.012, steps: 3 });
        // Where trigger and magazine go in.
        o.mark(0x2a1a10, box(0.03, 0.03, 0.15, 0.08, 0.008), 0.0745).slab("shiny", STEEL, [[0.545, 0.004, 0.005], [0.57, 0.004, 0.005], [0.57, 0.068, 0.008], [0.545, 0.071, 0.008]], 0.08, { bevel: 0.008 });
        for (let i = 0; i < 8; i++) o.line(0x3f2817, [0.34 + i * 0.022, 0.036], [0.33 + i * 0.022, 0.06], 0.003, 0.0745);
        o.screw(-0.02, 0.062, 0.011, 0.078);
        for (let i = 0; i < 5; i++) o.line(0x3f2817, [-0.056 - i * 0.002, 0.12 + i * 0.013], [0.004 - i * 0.004, 0.128 + i * 0.013], 0.003, 0.0745);
      },
    },
    trigger: {
      sound: "click", act: "tap", from: [0, -0.07],
      // Its upper half stands out of the wood, and that is where the barrel lies afterwards.
      draw(o) {
        o.slab("shiny", 0x7a8890, [[0.034, -0.012, 0.006], [0.146, -0.012, 0.006], [0.146, 0.074, 0.008], [0.034, 0.078, 0.008]], 0.077).pin("shiny", BRIGHT, 0.054, 0.058, 0.0075, 0.082).pin("shiny", BRIGHT, 0.127, 0.056, 0.0075, 0.082).line(STEEL, [0.07, 0.057], [0.11, 0.0565], 0.004, 0.077);
        o.slab("shiny", STEEL, [[0.028, 0.066], [0.152, 0.066], [0.156, 0.12, 0.036], [0.08, 0.15, 0.046], [0.032, 0.116, 0.024]], 0.026, { hole: [[[0.046, 0.082, 0.006], [0.136, 0.082, 0.006], [0.138, 0.112, 0.026], [0.08, 0.134, 0.034], [0.049, 0.108, 0.014]]] });
        o.slab("shiny", BRIGHT, [[0.082, 0.072], [0.102, 0.072], [0.093, 0.092, 0.012], [0.102, 0.122, 0.005], [0.084, 0.116, 0.01], [0.077, 0.092, 0.012]], 0.016, { bevel: 0.003 });
      },
    },
    barrel: {
      sound: "steel", from: [0.1, -0.04],
      draw(o) {
        o.slab("shiny", STEEL, [[-0.03, -0.028, 0.012], [0.0, -0.046, 0.016], [0.29, -0.048, 0.008], [0.318, -0.036, 0.01], [0.318, 0.018, 0.008], [0.25, 0.028, 0.008], [-0.02, 0.028, 0.008]], 0.08, { bevel: 0.01 });
        // Open on the side: there the spring and the bolt can be seen.
        o.mark(DARK, box(0.012, -0.03, 0.248, 0.006, 0.01), 0.08).line(PALE, [0.016, -0.034], [0.244, -0.034], 0.0035, 0.08).line(PALE, [0.016, 0.0105], [0.244, 0.0105], 0.0035, 0.08);
        o.lathe("shiny", PALE, [[0, 0.31], [0.03, 0.31], [0.031, 0.35], [0.0245, 0.4], [0.0195, 0.95], [0.0245, 0.953], [0.0245, 0.996], [0.021, 1.0], [0, 1.0]], -0.014).bore(1.0, -0.014, 0.0115);
        o.slab("shiny", BLACK, [[0.89, -0.03], [0.905, -0.064, 0.005], [0.918, -0.064, 0.005], [0.93, -0.03]], 0.012, { bevel: 0.003 }).pin("plain", 0xf2ead8, 0.911, -0.056, 0.0042, 0.0135);
        for (const y of [0.963, 0.976]) o.lathe("shiny", DARK, [[0.0247, y], [0.0252, y + 0.001], [0.0252, y + 0.006], [0.0247, y + 0.007]], -0.014);
      },
    },
    spring: {
      sound: "spring", act: "spring", from: [-0.16, 0, -0.03],
      draw(o) { o.coil(BRIGHT, 0.105, 0.245, -0.012, 0.0185, 0.0048, 8, { x: -0.028 }); },
    },
    bolt: {
      sound: "bolt", act: "rack", from: [-0.14, 0], back: 0.1,
      // The arm with its ball stands off to the side.
      draw(o) {
        o.lathe("shiny", BRIGHT, [[0, -0.085], [0.014, -0.085], [0.0195, -0.078], [0.0195, -0.056], [0.016, -0.052], [0.016, -0.03], [0.0205, -0.026], [0.0205, 0.104], [0.017, 0.108], [0, 0.108]], -0.012, { x: -0.03 });
        o.slab("shiny", 0x9aa7ad, [[0.012, -0.018, 0.006], [0.036, -0.018, 0.006], [0.02, 0.058, 0.006], [0.0, 0.056, 0.006]], 0.016, { x: -0.048, bevel: 0.004 }).ball("shiny", STEEL, 0.006, 0.066, 0.0185, { x: -0.05 }).line(DARK, [0.05, -0.02], [0.05, -0.004], 0.005, 0.0408, { x: -0.03 });
      },
    },
    scope: {
      sound: "click", act: "glint", from: [0.05, -0.08],
      draw(o) {
        o.lathe("shiny", 0x2c353a, [[0, 0.005], [0.031, 0.005], [0.034, 0.01], [0.034, 0.055], [0.024, 0.085], [0.024, 0.24], [0.037, 0.275], [0.038, 0.335], [0.034, 0.34], [0, 0.338]], -0.105, { seg: 18 });
        for (const y of [0.1, 0.205]) o.slab("shiny", STEEL, [[y, -0.082], [y + 0.026, -0.082], [y + 0.032, -0.044, 0.004], [y - 0.006, -0.044, 0.004]], 0.036).lathe("shiny", PALE, [[0.0242, y], [0.028, y + 0.003], [0.028, y + 0.023], [0.0242, y + 0.026]], -0.105);
        o.rod("shiny", 0x9ad0e6, 0.336, 0.3425, -0.105, 0.031, { edge: 0.002 }).rod("shiny", 0x9ad0e6, 0.0, 0.006, -0.105, 0.027, { edge: 0.002 });
        o.pin("shiny", PALE, 0.162, -0.105, 0.014, 0.066).slab("shiny", PALE, box(0.15, -0.142, 0.174, -0.12, 0.005), 0.024);
      },
    },
    mag: {
      sound: "mag", act: "slam", from: [0.02, 0.12],
      draw(o) {
        for (const z of [0.052, 0.067]) o.rod("shiny", BRASS, 0.186, 0.242, z, 0.009, { seg: 10 }).lathe("shiny", 0xb0683c, [[0.0085, 0.241], [0.007, 0.257], [0.0025, 0.272], [0, 0.273]], z, { seg: 10 });
        o.slab("shiny", 0x55626a, [[0.17, 0.072, 0.004], [0.284, 0.066, 0.004], [0.298, 0.136, 0.05], [0.318, 0.196], [0.204, 0.216], [0.182, 0.146, 0.05]], 0.048, { bevel: 0.006 });
        for (const [a, b] of [[0.192, 0.218], [0.236, 0.264]]) o.line(0x39434a, [a, 0.09], [b, 0.192], 0.011, 0.048);
        o.slab("shiny", BLACK, [[0.198, 0.202, 0.004], [0.32, 0.181, 0.004], [0.327, 0.202, 0.006], [0.205, 0.224, 0.006]], 0.06, { bevel: 0.006 });
      },
    },
  },
  // ---------------------------------------------------------------- quiet
  crossbow: {
    // It lies on its belly, so all of it is drawn from above. Only what hangs under it is a side view.
    stock: {
      sound: "wood", from: [-0.05, 0.03], floor: 0.05,
      draw(o) {
        o.slab("wood", OAK, [[-0.36, 0.0, 0.01], [-0.06, 0.004, 0.02], [0.05, 0.02, 0.02], [0.036, 0.17, 0.02], [-0.034, 0.162, 0.02], [-0.02, 0.07, 0.03], [-0.15, 0.066, 0.05], [-0.366, 0.15, 0.02]], 0.058, { bevel: 0.016, steps: 3 });
        const t = o.top(), wing = [[-0.372, 0.05, 0.02], [-0.24, 0.037, 0.06], [-0.02, 0.052, 0.03], [0.17, 0.052, 0.03], [0.25, 0.038, 0.04], [0.5, 0.036, 0.008]];
        t.slab("wood", OAK, [...wing.map(([a, b, r]) => [a, -b, r]), ...[...wing].reverse()], 0.076, { x: 0.012, bevel: 0.016, steps: 3 });
        // A ring for the foot in front, a groove for the arrow, a well for the spring.
        t.slab("shiny", STEEL, [[0.488, -0.05, 0.01], [0.56, -0.056, 0.03], [0.6, -0.034, 0.024], [0.6, 0.034, 0.024], [0.56, 0.056, 0.03], [0.488, 0.05, 0.01]], 0.022, { x: 0.006, hole: [[[0.512, -0.034, 0.008], [0.554, -0.038, 0.02], [0.578, -0.022, 0.014], [0.578, 0.022, 0.014], [0.554, 0.038, 0.02], [0.512, 0.034, 0.008]]] });
        t.line(0x2c1b10, [0.2, 0], [0.486, 0], 0.013, 0.076, { x: 0.012 }).mark(0x1c1410, box(0.014, -0.029, 0.156, 0.029, 0.008), 0.076, { x: 0.012 }).slab("plain", 0x2b2320, box(-0.386, -0.052, -0.364, 0.052, 0.012), 0.084, { x: 0.02, bevel: 0.01 });
        for (const b of [-0.024, 0.024]) t.line(BRASS, [0.2, b], [0.44, b], 0.0045, 0.0762, { x: 0.012 });
        t.screw(-0.075, 0, 0.012, 0.0785, BRASS, 0.9).screw(-0.3, 0, 0.012, 0.0785, BRASS, 0.3);
      },
    },
    spring: {
      sound: "spring", act: "spring", from: [0.12, 0, -0.04], inside: true,
      draw(o) { o.top().coil(BRIGHT, 0.022, 0.148, 0, 0.0215, 0.0054, 7, { x: -0.034 }); },
    },
    hook: {
      sound: "click", act: "tap", from: [0, 0, -0.08],
      // Its two claws hold the string.
      draw(o) {
        const t = o.top(), claw = [[-0.006, 0.043, 0.01], [0.15, 0.043, 0.008], [0.162, 0.036, 0.004], [0.192, 0.036, 0.006], [0.196, 0.024, 0.005], [0.18, 0.014, 0.004], [0.166, 0.012, 0.004]];
        t.slab("shiny", STEEL, [...claw.map(([a, b, r]) => [a, -b, r]), ...[...claw].reverse()], 0.046, { x: -0.044, bevel: 0.008 });
        t.mark(PALE, box(0.012, -0.03, 0.136, 0.03, 0.01), 0.046, { x: -0.044 }).screw(0.03, 0, 0.0115, 0.0, BRIGHT).pin("shiny", BRASS, 0.03, 0, 0.0125, 0.05, { x: -0.044 }).pin("shiny", BRASS, 0.118, 0, 0.0125, 0.05, { x: -0.044 }).pin("plain", RED, 0.074, 0, 0.009, 0.053, { x: -0.044 }).line(DARK, [0.022, 0.005], [0.038, -0.005], 0.0035, 0.0502, { x: -0.044 }).line(DARK, [0.11, -0.005], [0.126, 0.005], 0.0035, 0.0502, { x: -0.044 });
      },
    },
    bow: {
      sound: "steel", act: "settle", from: [0.11, 0], back: 0.21,
      draw(o) {
        for (const s of [-1, 1]) {
          const q = o.own(s < 0 ? "left" : "right", [0.452, 0, 0], s), t = q.top(), limb = [[0.474, 0.0], [0.47, 0.11, 0.05], [0.442, 0.22, 0.06], [0.396, 0.304, 0.03], [0.402, 0.328, 0.008], [0.386, 0.334, 0.006], [0.37, 0.306, 0.02], [0.418, 0.206, 0.06], [0.436, 0.1, 0.05], [0.436, 0.0]].map(([a, b, r]) => [a, b * s, r]);
          t.slab("shiny", 0x64737c, s > 0 ? limb : limb.reverse(), 0.042, { x: -0.002, bevel: 0.007 }).pin("shiny", BRASS, 0.388, 0.314 * s, 0.0068, 0.046, { x: -0.002 });
        }
        const t = o.top();
        t.slab("shiny", STEEL, box(0.424, -0.052, 0.486, 0.052, 0.01), 0.1, { x: 0.008, bevel: 0.01 }).screw(0.455, -0.036, 0.0095, 0.105, BRIGHT, 0.4).screw(0.455, 0.036, 0.0095, 0.105, BRIGHT, 1.2);
        for (const a of [0.408, 0.494]) t.slab("plain", 0xb89a68, box(a - 0.0095, -0.044, a + 0.0095, 0.044, 0.006), 0.086, { x: 0.008, bevel: 0.007 });
      },
    },
    string: {
      sound: "string", act: "pluck", from: [0.06, 0], back: 0.21,
      // Its line follows the tips of the bow and his finger, see cord().
      draw(o) { o.own("cord").wire("plain", ROPE, cord(1).map((p) => [...p]), 0.0062, 6); },
    },
    arrow: {
      sound: "wood", act: "slip", from: [0.12, 0], back: 0.21,
      draw(o) {
        const t = o.top(), x = -0.047;
        t.rod("wood", 0xd8b27c, 0.176, 0.7, 0, 0.0095, { x, seg: 10 }).lathe("shiny", BRIGHT, [[0.0098, 0.69], [0.0115, 0.694], [0.0115, 0.712], [0.0165, 0.716], [0.0008, 0.782], [0, 0.782]], 0, { x, seg: 8 }).lathe("shiny", BRASS, [[0, 0.168], [0.0108, 0.168], [0.0112, 0.182], [0.0098, 0.184]], 0, { x, seg: 10 });
        for (const s of [-1, 1]) { const fin = [[0.19, 0.006], [0.186, 0.03, 0.006], [0.236, 0.029, 0.012], [0.274, 0.006]].map(([a, b, r]) => [a, b * s, r]); t.slab("plain", RED, s > 0 ? fin : fin.reverse(), 0.006, { x, bevel: 0.002 }).line(0xe8dcc0, [0.206, 0.01 * s], [0.2, 0.026 * s], 0.006, 0.006, { x }); }
        for (const a of [0.3, 0.312]) t.lathe("plain", 0xe8dcc0, [[0.0097, a], [0.0102, a + 0.001], [0.0102, a + 0.006], [0.0097, a + 0.007]], 0, { x, seg: 10 });
      },
    },
  },
  // ---------------------------------------------------------------- fires as long as he holds it
  smg: {
    body: {
      sound: "steel", from: [0, 0.05],
      // A tray: whatever goes into it can be seen until the cover is on.
      draw(o) {
        o.slab("shiny", 0x262d32, [[-0.1, -0.056, 0.01], [0.38, -0.056, 0.01], [0.38, 0.014], [-0.1, 0.014]], 0.016, { x: 0.036, worn: 0.2 });
        o.slab("shiny", STEEL, [[-0.112, 0.0, 0.006], [0.38, 0.0, 0.006], [0.394, 0.014, 0.008], [0.388, 0.052, 0.012], [0.344, 0.066, 0.01], [0.338, 0.102, 0.006], [0.214, 0.108, 0.006], [0.206, 0.07, 0.012], [-0.09, 0.07, 0.012], [-0.112, 0.05, 0.01]], 0.092, { bevel: 0.009 });
        for (const [a, b] of [[-0.112, -0.074], [0.35, 0.39]]) o.slab("shiny", 0x5c6a72, [[a, -0.06, 0.008], [b, -0.06, 0.008], [b, 0.01], [a, 0.01]], 0.086, { bevel: 0.006 });
        o.slab("plain", BLACK, [[-0.05, 0.062, 0.01], [0.044, 0.062, 0.01], [0.04, 0.12, 0.05], [0.014, 0.222, 0.02], [-0.076, 0.21, 0.02], [-0.044, 0.12, 0.05]], 0.07, { bevel: 0.016, steps: 3, worn: 0.35 });
        for (let i = 0; i < 6; i++) o.line(0x15191c, [-0.044 - i * 0.004, 0.126 + i * 0.0135], [0.024 - i * 0.003, 0.134 + i * 0.0135], 0.0035, 0.07);
        o.slab("shiny", STEEL, [[0.034, 0.06], [0.2, 0.06], [0.194, 0.12, 0.034], [0.09, 0.136, 0.034], [0.034, 0.11, 0.01]], 0.026, { hole: [[[0.056, 0.076, 0.008], [0.178, 0.076, 0.008], [0.174, 0.106, 0.022], [0.092, 0.12, 0.022], [0.056, 0.1, 0.01]]] });
        o.slab("shiny", BRIGHT, [[0.098, 0.068], [0.12, 0.068], [0.11, 0.09, 0.014], [0.121, 0.112, 0.005], [0.103, 0.108, 0.01], [0.093, 0.088, 0.014]], 0.017, { bevel: 0.003 });
        o.screw(-0.07, 0.036, 0.0115, 0.097, BRIGHT, 0.9).screw(0.17, 0.034, 0.0115, 0.097, BRIGHT, 0.2).pin("shiny", 0x9aa7ad, 0.05, 0.034, 0.016, 0.1).pin("plain", RED, 0.05, 0.034, 0.0065, 0.106).line(PALE, [0.226, 0.082], [0.326, 0.079], 0.006, 0.0922);
      },
    },
    barrel: {
      sound: "steel", from: [0.12, 0],
      draw(o) {
        o.lathe("shiny", PALE, [[0, 0.335], [0.029, 0.335], [0.031, 0.338], [0.031, 0.402], [0.0235, 0.41], [0.0205, 0.73], [0.03, 0.734], [0.0315, 0.738], [0.0315, 0.808], [0.028, 0.812], [0, 0.812]], -0.022).bore(0.812, -0.022, 0.0135);
        for (const y of [0.754, 0.772, 0.79]) o.lathe("shiny", DARK, [[0.0317, y], [0.0321, y + 0.001], [0.0321, y + 0.006], [0.0317, y + 0.007]], -0.022);
        o.slab("shiny", BLACK, [[0.67, -0.036], [0.684, -0.08, 0.005], [0.699, -0.08, 0.005], [0.716, -0.036]], 0.014, { bevel: 0.003 }).pin("plain", 0xf2ead8, 0.6915, -0.071, 0.0045, 0.0155);
      },
    },
    spring: {
      sound: "spring", act: "spring", from: [0.05, -0.08, -0.05],
      draw(o) { o.coil(BRIGHT, -0.07, 0.132, -0.027, 0.0205, 0.0052, 10, { x: -0.004 }).lathe("shiny", PALE, [[0, -0.072], [0.024, -0.072], [0.0255, -0.069], [0.0255, -0.062], [0, -0.061]], -0.027, { x: -0.004 }); },
    },
    bolt: {
      sound: "bolt", act: "rack", from: [0.05, -0.08, -0.05], back: 0.1,
      draw(o) {
        o.slab("shiny", 0xa3b0b6, [[0.13, -0.052, 0.006], [0.318, -0.052, 0.006], [0.338, -0.042, 0.008], [0.338, -0.014, 0.008], [0.318, -0.004, 0.006], [0.13, -0.004, 0.006]], 0.058, { x: -0.006, bevel: 0.007 }).line(DARK, [0.236, -0.043], [0.236, -0.013], 0.005, 0.058, { x: -0.006 }).line(DARK, [0.252, -0.043], [0.252, -0.013], 0.005, 0.058, { x: -0.006 });
        // The handle that will look out of the cover.
        o.pin("shiny", BRIGHT, 0.206, -0.029, 0.0095, 0.05, { x: -0.052 }).pin("shiny", STEEL, 0.206, -0.029, 0.0165, 0.02, { x: -0.078 });
      },
    },
    cover: {
      sound: "lid", act: "press", from: [0, 0, -0.1],
      draw(o) {
        o.slab("shiny", STEEL, [[-0.116, 0.004, 0.004], [-0.116, -0.044, 0.022], [-0.076, -0.072, 0.022], [0.346, -0.072, 0.022], [0.384, -0.05, 0.02], [0.384, 0.004, 0.004]], 0.1, { bevel: 0.011, steps: 3, hole: [box(0.09, -0.046, 0.232, -0.013, 0.012)] });
        for (const [a, b] of [[-0.08, 0.068], [0.252, 0.35]]) for (const z of [-0.048, -0.031, -0.014]) o.line(0x2b343a, [a, z], [b, z], 0.0055, 0.1);
        o.slab("shiny", BLACK, [[-0.05, -0.068], [-0.044, -0.098, 0.004], [-0.018, -0.098, 0.004], [-0.004, -0.068]], 0.05, { bevel: 0.003 }).screw(-0.094, -0.014, 0.0085, 0.104, BRIGHT, 0.4);
      },
    },
    fore: {
      sound: "wood", act: "settle", from: [0.16, 0],
      draw(o) {
        o.slab("wood", BEECH, [[0.362, -0.066, 0.012], [0.555, -0.056, 0.02], [0.586, -0.03, 0.02], [0.58, 0.028, 0.03], [0.52, 0.05, 0.04], [0.362, 0.062, 0.014]], 0.104, { bevel: 0.026, steps: 3 });
        for (let i = 0; i < 4; i++) o.mark(0x24160d, [[0.4 + i * 0.038, -0.034, 0.006], [0.416 + i * 0.038, -0.034, 0.006], [0.408 + i * 0.038, 0.016, 0.006], [0.392 + i * 0.038, 0.016, 0.006]], 0.104);
        o.slab("shiny", 0x5c6a72, box(0.354, -0.07, 0.376, 0.066, 0.006), 0.108, { bevel: 0.007 });
      },
    },
    stock: {
      sound: "wood", act: "settle", from: [-0.12, 0],
      draw(o) {
        o.slab("wood", OAK, [[-0.1, -0.05, 0.01], [-0.16, -0.044, 0.04], [-0.436, -0.014, 0.02], [-0.45, 0.15, 0.02], [-0.22, 0.066, 0.08], [-0.1, 0.06, 0.01]], 0.076, { bevel: 0.022, steps: 3 });
        o.slab("plain", 0x2b2320, [[-0.432, -0.018, 0.01], [-0.454, -0.016, 0.01], [-0.468, 0.152, 0.012], [-0.442, 0.155, 0.01]], 0.08, { bevel: 0.012, steps: 3 });
        o.slab("shiny", 0x5c6a72, [[-0.136, -0.06, 0.008], [-0.094, -0.064, 0.006], [-0.094, 0.074, 0.006], [-0.136, 0.068, 0.008]], 0.098, { bevel: 0.009 }).screw(-0.115, 0.005, 0.0115, 0.103).mark(0x3a2415, ring(-0.4, 0.06, 0.013), 0.076);
      },
    },
    mag: {
      sound: "mag", act: "slam", from: [-0.03, 0.15],
      draw(o) {
        for (const z of [0.068, 0.085]) o.rod("shiny", BRASS, 0.244, 0.296, z, 0.0095, { seg: 10 }).lathe("shiny", 0xb0683c, [[0.009, 0.295], [0.0075, 0.309], [0.003, 0.322], [0, 0.323]], z, { seg: 10 });
        o.slab("shiny", 0x4e5b63, [[0.226, 0.09, 0.004], [0.328, 0.086, 0.004], [0.338, 0.17, 0.08], [0.388, 0.29], [0.286, 0.334], [0.24, 0.2, 0.1]], 0.052, { bevel: 0.007 });
        for (const u of [0.28, 0.5, 0.72]) o.line(0x343e44, [0.226 + 0.102 * u, 0.122], [0.234 + 0.104 * u, 0.19], 0.009, 0.052).line(0x343e44, [0.234 + 0.104 * u, 0.19], [0.281 + 0.1 * u, 0.318 - u * 0.042], 0.009, 0.052);
        o.slab("shiny", BLACK, [[0.277, 0.326, 0.004], [0.389, 0.277, 0.004], [0.4, 0.297, 0.007], [0.286, 0.348, 0.007]], 0.064, { bevel: 0.007 });
      },
    },
  },
  // ---------------------------------------------------------------- six barrels
  minigun: {
    body: {
      sound: "steel", from: [-0.04, 0.03],
      // An open case with a grip at its end.
      draw(o) {
        o.slab("shiny", 0x262d32, box(-0.235, -0.1, 0.16, 0.1), 0.02, { x: 0.084, worn: 0.2 });
        o.slab("shiny", STEEL, [[-0.25, -0.116, 0.036], [0.158, -0.116, 0.014], [0.166, 0.116, 0.014], [-0.25, 0.116, 0.036]], 0.19, { bevel: 0.01, hole: [[[-0.224, -0.09, 0.02], [0.134, -0.09, 0.008], [0.14, 0.09, 0.008], [-0.224, 0.09, 0.02]]] });
        o.lathe("shiny", 0x2f383e, [[0.03, 0.15], [0.108, 0.15], [0.115, 0.156], [0.115, 0.186], [0.108, 0.192], [0.03, 0.192]], 0, { seg: 22 }).lathe("shiny", PALE, [[0.1152, 0.166], [0.118, 0.168], [0.118, 0.175], [0.1152, 0.177]], 0, { seg: 22 });
        o.slab("plain", BLACK, [[-0.24, -0.07, 0.01], [-0.36, -0.084, 0.034], [-0.392, -0.05, 0.03], [-0.392, 0.05, 0.03], [-0.36, 0.084, 0.034], [-0.24, 0.07, 0.01]], 0.056, { bevel: 0.014, steps: 3, worn: 0.35, hole: [[[-0.25, -0.044, 0.01], [-0.332, -0.05, 0.02], [-0.35, -0.03, 0.02], [-0.35, 0.03, 0.02], [-0.332, 0.05, 0.02], [-0.25, 0.044, 0.01]]] }).pin("plain", RED, -0.371, 0, 0.0115, 0.062);
        for (const [a, b] of [[-0.234, -0.1], [-0.234, 0.1], [0.146, -0.1], [0.152, 0.1]]) o.pin("shiny", BRIGHT, a, b, 0.0075, 0.194);
      },
    },
    motor: {
      sound: "steel", act: "hum", from: [0, -0.05, -0.12], inside: true,
      draw(o) {
        o.lathe("shiny", 0x3f7a9a, [[0, -0.21], [0.05, -0.21], [0.066, -0.2], [0.072, -0.186], [0.072, -0.154], [0.066, -0.15], [0.066, -0.088], [0.072, -0.084], [0.072, -0.05], [0.064, -0.038], [0, -0.036]], 0, { seg: 20 });
        for (let i = 0; i < 6; i++) o.lathe("shiny", i % 2 ? 0xd0803c : 0xb0642c, [[0.066, -0.149 + i * 0.0102], [0.0715, -0.1465 + i * 0.0102], [0.0715, -0.1415 + i * 0.0102], [0.066, -0.139 + i * 0.0102]], 0, { seg: 20 });
        o.rod("shiny", BRIGHT, -0.04, 0.03, 0, 0.0145).lathe("shiny", PALE, [[0.03, -0.04], [0.032, -0.036], [0.032, -0.026], [0.03, -0.022], [0.014, -0.022]], 0).slab("plain", BLACK, box(-0.2, -0.026, -0.164, 0.026, 0.006), 0.02, { x: -0.068, bevel: 0.004 }).pin("plain", RED, -0.182, -0.01, 0.006, 0.01, { x: -0.08 }).pin("plain", 0xe8b23c, -0.182, 0.01, 0.006, 0.01, { x: -0.08 });
      },
    },
    spring: {
      sound: "spring", act: "spring", from: [0.03, -0.05, -0.12], inside: true,
      draw(o) { o.coil(BRIGHT, -0.022, 0.066, 0, 0.041, 0.0075, 4); },
    },
    bolt: {
      sound: "bolt", act: "settle", from: [0.02, -0.05, -0.12], inside: true,
      // A wheel with six seats, one for every barrel.
      draw(o) {
        o.lathe("shiny", 0xa3b0b6, [[0, 0.062], [0.05, 0.062], [0.054, 0.066], [0.054, 0.078], [0.076, 0.08], [0.082, 0.085], [0.082, 0.1], [0.07, 0.104], [0.07, 0.114], [0.082, 0.118], [0.082, 0.13], [0.077, 0.135], [0, 0.135]], 0, { seg: 24 });
        for (let i = 0; i < 6; i++) { const a = (i / 6) * 2 * P + P / 6; o.bore(0.135, sin(a) * 0.054, 0.0165, cos(a) * 0.054); }
      },
    },
    chip: {
      sound: "click", act: "light", from: [0, 0, -0.1],
      draw(o) {
        const x = -0.083;
        o.slab("plain", 0x2c7a4c, [[-0.218, -0.076, 0.008], [-0.03, -0.076, 0.008], [-0.03, 0.03, 0.006], [-0.056, 0.05, 0.006], [-0.056, 0.076, 0.008], [-0.218, 0.076, 0.008]], 0.012, { x, bevel: 0.003, worn: 0.3 });
        o.slab("plain", 0x1a1e20, box(-0.18, -0.052, -0.11, 0.0, 0.004), 0.016, { x: x - 0.012, bevel: 0.003 }).slab("plain", 0x1a1e20, box(-0.094, -0.056, -0.05, -0.03, 0.003), 0.012, { x: x - 0.01, bevel: 0.002 }).slab("shiny", 0xc8d0d4, box(-0.09, -0.014, -0.066, 0.034, 0.008), 0.02, { x: x - 0.013, bevel: 0.004 });
        for (let i = 0; i < 6; i++) o.slab("shiny", 0xe0b048, box(-0.202 + i * 0.0225, 0.058, -0.19 + i * 0.0225, 0.075), 0.0135, { x, bevel: 0.001, steps: 1 });
        for (let i = 0; i < 5; i++) o.line(0x7fd09a, [-0.174 + i * 0.015, 0.006], [-0.194 + i * 0.022, 0.052], 0.0028, 0.012, { x });
        o.own("lamp", [-0.136, 0.034, x - 0.013]).ball("glow", 0x8dff9a, -0.136, 0.034, 0.0085, { x: x - 0.011 });
      },
    },
    handle: {
      sound: "lid", act: "press", from: [0, 0, -0.12],
      // The lid with the handle to carry it. Through a small hole in it the lamp can be seen.
      draw(o) {
        const x = -0.105;
        o.slab("shiny", 0x55626a, [[-0.254, -0.12, 0.036], [0.158, -0.12, 0.014], [0.166, 0.12, 0.014], [-0.254, 0.12, 0.036]], 0.026, { x, bevel: 0.008, hole: [ring(-0.136, 0.034, 0.015)] });
        for (let i = 0; i < 5; i++) o.line(DARK, [-0.03 + i * 0.026, -0.07], [-0.03 + i * 0.026, 0.0], 0.0095, 0.026, { x });
        for (let i = 0; i < 7; i++) o.mark(i % 2 ? 0x1f2326 : 0xe0a62c, [[-0.21 + i * 0.05, 0.078], [-0.16 + i * 0.05, 0.078], [-0.176 + i * 0.05, 0.1], [-0.226 + i * 0.05, 0.1]], 0.026, { x });
        for (const [a, b] of [[-0.228, -0.094], [-0.228, 0.06], [0.136, -0.098], [0.142, 0.06]]) o.pin("shiny", BRIGHT, a, b, 0.009, 0.031, { x }).line(DARK, [a - 0.006, b - 0.003], [a + 0.006, b + 0.003], 0.0028, 0.031, { x });
        o.slab("plain", BLACK, [[-0.176, -0.104], [-0.152, -0.196, 0.03], [-0.12, -0.222, 0.03], [0.038, -0.222, 0.03], [0.07, -0.196, 0.03], [0.094, -0.104], [0.09, -0.05], [-0.172, -0.05]], 0.05, { x: -0.06, bevel: 0.013, steps: 3, worn: 0.35, hole: [[[-0.14, -0.112], [-0.124, -0.174, 0.018], [-0.104, -0.19, 0.018], [0.022, -0.19, 0.018], [0.042, -0.174, 0.018], [0.058, -0.112]]] });
      },
    },
    barrels: {
      sound: "steel", act: "roll", from: [0.16, 0],
      draw(o) {
        const q = o.own("spin", [0.5, 0, 0]);
        for (let i = 0; i < 6; i++) { const a = (i / 6) * 2 * P + P / 6, x = cos(a) * 0.066, z = sin(a) * 0.066; q.lathe("shiny", PALE, [[0, 0.17], [0.0215, 0.17], [0.0215, 0.906], [0.025, 0.909], [0.025, 0.934], [0.022, 0.938], [0, 0.938]], z, { x, seg: 10 }).bore(0.938, z, 0.0135, x); }
        q.lathe("shiny", STEEL, [[0.02, 0.194], [0.09, 0.194], [0.096, 0.199], [0.096, 0.222], [0.09, 0.227], [0.02, 0.227]], 0, { seg: 22 }).lathe("shiny", STEEL, [[0.02, 0.54], [0.088, 0.54], [0.094, 0.545], [0.094, 0.562], [0.088, 0.567], [0.02, 0.567]], 0, { seg: 22 }).rod("shiny", 0x59666e, 0.2, 0.88, 0, 0.026, { seg: 10 });
        for (const y of [0.206, 0.55]) for (let i = 0; i < 6; i++) { const a = (i / 6) * 2 * P; q.ball("shiny", BRIGHT, y + 0.004, sin(a) * 0.0935, 0.0075, { x: cos(a) * 0.0935 }); }
      },
    },
    ring: {
      sound: "steel", act: "turn", from: [0.14, 0], lie: "round", turn: 1.05, pivot: [0.835, 0, 0],
      draw(o) {
        const q = o.own("spin", [0.835, 0, 0]);
        q.lathe("shiny", 0x4c5961, [[0.022, 0.812], [0.096, 0.812], [0.103, 0.818], [0.103, 0.852], [0.096, 0.858], [0.022, 0.858], [0.022, 0.812]], 0, { seg: 26 }).lathe("shiny", BRASS, [[0.1032, 0.83], [0.1055, 0.832], [0.1055, 0.838], [0.1032, 0.84]], 0, { seg: 26 });
        for (let i = 0; i < 6; i++) { const a = (i / 6) * 2 * P + P / 6; q.bore(0.858, sin(a) * 0.066, 0.0245, cos(a) * 0.066); }
      },
    },
    box: {
      sound: "box", act: "slam", from: [-0.02, 0.15],
      // A green box with the belt that runs up into the case.
      draw(o) {
        o.slab("plain", GREEN, [[-0.184, 0.136, 0.012], [0.104, 0.136, 0.012], [0.104, 0.34, 0.018], [-0.184, 0.34, 0.018]], 0.16, { bevel: 0.013, steps: 3 }).slab("plain", 0x3d4d2c, box(-0.192, 0.13, 0.112, 0.17, 0.01), 0.17, { bevel: 0.01 });
        o.slab("shiny", 0x9aa7ad, box(-0.064, 0.15, -0.016, 0.2, 0.008), 0.18, { bevel: 0.006 }).pin("shiny", BRIGHT, -0.04, 0.186, 0.008, 0.186);
        o.mark(0xe8c25a, box(-0.15, 0.222, 0.07, 0.24), 0.16).mark(0xe8c25a, box(-0.15, 0.25, -0.02, 0.262), 0.16);
        for (const a of [-0.15, 0.07]) o.line(0x3d4d2c, [a, 0.28], [a, 0.33], 0.014, 0.16);
        for (let i = 0; i < 4; i++) o.rod("shiny", BRASS, 0.018, 0.075, 0.09 + i * 0.0165, 0.0075, { seg: 8, x: -0.03 }).lathe("shiny", 0xb0683c, [[0.007, 0.074], [0.005, 0.088], [0, 0.096]], 0.09 + i * 0.0165, { seg: 8, x: -0.03 });
      },
    },
  },
};

// ---------- what the others take from here ----------
// What is drawn in one piece from the parts of the table when he holds it or sees its picture: weapons, and tools that say so.
export const isArm = (k) => Object.hasOwn(GUNS, k) || !!KITS[k]?.held;
export const partOf = (k, id) => GUNS[k]?.[id] || KITS[k].parts.find((p) => p.id === id);
export const partsOf = (k) => PARTS[k].map(([id]) => id);
export { round };
// The same tools for whoever wants to draw something that belongs beside them.
export const brush = (kit, own = () => tools(kit, own)) => tools(kit, own);
// One part by itself: its body, and whatever moves on it: [name, where it turns, what is drawn]. A name with a line before it is
// only there as long as the part lies loose, one with a plus only once it is in its place.
export function pieces(k, id) {
  const main = new Kit(), more = [], own = (name, at = [0, 0, 0], drawn = 0) => { const kit = new Kit(); more.push({ name, at, kit, drawn }); return tools(kit, own); };
  partOf(k, id).draw(tools(main, own));
  return { main, more };
}
// The same for what he puts on a gun later, see gunextras.js: one of them by itself, in the places it has on this gun.
export function added(k, id) {
  const main = new Kit(), more = [], own = (name, at = [0, 0, 0]) => { const kit = new Kit(); more.push({ name, at, kit }); return tools(kit, own); };
  extra(tools(main, own), k, id);
  return { main, more };
}
// A gun without some of its parts, and nothing for one that is drawn elsewhere.
export function bodyOf(k, without = []) {
  if (!Object.hasOwn(GUNS, k)) return null;
  const kit = new Kit(), own = (name, at = [0, 0, 0], drawn = 0) => tools(name[0] === "_" ? new Kit() : kit, own, false, drawn && { at, by: BEND * drawn });
  for (const id of partsOf(k)) { const p = partOf(k, id); if (!p.inside && !without.includes(id)) p.draw(tools(kit, own)); }
  return kit;
}
// Everything that can be seen of a weapon with all that is on it, one thing after the other. look: "smg+silencer", see gunmods.js. Whoever
// draws it with a brush of his own asks here as well.
export function drawsOf(look) {
  const { k, mods } = read(look), gone = mods.map((id) => INSTEAD[id]);
  return [...(Object.hasOwn(PARTS, k) ? partsOf(k).filter((id) => !gone.includes(id)).map((id) => partOf(k, id)) : []), ...mods.map((id) => ({ draw: (o) => extra(o, k, id) }))];
}
// All of them in their places: the weapon as he carries it, in as few pieces as the renderer needs. The bow is bent.
export function arm(look) {
  const { k } = read(look), kit = new Kit(), own = (name, at = [0, 0, 0], drawn = 0) => tools(name[0] === "_" ? new Kit() : kit, own, false, drawn && { at, by: BEND * drawn });
  for (const p of drawsOf(look)) { if (!p.inside) p.draw(tools(kit, own)); remains(tools(kit, own), p.then); }
  remains(tools(kit, own), KITS[k]?.last);
  // A spear is longer than there is room for on the table: in his hand its shaft goes on for so much more between these two places.
  const { from, to, more } = KITS[k]?.held || {};
  if (more) for (const g of Object.values(kit.parts).flat()) { const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + more * max(0, min(1, (p.getY(i) - from) / (to - from)))); }
  return kit;
}
