// How something grows out of its pale shape: piece by piece, from below upwards, in proportion to how much of it is there. Whatever is drawn is
// taken apart once into the things it was drawn from, a tube, a nut, a rib, and these are put in a row. Then only two numbers move: so much
// of the drawing is real, and the rest of the very same drawing is the pale shape. So it costs nothing while it grows.
import * as T from "three";

const v = new T.Vector3(), a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3();
// Which corners belong to one thing: those of one triangle, and those that lie in the same spot, to a quarter of a millimetre.
const spot = (v) => Math.round(v * 4000) + 65536;
function families(pos, idx) {
  const n = pos.count, own = Int32Array.from({ length: n }, (_, i) => i), at = new Map();
  const head = (i) => { while (own[i] !== i) i = own[i] = own[own[i]]; return i; };
  for (let i = 0; i < n; i++) {
    const key = (spot(pos.getX(i)) * 131072 + spot(pos.getY(i))) * 131072 + spot(pos.getZ(i)), same = at.get(key);
    if (same === undefined) at.set(key, i); else own[head(i)] = head(same);
  }
  for (let i = 0; i < idx.length; i += 3) { const h = head(idx[i]); own[head(idx[i + 1])] = h; own[head(idx[i + 2])] = head(h); }
  return head;
}
// root: the group they hang in. row: what comes first, asked with the middle and the size of a thing, the smallest number first. cell: the
// same inside something so big that it has to grow as well, asked with a point of it.
export function growth(root, { row = (m) => m.y, cell = (p) => p.y } = {}) {
  root.updateMatrixWorld(true);
  const back = new T.Matrix4().copy(root.matrixWorld).invert(), things = [], meshes = [];
  root.traverse((m) => {
    if (!m.isMesh || m.userData.lent) return;
    const g = m.geometry, pos = g.attributes.position, idx = g.index ? g.index.array : Uint32Array.from({ length: pos.count }, (_, i) => i), head = families(pos, idx), to = new T.Matrix4().multiplyMatrices(back, m.matrixWorld), of = new Map(), no = meshes.length;
    meshes.push({ m, g, idx, tri: [], pale: null, t: null });
    for (let i = 0; i < idx.length; i += 3) {
      const h = head(idx[i]);
      let q = of.get(h);
      if (!q) { of.set(h, (q = { no, tri: [], area: 0, box: new T.Box3() })); things.push(q); }
      for (const [p, j] of [[a, 0], [b, 1], [c, 2]]) q.box.expandByPoint(p.fromBufferAttribute(pos, idx[i + j]).applyMatrix4(to));
      const s = v.crossVectors(b.sub(a), c.sub(a)).length() / 2 + 1e-9;
      q.tri.push([i, s, a.addScaledVector(b, 1 / 3).addScaledVector(c, 1 / 3).clone()]);
      q.area += s;
    }
  });
  // A big sheet counts for more than a nut, but not for as much more as it is bigger: or all the nuts would come in one moment.
  let sum = 0;
  for (const q of things) { q.mid = q.box.getCenter(new T.Vector3()); q.size = q.box.getSize(new T.Vector3()).length(); q.w = Math.sqrt(q.area); sum += q.w; }
  for (const q of things) q.row = row(q.mid, q.size, q.box);
  things.sort((x, y) => x.row - y.row);
  const marks = [];
  let u = 0;
  for (const q of things) {
    const part = q.w / sum, whole = part < 0.05;
    if (whole) { for (const [i] of q.tri) meshes[q.no].tri.push([i, u + part * 0.5]); marks.push([u + part * 0.5, q.mid]); }
    else {
      // What stands side by side comes together: as one step of the row.
      q.tri.sort((x, y) => (x[3] ??= cell(x[2])) - (y[3] ??= cell(y[2])));
      let s = 0;
      for (const [i, area, mid] of q.tri) { s += area; const at = u + part * (s / q.area) * 0.999; meshes[q.no].tri.push([i, at]); marks.push([at, mid]); }
    }
    u += part;
  }
  for (const q of meshes) {
    const order = new Uint32Array(q.idx.length);
    q.tri.forEach(([i], n) => { for (let j = 0; j < 3; j++) order[n * 3 + j] = q.idx[i + j]; });
    q.t = Float32Array.from(q.tri, ([, at]) => at);
    q.g.setIndex(new T.BufferAttribute(q.g.attributes.position.count < 65536 ? new Uint16Array(order) : order, 1));
    q.pale = new T.BufferGeometry();
    for (const [k, v] of Object.entries(q.g.attributes)) q.pale.setAttribute(k, v);
    q.pale.setIndex(q.g.index);
    q.pale.boundingSphere = q.g.boundingSphere;
    delete q.tri; delete q.idx;
  }
  const until = (t, f) => { let lo = 0, hi = t.length; while (lo < hi) { const m = (lo + hi) >> 1; if (t[m] <= f) lo = m + 1; else hi = m; } return lo; };
  return {
    meshes,
    // So much of it is real, from 0 to 1.
    set(f) { for (const q of meshes) { const n = f >= 1 ? q.t.length : f <= 0 ? 0 : until(q.t, f); q.g.setDrawRange(0, n * 3); q.pale.setDrawRange(n * 3, (q.t.length - n) * 3); q.m.visible = n > 0; } },
    // Where the piece sits that comes next when so much is there: in the measures of the root.
    at(f, to = new T.Vector3()) { let lo = 0, hi = marks.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (marks[m][0] < f) lo = m + 1; else hi = m; } return to.copy(marks[lo]?.[1] || v.set(0, 0, 0)); },
  };
}
