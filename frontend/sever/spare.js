// How few corners something round gets by with. The camera of the game stands fifteen to nineteen metres away and looks from above: a whole tree is as high there as a thumb is wide, and
// two centimetres are less than two dots of the finest picture. Everything in the world is drawn for that distance: inside of sparely() a ball, a tube or a ring gets as many corners as its
// size needs, however many were asked for. What one holds before his eyes in a window is drawn outside of it, with all of them.
import * as T from "three";

const { min, max, hypot, cos, sin, ceil, round, abs, PI } = Math, TURN = PI * 2;
let on = false;
export const spare = () => on;
const within = (v, f) => { const was = on; on = v; try { return f(); } finally { on = was; } };
export const sparely = (f) => within(true, f), finely = (f) => within(false, f);

// So many corners for a round as wide as r, in metres: no side of it cuts off more than two centimetres.
const STEPS = [[0.02, 3], [0.056, 4], [0.09, 5], [0.14, 6], [0.28, 8], [0.42, 10], [0.65, 12], [1.2, 16], [2, 20]];
export const around = (r) => STEPS.find(([v]) => r <= v)?.[1] ?? 24;
// The same for the thickness of a ring: a hoop, a tyre, the rim of a pot. One sees only the outer half of it, and an edge that runs around it looks right.
export const thick = (r) => (r <= 0.02 ? 3 : r <= 0.11 ? 4 : r <= 0.2 ? 5 : 6);
// A polygon lies inside of its circle, the fewer corners the more. So much wider it has to be to keep the outline it had with more of them: old.
const fill = (n) => (1 + cos(PI / n)) / 2;
export const swell = (n, old) => fill(old) / fill(n);
// Which of the six sides of a box one sees from there, in the order of three.js: +x, -x, +y, -y, +z, -z. What is as thin as tin has no rim, and the end of a bar is a crumb.
// standing: on the ground, so nobody sees what it stands on.
export function facesOf([a, b, c], standing = false) {
  const l = [a, b, c].map(abs), thin = l.map((v) => v < 0.019), sheet = thin.filter(Boolean).length === 1 ? thin.indexOf(true) : -1;
  return [0, 1, 2, 3, 4, 5].filter((f) => { const k = f >> 1; return sheet >= 0 ? k === sheet : !(standing && f === 3) && !(l[(k + 1) % 3] < 0.046 && l[(k + 2) % 3] < 0.046); });
}
// Points of an outline that nobody would miss: [across, up] each. slack: so far the outline may move, in the measures of the points.
export function plainer(pts, slack) {
  if (pts.length < 4) return pts;
  const keep = new Set([0, pts.length - 1]), go = (a, b) => {
    const [x, y] = pts[a], dx = pts[b][0] - x, dy = pts[b][1] - y, l = hypot(dx, dy);
    let far = slack, at = -1;
    for (let i = a + 1; i < b; i++) { const ex = pts[i][0] - x, ey = pts[i][1] - y, u = l ? max(0, min(1, (ex * dx + ey * dy) / (l * l))) : 0, d = hypot(ex - u * dx, ey - u * dy); if (d > far) { far = d; at = i; } }
    if (at < 0) return;
    keep.add(at); go(a, at); go(at, b);
  };
  go(0, pts.length - 1);
  return pts.filter((_, i) => keep.has(i));
}

// ---------- the bodies of three.js ----------
// They know with how many corners they were made, so they can be made once more with fewer. grow: how much larger one of them is in the world than in its own measures, across and along its axis.
function tube({ radiusTop: a, radiusBottom: b, height: h, radialSegments: old, heightSegments: rows = 1, openEnded: open }, n) {
  const f = swell(n, old), pos = [], nor = [], uv = [], idx = [], slope = (b - a) / h, l = hypot(1, slope);
  for (let j = 0; j <= rows; j++) { const v = j / rows, r = (a + (b - a) * v) * f; for (let i = 0; i <= n; i++) { const t = (i / n) * TURN; pos.push(r * sin(t), h / 2 - v * h, r * cos(t)); nor.push(sin(t) / l, slope / l, cos(t) / l); uv.push(i / n, 1 - v); } }
  for (let i = 0; i < n; i++) for (let j = 0; j < rows; j++) { const p = j * (n + 1) + i, q = p + n + 1; if (a > 0 || j) idx.push(p, q, p + 1); if (b > 0 || j < rows - 1) idx.push(q, q + 1, p + 1); }
  // A lid without a middle: two triangles fewer.
  if (!open) for (const [r, s] of [[a, 1], [b, -1]]) if (r > 0) { const o = pos.length / 3; for (let i = 0; i < n; i++) { const t = (i / n) * TURN; pos.push(r * f * sin(t), (s * h) / 2, r * f * cos(t)); nor.push(0, s, 0); uv.push(cos(t) / 2 + 0.5, (sin(t) * s) / 2 + 0.5); } for (let i = 2; i < n; i++) s > 0 ? idx.push(o, o + i - 1, o + i) : idx.push(o, o + i, o + i - 1); }
  return built(pos, nor, uv, idx);
}
function built(pos, nor, uv, idx) {
  const g = new T.BufferGeometry();
  for (const [name, l, n] of [["position", pos, 3], ["normal", nor, 3], ["uv", uv, 2]]) g.setAttribute(name, new T.Float32BufferAttribute(l, n));
  g.setIndex(idx);
  return g;
}
const stretch = (g, across, up) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) * across, p.getY(i) * up, p.getZ(i) * across); return g; };
const part = (n, angle) => (angle < TURN * 0.99 ? max(2, ceil((n * angle) / TURN)) : n);
const MAKE = {
  CylinderGeometry(p, [x, y, z]) {
    const whole = p.thetaLength > TURN * 0.99, n = min(p.radialSegments, part(around(max(p.radiusTop, p.radiusBottom) * max(x, z)), p.thetaLength));
    return whole ? ["t" + n, () => tube(p, n)] : n < p.radialSegments && [n, () => new T.CylinderGeometry(p.radiusTop, p.radiusBottom, p.height, n, p.heightSegments, p.openEnded, p.thetaStart, p.thetaLength)];
  },
  ConeGeometry: (p, grow) => MAKE.CylinderGeometry({ ...p, radiusTop: 0, radiusBottom: p.radius }, grow),
  SphereGeometry(p, [x, y, z]) {
    const whole = p.phiLength > TURN * 0.99, r = p.radius * max(x, z), n = min(p.widthSegments, part(max(4, around(r)), p.phiLength)), rows = min(p.heightSegments, max(2, round((max(4, around(max(p.radius * y, r * 0.7))) / 2) * (p.thetaLength / PI))));
    if (n === p.widthSegments && rows === p.heightSegments) return null;
    return [n + "/" + rows, () => stretch(new T.SphereGeometry(p.radius, n, rows, p.phiStart, p.phiLength, p.thetaStart, p.thetaLength), whole ? swell(n, p.widthSegments) : 1, swell(rows * 2, p.heightSegments * 2))];
  },
  TorusGeometry(p, [x, y, z]) {
    const whole = p.arc > TURN * 0.99, n = min(p.tubularSegments, part(around((p.radius + p.tube) * max(x, y)), p.arc)), k = min(p.radialSegments, thick(p.tube * min(x, y)));
    if (n === p.tubularSegments && k === p.radialSegments) return null;
    // Its corners lie where those of a tube of the same size are: a hoop around a barrel.
    return [n + "/" + k, () => { const g = new T.TorusGeometry(p.radius * (whole ? swell(n, p.tubularSegments) : 1), p.tube * swell(k, p.radialSegments), k, n, p.arc); return whole ? g.rotateZ(PI / 2) : g; }];
  },
  CapsuleGeometry(p, [x, y, z]) {
    const r = p.radius * max(x, z), n = min(p.radialSegments, max(4, around(r))), caps = min(p.capSegments, r > 0.07 ? 2 : 1);
    return (n < p.radialSegments || caps < p.capSegments) && [n + "/" + caps, () => new T.CapsuleGeometry(p.radius * swell(n, p.radialSegments), p.length, caps, n)];
  },
  LatheGeometry(p, [x, y, z]) {
    const wide = max(...p.points.map((v) => v.x)), whole = p.phiLength > TURN * 0.99, n = min(p.segments, part(around(wide * max(x, z)), p.phiLength)), pts = plainer(p.points.map((v) => [v.x, v.y]), 0.008 / max(x, y, z, 1e-3));
    if (n === p.segments && pts.length === p.points.length) return null;
    const f = whole ? swell(n, p.segments) : 1;
    return [n + "/" + pts.length, () => new T.LatheGeometry(pts.map(([a, b]) => new T.Vector2(a * f, b)), n, p.phiStart, p.phiLength)];
  },
  CircleGeometry(p, [x, y]) { const n = min(p.segments, part(around(p.radius * max(x, y)), p.thetaLength)); return n < p.segments && [n, () => new T.CircleGeometry(p.radius * (p.thetaLength > TURN * 0.99 ? swell(n, p.segments) : 1), n, p.thetaStart, p.thetaLength)]; },
  RingGeometry(p, [x, y]) { const n = min(p.thetaSegments, part(around(p.outerRadius * max(x, y)), p.thetaLength)); return n < p.thetaSegments && [n, () => new T.RingGeometry(p.innerRadius, p.outerRadius, n, 1, p.thetaStart, p.thetaLength)]; },
  TubeGeometry(p, [x, y, z]) {
    // As many pieces as its bends need.
    const big = max(x, y, z), k = min(p.radialSegments, max(3, around(p.radius * big))), at = Array.from({ length: p.tubularSegments + 1 }, (_, i) => p.path.getPointAt(i / p.tubularSegments)), bad = (n) => at.some((v, i) => { const u = (i / p.tubularSegments) * n, a = min(n - 1, u | 0), b = p.path.getPointAt(a / n), c = p.path.getPointAt((a + 1) / n); return b.lerp(c, u - a).distanceTo(v) * big > 0.012; });
    let n = 1; while (n < p.tubularSegments && bad(n)) n++;
    return (k < p.radialSegments || n < p.tubularSegments) && [n + "/" + k, () => new T.TubeGeometry(p.path, n, p.radius * swell(k, p.radialSegments), k, p.closed)];
  },
  ExtrudeGeometry(p, [x, y, z]) {
    const o = p.options, shapes = [p.shapes].flat(), big = max(x, y), wide = max(...shapes.flatMap((s) => s.getPoints(3)).map((v) => hypot(v.x, v.y))) * big, arcs = max(1, ...shapes.map((s) => s.curves.filter((c) => !c.isLineCurve).length)), own = o.curveSegments ?? 12;
    const cut = min(own, max(1, ceil(around(wide) / (arcs === 1 ? 2 : arcs)))), edge = o.bevelEnabled === false ? 0 : min(o.bevelSegments ?? 3, 1);
    return (cut < own || edge < (o.bevelEnabled === false ? 0 : o.bevelSegments ?? 3)) && [cut + "/" + edge, () => new T.ExtrudeGeometry(p.shapes, { ...o, curveSegments: cut, bevelSegments: edge })];
  },
};
const known = new WeakMap(), made = new Map(), v = new T.Vector3(), m4 = new T.Matrix4(), q4 = new T.Matrix4();
const words = (p) => JSON.stringify(p, (k, o) => (o?.isVector2 ? [o.x, o.y] : o?.isVector3 ? [o.x, o.y, o.z] : o));
// How it was turned and pushed after it was made: null when it is no longer the same body.
function moved(g, old) {
  const a = old.attributes.position, b = g.attributes.position, n = a.count;
  if (b.count !== n) return null;
  const at = (q, i, w = new T.Vector3()) => w.fromBufferAttribute(q, i), same = (m) => { for (let i = 0; i < n; i += max(1, n >> 4)) if (at(a, i, v).applyMatrix4(m).distanceTo(at(b, i)) > 1e-4) return false; return true; };
  if (same(m4.identity())) return new T.Matrix4();
  // Four corners that do not lie in one plane say all of it.
  const o = at(a, 0), pick = [0]; let p = null, r = null;
  for (let i = 1; i < n && pick.length < 4; i++) {
    const d = at(a, i).sub(o);
    if (!p) { if (d.length() > 1e-4) { p = d; pick.push(i); } } else if (!r) { const c = p.clone().cross(d); if (c.length() > 1e-6) { r = c; pick.push(i); } } else if (abs(r.dot(d)) > 1e-7) pick.push(i);
  }
  if (pick.length < 4) return null;
  const grid = (q, m) => { const [e, f, g2, h] = pick.map((i) => at(q, i)); return m.set(e.x, f.x, g2.x, h.x, e.y, f.y, g2.y, h.y, e.z, f.z, g2.z, h.z, 1, 1, 1, 1); }, way = new T.Matrix4().multiplyMatrices(grid(b, q4), grid(a, m4).invert());
  return same(way) ? way : null;
}
// The same body with fewer corners, as large as it will be in the world: size. What is no body of three.js, or has been bent, stays as it is.
export function slim(g, [a, b, c] = [1, 1, 1]) {
  const make = MAKE[g.type];
  if (!make || !g.parameters) return g;
  let k = known.get(g);
  if (k === undefined) {
    const own = g.type + words(g.parameters), fresh = made.get(own) || new T[g.type](...[]).constructor.fromJSON?.(JSON.parse(words(g.parameters))) || null, old = g.type === "LatheGeometry" || g.type === "ExtrudeGeometry" || g.type === "TubeGeometry" ? again(g) : fresh, way = old && moved(g, old);
    if (way && old) made.set(own, old);
    known.set(g, (k = way ? { own, way, plain: way.equals(m4.identity()) } : null));
  }
  if (!k) return g;
  const e = k.way.elements, grow = [0, 4, 8].map((i) => hypot(e[i] * a, e[i + 1] * b, e[i + 2] * c)), less = make(g.parameters, grow);
  if (!less) return g;
  const key = k.own + less[0];
  if (!made.has(key)) made.set(key, less[1]());
  return k.plain ? made.get(key) : made.get(key).clone().applyMatrix4(k.way);
}
const again = (g) => { const p = g.parameters; return g.type === "LatheGeometry" ? new T.LatheGeometry(p.points, p.segments, p.phiStart, p.phiLength) : g.type === "TubeGeometry" ? new T.TubeGeometry(p.path, p.tubularSegments, p.radius, p.radialSegments, p.closed) : new T.ExtrudeGeometry(p.shapes, p.options); };
