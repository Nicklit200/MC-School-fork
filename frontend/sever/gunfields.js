// The square fields beside the gun, one for each of its places, and the thin lines that lead to them. Where they stand is found out anew for every
// gun and for everything on it: as near to its place as may be, clear of the gun, of each other, of the bars and of his thumbs. So they fall into
// their places whatever the guns look like. In points of the safe glass, as everything at his work.
import * as T from "three";

const { abs, hypot, max, min, sign, floor, ceil } = Math;
// A field is so large, with its word below it. CELL: how finely the glass is looked at. CLEAR: so far away from the gun it stays.
export const FIELD = 52, WORD = 15;
const CELL = 6, CLEAR = 9, APART = 12;
// Where it would like to stand, seen from its place: the mouth above, the rail below before it, the magazine behind.
const LIKES = { muzzle: [16, -84], rail: [58, 92], mag: [-96, 74] };

// Everything of the gun as he sees it, hanging as it does when nobody touches it: [to the right, down], in its own measure. turn: how it hangs. Returns the
// corners of all its triangles, and how far it reaches.
const v = new T.Vector3(), into = new T.Matrix4(), own = new T.Matrix4();
export function outline(gun, roots, turn) {
  const list = [], lo = [1e9, 1e9], hi = [-1e9, -1e9];
  gun.updateMatrixWorld(true);
  into.copy(gun.matrixWorld).invert().premultiply(new T.Matrix4().makeRotationFromQuaternion(turn));
  for (const root of roots) root?.traverse((m) => {
    if (!m.isMesh || !m.geometry.attributes.position) return;
    const p = m.geometry.attributes.position, xy = new Float32Array(p.count * 2);
    own.multiplyMatrices(into, m.matrixWorld);
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(own); const x = (xy[i * 2] = v.x), y = (xy[i * 2 + 1] = -v.y); if (x < lo[0]) lo[0] = x; if (x > hi[0]) hi[0] = x; if (y < lo[1]) lo[1] = y; if (y > hi[1]) hi[1] = y; }
    list.push({ xy, idx: m.geometry.index, n: m.geometry.index ? m.geometry.index.count : p.count });
  });
  return { list, lo, hi, mid: [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2] };
}
// What it covers on the glass, in cells. at: where its middle is, S: points for one of its units.
export function shade({ list, mid }, { w, h, at, S }) {
  const nx = ceil(w / CELL), ny = ceil(h / CELL), map = new Uint8Array(nx * ny);
  for (const { xy, idx, n } of list) {
    for (let i = 0; i < xy.length; i += 2) { xy[i] = (at[0] + (xy[i] - mid[0]) * S) / CELL; xy[i + 1] = (at[1] + (xy[i + 1] - mid[1]) * S) / CELL; }
    for (let i = 0; i < n; i += 3) {
      const a = (idx ? idx.getX(i) : i) * 2, b = (idx ? idx.getX(i + 1) : i + 1) * 2, c = (idx ? idx.getX(i + 2) : i + 2) * 2, x0 = min(xy[a], xy[b], xy[c]), x1 = max(xy[a], xy[b], xy[c]), y0 = min(xy[a + 1], xy[b + 1], xy[c + 1]), y1 = max(xy[a + 1], xy[b + 1], xy[c + 1]), small = x1 - x0 < 2 && y1 - y0 < 2;
      for (let y = max(0, floor(y0)); y <= min(ny - 1, floor(y1)); y++) for (let x = max(0, floor(x0)); x <= min(nx - 1, floor(x1)); x++) {
        if (map[y * nx + x]) continue;
        if (!small) { const e = (p, q) => (xy[q] - xy[p]) * (y + 0.5 - xy[p + 1]) - (xy[q + 1] - xy[p + 1]) * (x + 0.5 - xy[p]), r = e(a, b), s = e(b, c), t = e(c, a); if (min(r, s, t) < -2 && max(r, s, t) > 2) continue; }
        map[y * nx + x] = 1;
      }
    }
  }
  return { map, nx, ny };
}
// spots: { muzzle: [x, y], … }, where the places lie in side view. taken: what stands there already, [x0, y0, x1, y1].
export function arrange({ map, nx, ny }, { w, h, spots, taken }) {
  // So many cells of the gun lie left of and above this one: then any square is asked with four numbers.
  const sum = new Int32Array((nx + 1) * (ny + 1)), out = {}, half = FIELD / 2;
  for (let y = 0; y < ny; y++) for (let x = 0, row = 0; x < nx; x++) { row += map[y * nx + x]; sum[(y + 1) * (nx + 1) + x + 1] = sum[y * (nx + 1) + x + 1] + row; }
  const covered = (x0, y0, x1, y1) => { const a = max(0, floor(x0 / CELL)), b = max(0, floor(y0 / CELL)), c = min(nx, ceil(x1 / CELL)), d = min(ny, ceil(y1 / CELL)); return c <= a || d <= b ? 0 : sum[d * (nx + 1) + c] - sum[b * (nx + 1) + c] - sum[d * (nx + 1) + a] + sum[b * (nx + 1) + a]; };
  const busy = (x, y) => map[min(ny - 1, max(0, floor(y / CELL))) * nx + min(nx - 1, max(0, floor(x / CELL)))], full = [...taken], lines = [];
  const side = (a, b, c) => sign((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])), cross = (a, b, c, d) => side(a, b, c) !== side(a, b, d) && side(c, d, a) !== side(c, d, b);
  for (const [at, p] of Object.entries(spots)) {
    let best = null, least = 1e9;
    const [lx, ly] = LIKES[at];
    for (let y = 13 + half; y <= h - 8 - WORD - half; y += CELL) for (let x = half + 4; x <= w - half - 4; x += CELL) {
      const r = [x - half, y - half, x + half, y + half + WORD];
      if (covered(r[0] - CLEAR, r[1] - CLEAR, r[2] + CLEAR, r[3] + CLEAR / 2) || full.some((q) => r[0] < q[2] + APART && r[2] > q[0] - APART && r[1] < q[3] + APART && r[3] > q[1] - APART)) continue;
      let cost = hypot(x - p[0] - lx, y - p[1] - ly);
      // A line that runs over the gun, or over another one, is no good line.
      const long = hypot(x - p[0], y - p[1]), n = ceil(long / CELL);
      for (let i = ceil(20 / CELL); i < n; i++) if (busy(p[0] + ((x - p[0]) * i) / n, p[1] + ((y - p[1]) * i) / n)) cost += 9;
      if (lines.some(([a, b]) => cross(a, b, p, [x, y]))) cost += 220;
      if (cost < least) { least = cost; best = [x, y]; }
    }
    // Nowhere at all: then above everything, better than not to be had.
    out[at] = best || [w / 2 + 60 * Object.keys(out).length, 46 + half];
    full.push([out[at][0] - half, out[at][1] - half, out[at][0] + half, out[at][1] + half + WORD]);
    lines.push([p, out[at]]);
  }
  return out;
}

// ---------- the lines ----------
// From the field straight, and then aslant to its place: [where it leaves the field, its knee, its end]. half: of the field, low: so much deeper it is with
// its word. All on the glass. Written into what it is given, because that happens in every picture.
export function bend([cx, cy], [px, py], half, low = 0, out = [[0, 0], [0, 0], [0, 0]]) {
  const dx = px - cx, dy = py - cy, flat = abs(dx) > abs(dy), kx = flat ? px - sign(dx) * abs(dy) : cx, ky = flat ? cy : py - sign(dy) * abs(dx), down = dy > 0 ? half + low : half, set = (i, x, y) => { out[i][0] = x; out[i][1] = y; };
  // Out of the square: along the first leg if it is long enough, else somewhere on the second one.
  const lx = kx - cx, ly = ky - cy;
  set(1, kx, ky); set(2, px, py);
  if (abs(lx) >= half) set(0, cx + sign(lx) * half, cy);
  else if (abs(ly) >= down) set(0, cx, cy + sign(ly) * down);
  else {
    const ux = px - kx, uy = py - ky, tx = ux ? (cx + sign(ux) * half - kx) / ux : 1e9, ty = uy ? (cy + sign(uy) * down - ky) / uy : 1e9, t = min(1, max(0, min(tx, ty)));
    set(0, kx + ux * t, ky + uy * t); set(1, kx + ux * t, ky + uy * t);
  }
  return out;
}
// All of them in one drawing, right on the glass: two strips for a line and a bright point where it ends.
export function createLines(scene, most = 3) {
  const QUADS = most * 3, pos = new Float32Array(QUADS * 12), uv = new Float32Array(QUADS * 12), hue = new Float32Array(QUADS * 16), idx = [], geo = new T.BufferGeometry();
  for (let i = 0; i < QUADS; i++) idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 2, i * 4 + 1, i * 4 + 3);
  for (const [name, list, n] of [["position", pos, 3], ["where", uv, 3], ["hue", hue, 4]]) geo.setAttribute(name, new T.BufferAttribute(list, n).setUsage(T.DynamicDrawUsage));
  geo.setIndex(idx);
  const mat = new T.ShaderMaterial({
    transparent: true, depthTest: false, depthWrite: false, fog: false, toneMapped: false, side: T.DoubleSide,
    vertexShader: "attribute vec3 where; attribute vec4 hue; varying vec3 w; varying vec4 c; void main() { w = where; c = hue; gl_Position = vec4(position.xy, 0., 1.); }",
    // where: across and along a strip, or from the middle of a point; its third number says which of them it is.
    fragmentShader: "varying vec3 w; varying vec4 c; void main() { float a; vec3 h = c.rgb; if (w.z < .5) a = 1. - smoothstep(.3, 1., abs(w.x)); else { float r = length(w.xy); float core = 1. - smoothstep(.13, .2, r), ring = smoothstep(.34, .4, r) * (1. - smoothstep(.46, .53, r)), glow = exp(-r * r * 7.) * .38 * (1. - smoothstep(.8, 1., r)); a = max(max(core, ring * .85), glow); h = mix(h, vec3(1.), core * .75); } gl_FragColor = vec4(h, a * c.a); }",
  });
  const m = new T.Mesh(geo, mat);
  m.frustumCulled = false;
  m.renderOrder = 30;
  scene.add(m);
  let n = 0;
  const way = [[0, 0], [0, 0], [0, 0]];
  const corner = (i, x, y, a, b, kind, c, k) => { pos[i * 3] = x; pos[i * 3 + 1] = y; uv[i * 3] = a; uv[i * 3 + 1] = b; uv[i * 3 + 2] = kind; hue[i * 4] = c[0]; hue[i * 4 + 1] = c[1]; hue[i * 4 + 2] = c[2]; hue[i * 4 + 3] = k; };
  return {
    m,
    // list: [{ from: the field, to: the place, half, a: how much one sees of it, hue, big: how large its point is }], on the glass.
    draw(list, W, H, f) {
      const X = (x) => (x / W) * 2 - 1, Y = (y) => 1 - (y / H) * 2, wide = 1.15 * f;
      n = 0;
      for (const { from, to, half, low, a, hue: c, big } of list) {
        if (a < 0.02) continue;
        const z = bend(from, to, half, low, way)[2];
        for (let j = 0; j < 2; j++) {
          const s = way[j], e = way[j + 1], k0 = j ? 0.66 : 0.5, k1 = j ? 0.95 : 0.66, l = hypot(e[0] - s[0], e[1] - s[1]) || 1, nx = (-(e[1] - s[1]) / l) * wide, ny = ((e[0] - s[0]) / l) * wide, i = n++ * 4, k = l < 0.5 ? 0 : a;
          corner(i, X(s[0] + nx), Y(s[1] + ny), 1, 0, 0, c, k * k0); corner(i + 1, X(s[0] - nx), Y(s[1] - ny), -1, 0, 0, c, k * k0); corner(i + 2, X(e[0] + nx), Y(e[1] + ny), 1, 1, 0, c, k * k1); corner(i + 3, X(e[0] - nx), Y(e[1] - ny), -1, 1, 0, c, k * k1);
        }
        const r = 13.5 * f * big, i = n++ * 4;
        corner(i, X(z[0] - r), Y(z[1] - r), -1, -1, 1, c, a); corner(i + 1, X(z[0] - r), Y(z[1] + r), -1, 1, 1, c, a); corner(i + 2, X(z[0] + r), Y(z[1] - r), 1, -1, 1, c, a); corner(i + 3, X(z[0] + r), Y(z[1] + r), 1, 1, 1, c, a);
      }
      geo.setDrawRange(0, n * 6);
      m.visible = n > 0;
      for (const name of ["position", "where", "hue"]) geo.attributes[name].needsUpdate = true;
    },
    dispose() { m.removeFromParent(); geo.dispose(); mat.dispose(); },
  };
}
