// The weapons, cut into the parts he puts them together from. On the table he pulls these parts into place one by one, and what
// he carries afterwards is the same drawing in one piece: item() in models.js takes it from here. Each of them is drawn in a file of its own with the brush of
// gunforge.js, here is the list of all of them, and the other brush, for everything he makes at his tables that is no weapon.
// As everywhere the muzzle looks along +y and the grip along +z, x goes across. So a side view is drawn like on paper: [along
// the barrel, down to the grip].
import * as T from "three";
import { finely } from "./spare.js";
import { Kit, stones } from "./models.js";
import { PARTS } from "./table.js";
import { KITS } from "./kits.js";
import { brushes, remains } from "./brushes.js";
import { FABRIC } from "./fabric.js";
import { isMod, read } from "./gunmods.js";
import { INSTEAD, extra } from "./gunextras.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { smith, weld } from "./gunforge.js";
import { hewn, isBlade } from "./blades.js";
import { shape, wire } from "./gunwire.js";
import { PISTOL } from "./gunpistol.js";
import { SMG } from "./gunsmg.js";
import { SHOTGUN } from "./gunshotgun.js";
import { RIFLE } from "./gunrifle.js";
import { BEND, CROSSBOW } from "./guncrossbow.js";
import { CARBINE } from "./guncarbine.js";
import { ZIPGUN } from "./gunzip.js";
import { MINIGUN } from "./gunmini.js";

const P = Math.PI, { sin, cos, max, min, abs, hypot } = Math;
const DARK = 0x161b1e, BRASS = 0xcf9a45;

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
// Something turned on a lathe: [how thick, how far along], round the barrel.
const turned = (pts, seg) => new T.LatheGeometry(pts.map(([r, a]) => new T.Vector2(max(r, 1e-4), a)), seg);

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

// The string of the crossbow from tip to tip, see guncrossbow.js.
export { BEND, CORD, NOCK, ROOT, TIP, cord } from "./guncrossbow.js";

// ---------- all of them ----------
// What a part says about itself: from: where it comes in from, before it glides into its place. act: what it does as soon as it is in, see tabletop.js. sound: what it is made of.
// lie: how it lies on the cloth before that: "flat" on its round face, "belly" as in the hand. inside: nobody sees it any more when the weapon is whole. draw(brush, whole): whole: it is drawn into the whole weapon, what nobody can see there may be left out. Nobody makes the carbine, so it is
// not in table.js, and its parts say nothing about a table.
const GUNS = { zipgun: ZIPGUN, pistol: PISTOL, shotgun: SHOTGUN, rifle: RIFLE, crossbow: CROSSBOW, smg: SMG, carbine: CARBINE, minigun: MINIGUN };

// ---------- what the others take from here ----------
// What is drawn in one piece from the parts of the table when he holds it or sees its picture: weapons, and tools that say so.
export const isArm = (k) => Object.hasOwn(GUNS, k) || !!KITS[k]?.held;
export const partOf = (k, id) => GUNS[k]?.[id] || KITS[k].parts.find((p) => p.id === id);
// Of a gun that nobody puts together at the table: all that its drawing is made of.
export const partsOf = (k) => PARTS[k]?.map(([id]) => id) || Object.keys(GUNS[k]);
export { round, wire };
// What he makes at the table to put it on a gun is of the same stuff as the gun. Such a work knows more words than a weapon needs, a wire that is bent, a thing that changes under his hand:
// those come from the brush above, and everything of steel, wood and rubber from the one for weapons.
const IRON = ["slab", "rod", "lathe", "bore", "pin", "screw", "ball"];
function bolted(k, own, top, bent) {
  const t = tools(k, own, top, bent), s = smith(k, own, top, bent);
  for (const w of IRON) t[w] = (...a) => { s[w](...a); return t; };
  return t;
}
// A weapon has a brush of its own, see gunforge.js, everything else he makes at the table is drawn with the one above.
// What he strikes with is drawn there with the words it has in his hand, see bladeforge.js.
export const brushOf = (k) => (!KITS[k] ? smith : isMod(k) ? bolted : isBlade(k) ? (...a) => hewn(tools(...a), ...a) : tools);
// The same tools for whoever wants to draw something that belongs beside them.
export const brush = (kit, own = () => tools(kit, own)) => tools(kit, own);
// One part by itself: its body, and whatever moves on it: [name, where it turns, what is drawn]. A name with a line before it is
// only there as long as the part lies loose, one with a plus only once it is in its place.
// far: with few corners, for whoever sees it from above in the yard and not in front of his eyes.
export function pieces(k, id, far = false) {
  const main = new Kit(), more = [], with2 = brushOf(k), own = (name, at = [0, 0, 0], drawn = 0) => { const kit = new Kit(); more.push({ name, at, kit, drawn }); return with2(kit, own, false, undefined, far); };
  partOf(k, id).draw(with2(main, own, false, undefined, far));
  return { main, more };
}
// The same for what he puts on a gun later, see gunextras.js: one of them by itself, in the places it has on this gun.
export function added(k, id, far = false) {
  const main = new Kit(), more = [], own = (name, at = [0, 0, 0]) => { const kit = new Kit(); more.push({ name, at, kit }); return smith(kit, own, false, undefined, far); };
  extra(smith(main, own, false, undefined, far), k, id);
  return { main, more };
}
// A gun without some of its parts, and nothing for one that is drawn elsewhere.
export function bodyOf(k, without = [], far = false) {
  if (!Object.hasOwn(GUNS, k)) return null;
  const kit = new Kit(), own = (name, at = [0, 0, 0], drawn = 0) => smith(name[0] === "_" ? new Kit() : kit, own, false, drawn && { at, by: BEND * drawn }, far);
  for (const id of partsOf(k)) { const p = partOf(k, id); if (!p.inside && !without.includes(id)) p.draw(smith(kit, own, false, undefined, far), true); }
  return kit;
}
// Everything that can be seen of a weapon with all that is on it, one thing after the other. look: "smg+silencer", see gunmods.js. Whoever
// draws it with a brush of his own asks here as well.
export function drawsOf(look) {
  const { k, mods } = read(look), gone = mods.map((id) => INSTEAD[id]);
  return [...(Object.hasOwn(PARTS, k) || Object.hasOwn(GUNS, k) ? partsOf(k).filter((id) => !gone.includes(id)).map((id) => partOf(k, id)) : []), ...mods.map((id) => ({ draw: (o) => extra(o, k, id) }))];
}
// All of them in their places: the weapon as he carries it, in as few pieces as the renderer needs. The bow is bent.
// A weapon takes its time to be drawn, and he changes what he holds all day: what has been forged once is only copied from then on, the last ones of them are kept.
// far: with few corners, as one sees it from above. Whoever takes both of them, see arm(), gets that one from FAR on: the renderer itself takes the right one.
// How many corners it gets is said here alone, and not by the place where he stands just then, see spare.js.
const forged = new Map(), KEPT = 16, FAR = 11;
const forge = (look, far) => finely(() => hammer(look, far));
function hammer(look, far) {
  const key = look + (far ? " far" : ""), old = forged.get(key);
  if (old) { forged.delete(key); forged.set(key, old); return old; }
  const kit = new Kit(), own = (name, at = [0, 0, 0], drawn = 0) => smith(name[0] === "_" ? new Kit() : kit, own, false, drawn && { at, by: BEND * drawn }, far);
  for (const p of drawsOf(look)) if (!p.inside) p.draw(smith(kit, own, false, undefined, far), true);
  const q = Object.entries(kit.parts).map(([kind, l]) => [kind, weld(mergeGeometries(l))]);
  if (forged.size >= KEPT) forged.delete(forged.keys().next().value);
  forged.set(key, q);
  return q;
}
const kitOf = (list) => { const kit = new Kit(); for (const [kind, g] of list) kit.parts[kind] = [g]; return kit; };
// What he puts on a gun, as it is there, only by itself: so the picture of it shows the very thing. Its middle is where a part of the table has its own. on: for which gun it is, "silencer"
// by itself is the one for the automatic, "silencer@pistol" that for the pistol.
function alone(id, on = "smg") {
  const kit = new Kit(), all = new T.Box3();
  extra(smith(kit, () => smith(kit)), on, id);
  for (const g of Object.values(kit.parts).flat()) { g.computeBoundingBox(); all.union(g.boundingBox); }
  const [x, y, z] = all.getCenter(new T.Vector3()).toArray();
  for (const g of Object.values(kit.parts).flat()) g.translate(-x, -y, -z);
  return kit;
}
export const arm = (look) => finely(() => armed(look));
function armed(look) {
  const { k } = read(look), [id, on] = k.split("@");
  if (isMod(id)) return alone(id, on);
  if (!KITS[k]) {
    const kit = new Kit(), one = (far) => kitOf(forge(look, far)).mesh();
    Object.defineProperty(kit, "parts", { get: () => kitOf(forge(look, false)).parts });
    kit.mesh = (parent) => { const g = new T.LOD(); g.addLevel(one(false), 0); g.addLevel(one(true), FAR); parent?.add(g); return g; };
    // Only the one with few corners: for his back, for a boot, for the hands of others.
    kit.small = (parent) => { const g = one(true); parent?.add(g); return g; };
    return kit;
  }
  const kit = new Kit(), of = brushOf(k) === bolted ? tools : brushOf(k), own = (name) => of(name[0] === "_" ? new Kit() : kit, own);
  for (const p of drawsOf(look)) { if (!p.inside) p.draw(of(kit, own)); remains(of(kit, own), p.then); }
  remains(of(kit, own), KITS[k].last);
  // A spear is longer than there is room for on the table: in his hand its shaft goes on for so much more between these two places.
  const { from, to, more } = KITS[k]?.held || {};
  if (more) for (const g of Object.values(kit.parts).flat()) { const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + more * max(0, min(1, (p.getY(i) - from) / (to - from)))); }
  return kit;
}
