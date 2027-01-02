// The brush weapons are drawn with. It knows the same words as the one in gunparts.js (slab, rod, lathe, pin, mark ...), and [along the barrel, down to the
// grip] means the same, but what it leaves is no toy: every edge is broken, in a width of its own, and knows that it is rubbed there, faces have pockets cut
// into them with a floor and with dirt in their corners, a muzzle is a real hole, screws have a place for a key. What things are made of: gunmetal.js.
// Whoever draws in the old words with the old colours gets dark steel and oiled wood all the same, see aged().
import * as T from "three";
import { wire } from "./gunwire.js";
import { TONE, aged, isStuff, laid, skinned } from "./gunmetal.js";
export { ruler } from "./gunmetal.js";

const P = Math.PI, { abs, acos, atan2, ceil, cos, floor, hypot, max, min, round, sin } = Math;
const area = (l) => l.reduce((a, [x, y], i) => a + x * l[(i + 1) % l.length][1] - l[(i + 1) % l.length][0] * y, 0) / 2;
const around = (l) => l.reduce((a, [x, y], i) => a + hypot(l[(i + 1) % l.length][0] - x, l[(i + 1) % l.length][1] - y), 0);

// ---------- triangles ----------
// A corner is [where, which way it looks, how much it is rubbed, how much dirt is there].
class Heap {
  pos = []; nor = []; edge = []; dirt = []; uv = [];
  tri(a, b, c) {
    const [p, q, r] = [a[0], b[0], c[0]], u = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], v = [r[0] - p[0], r[1] - p[1], r[2] - p[2]], n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    if (hypot(...n) < 1e-12) return;
    const s = [0, 1, 2].reduce((t, i) => t + n[i] * (a[1][i] + b[1][i] + c[1][i]), 0);
    for (const o of s < 0 ? [a, c, b] : [a, b, c]) { this.pos.push(...o[0]); this.nor.push(...o[1]); this.edge.push(o[2] || 0); this.dirt.push(o[3] || 0); if (o[4]) this.uv.push(o[4][0], o[4][1]); }
  }
  quad(a, b, c, d) { this.tri(a, b, c); this.tri(a, c, d); }
  geo() {
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(this.pos, 3)); g.setAttribute("normal", new T.Float32BufferAttribute(this.nor, 3));
    Object.assign(g.userData, { edge: this.edge, dirt: this.dirt });
    return g;
  }
}

// ---------- a side view, cut out ----------
// A line with all that its edge has to know. pts: [along, down, how round the corner is, how wide the edge is broken that begins here]. inner: the rim of a hole.
// plain: small things are not worth the additional corners, FEW: nor is anything that is seen from far away. small: a slot or a pocket, its corners are round enough with one step, and below that they are sharp.
// LARGE: from that size on there is room on a face for more than its broken edge: the rubbing runs out on it.
const FEW = 2, LARGE = 0.014;
function outline(pts, wide, inner, plain, small = 0) {
  const M = pts.length;
  let l = pts.flatMap((p, i) => {
    const r = p[2] || 0, a = pts[(i || M) - 1], b = pts[(i + 1) % M], w0 = a[3] ?? wide, w1 = p[3] ?? wide;
    if (!r || (small && r < small)) return [[p[0], p[1], w1]];
    const to = (q) => { const d = hypot(q[0] - p[0], q[1] - p[1]), k = min(r, d * 0.48) / d; return [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k]; }, A = to(a), B = to(b), bow = abs(atan2((p[0] - a[0]) * (b[1] - p[1]) - (p[1] - a[1]) * (b[0] - p[0]), (p[0] - a[0]) * (b[0] - p[0]) + (p[1] - a[1]) * (b[1] - p[1]))), n = max(1, min(small ? (r > 0.008 ? 2 : 1) : r > 0.03 ? 4 : r > 0.012 ? 3 : r > 0.005 ? 2 : 1, ceil(bow / (plain === FEW ? 0.9 : 0.5))));
    return Array.from({ length: n + 1 }, (_, j) => { const u = j / n, v = 1 - u; return [v * v * A[0] + 2 * u * v * p[0] + u * u * B[0], v * v * A[1] + 2 * u * v * p[1] + u * u * B[1], j === n ? w1 : w0 + ((w1 - w0) * (j + 0.5)) / n]; });
  });
  l = l.filter((p, i) => { const q = l[(i + 1) % l.length]; return hypot(p[0] - q[0], p[1] - q[1]) > 1e-5; });
  if (area(l) > 0 === inner) { const n = l.length; l = l.map((_, i) => [...l[n - 1 - i].slice(0, 2), l[(2 * n - 2 - i) % n][2]]); }
  const look = () => l.map((p, i) => { const q = l[(i + 1) % l.length], d = hypot(q[0] - p[0], q[1] - p[1]) || 1; return [(q[1] - p[1]) / d, (p[0] - q[0]) / d, d]; });
  let en = look();
  // Where it stands out it is rubbed, where it goes in dirt stays. A wide bend is rubbed less than a narrow one.
  const bends = l.map((_, i) => { const a = en[(i || l.length) - 1], c = en[i], w = atan2(a[0] * c[1] - a[1] * c[0], a[0] * c[0] + a[1] * c[1]), r = min(a[2], c[2]) / (abs(w) || 1); return { rub: w < 0.12 ? 0 : w > 0.6 ? 0.9 : max(0, min(0.9, 1.25 - r / 0.016)) * min(1, w / 0.3), dust: w < -0.3 ? min(0.65, -w * 0.6) : 0 }; });
  if (!plain) {
    const S = 0.0075, all = [], know = [];
    l.forEach((p, i) => {
      const j = (i + 1) % l.length, q = l[j], d = en[i][2], on = (u) => { all.push([p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u, p[2]]); know.push({ rub: 0, dust: 0 }); };
      all.push(p); know.push(bends[i]);
      if (d > 6 * S) { if (bends[i].rub + bends[i].dust > 0.05) on(S / d); if (bends[j].rub + bends[j].dust > 0.05) on(1 - S / d); }
    });
    l = all; en = look(); bends.splice(0, bends.length, ...know);
  }
  return {
    l, en, bends, n: l.length, wide: l.map((p) => p[2]),
    soft: l.map((_, i) => { const a = en[(i || l.length) - 1], c = en[i]; return a[0] * c[0] + a[1] * c[1] > 0.7; }),
    mid: l.map((_, i) => { const a = en[(i || l.length) - 1], c = en[i], d = hypot(a[0] + c[0], a[1] + c[1]) || 1; return [(a[0] + c[0]) / d, (a[1] + c[1]) / d]; }),
  };
}
// The same line drawn together: every side moves inwards by its own number in "far", or outwards. A side for which there is no room any more goes, as it does when one
// files a round corner down for long enough: so the line never crosses itself. Returns where every corner is then.
function inset({ l, en, n }, far) {
  const live = l.map((_, i) => i), cross = (i, j) => { const a = en[i], c = en[j], D = a[0] * c[1] - a[1] * c[0], p = l[j], q = l[(i + 1) % n]; if (abs(D) < 0.1) return [(p[0] + q[0]) / 2 - (a[0] * far[i] + c[0] * far[j]) / 2, (p[1] + q[1]) / 2 - (a[1] * far[i] + c[1] * far[j]) / 2]; const u = a[0] * q[0] + a[1] * q[1] - far[i], v = c[0] * p[0] + c[1] * p[1] - far[j]; return [(u * c[1] - v * a[1]) / D, (v * a[0] - u * c[0]) / D]; };
  let at = [];
  for (let round2 = 0; round2 < n; round2++) {
    at = live.map((e, k) => cross(live[(k || live.length) - 1], e));
    let worst = -1e-7, bad = -1;
    live.forEach((e, k) => { const a = at[k], b = at[(k + 1) % at.length], d = (b[0] - a[0]) * -en[e][1] + (b[1] - a[1]) * en[e][0]; if (d < worst) { worst = d; bad = k; } });
    if (bad < 0 || live.length < 4) break;
    live.splice(bad, 1);
  }
  // A corner whose side has gone stands where the two sides next to it meet.
  let k = 0;
  return l.map((_, i) => { while (k < live.length && live[k] < i) k++; return at[k % live.length]; });
}
// How near two lines come to each other.
function gap(P2, Q) {
  let d = 1e9;
  for (const [A, B] of [[P2, Q], [Q, P2]]) for (const p of A) B.forEach((a, i) => { const b = B[(i + 1) % B.length], x = b[0] - a[0], y = b[1] - a[1], u = max(0, min(1, ((p[0] - a[0]) * x + (p[1] - a[1]) * y) / (x * x + y * y || 1))); d = min(d, hypot(p[0] - a[0] - x * u, p[1] - a[1] - y * u)); });
  return d;
}
const holds = (l, [x, y]) => { let c = false; for (let i = 0, j = l.length - 1; i < l.length; j = i++) if (l[i][1] > y !== l[j][1] > y && x < ((l[j][0] - l[i][0]) * (y - l[i][1])) / (l[j][1] - l[i][1]) + l[i][0]) c = !c; return c; };
const flat = (l) => l.map((p) => new T.Vector2(p[0], p[1]));
// Pockets that do not lie within their face, and faces that do not close, are noted here: for the tests and for whoever draws.
export const MISFITS = [];
// Fills what lies within the first line and outside the others. Returns the corners of every triangle.
function fill(lines) {
  const clean = lines.map((l) => l.filter((p, i) => { const q = l[(i + 1) % l.length]; return hypot(p[0] - q[0], p[1] - q[1]) > 1e-6; })), all = clean.flat(), list = T.ShapeUtils.triangulateShape(flat(clean[0]), clean.slice(1).map(flat)).map((t) => t.map((i) => all[i]));
  const want = clean.reduce((a, l, i) => a + (i ? -1 : 1) * abs(area(l)), 0), got = list.reduce((a, t) => a + abs(area(t)), 0);
  if (abs(want - got) > 0.02 * want + 1e-7) MISFITS.push({ want, got, line: clean[0] });
  return list;
}
// thick: across. bevel: how deep its edge is broken, and how wide where the corner does not say it. hole: what one can look through. pocket: what is cut into its
// faces: { pts, deep, rim, side: -1 or 1, or both, kind, hex, relief: its floor is made of something else, pocket: cut into that floor }.
// side: only this face is there, the other one nobody ever sees. Returns what it is made of, piece by piece: [heap, the pocket whose floor it is].
export function forge(pts, thick, { bevel = 0.004, steps = 2, hole = [], pocket = [], band = 0.006, side = 0, dirt = 0, few = false } = {}) {
  pocket = pocket.map((q) => (Array.isArray(q) ? { pts: q } : q));
  if (bevel < 0.0096 || few) steps = 1;
  const half = thick / 2, size = abs(area(pts)), main = new Heap(), out = [[main, null]], room = (2 * (abs(area(pts)) - hole.reduce((a, h) => a + abs(area(h)), 0))) / (around(pts) + hole.reduce((a, h) => a + around(h), 0));
  const plain = few ? FEW : min(room, thick) < 0.019, sides = side ? [side] : [-1, 1];
  // Where the edge ends on the face, and how far from there on it is rubbed.
  const ready = (L, more, back = 0) => { L.a ??= inset(L, L.wide); L.b = more ? inset(L, L.wide.map((w) => w + more)) : L.a; if (back) L.c = inset(L, L.wide.map(() => -back)); return L; };
  // Where a pocket comes near to the edge there is less room for what is rubbed.
  const near = (list) => { const all = list.map((q) => { const w = (2 * abs(area(q.pts))) / around(q.pts), rim = q.rim ?? 0.0018, tiny = w < 0.022 || q.plain; return { q, rim, tiny, run: w < 0.022 ? 0 : min(0.009, w * 0.32), L: ready(outline(q.pts, rim, true, tiny, 0.0035), 0) }; }); return all; };
  // Where there is no room between a hole and the edge, both are broken less.
  let b = min(bevel, half * 0.9), rims;
  for (let k = 1, i = 0; i < 5; k *= 0.7, i++) {
    const w = bevel * k, thin = min(w * 0.7, 0.0032);
    b = min(w, half * 0.9);
    rims = [Object.assign(outline(pts.map((p) => (p[3] === undefined ? p : [p[0], p[1], p[2], p[3] * k])), w, false, plain), { deep: b }), ...hole.map((h) => Object.assign(outline(h, thin, true, few ? FEW : true, 0.0015), { deep: min(b, thin) }))];
    for (const L of rims) ready(L, 0);
    if (rims.every((L, j) => !j || (L.a.every((p) => holds(rims[0].a, p)) && rims.every((M, n) => n === j || gap(L.a, M.a) > 0.0006)))) break;
  }
  const free = plain || size < LARGE ? 0 : max(0, min(band, (room * 0.85 - 2 * b) / 2.4)), cutIn = near(pocket), brim = max(0, min(free, ...rims.flatMap((L, i) => rims.slice(i + 1).map((M) => gap(L.a, M.a) * 0.42)), ...cutIn.flatMap(({ L, tiny }) => rims.map((M) => gap(L.a, M.a) * (tiny ? 0.9 : 0.55)))));
  // A wide edge is broken in two steps and shows by itself where it is rubbed.
  const over = brim > 0.0015 && steps < 2;
  // A slot has no room for more than a broken edge.
  for (const [i, L] of rims.entries()) ready(L, over && !i ? brim : 0);
  // u: how far over the edge, 0: still the wall, 1: on the face, 2: where nobody rubs it any more. -1: the other way, into a pocket.
  const at = (L, i, u, h) => { const p = L.l[i], q = L.a[i]; if (u < 0) return [h, L.c[i][0], L.c[i][1]]; if (u > 1) return [h, L.b[i][0], L.b[i][1]]; return [h, p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u]; };
  const wallOf = (L, i, e) => (L.soft[i] ? L.mid[i] : L.en[e]), tilt = (L, i, e, s, c, q) => { const m = wallOf(L, i, e); return [s * q, m[0] * c, m[1] * c]; };
  for (const [hollow, L] of rims.entries()) for (let i = 0; i < L.n; i++) {
    const K = hollow ? 1 : min(2, steps), j = (i + 1) % L.n, rub = (v, e) => max(e, L.bends[v].rub), wet = (v) => max(dirt, L.bends[v].dust), h = half - L.deep, in1 = min(0.006, h * 0.45);
    // The wall, rubbed at both its ends.
    const rows = few || hollow || size < LARGE ? [[h, 0.3], [-h, 0.3]] : h > 0.016 ? [[h, 0.58], [h - in1, 0], [in1 - h, 0], [-h, 0.58]] : [[h, 0.3], [-h, 0.3]];
    for (let r = 1; r < rows.length; r++) { const c = ([x, e], v) => [at(L, v, 0, x), tilt(L, v, i, 0, 1, 0), rub(v, e), wet(v)]; main.quad(c(rows[r - 1], i), c(rows[r - 1], j), c(rows[r], j), c(rows[r], i)); }
    for (const s of sides) {
      const ring = (v, k) => { const w = ((k / K) * P) / 2, wide = L.wide[i] || L.deep, c = L.deep * cos(w), q = wide * sin(w), d = hypot(c, q) || 1; return [at(L, v, 1 - cos(w), s * (h + L.deep * sin(w))), tilt(L, v, i, s, c / d, q / d), K > 1 ? 0.64 + (wide > 0.0075 ? -0.56 : 0.36) * sin(2 * w) : 0.9, L.bends[v].dust * 0.6 + dirt]; };
      for (let k = 0; k < K; k++) main.quad(ring(i, k), ring(j, k), ring(j, k + 1), ring(i, k + 1));
      if (over && !hollow) { const c = (v, u, e) => [at(L, v, u, s * half), [s, 0, 0], e, dirt]; main.quad(c(i, 1, 0.62), c(j, 1, 0.62), c(j, 2, 0), c(i, 2, 0)); }
    }
  }
  // A flat face with pockets in it. lines: its border and its holes, [along, down].
  const face = (heap, lines, x, s, pockets, wet) => {
    const cuts = pockets.filter(({ q }) => !q.side || q.side === s);
    for (const c of cuts) { if (!lines.every((l, i) => c.L.a.every((p) => holds(l, p) === !i))) MISFITS.push(c.q.pts); const room2 = min(...lines.map((l) => gap(c.L.a, l)), ...cuts.map((o) => (o === c ? 1 : gap(c.L.a, o.L.a) / 2))), more = c.tiny ? 0 : min(0.0035, room2 * 0.6); c.bare = more < 0.0009; ready(c.L, c.bare ? 0 : more, c.run); }
    for (const t of fill([...lines, ...cuts.map(({ L }) => L.b)])) heap.tri(...t.map((p) => [[x, p[0], p[1]], [s, 0, 0], 0, wet]));
    for (const { q, L, rim, run, bare } of cuts) {
      const deep = q.deep ?? 0.005, low = x - s * deep, mine = q.kind || q.hex !== undefined || q.relief ? new Heap() : heap, soil = q.dirt ?? 0.62, up = [s, 0, 0];
      // How steep its rim is: nearly upright where something has been cut, hardly so where it is only pressed in, and then nobody rubs it. k: 0 the face, 1 the rim, 2 upright.
      const fall = min(rim, deep), steep = atan2(fall, rim), sharp = min(1, max(0, (fall / rim - 0.45) * 2.5)), slope = (k) => { const w = k < 1 ? steep * k : steep + (P / 2 - steep) * (k - 1); return { c: sin(w), q: cos(w) }; };
      if (mine !== heap) out.push([mine, q]);
      for (let i = 0; i < L.n; i++) {
        const j = (i + 1) % L.n, ring = (to, a, b) => to.quad(...[[i, a], [j, a], [j, b], [i, b]].map(([v, [u, h, n, e, d]]) => [at(L, v, u, h), n.length ? n : tilt(L, v, i, s, n.c, n.q), e, d]));
        if (!bare) ring(heap, [2, x, up, 0, wet], [1, x, up, 0.6 * sharp, wet]);
        ring(heap, [1, x, slope(0.5), 0.85 * sharp, 0], [0, x - s * fall, deep > rim ? slope(1.5) : slope(0.5), 0.75 * sharp, 0.1]);
        if (deep > rim) ring(heap, [0, x - s * rim, { c: 1, q: 0 }, 0.1, 0.2], [0, low, { c: 1, q: 0 }, 0, 0.85]);
        if (run) ring(mine, [0, low, up, 0, min(0.9, soil * 1.5)], [-1, low, up, 0, soil * 0.3]);
      }
      if (!q.open) face(mine, [run ? L.c : L.l.map((p) => p.slice(0, 2))], low, s, near((q.pocket || []).map((z) => (Array.isArray(z) ? { pts: z } : z))), run ? soil * 0.3 : soil);
    }
  };
  for (const s of sides) face(main, rims.map((L) => L.b), s * half, s, cutIn, dirt);
  return out;
}

// The same outline further in by so much, and only from "from" to "to" down the grip: so a field of diamonds fits the wood it is cut into.
export function within(pts, far, from = -9, to = 9) {
  const L = outline(pts, 0, false, true), half = (l, z, s) => l.flatMap((p, i) => { const q = l[(i + 1) % l.length], a = s * (p[1] - z), b = s * (q[1] - z), on = [p[0] + ((q[0] - p[0]) * a) / (a - b || 1), z]; return a >= 0 ? (b >= 0 ? [p] : [p, on]) : b >= 0 ? [on] : []; });
  return half(half(inset(L, L.wide.map(() => far)), from, 1), to, -1).filter((p, i, l) => { const q = l[(i + 1) % l.length]; return hypot(p[0] - q[0], p[1] - q[1]) > 0.0008; });
}

// ---------- turned on a lathe ----------
// So many sides something round needs: nowhere is it a millimetre away from a circle, and on the bench nobody sees more.
const ribs = (r, most = 16) => max(8, min(most, ceil(P / acos(1 - min(0.5, 0.0009 / max(r, 1e-4))))));
// pts: [how thick, how far along], as everywhere. Where it stands out its edge is broken and rubbed, where two thicknesses meet there is dirt. cut: how much is broken.
export function turned(pts, seg = 18, { cut = 0.0016, unit = 0, few = false } = {}) {
  const h = new Heap(), l = pts.filter((p, i) => !i || hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) > 1e-6), n = l.length - 1, run = [], R = max(...l.map((p) => p[0]));
  for (let i = 0; i < n; i++) { const [a, b] = [l[i], l[i + 1]], d = hypot(b[0] - a[0], b[1] - a[1]); run.push({ a, b, d, n: [(b[1] - a[1]) / d, (a[0] - b[0]) / d] }); }
  const closed = hypot(l[0][0] - l[n][0], l[0][1] - l[n][1]) < 1e-6, turn = (i) => { const p = run[i - 1] || (closed && run[n - 1]), q = run[i] || (closed && run[0]); return p && q && l[i % n][0] > 1e-4 ? atan2(p.n[0] * q.n[1] - p.n[1] * q.n[0], p.n[0] * q.n[0] + p.n[1] * q.n[1]) : 0; };
  const bend = Array.from({ length: n + 1 }, (_, i) => turn(i)), rows = [], strip = (p, q) => rows.push([p, q]), mix = (a, b, u) => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u], soft = (p, q) => { const d = hypot(p[0] + q[0], p[1] + q[1]) || 1; return [(p[0] + q[0]) / d, (p[1] + q[1]) / d]; };
  run.forEach(({ a, b, d, n: m }, i) => {
    // The edge of a narrow step is only rubbed, there is no room to break it.
    const broken = (w) => w > 0.35 && d > 0.0024 && R > 0.0065, c0 = broken(bend[i]) ? min(cut, d * 0.34) : 0, c1 = broken(bend[i + 1]) ? min(cut, d * 0.34) : 0, A = mix(a, b, c0 / d), B = mix(a, b, 1 - c1 / d), W = min(0.005, d * 0.3), end = (w, c) => (few ? [0.2, 0] : c ? [0.6, 0] : w > 0.35 ? [0.45, 0] : w < -0.35 ? [0, 0.62] : [0, 0]);
    const s0 = end(bend[i], c0), s1 = end(bend[i + 1], c1), prev = run[i - 1] || (closed && run[n - 1]), next = run[i + 1] || (closed && run[0]), n0 = prev && abs(bend[i]) <= 0.35 ? soft(prev.n, m) : m, n1 = next && abs(bend[i + 1]) <= 0.35 ? soft(next.n, m) : m;
    // A narrow ring is rubbed all over.
    const stops = few || d < 0.0045 ? [[A, n0, ...s0], [B, n1, ...s1]] : d < 0.03 ? [[A, n0, s0[0] * 0.5, s0[1] * 0.7], [B, n1, s1[0] * 0.5, s1[1] * 0.7]] : [[A, n0, ...s0], ...(s0[0] + s0[1] ? [[mix(a, b, (c0 + W) / d), m, 0, 0]] : []), ...(s1[0] + s1[1] ? [[mix(a, b, 1 - (c1 + W) / d), m, 0, 0]] : []), [B, n1, ...s1]];
    for (let k = 1; k < stops.length; k++) strip(stops[k - 1], stops[k]);
    if (c1 && next) { const q = soft(m, next.n); strip([B, soft(m, q), 0.92, 0], [mix(next.a, next.b, min(cut, next.d * 0.34) / next.d), soft(next.n, q), 0.92, 0]); }
  });
  seg = few ? seg : min(seg, ribs(R));
  const uv = [], full = 2 * P * R, long = unit ? max(1, round(full / unit)) * unit : full;
  for (const [p, q] of rows) for (let i = 0; i < seg; i++) {
    const c = ([[r, y], [nr, ny], e, d], j) => { const w = (j / seg) * 2 * P, s = sin(w), k = cos(w); return [[s * r, y, k * r], [s * nr, ny, k * nr], e, d, [(j / seg) * long, y]]; }, [A, B, C, D] = [c(p, i), c(p, i + 1), c(q, i + 1), c(q, i)];
    for (const t of [[A, B, C], [A, C, D]]) { const was = h.edge.length; h.tri(...t); if (h.edge.length > was) { const k = h.pos.length / 3 - 3; for (let v = 0; v < 3; v++) { const o = t.find((z) => abs(z[0][0] - h.pos[(k + v) * 3]) + abs(z[0][1] - h.pos[(k + v) * 3 + 1]) + abs(z[0][2] - h.pos[(k + v) * 3 + 2]) < 1e-9); uv.push(...o[4]); } } }
  }
  const g = h.geo();
  // Its two ends are smooth, whatever is cut into it around.
  g.userData.ends = Array.from({ length: h.edge.length }, (_, i) => abs(h.nor[i * 3 + 1]) > 0.72);
  g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  return g;
}

// ---------- along the barrel ----------
// Something whose cut is the same all along, or changes from place to place: rows: [how far along, its cut: [across, down] all the way round]. Every cut has as many
// corners as the others. Corners are broken by "bevel", both ends as well. open: no lid at the ends.
export function drawn(rows, { bevel = 0.0025, open = false, dirt = 0, few = false } = {}) {
  const h = new Heap(), B = 0.005, across = rows[0][1].map((v) => v[0]), deep = rows[0][1].map((v) => v[1]);
  // A thin one is all edge, and a round one has corners enough.
  few ||= !bevel || across.length > 14 || max(max(...across) - min(...across), max(...deep) - min(...deep)) < 0.022;
  // Where there is no room for the rubbing to run out it would be white all over.
  const worn = few ? 0.28 : 0.6;
  // Around one cut: where it goes, which way it looks, how much it is rubbed. What kind of corner each of them is the first row says for all of them, so that every
  // row has the same corners, also where the thing grows thinner.
  const turnOf = (en, i) => { const a = en[(i || en.length) - 1], c = en[i]; return atan2(a[0] * c[1] - a[1] * c[0], a[0] * c[0] + a[1] * c[1]); }, loop = (sec) => { const s = area(sec) > 0 ? sec : [...sec].reverse(), n = s.length; return { s, n, en: s.map((p, i) => { const q = s[(i + 1) % n], d = hypot(q[0] - p[0], q[1] - p[1]) || 1e-9; return [(q[1] - p[1]) / d, (p[0] - q[0]) / d, d]; }) }; };
  const plan = (({ n, en }) => en.map((c, i) => { const w = turnOf(en, i), a = en[(i || n) - 1]; return w > 0.35 ? { out: 1, before: !few && a[2] > 0.014, after: !few && c[2] > 0.014 } : w < -0.35 ? { in: 1 } : {}; }))(loop(rows[0][1]));
  const cut = (sec) => {
    const { s, n, en } = loop(sec), out = [];
    s.forEach((p, i) => {
      const a = en[(i || n) - 1], c = en[i], k = plan[i], q = s[(i + 1) % n], o = s[(i || n) - 1], on = (to, d, v) => { const u = min(0.45, v / d); return [p[0] + (to[0] - p[0]) * u, p[1] + (to[1] - p[1]) * u]; };
      if (k.out) { const v = min(bevel * (p[2] ?? 1), a[2] * 0.3, c[2] * 0.3), m = [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2], l = hypot(...m) || 1; if (k.before) out.push([on(o, a[2], v + min(B, a[2] * 0.2)), a, 0, a]); out.push([on(o, a[2], v), a, worn, [m[0] / l, m[1] / l]], [on(q, c[2], v), c, worn, c]); if (k.after) out.push([on(q, c[2], v + min(B, c[2] * 0.2)), c, 0, c]); }
      else if (k.in) out.push([p, a, 0, c, 0.6]);
      else { const m = [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2], l = hypot(...m) || 1; out.push([p, [m[0] / l, m[1] / l], 0, [m[0] / l, m[1] / l]]); }
    });
    return out;
  };
  const all = rows.map(([y, sec]) => [y, cut(sec)]), n = all[0][1].length;
  // in: how far the cut is drawn together there.
  const corner = ([y, c], i, side, e = 0, slope = 0) => { const q = c[i], m = side ? q[3] : q[1], d = hypot(1, slope); return [[q[0][0], y, q[0][1]], [m[0] / d, slope / d, m[1] / d], max(q[2], e), max(dirt, q[4] || 0)]; };
  const lean = (A, C, i) => { const m = A[1][i][3]; return -((C[1][i][0][0] - A[1][i][0][0]) * m[0] + (C[1][i][0][1] - A[1][i][0][1]) * m[1]) / (C[0] - A[0] || 1); };
  for (let r = 1; r < all.length; r++) {
    const A = all[r - 1], C = all[r], first = r === 1 && !open, last = r === all.length - 1 && !open, mid = (u) => [A[0] + (C[0] - A[0]) * u, A[1].map((q, i) => [[q[0][0] + (C[1][i][0][0] - q[0][0]) * u, q[0][1] + (C[1][i][0][1] - q[0][1]) * u], ...q.slice(1)])], d = C[0] - A[0], e = min(bevel, d * 0.2), w = min(0.006, d * 0.25);
    const cuts = [[first ? mid(e / d) : A, first ? worn : 0], ...(first && !few ? [[mid((e + w) / d), 0]] : []), ...(last && !few ? [[mid(1 - (e + w) / d), 0]] : []), [last ? mid(1 - e / d) : C, last ? worn : 0]];
    for (let k = 1; k < cuts.length; k++) for (let i = 0; i < n; i++) { const j = (i + 1) % n, s = lean(A, C, i), [p, e0] = cuts[k - 1], [q, e1] = cuts[k]; h.quad(corner(p, i, 1, e0, s), corner(p, j, 0, e0, s), corner(q, j, 0, e1, s), corner(q, i, 1, e1, s)); }
    for (const [is, row, out, s] of [[first, A, cuts[0][0], -1], [last, C, cuts.at(-1)[0], 1]]) if (is) {
      const mx = row[1].reduce((a, q) => a + q[0][0], 0) / n, mz = row[1].reduce((a, q) => a + q[0][1], 0) / n, size = max(...row[1].map((q) => hypot(q[0][0] - mx, q[0][1] - mz))), small = (q) => { const k = 1 - e / size; return [mx + (q[0][0] - mx) * k, mz + (q[0][1] - mz) * k]; }, lid = row[1].map(small);
      for (let i = 0; i < n; i++) { const j = (i + 1) % n, m = row[1][i][3], o = (v, side) => { const q = corner(out, v, side, 0.92); return [q[0], [q[1][0] * 0.87, s * 0.5, q[1][2] * 0.87], 0.92, dirt]; }, t = (v) => [[lid[v][0], row[0], lid[v][1]], [m[0] * 0.5, s * 0.87, m[1] * 0.5], 0.92, dirt]; h.quad(o(i, 1), o(j, 0), t(j), t(i)); }
      for (const f of fill([lid])) h.tri(...f.map((p) => [[p[0], row[0], p[1]], [0, s, 0], 0.15, dirt]));
    }
  }
  return h.geo();
}

// ---------- a skin over ribs ----------
// What has been carved, sewn, wound or cast and has no flat side: rings, one behind the other, each of them goes around once, [across, along, down], and all have as many points.
// A ring may say as well how much it is rubbed and how dirty it is there: { pts, rub, dirt }, a number, or one for every point. Where two faces meet more sharply than crease they
// keep an edge, everything else is smooth. bevel: so much its two ends are broken, worn: and rubbed there. open: nobody looks at its ends. loop: after the last ring comes the first
// one again. wrap: what is woven, wound or cut into it goes around with it, otherwise it is a solid piece one sees the grain of, like wood. fine: so many times finer it is woven.
const less = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], over = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dots = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], unit = (a) => { const l = hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const blend = (a, b, u) => a.map((v, i) => v + (b[i] - v) * u), center = (l) => l.reduce((a, p) => [a[0] + p[0] / l.length, a[1] + p[1] / l.length, a[2] + p[2] / l.length], [0, 0, 0]), plainRing = (r) => (Array.isArray(r) ? r : r.pts);
const around3 = (l) => { const c = center(l); return l.reduce((a, p, i) => { const n = over(less(p, c), less(l[(i + 1) % l.length], c)); return [a[0] + n[0], a[1] + n[1], a[2] + n[2]]; }, [0, 0, 0]); };
export function skin(rings, { crease = 0.62, bevel = 0.0016, worn = 0.8, open = false, loop = false, wrap = false, fine = 1 } = {}) {
  const h = new Heap(), of = (v, i) => (Array.isArray(v) ? v[i] : v) || 0;
  let all = rings.map((r) => ({ rub: 0, dirt: 0, ...(Array.isArray(r) ? { pts: r } : r) }));
  const n = all[0].pts.length;
  if (!open && !loop && bevel) {
    const end = (a, b) => { const c = center(a.pts), far = hypot(...less(center(b.pts), c)) || 1, at = (d, rub) => ({ ...a, rub, pts: a.pts.map((p, i) => blend(p, b.pts[i], min(0.45, d / far))) }); return [{ ...a, rub: worn, pts: a.pts.map((p) => blend(p, c, min(0.5, bevel / (hypot(...less(p, c)) || 1)))) }, at(bevel, worn), ...(far > 0.012 ? [at(bevel + 0.0055, a.rub)] : [])]; };
    all = [...end(all[0], all[1]), ...all.slice(1, -1), ...end(all.at(-1), all.at(-2)).reverse()];
  }
  const R = all.length, rows = loop ? R : R - 1, P3 = (r, i) => all[r % R].pts[i % n], mids = all.map((r) => center(r.pts));
  let sense = 0;
  for (let r = 0; r < rows; r++) sense += dots(around3(all[r].pts), less(mids[(r + 1) % R], mids[r]));
  const s = sense < 0 ? -1 : 1, flats = Array.from({ length: rows }, (_, r) => Array.from({ length: n }, (_, i) => { const m = over(less(P3(r + 1, i + 1), P3(r, i)), less(P3(r + 1, i), P3(r, i + 1))); return [m[0] * s, m[1] * s, m[2] * s]; })), units = flats.map((l) => l.map(unit)), sharp = cos(crease);
  const look = (r, i, own) => { const m = [0, 0, 0]; for (const a of [r - 1, r]) { const q = loop ? (a + R) % R : a; if (q < 0 || q >= rows) continue; for (const b of [i - 1, i]) { const j = (b + n) % n; if (dots(units[q][j], own) > sharp) for (let c = 0; c < 3; c++) m[c] += flats[q][j][c]; } } return m[0] || m[1] || m[2] ? unit(m) : own; };
  // So far around and so far along it lies, for the picture that goes with it.
  const wide = max(...all.map((r) => r.pts.reduce((a, p, i) => a + hypot(...less(r.pts[(i + 1) % n], p)), 0))) / n, run = [0], off = [abs(all[0].pts[0][1] * 7.31) % 1, abs(all[0].pts[0][2] * 5.17) % 1];
  for (let r = 1; r <= R; r++) run.push(run[r - 1] + hypot(...less(mids[r % R], mids[r - 1])));
  const corner = (r, i, own) => { const q = all[r % R]; return [P3(r, i), look(r % R, i % n, own), of(q.rub, i % n), of(q.dirt, i % n), ...(wrap ? [[(i * wide + off[0]) * fine, (run[r] + off[1]) * fine]] : [])]; };
  for (let r = 0; r < rows; r++) for (let i = 0; i < n; i++) { const own = units[r][i]; h.quad(corner(r, i, own), corner(r, i + 1, own), corner(r + 1, i + 1, own), corner(r + 1, i, own)); }
  if (!open && !loop) for (const [r, way] of [[0, -s], [R - 1, s]]) {
    const q = all[r], d = unit(around3(q.pts)), u = unit(over(d, abs(d[0]) < 0.8 ? [1, 0, 0] : [0, 1, 0])), v = over(d, u), look2 = [d[0] * way, d[1] * way, d[2] * way];
    for (const t of fill([q.pts.map((p, i) => { const e = less(p, mids[r]); return [dots(e, u), dots(e, v), i]; })])) h.tri(...t.map(([a, b, i]) => [q.pts[i], look2, of(q.rub, i) * 0.4, of(q.dirt, i), ...(wrap ? [[(a + off[0]) * fine, (b + off[1]) * fine]] : [])]));
  }
  const g = h.geo();
  if (wrap) { g.setAttribute("uv", new T.Float32BufferAttribute(h.uv, 2)); g.userData.wound = true; }
  return g;
}
// The same with fewer corners: only those that stand out by more than "off" from the line between their neighbours, around it and along it. most: no more than so many around. full: what they
// know of their wear stays. over: it lies on something that has lost corners as well, and has to cover it: so much thicker it gets.
export function fewer(rings, off = 0.006, { most = 99, loop = false, full = false, over = false, even = false } = {}) {
  const all = rings.map(plainRing), n = all[0].length, mids = all.map(center);
  // How far v is from the line between p and q.
  const from = (p, q, v) => { const x = q[0] - p[0], y = q[1] - p[1], z = q[2] - p[2], a = v[0] - p[0], b = v[1] - p[1], c = v[2] - p[2], u = max(0, min(1, (a * x + b * y + c * z) / (x * x + y * y + z * z || 1))); return hypot(a - x * u, b - y * u, c - z * u); };
  const sift = (a, b, off2, keep, far) => { const todo = [[a, b]]; while (todo.length) { const [c, d] = todo.pop(); let worst = off2, at = -1; for (let k = c + 1; k < d; k++) { const e = far(c, d, k); if (e > worst) { worst = e; at = k; } } if (at >= 0) { keep.add(at); todo.push([c, at], [at, d]); } } };
  // Around: what one ring of them needs all of them get. It begins where it always begins, and opposite. even: nobody looks so closely, every so many is enough.
  const some = all.length > 12 ? all.filter((_, k) => k % ceil(all.length / 12) === 0) : all, round2 = (off2) => { const keep = new Set([0, n >> 1]), e = (a, b, k) => { let m = 0; for (const l of some) m = max(m, from(l[a], l[b % n], l[k])); return m; }; sift(0, n >> 1, off2, keep, e); sift(n >> 1, n, off2, keep, e); return [...keep].sort((a, b) => a - b); };
  let pick = even ? Array.from({ length: min(n, most) }, (_, i) => floor((i * n) / min(n, most))) : round2(off); for (let k = 1.5; pick.length > most && k < 30; k *= 1.5) pick = round2(off * k);
  if (pick.length < 3) pick = [0, floor(n / 3), floor((2 * n) / 3)];
  const keep = new Set([0, all.length - 1]);
  if (loop) { const step = max(1, round(all.length / (full ? 16 : 8))); all.forEach((_, k) => k % step || keep.add(k)); if ((all.length - 1) % step) keep.delete(all.length - 1); }
  else if (all.length > 2) sift(0, all.length - 1, off, keep, (a, b, k) => { const p = mids[a], q = mids[b], c = mids[k], x = q[0] - p[0], y = q[1] - p[1], z = q[2] - p[2], u = max(0, min(1, ((c[0] - p[0]) * x + (c[1] - p[1]) * y + (c[2] - p[2]) * z) / (x * x + y * y + z * z || 1))); let m = 0; for (const i of pick) { const A = all[a][i], B = all[b][i], C = all[k][i]; m = max(m, hypot(C[0] - A[0] - (B[0] - A[0]) * u, C[1] - A[1] - (B[1] - A[1]) * u, C[2] - A[2] - (B[2] - A[2]) * u)); } return m; });
  const part = (v) => (Array.isArray(v) ? pick.map((i) => v[i]) : v);
  return [...keep].sort((a, b) => a - b).map((k) => { let pts = part(all[k]); if (over) pts = pts.map((p) => { const d = less(p, mids[k]), l = hypot(...d) || 1; return p.map((v, c) => v + (d[c] / l) * off); }); return full ? { pts, rub: part(rings[k].rub), dirt: part(rings[k].dirt) } : pts; });
}
// How thick it is where it is thickest: the larger a thing is, the less one sees of what it has lost.
const thickest = (rings) => max(...rings.map((q) => { const l = plainRing(q), c = center(l); return max(...l.map((p) => hypot(...less(p, c)))); }));
// While something is drawn for far away the words below prepare less as well: fewer points around, fewer rings. Every brush says so before each drawing, see gunwords().
let light = false;
// What a hand has carved, told in cuts across the barrel: [how far along, its upper edge, its lower edge, half of how wide, how square: 2 an egg, 4 nearly a box, so much wider below than
// above]. Between them it flows. ring(y, grow, lean): once around it there, so much thicker, and so far aslant; it begins below. rings(): many of them from one place to another.
export function loft(cuts, n = 20) {
  const l = cuts.map(([y, a, b, w, p = 2.6, e = 0]) => [y, a, b, w, p, e]).sort((a, b) => a[0] - b[0]), N = l.length, run = l.slice(1).map((q, i) => q.map((v, c) => (v - l[i][c]) / (q[0] - l[i][0])));
  // It never swings farther than the cuts themselves.
  const lean = l.map((_, i) => l[0].map((_, c) => { const a = run[i - 1]?.[c], b = run[i]?.[c]; return a === undefined ? b : b === undefined ? a : a * b <= 0 ? 0 : (2 * a * b) / (a + b); }));
  const at = (y) => { let i = 0; while (i < N - 2 && y > l[i + 1][0]) i++; const d = l[i + 1][0] - l[i][0], t = max(0, min(1, (y - l[i][0]) / d)), t2 = t * t, t3 = t2 * t; return [1, 2, 3, 4, 5].map((c) => (2 * t3 - 3 * t2 + 1) * l[i][c] + (t3 - 2 * t2 + t) * d * lean[i][c] + (3 * t2 - 2 * t3) * l[i + 1][c] + (t3 - t2) * d * lean[i + 1][c]); };
  const pow = (v, p) => (v < 0 ? -1 : 1) * abs(v) ** (2 / p), spot = (y, w, grow = 0, tilt = 0) => { const [a, b, half, p, e] = at(y), c = pow(cos(w), p), h = (b - a) / 2; return [(half * (1 + e * c) + grow) * pow(sin(w), p), y + tilt * c, (a + b) / 2 + (h + grow) * c]; };
  const ring = (y, grow, tilt) => { const m = light ? min(n, 8) : n; return Array.from({ length: m }, (_, i) => spot(y, ((i + 0.5) / m) * 2 * P, grow, tilt)); };
  return {
    at, spot, ring, n,
    rings: (a, b, all, grow, tilt) => { const many = light ? min(all, 9) : all; return Array.from({ length: many + 1 }, (_, i) => ring(a + ((b - a) * i) / many, grow, tilt)); },
    // A field on its surface: from a to b, and between two angles that may change from one end to the other (0 is below, a quarter to the right side, then above): side(u) gives them. So thick it stands out.
    field: (a, b, all, side, grow = 0.0006, points = 7, many = light ? 2 : all, m = light ? 3 : points) => Array.from({ length: many + 1 }, (_, i) => { const u = i / many, y = a + (b - a) * u, [v, w] = side(u), out = Array.from({ length: m }, (_, j) => spot(y, v + ((w - v) * j) / (m - 1), grow)), low = Array.from({ length: m }, (_, j) => spot(y, w - ((w - v) * j) / (m - 1), -0.0015)); return [...out, ...low]; }),
  };
}
// Something round whose middle runs from a towards b, wherever that is: [[how thick, how far from a, how much it is rubbed there], ...]: rings for a skin.
export function shaft(a, b, pts, seg = 12, turn = 0) {
  const d = unit(less(b, a)), u = unit(over(d, abs(d[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0])), v = over(d, u);
  return pts.map(([r, t, rub = 0, dirt = 0]) => ({ rub, dirt, pts: Array.from({ length: seg }, (_, i) => { const w = (i / seg) * 2 * P + turn, c = cos(w) * r, s = sin(w) * r; return [0, 1, 2].map((k) => a[k] + d[k] * t + u[k] * c + v[k] * s); }) }));
}
// A flat band along a line of points, as a strap of leather lies: so wide to the side (that is across, if nothing else is said), so thick.
export function band(pts, wide, thick, side = [1, 0, 0]) {
  return pts.map((p, i) => {
    const a = pts[max(0, i - 1)], b = pts[min(pts.length - 1, i + 1)], t = unit(less(b, a)), s = unit(less(side, t.map((v) => v * dots(side, t)))), m = over(t, s), w = (Array.isArray(wide) ? wide[i] : wide) / 2, h = thick / 2, c = min(h * 0.8, w * 0.4);
    return [[-w, -h + c], [-w + c, -h], [w - c, -h], [w, -h + c], [w, h - c], [w - c, h], [-w + c, h], [-w, h - c]].map(([x, y]) => [0, 1, 2].map((k) => p[k] + s[k] * x + m[k] * y));
  });
}
// A band that is pulled tight around whatever lies in it: shapes: points [across, along, down], so much thicker. It begins below.
export function girdle(shapes, grow = 0, points = 24) {
  const n = light ? min(points, 10) : points, around5 = light ? 2 : 5;
  const all = shapes.flat(), y = all.reduce((a, p) => a + p[1], 0) / all.length, l = all.flatMap(([x, , z]) => Array.from({ length: grow ? around5 * 2 : 1 }, (_, i) => [x + cos((i / around5) * P) * grow, z + sin((i / around5) * P) * grow])).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const turn = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]), half = (list) => { const h = []; for (const p of list) { while (h.length > 1 && turn(h.at(-2), h.at(-1), p) <= 0) h.pop(); h.push(p); } return h.slice(0, -1); }, hull = [...half(l), ...half([...l].reverse())];
  const from = hull.reduce((a, p, i) => (p[1] - abs(p[0]) * 0.2 > hull[a][1] - abs(hull[a][0]) * 0.2 ? i : a), 0), loop = hull.map((_, i) => hull[(from + i) % hull.length]), long = loop.map((p, i) => hypot(loop[(i + 1) % loop.length][0] - p[0], loop[(i + 1) % loop.length][1] - p[1])), all2 = long.reduce((a, b) => a + b, 0);
  return Array.from({ length: n }, (_, k) => { let d = (k / n) * all2, i = 0; while (d > long[i] && i < loop.length - 1) d -= long[i++]; const a = loop[i], b = loop[(i + 1) % loop.length], u = d / (long[i] || 1); return [a[0] + (b[0] - a[0]) * u, y, a[1] + (b[1] - a[1]) * u]; });
}
// Cloth or tape, turn by turn, every one a little over the one before. turns: [where it begins, how wide, how much aslant, how thick it lies]. at(place, thickness, aslant): once around
// what it is wound about, all in the measure of whoever draws. Returns the rings of each turn.
export const wound = (turns, at) => (light ? [turns[0], turns.at(-1)] : turns).map(([a, wide, lean = 0, grow = 0.9]) => [[a, grow - 0.2, 0.55], [a + 1, grow + 0.55, 0.12], [a + wide * 0.45, grow + 0.3, 0], [a + wide, grow - 0.3, 0.3]].map(([u, g, dirt]) => ({ pts: at(u, g, lean), dirt })));
// A soft line through a few points, with so many steps from one of them to the next.
export const flowing = (pts, steps = 6, many = light ? min(steps, 2) : steps) => pts.slice(1).flatMap((_, i) => { const at = (k) => pts[max(0, min(pts.length - 1, k))], [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)]; return Array.from({ length: many + (i === pts.length - 2 ? 1 : 0) }, (_, j) => { const t = j / many; return b.map((_, k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t)); }); });

// ---------- every corner once ----------
// While a weapon is drawn each of its triangles has corners of its own, and most of them are the same as those of its neighbours. Kept once and counted instead it takes half the room
// in a phone, and he may have five of them with him. Two corners are the same when everything about them is, to the last digit.
export function weld(g) {
  const all = Object.entries(g.attributes), n = g.attributes.position.count, raw = all.map(([, a]) => new Int32Array(a.array.buffer, a.array.byteOffset, a.array.byteLength >> 2)), wide = raw.map((r) => r.length / n);
  if (g.index || wide.some((w) => w % 1)) return g;
  let size = 1024;
  while (size < n * 2) size *= 2;
  const table = new Int32Array(size).fill(-1), to = new Uint32Array(n), keep = [], same = (i, j) => { for (let a = 0; a < raw.length; a++) for (let c = 0, w = wide[a]; c < w; c++) if (raw[a][i * w + c] !== raw[a][j * w + c]) return false; return true; };
  for (let i = 0; i < n; i++) {
    let h = 17;
    for (let a = 0; a < raw.length; a++) for (let c = 0, w = wide[a]; c < w; c++) { h = Math.imul(h ^ raw[a][i * w + c], 0x9e3779b1); h ^= h >>> 15; }
    let at = h & (size - 1);
    while (table[at] >= 0 && !same(table[at], i)) at = (at + 1) & (size - 1);
    if (table[at] < 0) { table[at] = i; to[i] = keep.push(i) - 1; } else to[i] = to[table[at]];
  }
  const out = new T.BufferGeometry();
  for (const [name, a] of all) { const w = a.itemSize, l = new a.array.constructor(keep.length * w); keep.forEach((i, k) => { for (let c = 0; c < w; c++) l[k * w + c] = a.array[i * w + c]; }); out.setAttribute(name, new T.BufferAttribute(l, w, a.normalized)); }
  out.setIndex(new T.BufferAttribute(keep.length < 65536 ? Uint16Array.from(to) : to, 1));
  return out;
}

// ---------- letters ----------
// Our own stencil, line by line on a field of 4 by 6: what somebody has stamped, scratched or painted on it.
const LINES = {
  А: "06 20 46|14 34", Б: "40 00 06 36 45 44 33 03", В: "00 06 36 45 44 33 03|33 42 41 30 00", Г: "06 00 40", Д: "06 05 45 46|15 10 30 35", Е: "40 00 06 46|03 33", Ж: "20 26|00 46|40 06", З: "01 10 30 41 42 33 13|33 44 45 36 16 05", И: "00 06 40 46", Й: "01 06 41 46|10 30", К: "00 06|40 03 46", Л: "06 10 40 46", М: "06 00 23 40 46", Н: "00 06|40 46|03 43",
  О: "10 30 41 45 36 16 05 01 10", П: "06 00 40 46", Р: "06 00 30 41 42 33 03", С: "41 30 10 01 05 16 36 45", Т: "00 40|20 26", У: "00 23|40 16", Х: "00 46|40 06", Ч: "00 02 13 43|40 46", Ш: "00 06 46 40|20 26", Ы: "00 06 26 35 34 23 03|40 46", Ь: "00 06 36 45 44 33 03", Ю: "00 06|03 13|30 41 45 36 26 15 11 20 30", Я: "46 40 10 01 02 13 43|13 06",
  0: "10 30 41 45 36 16 05 01 10", 1: "11 20 26", 2: "01 10 30 41 42 06 46", 3: "01 10 30 41 42 33 13|33 44 45 36 16 05", 4: "30 04 44|32 36", 5: "40 00 03 33 44 45 36 16 05", 6: "41 30 10 01 05 16 36 45 44 33 03", 7: "00 40 16", 8: "10 30 41 42 33 13 02 01 10|13 04 05 16 36 45 44 33", 9: "43 13 02 01 10 30 41 45 36 16 05", "-": "13 33", "|": "20 26", "/": "06 40",
};

// ---------- shapes one needs again and again ----------
export const disc = (y, z, r, n = 14) => Array.from({ length: n }, (_, i) => [y + cos((i / n) * 2 * P) * r, z + sin((i / n) * 2 * P) * r]);
export const hexagon = (y, z, r, turn = 0) => Array.from({ length: 6 }, (_, i) => [y + cos((i / 3) * P + turn) * r, z + sin((i / 3) * P + turn) * r]);
// n slots beside each other, from a to b (down) and w wide, the first one begins at y, they lean by so much.
export const slots = (n, y, pitch, a, b, w, lean = 0, r = 0) => Array.from({ length: n }, (_, i) => { const u = y + i * pitch; return [[u + lean, a, r], [u + lean + w, a, r], [u + w, b, r], [u, b, r]]; });
export const plate = (a, b, c, d, r = 0) => [[a, b, r], [c, b, r], [c, d, r], [a, d, r]];

// What one can make out of the other words. So the pen of the blueprint and the coarse brush of the storehouse need not know them, see gunwords().
// Every brush asks for them as soon as somebody draws with it, and says whether it needs all the corners: less: for far away, see light.
export const gunwords = (self, less = false) => (light = less, {
  // A rail with teeth to put things on. z: where it stands, high: how far it reaches up from there, or down with under.
  rail(kind, hex, from, to, z, { x = 0, wide = 0.03, high = 0.011, pitch = 0.0172, under = false } = {}) {
    const s = under ? 1 : -1, n = max(1, floor((to - from + pitch * 0.4) / pitch)), o = self(), Z = (a, b) => (s < 0 ? [z - b, z - a] : [z + a, z + b]), [a, b] = Z(-0.002, high * 0.5);
    o.slab(kind, hex, plate(from, a, to, b), wide * 0.72, { x, bevel: 0.002, steps: 1, band: 0 });
    // A tooth is all edge: rubbed as much as others are it would be white from above.
    for (let i = 0; i < n; i++) { const y = from + i * pitch, [c, d] = Z(high * 0.34, high), w = pitch * 0.62; o.slab(kind, hex, plate(y, c, y + w, d), wide, { x, bevel: 0, rub: 1.3 }); }
    return o;
  },
  // A screw with a place for a key: "hex" or "slot". thick: so wide is what it sits in, it stands out by high on both sides, or only on one.
  bolt(y, z, r, thick, { kind = "steel", hex = TONE.slate, high = 0.0022, drive = "hex", turn = 0.5, side = 0, x = 0 } = {}) {
    const c = cos(turn), s = sin(turn), key = drive === "hex" ? hexagon(y, z, r * 0.56, turn) : [[-0.56, -0.13], [0.56, -0.13], [0.56, 0.13], [-0.56, 0.13]].map(([a, b]) => [y + r * (a * c - b * s), z + r * (a * s + b * c)]);
    const o = self().slab(kind, hex, disc(y, z, r, r > 0.012 ? 12 : 8), thick + high * 2, { x, side, bevel: r < 0.0068 ? 0 : 0.0018, steps: 1, band: 0 });
    return drive === "none" ? o : o.mark(0x0d0e0f, key, thick + high * 2, { kind: "poly", x, one: side, dirt: 0.5 });
  },
  // Cloth or tape, see wound(): turn by turn.
  winding(kind, hex, turns, more) { const o = self(); for (const rings of turns) o.hull(kind, hex, rings, { ...more, over: true }); return o; },
  // Two pieces meet: a dark groove, and the lip beside it that catches the light.
  seam(a, b, thick, { w = 0.0022, x = 0, both = true, hex = TONE.dark } = {}) {
    const l = hypot(b[0] - a[0], b[1] - a[1]) || 1, n = [(-(b[1] - a[1]) / l) * w * 0.8, ((b[0] - a[0]) / l) * w * 0.8];
    return self().line(hex, a, b, w, thick, { x, both, kind: "poly" }).line(TONE.slate, [a[0] + n[0], a[1] + n[1]], [b[0] + n[0], b[1] + n[1]], w * 0.45, thick, { x, both, kind: "steel" });
  },
  // Words and numbers of our own. y, z: where they begin above, high: how large. side: on which of the two faces, one reads it from there.
  stamp(text, y, z, high, thick, { x = 0, side = -1, kind = "bare", hex = TONE.bare, fat = 0.13, lean = 0 } = {}) {
    const u = high / 6, o = self(), s = side < 0 ? 1 : -1, w = fat * high;
    [...text].forEach((c, i) => { for (const path of (LINES[c] || "").split("|")) { const p = path.split(" ").filter(Boolean).map(([a, b]) => [y + s * ((i * 5.6 + +a) * u - (+b - 6) * u * lean), z + +b * u]); for (let j = 1; j < p.length; j++) { const d = hypot(p[j][0] - p[j - 1][0], p[j][1] - p[j - 1][1]) || 1, e = [((p[j][0] - p[j - 1][0]) / d) * w * 0.4, ((p[j][1] - p[j - 1][1]) / d) * w * 0.4]; o.line(hex, [p[j - 1][0] - e[0], p[j - 1][1] - e[1]], [p[j][0] + e[0], p[j][1] + e[1]], w, thick, { x, kind, one: side }); } } });
    return o;
  },
});

// Moved, and nothing else of it has to be worked out again.
function moved(g, x, y = 0, z = 0) { const a = g.attributes.position.array; if (x || y || z) for (let i = 0; i < a.length; i += 3) { a[i] += x; a[i + 1] += y; a[i + 2] += z; } return g; }
// ---------- the brush ----------
// k: the Kit it goes into. own, top, bent: as in gunparts.js. Every word returns the brush, so they can be chained. What all of them understand besides their own:
// relief: how the surface is worked, rub: so many times as much as usual its edges are rubbed, dirt: so dirty it is everywhere, soot: [from, to, how much]: black
// along the barrel, down: what runs along the barrel elsewhere, grain, threads, turns of a cord, runs down the grip here.
// Seen from above in the yard a gun is forty points long: what is left of it then is its outline in two or three tones. So nothing is there that covers less than SMALL, and only what is thicker
// than THICK has a broken edge that can shine.
const SMALL = 0.0016, THICK = 0.022;
// Of a line only the corners that stand out from it by more than "off". loop: it goes around once.
function coarser(l, off, loop = true) {
  const keep = new Set([0, l.length - 1]), split = (a, b) => { const p = l[a], q = l[b % l.length], x = q[0] - p[0], y = q[1] - p[1], d = hypot(x, y) || 1e-9; let worst = off, at = -1; for (let k = a + 1; k < b; k++) { const e = d < 1e-6 ? hypot(l[k][0] - p[0], l[k][1] - p[1]) : abs((l[k][0] - p[0]) * y - (l[k][1] - p[1]) * x) / d; if (e > worst) { worst = e; at = k; } } if (at < 0) return; keep.add(at); split(a, at); split(at, b); };
  if (!loop) { split(0, l.length - 1); return [...keep].sort((a, b) => a - b).map((k) => l[k]); }
  keep.delete(l.length - 1);
  const far = l.reduce((m, p, k) => (hypot(p[0] - l[0][0], p[1] - l[0][1]) > hypot(l[m][0] - l[0][0], l[m][1] - l[0][1]) ? k : m), 0);
  keep.add(far); split(0, far); split(far, l.length);
  const out = [...keep].sort((a, b) => a - b).map((k) => l[k]);
  return out.length > 2 ? out : l.slice(0, 3);
}
// What is cut out of something thin, seen from there: two faces and a wall around it.
function flatPiece(pts, thick, holes, side) {
  const h = new Heap(), half = thick / 2, lines = [pts, ...holes].map((l, i) => (area(l) > 0 === !i ? l : [...l].reverse()));
  for (const l of lines) l.forEach((p, i) => { const q = l[(i + 1) % l.length], d = hypot(q[0] - p[0], q[1] - p[1]) || 1, n = [0, (q[1] - p[1]) / d, (p[0] - q[0]) / d], c = (x, v) => [[x, v[0], v[1]], n, 0.3, 0]; h.quad(c(half, p), c(half, q), c(-half, q), c(-half, p)); });
  for (const t of fill(lines)) for (const s of side ? [side] : [-1, 1]) h.tri(...t.map((p) => [[s * half, p[0], p[1]], [s, 0, 0], 0, 0]));
  return h;
}
// A round corner is a straight one from there, a wide one is cut off once.
const straight = (pts, off = 0.0035) => coarser(pts.flatMap((p, i) => { const r = p[2] || 0; if (r < 0.014) return [[p[0], p[1]]]; return [pts[(i || pts.length) - 1], pts[(i + 1) % pts.length]].map((q) => { const d = hypot(q[0] - p[0], q[1] - p[1]) || 1, k = min(r * 0.62, d * 0.42) / d; return [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k]; }); }), off);
// far: the same words, and it says so itself (o.far), but what is smaller than a finger is not there, and its edges are broken wide, so that they shine: a weapon in his hand in the yard is thirty points long.
export function smith(k, own, top, bent, far = false) {
  let many = 0;
  const put = (kind, geo, hex, { relief = "none", rub = 1, dirt = 0, soot, down = false, edge, dust } = {}) => {
    if (kind === "glow") { if (top) geo.rotateY(-P / 2); k.add("glow", geo, hex); return t; }
    if (!isStuff(kind)) [kind, hex] = aged(kind, hex);
    const g = geo.index ? geo.toNonIndexed() : geo, n = g.attributes.position.count, e = geo.userData.edge || edge, d = geo.userData.dirt || dust, c = new Float32Array(n * 3), tint = new T.Color(hex);
    if (top) g.rotateY(-P / 2);
    if (bent) g.translate(0, -bent.at[0], 0).rotateZ(bent.by).translate(0, bent.at[0], 0);
    if (!geo.userData.wound) laid(g, ++many + n * 0.013);
    const p = g.attributes.position, uv = g.attributes.uv;
    if (down) for (let i = 0; i < n; i++) if (abs(g.attributes.normal.getX(i)) > 0.5) uv.setXY(i, uv.getY(i), uv.getX(i));
    for (let i = 0; i < n; i++) tint.toArray(c, i * 3);
    g.setAttribute("color", new T.BufferAttribute(c, 3));
    const ends = geo.userData.ends, flatEnd = (i) => !!ends?.[i];
    const black = soot ? (i) => soot[2] * min(1, max(0, (p.getY(i) - soot[0]) / (soot[1] - soot[0] || 1))) : () => 0;
    skinned(g, kind, geo.userData.wound ? (i) => (flatEnd(i) ? "none" : relief) : relief, Float32Array.from({ length: n }, (_, i) => (e ? e[i] : 0) * rub), Float32Array.from({ length: n }, (_, i) => min(1, (d ? d[i] : 0) + dirt + black(i))));
    g.userData = {};
    (k.parts.arms ??= []).push(g);
    return t;
  };
  // Turned things bring their own map of the surface with them.
  const round2 = (pts, seg, relief, more) => { const g = turned(pts, seg, { unit: { knurl: 0.0062, checker: 0.0078, stipple: 0.0062, flutes: 0.0092 }[relief], ...more }); g.userData.wound = true; return g; };
  const t = {
    // A side view, so thick. See forge(): bevel, steps, hole, pocket, band, side.
    slab(kind, hex, pts, thick, { x = 0, bevel = 0.004, steps, hole, pocket, band, side, fine, worn, fade, ...more } = {}) {
      for (const [heap, floor] of forge(pts, thick, { bevel, steps, hole, pocket, band, side })) if (heap.pos.length) put(floor?.kind || kind, moved(heap.geo(), x), floor?.hex ?? hex, floor ? { ...more, relief: floor.relief || "none" } : more);
      return t;
    },
    // Something that runs along the barrel: its cut, [across, down] all the way round, from one place to the other, or rows of [how far along, its cut].
    bar: (kind, hex, from, to, cut, { x = 0, bevel, open, ...more } = {}) => put(kind, moved(drawn(Array.isArray(from) ? from : [[from, cut], [to, cut]], { bevel, open }), x), hex, Array.isArray(from) ? { ...(to || {}), ...more } : more),
    rod: (kind, hex, from, to, z, r, { x = 0, r2 = r, seg = 16, edge = min(0.004, r * 0.3), ...more } = {}) => put(kind, moved(round2([[0, from], [r - edge, from], [r, from + edge], [r2, to - edge], [r2 - edge, to], [0, to]], seg, more.relief), x, 0, z), hex, more),
    lathe: (kind, hex, pts, z, { x = 0, seg = 18, cut, ...more } = {}) => put(kind, moved(round2(coarser(pts, 0.0007, false), seg, more.relief, { cut }), x, 0, z), hex, more),
    // The dark end of a barrel. deep: how far one can look into it, then whatever it is the mouth of has to be open there.
    bore(y, z, r, x = 0, deep = 0) {
      const n = ribs(r);
      if (deep) put("steel", moved(round2([[r, y - 0.001], [r, y - deep]].map(([a, b]) => [a, b]), n), x, 0, z), TONE.black, { dirt: 0.55 });
      return put("poly", new T.CircleGeometry(r * (deep ? 1.02 : 1), n).rotateX(-P / 2).translate(x, y - deep + 0.0008, z), TONE.dark, { dirt: 0.8 });
    },
    // A round thing across: a pin, a button. Seen on both sides.
    pin: (kind, hex, y, z, r, thick, { x = 0, seg = 14, ...more } = {}) => put(kind, round2([[0, -thick / 2], [r, -thick / 2], [r, thick / 2], [0, thick / 2]], seg, more.relief, { cut: min(0.0018, r * 0.25) }).rotateZ(-P / 2).translate(x, y, z), hex, more),
    screw: (y, z, r, thick, hex = TONE.slate, turn = 0.6) => t.bolt(y, z, r, thick - 0.003, { kind: "steel", hex: TONE.slate, drive: hex === TONE.slate ? "hex" : "slot", turn }),
    // A flat mark on both faces of something that is so thick.
    mark(hex, pts, thick, { kind = "shiny", x = 0, both = true, one = 0, ...more } = {}) {
      const s = new T.ShapeGeometry(new T.Shape(outline(pts, 0, false, true).l.map((p) => new T.Vector2(p[0], p[1])))), h = thick / 2 + 0.0007;
      for (const side of one ? [one] : both ? [-1, 1] : [-1]) { const g = s.clone(), p = g.attributes.position, n = g.attributes.normal; for (let i = 0; i < p.count; i++) { p.setXYZ(i, side * h + x, p.getX(i), p.getY(i)); n.setXYZ(i, side, 0, 0); } if (side < 0) { const q = g.index.array; for (let i = 0; i < q.length; i += 3) [q[i], q[i + 1]] = [q[i + 1], q[i]]; } g.userData.edge = new Float32Array(g.index.count); put(kind, g, hex, more); }
      s.dispose();
      return t;
    },
    line: (hex, [a, b], [c, d], w, thick, more) => { const l = hypot(c - a, d - b) || 1, x = (-(d - b) / l) * w * 0.5, y = ((c - a) / l) * w * 0.5; return t.mark(hex, [[a + x, b + y], [c + x, d + y], [c - x, d - y], [a - x, b - y]], thick, more); },
    // Steel wire wound around something.
    coil: (hex, from, to, z, R, r, turns, { x = 0, ...more } = {}) => { const n = ceil(turns * 8), l = to - from; return put("shiny", wire(Array.from({ length: n + 1 }, (_, i) => { const u = i / n, a = u * turns * 2 * P, flat2 = max(0, min(1, (u - 0.06) / 0.88)); return [x + cos(a) * R, from + r + flat2 * (l - 2 * r), z + sin(a) * R]; }), r, 5), hex, { dirt: 0.12, ...more }); },
    wire: (kind, hex, pts, r, seg, more) => put(kind, wire(pts, r, seg), hex, more),
    // What is neither flat nor round: a skin over rings, see skin(), and loft(), shaft() and band() that make such rings.
    hull: (kind, hex, rings, { x = 0, crease, bevel, worn, open, loop, wrap, fine, over, ...more } = {}) => put(kind, skin(fewer(rings, max(0.0007, min(0.0019, thickest(rings) * 0.05)), { loop, full: true, over }), { crease, bevel: thickest(rings) < 0.0125 ? 0 : bevel, worn, open, loop, wrap, fine }).translate(x, 0, 0), hex, more),
    ball: (kind, hex, y, z, r, { x = 0, flat: low = 1, ...more } = {}) => put(kind, new T.SphereGeometry(r, r < 0.012 ? 8 : 11, r < 0.012 ? 5 : 7).scale(low, 1, 1).translate(x, y, z), hex, more),
    own, top: () => smith(k, own, true, bent, far),
  };
  Object.assign(t, gunwords(() => t, far));
  const flatMark = t.mark;
  if (far) Object.assign(t, {
    slab(kind, hex, pts, thick, { x = 0, bevel = 0.004, hole = [], side, rub, dirt, soot } = {}) {
      const size = abs(area(pts));
      if (size < SMALL) return t;
      const wide = (2 * size) / around(pts), edge = thick > THICK && size > 0.004 ? max(bevel, min(0.008, wide * 0.24)) : 0;
      const line = straight(pts), open = hole.filter((h) => abs(area(h)) > SMALL).map((h) => straight(h));
      for (const [heap] of edge ? forge(line, thick, { bevel: edge, steps: 1, hole: open, band: 0, side, few: true }) : [[flatPiece(line, thick, open, side)]]) put(kind, moved(heap.geo(), x), hex, { rub, dirt, soot });
      return t;
    },
    bar(kind, hex, from, to, cut, { x = 0 } = {}) { const rows = Array.isArray(from) ? from : [[from, cut], [to, cut]], wide = rows[0][1].map((v) => v[0]), high = rows[0][1].map((v) => v[1]), w = max(...wide) - min(...wide), h = max(...high) - min(...high); return (rows.at(-1)[0] - rows[0][0]) * max(w, h) > SMALL ? put(kind, moved(drawn(rows, { bevel: min(w, h) > THICK && cut?.length < 9 ? 0.004 : 0, few: true }), x), hex) : t; },
    rod: (kind, hex, from, to, z, r, { x = 0, r2 = r } = {}) => (2 * r * (to - from) > SMALL ? put(kind, moved(round2([[0, from], [r, from], [r2, to], [0, to]], 6, "none", { cut: 0, few: true }), x, 0, z), hex) : t),
    lathe: (kind, hex, pts, z, { x = 0, soot } = {}) => { const R = max(...pts.map((p) => p[0])), y = pts.map((p) => p[1]); return 2 * R * (max(...y) - min(...y)) > SMALL ? put(kind, moved(round2(coarser(pts, 0.003, false), R > 0.05 ? 8 : 6, "none", { cut: 0, few: true }), x, 0, z), hex, { soot }) : t; },
    pin: (kind, hex, y, z, r, thick, { x = 0 } = {}) => (2 * r * thick > SMALL ? put(kind, round2([[0, -thick / 2], [r, -thick / 2], [r, thick / 2], [0, thick / 2]], 6, "none", { cut: 0, few: true }).rotateZ(-P / 2).translate(x, y, z), hex) : t),
    coil: (hex, from, to, z, R, r, turns, { x = 0 } = {}) => t.rod("bare", hex, from, to, z, R, { x }),
    wire: (kind, hex, pts, r) => (r > 0.004 ? put(kind, wire(coarser(pts, 0.01, false), r, 3), hex) : t),
    hull(kind, hex, rings, { x = 0, open, loop, wrap, over, rub, dirt, soot } = {}) {
      const all = rings.map(plainRing), R = thickest(rings), long = loop ? 1 : hypot(...less(center(all.at(-1)), center(all[0]))), size = [0, 1, 2].map((c) => { let a = 1e9, b = -1e9; for (const l of all) for (const p of l) { a = min(a, p[c]); b = max(b, p[c]); } return b - a; }).sort((a, b) => b - a);
      // A thread is not to be seen from there, nor is a cord that goes around something.
      if (size[0] * size[1] < SMALL || R < 0.004 || (wrap && !over && long * R * 2 < SMALL)) return t;
      return put(kind, moved(skin(fewer(rings, over ? 0.004 : 0.007, { most: over ? 9 : 6, loop, even: true, over }), { crease: 1.1, bevel: 0, open, loop }), x), hex, { rub, dirt, soot });
    },
    ball: (kind, hex, y, z, r, { x = 0 } = {}) => (r > 0.016 ? put(kind, new T.SphereGeometry(r, 6, 4).translate(x, y, z), hex) : t),
    rail: (kind, hex, from, to, z, { x = 0, wide = 0.03, high = 0.011, under = false } = {}) => t.slab(kind, hex, plate(from, under ? z - 0.002 : z - high, to, under ? z + high : z + 0.002), wide, { x }),
    mark: (hex, pts, thick, { kind = "shiny", x = 0, both, one } = {}) => (abs(area(pts)) > SMALL ? flatMark(hex, straight(pts), thick + 0.002, { kind, x, both, one }) : t),
    // From so far one sees only that something is wound around it.
    winding: (kind, hex, turns, more) => t.hull(kind, hex, [turns[0][0], turns[0][1], turns.at(-1)[2], turns.at(-1)[3]], { ...more, over: true }),
    // For whoever draws: then a red patch may stand for many small red things.
    far: true,
    line: () => t, screw: () => t, bolt: () => t, seam: () => t, stamp: () => t, bore: () => t,
  });
  return t;
}
