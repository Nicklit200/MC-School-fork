// What stands about in a place and is not touched is drawn together. Every bush, stone, stick and barrel has a group of its own, so that it can shake under a blow, grow pale before him and
// be gone: but as long as none of that happens, all of them that are made of the same stuff are one call for the picture and one for the shadow, and not two for each of them.
// A thing that begins to move draws itself from that moment on, and when it is as it was it goes back among the others. What is far from the picture is left out.
import * as T from "three";

// So many of a kind it takes at least. The camera may go so far until what is near is looked for again, and so much more than the picture shows is there. high: a shadow is so much longer
// than the thing that throws it.
const FEW = 2, MOVE = 1.5, MARGIN = 2.5, LONG = 1.5;
const v = new T.Vector3(), turn = new T.Matrix3(), m4 = new T.Matrix4(), sight = new T.Frustum(), eye = new T.Vector3();
const KNOWN = ["position", "normal", "uv", "color", "tint", "part"];
// Something that is drawn like all others of its kind, and whole.
const fits = (m) => m.isMesh && !m.isSkinnedMesh && !m.isInstancedMesh && !Array.isArray(m.material) && !(m.material.transparent && m.renderOrder !== 1) && m.geometry.index && m.geometry.attributes.normal && m.geometry.drawRange.count === Infinity && m.frustumCulled && Object.keys(m.geometry.attributes).every((k) => KNOWN.includes(k));
const sign = (g) => Object.entries(g.attributes).map(([k, a]) => k + a.itemSize + a.array.constructor.name).sort().join();
// All of it in the measures of the place, one after the other.
function join(list) {
  const g = new T.BufferGeometry(), first = list[0].geo, all = list.reduce((n, q) => n + q.geo.attributes.position.count, 0), many = list.reduce((n, q) => n + q.geo.index.count, 0), idx = new (all > 65535 ? Uint32Array : Uint16Array)(many);
  for (const [k, a] of Object.entries(first.attributes)) g.setAttribute(k, new T.BufferAttribute(new a.array.constructor(all * a.itemSize), a.itemSize, a.normalized));
  let at = 0, to = 0;
  for (const q of list) {
    const n = q.geo.attributes.position.count, p = g.attributes.position.array, { array: d, itemSize: s } = g.attributes.normal, whole = d instanceof Int8Array ? 127 : 1;
    for (const [k, a] of Object.entries(q.geo.attributes)) g.attributes[k].array.set(a.array.subarray(0, n * a.itemSize), at * a.itemSize);
    turn.getNormalMatrix(q.at);
    for (let i = at; i < at + n; i++) { v.fromArray(p, i * 3).applyMatrix4(q.at).toArray(p, i * 3); v.fromArray(d, i * s).applyMatrix3(turn).normalize().multiplyScalar(whole).toArray(d, i * s); }
    q.from = to;
    for (const i of q.geo.index.array) idx[to++] = at + i;
    q.to = to;
    at += n;
  }
  g.setIndex(new T.BufferAttribute(new idx.constructor(many), 1).setUsage(T.DynamicDrawUsage));
  return { g, idx };
}
// scene: where they hang. things: everything that stands there, each with its group g. The list may change at any time.
export function createHerd(scene, things) {
  const known = new WeakSet(), groups = new Map(), was = new T.Vector3(1e9, 0, 0), lens = new T.Matrix4();
  let fresh = false;
  const shown = (o) => { for (; o; o = o.parent) { if (o === scene) return true; if (!o.visible) return false; } return false; };
  const same = (q) => q.m.material === q.mat && q.m.geometry === q.geo && q.m.castShadow === q.cast && q.geo.drawRange.count === Infinity && q.at.equals(q.m.matrixWorld) && shown(q.m);
  const alone = (q, yes) => { q.out = yes; q.m.layers.mask = yes ? 1 : 0; };
  function take(o) {
    known.add(o.g);
    o.g.traverse((m) => {
      if (!fits(m) || !shown(m) || m.matrixWorld.determinant() < 0) return;
      const key = [m.material.uuid, +m.castShadow, +m.receiveShadow, m.renderOrder, m.customDepthMaterial?.uuid || "", sign(m.geometry)].join("|"), group = groups.get(key) || { list: [], mesh: null, old: true, many: 0 };
      groups.set(key, group);
      if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere();
      const q = { m, mat: m.material, geo: m.geometry, cast: m.castShadow, at: m.matrixWorld.clone(), out: true, ball: new T.Sphere() };
      group.list.push(q); group.old = fresh = true;
    });
  }
  // Whoever is gone is forgotten, and who has come is drawn with the others from now on.
  function build(group) {
    group.old = false;
    for (const q of group.list) alone(q, true);
    group.list = group.list.filter((q) => q.m.material === q.mat && q.m.geometry === q.geo && shown(q.m));
    for (const q of group.list) { q.at.copy(q.m.matrixWorld); q.ball.copy(q.geo.boundingSphere).applyMatrix4(q.at); q.ball.radius += MARGIN + (q.cast ? (q.ball.center.y + q.ball.radius) * LONG : 0); }
    if (group.mesh) { group.mesh.removeFromParent(); group.mesh.geometry.dispose(); group.mesh = null; }
    if (group.list.length < FEW) return;
    const { g, idx } = join(group.list), { m } = group.list[0], mesh = (group.mesh = new T.Mesh(g, m.material));
    Object.assign(mesh, { castShadow: m.castShadow, receiveShadow: m.receiveShadow, renderOrder: m.renderOrder, matrixAutoUpdate: false, frustumCulled: false, name: "herd" });
    if (m.customDepthMaterial) mesh.customDepthMaterial = m.customDepthMaterial;
    group.idx = idx;
    for (const q of group.list) alone(q, false);
    scene.add(mesh);
    mesh.updateMatrixWorld(true);
  }
  // The list of corners anew: everybody who stands still and is near the picture.
  function pick(group) {
    const i = group.mesh.geometry.index;
    let n = 0;
    for (const q of group.list) if (!q.out && sight.intersectsSphere(q.ball)) { i.array.set(group.idx.subarray(q.from, q.to), n); n += q.to - q.from; }
    i.clearUpdateRanges(); i.addUpdateRange(0, n); i.needsUpdate = true;
    group.mesh.geometry.setDrawRange(0, n);
    group.mesh.visible = n > 0;
  }
  return {
    groups,
    // Before every picture, as soon as everything is where it will be drawn.
    step(cam) {
      for (const o of things) if (o.g && !o.rig && o.t !== "gate" && !known.has(o.g)) take(o);
      if (fresh) { fresh = false; was.setX(1e9); for (const q of groups.values()) if (q.old) build(q); }
      eye.setFromMatrixPosition(cam.matrixWorld);
      m4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
      const moved = eye.distanceTo(was) > MOVE || !lens.equals(cam.projectionMatrix);
      if (moved) { was.copy(eye); lens.copy(cam.projectionMatrix); }
      sight.setFromProjectionMatrix(m4);
      for (const group of groups.values()) {
        if (!group.mesh) continue;
        let changed = moved;
        for (const q of group.list) if (same(q) === q.out) { alone(q, !q.out); changed = true; }
        if (changed) pick(group);
      }
    },
    clear() { for (const { mesh, list: l } of groups.values()) { if (mesh) { mesh.removeFromParent(); mesh.geometry.dispose(); } for (const q of l) q.m.layers.mask = 1; } groups.clear(); },
  };
}
